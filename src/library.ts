/**
 * What the Learning page shows and does, over this package's own storage. Every input comes from
 * a browser: ids and names are checked before they reach a file path.
 */
import { paragraph, type FileLearningBackend } from './backend.ts'
import { MAX_MEMORY_CHARS } from './config.ts'
import type { LearningNoteRecord, LearningPrincipal, Proof, SkillVersionView } from './contract.ts'

export interface WaitingItem {
  /** `skill:<name>` a new skill, `change:<name>` a changed one, `note:<id>` a note. */
  id: string
  type: 'skill' | 'change' | 'note' | 'note-removal'
  name?: string
  description?: string
  /** The new text: a skill's body or a note. */
  text: string
  /** What it replaces. */
  oldText?: string
  kind?: 'user' | 'work'
  from?: Proof | undefined
}

export interface LibrarySkill {
  name: string
  description: string
  body: string
  usedCount: number
  lastUsedAt?: string | undefined
  isLocked: boolean
  isArchived: boolean
  from?: Proof | undefined
  versions: SkillVersionView[]
}

export interface LibraryState {
  enabled: boolean
  review: boolean | 'skills'
  waiting: WaitingItem[]
  notes: LearningNoteRecord[]
  /** USER.md and MEMORY.md: where each is, and how much of it the active notes fill. */
  files: Record<'user' | 'work', { path: string; used: number; limit: number }>
  skills: LibrarySkill[]
}

export interface Library {
  state(): Promise<LibraryState>
  /** @throws {LibraryError} for a request that is not well formed, or that cannot be done. */
  act(request: unknown): Promise<void>
}

export class LibraryError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'LibraryError'
    this.status = status
  }
}

const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/u
const NOTE_ID = /^note_[0-9a-f]{32}$/u
/** Room for the line breaks of the longest note a limit can allow. */
const MAX_CONTENT = 2 * MAX_MEMORY_CHARS

function skillName(value: unknown): string {
  if (typeof value !== 'string' || value.length > 64 || !NAME.test(value)) throw new LibraryError(400, 'not a skill name')
  return value
}

function noteId(value: unknown): string {
  if (typeof value !== 'string' || !NOTE_ID.test(value)) throw new LibraryError(400, 'not a note id')
  return value
}

function noteContent(value: unknown): string {
  if (typeof value !== 'string' || value.length > MAX_CONTENT) throw new LibraryError(400, 'not a note')
  return value
}

function itemId(value: unknown): { type: 'skill' | 'change' | 'note'; key: string } {
  const [type, key, ...rest] = typeof value === 'string' ? value.split(':') : []
  if (rest.length > 0) throw new LibraryError(400, 'not an id')
  if (type === 'skill' || type === 'change') return { type, key: skillName(key) }
  if (type === 'note') return { type, key: noteId(key) }
  throw new LibraryError(400, 'not an id')
}

