/** The Learning page: what waits for a yes, the two note files and the skills, each with its proof. */
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import {
  Button, DiffBlock, IconEditOutlineRegular, IconPlusOutlineRegular, IconTrashOutlineRegular, Tag, Tooltip, type DiffBlockLabels,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { LibrarySkill, LibraryState, WaitingItem } from '../library.ts'
import type { LearningKey } from './locales.ts'

export type Translate = (key: LearningKey, values?: Record<string, string | number>) => string

export interface PageProps {
  t: Translate
  openChat(sessionId: string): void
}

type Act = (request: Record<string, unknown>) => Promise<boolean>
/** Like `Act`, but says why it did not work instead of showing that at the top of the page. */
type Send = (request: Record<string, unknown>) => Promise<string | undefined>
type Proof = WaitingItem['from']
type Kind = 'user' | 'work'
type Note = LibraryState['notes'][number]

const FILES = { user: 'USER.md', work: 'MEMORY.md' } as const
/** From here on the bar warns. */
const ALMOST_FULL = 0.8

/** A note as the limit counts it; the same as `paragraph` in the backend. */
const counted = (content: string): number => content.replace(/\s*\n\s*/gu, ' ').trim().length

const number = (value: number): string => value.toLocaleString('en-US')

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
        {item.kind === undefined ? null : <span className="sl-dim">{FILES[item.kind]}</span>}
      </div>
      {item.description === undefined ? null : <p className="sl-text">{item.description}</p>}
      {item.oldText !== undefined
        ? <div className="sl-diff"><DiffBlock diffs={[{ path: item.kind === undefined ? 'SKILL.md' : FILES[item.kind], oldText: item.oldText, newText: item.text }]} labels={diffLabels(t)} maxLines={24} /></div>
        : isNote ? <p className="sl-text sl-lines">{item.text}</p> : <pre className="sl-body">{item.text}</pre>}
      <Why from={item.from} {...page} />
      <div className="sl-head" style={{ marginTop: 10 }}>
        <Button variant="primary" size="sm" disabled={busy} onClick={() => { void act({ action: 'approve', id: item.id }) }}>{t('approve')}</Button>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => { void act({ action: 'reject', id: item.id }) }}>{t('reject')}</Button>
      </div>
    </li>
  )
}

function IconButton({ label, icon, busy, onClick }: { label: string; icon: ReactNode; busy: boolean; onClick(): void }): ReactNode {
  return (
    <Tooltip label={label} side="top" portal>
      <Button size="sm" className="sl-icon" aria-label={label} disabled={busy} icon={icon} onClick={onClick} />
    </Tooltip>
  )
}

interface EditorProps {
  t: Translate
  label: string
  text: string
  /** What the file holds beside the note being written. */
  otherUsed: number
  limit: number
  /** Of the note as it is saved now; 0 for a new one. */
  oldLength: number
  error: string
  isSaving: boolean
  onChange(text: string): void
  onSave(): void
  onCancel(): void
}

function Editor({ t, label, text, oldLength, otherUsed, limit, error, isSaving, onChange, onSave, onCancel }: EditorProps): ReactNode {
  const total = otherUsed + counted(text)
  const isOver = total > limit
  // A file that a hand edit made too long: shorter is always allowed.
  const canSave = counted(text) > 0 && (!isOver || counted(text) < oldLength) && !isSaving
  return (
    <div className="sl-editor">
      <textarea
        className="sl-input" aria-label={label} value={text} rows={3} autoFocus
        onFocus={event => { const end = event.target.value.length; event.target.setSelectionRange(end, end) }}
        onChange={event => { onChange(event.target.value) }}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing) return
          if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onCancel() }
          if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); if (canSave) onSave() }
        }}
      />
      {error === '' ? null : <p className="sl-error" role="alert">{error}</p>}
      <div className="sl-head">
        <span className={isOver ? 'sl-error sl-count' : 'sl-dim sl-count'}>
          {t('count', { used: number(total), limit: number(limit) })}{isOver ? ` · ${t('over')}` : ''}
        </span>
        <span className="sl-actions">
          <Button size="sm" variant="outline" onClick={onCancel}>{t('cancel')}</Button>
          <Button size="sm" variant="primary" disabled={!canSave} onClick={onSave}>{t('save')}</Button>
        </span>
      </div>
    </div>
  )
}

interface FileCardProps extends PageProps {
  kind: Kind
  file: LibraryState['files'][Kind]
  notes: Note[]
  /** The note just removed from this file, while it can be brought back. */
  removed: string | undefined
  onRemoved(id: string | undefined): void
  act: Act
  send: Send
  busy: boolean
}

