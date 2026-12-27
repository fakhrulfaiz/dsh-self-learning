/** The Learning page: what waits for a yes, the notes and the skills, each with its proof. */
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Button, DiffBlock, Tag, type DiffBlockLabels } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { LibrarySkill, LibraryState, WaitingItem } from '../library.ts'
import type { LearningKey } from './locales.ts'

export type Translate = (key: LearningKey, values?: Record<string, string | number>) => string

export interface PageProps {
  t: Translate
  openChat(sessionId: string): void
}

type Act = (request: Record<string, unknown>) => Promise<boolean>
type Proof = WaitingItem['from']

const address = (path: string): string => new URL(path, document.baseURI).href

const day = (time: string): string => {
  const date = new Date(time)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { dateStyle: 'medium' })
}

function Why({ from, t, openChat }: PageProps & { from: Proof }): ReactNode {
  if (from === undefined) return null
  return (
    <div className="sl-proof">
      {from.because === undefined ? null : <blockquote className="sl-quote">“{from.because}”</blockquote>}
      {from.sessionId === '' ? null : <button type="button" className="sl-link" onClick={() => { openChat(from.sessionId) }}>{t('fromChat')}</button>}
      <span className="sl-dim">{day(from.at)}</span>
    </div>
  )
}

function diffLabels(t: Translate): DiffBlockLabels {
  return {
    copy: t('copy'), copied: t('copied'), codeLabel: t('code'), wrapLabel: t('wrap'), unwrapLabel: t('unwrap'),
    collapse: t('collapse'), collapseAria: t('collapse'),
    expand: count => t('expand', { count }), expandAria: count => t('expand', { count }),
  }
}

function Waiting({ item, act, busy, ...page }: PageProps & { item: WaitingItem; act: Act; busy: boolean }): ReactNode {
  const { t } = page
  const title = { skill: 'newSkill', change: 'changedSkill', note: 'newNote', 'note-removal': 'dropNote' }[item.type] as LearningKey
  const isNote = item.type === 'note' || item.type === 'note-removal'
  return (
    <li className="sl-item">
      <div className="sl-head">
        <Tag tone={item.type === 'note-removal' ? 'warning' : 'info'}>{t(title)}</Tag>
        {item.name === undefined ? null : <span className="sl-name">{item.name}</span>}
        {item.kind === undefined ? null : <span className="sl-dim">{t(item.kind === 'user' ? 'aboutYou' : 'work')}</span>}
      </div>
      {item.description === undefined ? null : <p className="sl-text">{item.description}</p>}
      {item.oldText !== undefined
        ? <div className="sl-diff"><DiffBlock diffs={[{ path: item.name === undefined ? t('notes') : 'SKILL.md', oldText: item.oldText, newText: item.text }]} labels={diffLabels(t)} maxLines={24} /></div>
        : isNote ? <p className="sl-text">{item.text}</p> : <pre className="sl-body">{item.text}</pre>}
      <Why from={item.from} {...page} />
      <div className="sl-head" style={{ marginTop: 10 }}>
        <Button variant="primary" size="sm" disabled={busy} onClick={() => { void act({ action: 'approve', id: item.id }) }}>{t('approve')}</Button>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => { void act({ action: 'reject', id: item.id }) }}>{t('reject')}</Button>
      </div>
    </li>
  )
}

function Skill({ skill, act, busy, ...page }: PageProps & { skill: LibrarySkill; act: Act; busy: boolean }): ReactNode {
  const { t } = page
  const [isOpen, setOpen] = useState(false)
  const [shown, setShown] = useState<number>()
  const uses = skill.usedCount === 0 ? t('unused') : skill.usedCount === 1 ? t('usedOnce') : t('used', { count: skill.usedCount })
  const last = skill.lastUsedAt === undefined ? '' : ` · ${t('lastUsed', { date: day(skill.lastUsedAt) })}`
  const name = skill.name
  return (
    <li className={skill.isArchived ? 'sl-item sl-archived' : 'sl-item'}>
      <div className="sl-head">
        <span className="sl-name">{name}</span>
        {skill.isLocked ? <Tag tone="neutral">{t('locked')}</Tag> : null}
        {skill.isArchived ? <Tag tone="neutral">{t('archived')}</Tag> : null}
        <span className="sl-actions">
          {skill.isArchived
            ? <Button size="sm" variant="outline" disabled={busy} onClick={() => { void act({ action: 'unarchive', name }) }}>{t('unarchive')}</Button>
            : (
              <>
                <Button size="sm" aria-expanded={isOpen} onClick={() => { setOpen(!isOpen) }}>{t(isOpen ? 'close' : 'open')}</Button>
                <Button size="sm" disabled={busy} onClick={() => { void act({ action: 'lock', name, isLocked: !skill.isLocked }) }}>{t(skill.isLocked ? 'unlock' : 'lock')}</Button>
                <Button size="sm" disabled={busy || skill.isLocked} onClick={() => { void act({ action: 'archive', name }) }}>{t('archive')}</Button>
              </>
            )}
        </span>
      </div>
      <p className="sl-text">{skill.description}</p>
      <div className="sl-dim">{uses}{last}</div>
      <Why from={skill.from} {...page} />
      {!isOpen ? null : (
        <>
          <pre className="sl-body">{skill.body}</pre>
          {skill.versions.length < 2 ? null : (
            <>
              <h2>{t('versions')}</h2>
              {skill.versions.slice(1).map(version => (
                <div key={version.version}>
                  <div className="sl-version">
                    <span className="sl-grow">{version.version}. <span className="sl-dim">{day(version.createdAt)}</span></span>
                    <Button size="sm" aria-expanded={shown === version.version} onClick={() => { setShown(shown === version.version ? undefined : version.version) }}>{t(shown === version.version ? 'close' : 'open')}</Button>
                    <Button size="sm" variant="outline" disabled={busy || skill.isLocked} onClick={() => { void act({ action: 'restore', name, version: version.version }) }}>{t('restore')}</Button>
                  </div>
                  {shown === version.version ? <><pre className="sl-body">{version.body}</pre><Why from={version.from} {...page} /></> : null}
                </div>
              ))}
            </>
          )}
        </>
      )}
    </li>
  )
}