export function createLibrary(
  backend: FileLearningBackend,
  principal: LearningPrincipal,
  config: { enabled: boolean; review: boolean | 'skills' },
  isActive: () => boolean = () => true,
): Library {
  const target = { agentId: principal.id, memory: true, autoApprove: false }
  const requireActive = (): void => {
    if (!isActive()) throw new LibraryError(404, 'another program keeps what is learned here')
  }

  return {
    async state() {
      requireActive()
      const notes = await backend.listNotes(principal, undefined)
      const waiting: WaitingItem[] = []
      const skills: LibrarySkill[] = []
      for (const { name, status } of (await backend.list(principal, undefined)).skills) {
        const view = await backend.viewSkill(principal, undefined, name)
        if (view === undefined) continue
        const proof = await backend.proofOfSkill(principal, name)
        if (status === 'pending') {
          waiting.push({ id: `skill:${name}`, type: 'skill', name, description: view.description, text: view.body, from: proof.from })
        } else if (view.pendingPatch !== undefined) {
          waiting.push({ id: `change:${name}`, type: 'change', name, description: view.description, text: view.pendingPatch.body, oldText: view.body, from: proof.pendingFrom })
        }
      }
      for (const row of await backend.listLearned(principal, undefined)) {
        const isArchived = row.lifecycle === 'archived'
        const view = isArchived ? undefined : await backend.viewSkill(principal, undefined, row.name)
        const versions = isArchived ? [] : await backend.listVersions(principal, target, row.name)
        skills.push({
          name: row.name,
          description: row.description,
          body: view?.body ?? '',
          usedCount: row.usedCount,
          lastUsedAt: row.lastUsedAt,
          isLocked: view?.locked === true,
          isArchived,
          from: (await backend.proofOfSkill(principal, row.name)).from,
          versions: versions.reverse(),
        })
      }
      for (const note of notes) {
        if (note.status === 'pending') {
          const old = note.replaces === undefined ? undefined : notes.find(other => other.id === note.replaces)?.content
          waiting.push({ id: `note:${note.id}`, type: 'note', text: note.content, kind: note.kind, from: note.from, ...(old === undefined ? {} : { oldText: old }) })
        }
        if (note.status === 'pending_removal') waiting.push({ id: `note:${note.id}`, type: 'note-removal', text: note.content, kind: note.kind, from: note.from })
      }
      const active = notes.filter(note => note.status === 'active')
      const file = (kind: 'user' | 'work', at: { path: string; limit: number }) => ({
        ...at, used: active.filter(note => note.kind === kind).reduce((total, note) => total + paragraph(note.content).length, 0),
      })
      const where = backend.noteFiles(principal)
      return {
        ...config,
        files: { user: file('user', where.user), work: file('work', where.work) },
        waiting,
        notes: active,
        skills: skills.sort((a, b) => Number(a.isArchived) - Number(b.isArchived) || a.name.localeCompare(b.name)),
      }
    },

    async act(request) {
      requireActive()
      if (request === null || typeof request !== 'object') throw new LibraryError(400, 'not a request')
      const { action, id, name, version, isLocked, kind, content } = request as Record<string, unknown>
      let done: boolean
      try {
        if (action === 'approve' || action === 'reject') {
          const item = itemId(id)
          if (item.type === 'change') {
            done = action === 'approve'
              ? await backend.approvePatch(principal, target, item.key) !== undefined
              : await backend.rejectPatch(principal, target, item.key)
          } else {
            const decide = action === 'approve' ? backend.approvePending : backend.rejectPending
            done = await decide?.call(backend, principal, `${item.type}:${item.key}`) === true
          }
        } else if (action === 'remove-note') {
          done = await backend.removeNote(principal, noteId(id))
        } else if (action === 'undo-note') {
          done = await backend.restoreNote(principal, noteId(id))
        } else if (action === 'add-note') {
          if (kind !== 'user' && kind !== 'work') throw new LibraryError(400, 'kind must be "user" or "work"')
          done = await backend.writeNote(principal, { kind, content: noteContent(content) })
        } else if (action === 'edit-note') {
          done = await backend.writeNote(principal, { id: noteId(id), content: noteContent(content) })
        } else if (action === 'restore') {
          if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) throw new LibraryError(400, 'not a version')
          done = await backend.rollback(principal, target, skillName(name), version) !== undefined
        } else if (action === 'lock') {
          if (typeof isLocked !== 'boolean') throw new LibraryError(400, 'isLocked must be true or false')
          done = await backend.setFlags(principal, target, skillName(name), { locked: isLocked, pinned: isLocked }) !== undefined
        } else if (action === 'archive' || action === 'unarchive') {
          done = await backend.retireSkill(principal, skillName(name), action === 'archive')
        } else {
          throw new LibraryError(400, 'unknown action')
        }
      } catch (error) {
        if (error instanceof LibraryError) throw error
        // A locked skill says so.
        throw new LibraryError(409, error instanceof Error ? error.message.replace(/^self-learning: /u, '') : String(error))
      }
      if (!done) throw new LibraryError(404, 'it is not there any more')
    },
  }
}