/** One of USER.md and MEMORY.md: how full it is, and its notes. */
function FileCard({ kind, file, notes, removed, onRemoved, act, send, busy, ...page }: FileCardProps): ReactNode {
  const { t } = page
  const name = FILES[kind]
  /** The one note being written: `id` of the note it changes, none for a new one. */
  const [draft, setDraft] = useState<{ id?: string; text: string }>()
  const [error, setError] = useState('')
  const [isSaving, setSaving] = useState(false)

  const { used, limit } = file
  const ratio = used / limit
  const state = used > limit ? 'over' : used === limit ? 'full' : ratio >= ALMOST_FULL ? 'almost' : undefined
  const words = t('characters', { used: number(used), limit: number(limit) })
  const edited = notes.find(note => note.id === draft?.id)
  // The file changed on disk under an open editor: keep what was typed.
  const isGone = draft?.id !== undefined && edited === undefined

  const open = (next: { id?: string; text: string } | undefined): void => { setDraft(next); setError('') }
  const save = async (): Promise<void> => {
    if (draft === undefined) return
    setSaving(true)
    const refusal = await send(draft.id === undefined
      ? { action: 'add-note', kind, content: draft.text }
      : { action: 'edit-note', id: draft.id, content: draft.text })
    setSaving(false)
    if (refusal === undefined) open(undefined)
    else setError(refusal)
  }
  const editor = draft === undefined ? null : (
    <Editor
      t={t} label={t(draft.id === undefined ? 'newNoteIn' : 'noteIn', { file: name })} text={draft.text}
      oldLength={edited === undefined ? 0 : counted(edited.content)} otherUsed={used - (edited === undefined ? 0 : counted(edited.content))} limit={limit} error={error} isSaving={isSaving}
      onChange={text => { setDraft({ ...draft, text }); setError('') }}
      onSave={() => { void save() }} onCancel={() => { open(undefined) }}
    />
  )

  return (
    <section className="sl-item sl-card" aria-label={name}>
      <div className="sl-head">
        <h2 className="sl-file" title={file.path}>{name}</h2>
        <span className="sl-dim sl-right">{notes.length === 1 ? t('noteOne') : t('noteCount', { count: notes.length })}</span>
      </div>
      <div className="sl-dim">{t(kind === 'user' ? 'aboutYou' : 'work')}</div>
      <div className="sl-meter-row">
        <div
          className="sl-meter" role="meter" aria-label={t('space', { file: name })}
          aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(used, limit)} aria-valuetext={words}
        >
          <div className="sl-fill" data-level={ratio >= 1 ? 'full' : ratio >= ALMOST_FULL ? 'almost' : 'normal'} style={{ width: `${Math.min(100, ratio * 100)}%` }} />
        </div>
        <span className="sl-dim sl-percent">{Math.floor(ratio * 100)}%</span>
      </div>
      <div className="sl-usage">{words}{state === undefined ? null : <> · <strong>{t(state)}</strong></>}</div>
      {removed === undefined ? null : (
        <div className="sl-undo" role="status">
          <span>{t('removed')}</span>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => { void act({ action: 'undo-note', id: removed }).then(done => { if (done) onRemoved(undefined) }) }}>{t('undo')}</Button>
        </div>
      )}
      {notes.length === 0 ? null : (
        <ul className="sl-notes">
          {notes.map(note => (
            <li key={note.id}>
              {draft?.id === note.id ? editor : (
                <>
                  <div className="sl-note">
                    <span className="sl-grow sl-lines">{note.content}</span>
                    <span className="sl-icons">
                      <IconButton label={t('edit')} icon={<IconEditOutlineRegular size={16} />} busy={busy || draft !== undefined} onClick={() => { open({ id: note.id, text: note.content }) }} />
                      <IconButton label={t('remove')} icon={<IconTrashOutlineRegular size={16} />} busy={busy || draft !== undefined} onClick={() => { void act({ action: 'remove-note', id: note.id }).then(done => { if (done) onRemoved(note.id) }) }} />
                    </span>
                  </div>
                  <Why from={note.from} {...page} />
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="sl-add">
        {draft !== undefined && (draft.id === undefined || isGone) ? editor : (
          <Button size="sm" className="sl-add-button" disabled={draft !== undefined} icon={<IconPlusOutlineRegular size={16} />} onClick={() => { open({ text: '' }) }}>{t('add')}</Button>
        )}
      </div>
    </section>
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
  const [removed, setRemoved] = useState<Partial<Record<Kind, string>>>({})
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

  const send = useCallback<Send>(async (request) => {
    setBusy(true)
    setError('')
    let refusal: string | undefined
    try {
      const response = await fetch(address('api/self-learning/action'), {
        method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(request),
      })
      if (!response.ok) refusal = ((await response.json().catch(() => ({}))) as { error?: string }).error ?? t('failed')
    } catch {
      refusal = t('failed')
    }
    await load()
    setBusy(false)
    return refusal
  }, [load, t])

  const act = useCallback<Act>(async (request) => {
    const refusal = await send(request)
    setError(refusal ?? '')
    return refusal === undefined
  }, [send])

  return (
    <div className="sl-page">
      <div className="sl-content">
        <h1>{t('title')}</h1>
        {isFailed
          ? <div className="sl-bar"><span className="sl-error">{t('failed')}</span><Button size="sm" variant="outline" onClick={() => { void load() }}>{t('retry')}</Button></div>
          : state === undefined ? <p className="sl-dim">{t('loading')}</p> : null}
        {state?.enabled === false ? <p className="sl-dim">{t('off')}</p> : null}
        {error === '' ? null : <p className="sl-error" role="alert">{error}</p>}
        {state === undefined || state.waiting.length === 0 ? null : (
          <section>
            <h2>{t('waiting')}</h2>
            <ul className="sl-list">{state.waiting.map(item => <Waiting key={item.id} item={item} act={act} busy={busy} {...page} />)}</ul>
          </section>
        )}
        {state === undefined || !state.enabled ? null : (
          <div className="sl-files">
            {(['user', 'work'] as const).map(kind => (
              <FileCard
                key={kind} kind={kind} file={state.files[kind]} notes={state.notes.filter(note => note.kind === kind)}
                removed={removed[kind]} onRemoved={id => { setRemoved(before => ({ ...before, [kind]: id })) }}
                act={act} send={send} busy={busy} {...page}
              />
            ))}
          </div>
        )}
        {state === undefined || state.skills.length === 0 ? null : (
          <section>
            <h2>{t('skills')} <span className="sl-dim">{state.skills.length}</span></h2>
            <ul className="sl-list">{state.skills.map(skill => <Skill key={skill.name} skill={skill} act={act} busy={busy} {...page} />)}</ul>
          </section>
        )}
      </div>
    </div>
  )
}