export function LearningPage({ t, openChat }: PageProps): ReactNode {
  const [state, setState] = useState<LibraryState>()
  const [isFailed, setFailed] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [removedNote, setRemovedNote] = useState<string>()
  const page = { t, openChat }

  const load = useCallback(async (): Promise<void> => {
    try {
      const response = await fetch(address('api/self-learning/state'), { credentials: 'same-origin' })
      if (!response.ok) throw new Error(String(response.status))
      setState(await response.json() as LibraryState)
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [])

  useEffect(() => {
    void load()
    // Something may be learned while the page is open.
    const refresh = (): void => { if (!document.hidden) void load() }
    const timer = setInterval(refresh, 10_000)
    document.addEventListener('visibilitychange', refresh)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh) }
  }, [load])

  const act = useCallback<Act>(async (request) => {
    setBusy(true)
    setError('')
    let isDone = false
    try {
      const response = await fetch(address('api/self-learning/action'), {
        method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(request),
      })
      isDone = response.ok
      if (!response.ok) setError(((await response.json().catch(() => ({}))) as { error?: string }).error ?? t('failed'))
    } catch {
      setError(t('failed'))
    }
    await load()
    setBusy(false)
    return isDone
  }, [load, t])

  const remove = async (id: string): Promise<void> => {
    if (await act({ action: 'remove-note', id })) setRemovedNote(id)
  }

  const isEmpty = state !== undefined && state.waiting.length === 0 && state.notes.length === 0 && state.skills.length === 0 && removedNote === undefined
  return (
    <div className="sl-page">
      <div className="sl-content">
        <h1>{t('title')}</h1>
        {isFailed
          ? <div className="sl-bar"><span className="sl-error">{t('failed')}</span><Button size="sm" variant="outline" onClick={() => { void load() }}>{t('retry')}</Button></div>
          : state === undefined ? <p className="sl-dim">{t('loading')}</p> : null}
        {state?.enabled === false ? <p className="sl-dim">{t('off')}</p> : null}
        {error === '' ? null : <p className="sl-error" role="alert">{error}</p>}
        {isEmpty ? <p className="sl-dim">{t('empty')}</p> : null}
        {state === undefined || state.waiting.length === 0 ? null : (
          <section>
            <h2>{t('waiting')}</h2>
            <ul className="sl-list">{state.waiting.map(item => <Waiting key={item.id} item={item} act={act} busy={busy} {...page} />)}</ul>
          </section>
        )}
        {state === undefined || (state.notes.length === 0 && removedNote === undefined) ? null : (
          <section>
            <h2>{t('notes')}</h2>
            {removedNote === undefined ? null : (
              <div className="sl-bar" role="status">
                <span>{t('removed')}</span>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => { void act({ action: 'undo-note', id: removedNote }).then(done => { if (done) setRemovedNote(undefined) }) }}>{t('undo')}</Button>
              </div>
            )}
            <ul className="sl-list">
              {state.notes.map(note => (
                <li className="sl-item" key={note.id}>
                  <div className="sl-note">
                    <Tag>{t(note.kind === 'user' ? 'aboutYou' : 'work')}</Tag>
                    <span className="sl-grow">{note.content}</span>
                    <span className="sl-actions"><Button size="sm" disabled={busy} onClick={() => { void remove(note.id) }}>{t('remove')}</Button></span>
                  </div>
                  <Why from={note.from} {...page} />
                </li>
              ))}
            </ul>
          </section>
        )}
        {state === undefined || state.skills.length === 0 ? null : (
          <section>
            <h2>{t('skills')}</h2>
            <ul className="sl-list">{state.skills.map(skill => <Skill key={skill.name} skill={skill} act={act} busy={busy} {...page} />)}</ul>
          </section>
        )}
      </div>
    </div>
  )
}
