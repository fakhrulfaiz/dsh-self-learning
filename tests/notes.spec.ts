/**
 * USER.md and MEMORY.md are the notes: a person may edit them by hand or on the Learning page, and
 * neither is lost when the agent saves something.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  createFileLearningBackend, createLibrary, openLearningStore, SECRET_REFUSED,
  type AgentLearningTarget, type LearningPrincipal, type MemoryProposal,
} from '../src/index.ts'
import { routes } from '../src/web.ts'

const ME: LearningPrincipal = { kind: 'profile', id: 'local' }
const TARGET: AgentLearningTarget = { agentId: 'local', memory: true, autoApprove: true }
const note = (content: string, kind: 'user' | 'work' = 'user'): MemoryProposal => ({
  kind, content, provenance: { sessionId: 'sess_1', model: 'm', at: new Date().toISOString(), trigger: 'user', because: content },
})

let root: string
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'self-learning-notes-')) })
afterEach(() => { rmSync(root, { recursive: true, force: true }) })

async function setup(limits?: { user: number; work: number }) {
  const backend = createFileLearningBackend({
    store: openLearningStore(join(root, 'memory')), skillsDir: join(root, 'skills'), review: 'skills', ...(limits === undefined ? {} : { limits }),
  })
  const library = createLibrary(backend, ME, { enabled: true, review: 'skills' })
  const { files } = await library.state()
  const write = (kind: 'user' | 'work', text: string): void => {
    mkdirSync(dirname(files[kind].path), { recursive: true })
    writeFileSync(files[kind].path, text)
  }
  const read = (kind: 'user' | 'work'): string => readFileSync(files[kind].path, 'utf8')
  const notes = async () => (await library.state()).notes
  return { backend, library, write, read, notes }
}

describe('the files are the notes', () => {
  it('shows a hand-written block with an id that stays, and no proof', async () => {
    const { write, notes } = await setup()
    write('user', '- likes tea\r\n- not coffee\r\n\r\n\r\nLives in Penang.\r\n\r\nLives in Penang.\r\n')
    const first = await notes()
    expect(first.map(row => [row.kind, row.content])).toEqual([['user', '- likes tea\n- not coffee'], ['user', 'Lives in Penang.'], ['user', 'Lives in Penang.']])
    expect(first.every(row => row.from === undefined && /^note_[0-9a-f]{32}$/u.test(row.id))).toBe(true)
    expect(new Set(first.map(row => row.id)).size).toBe(3)
    expect((await notes()).map(row => row.id)).toEqual(first.map(row => row.id))
  })

  it('keeps a hand edit, its order and line breaks, when the agent saves another note', async () => {
    const { backend, write, read, notes } = await setup()
    await backend.stageNote(ME, note('Likes short answers.'), TARGET)
    write('user', `Steps:\n  - test\n  - tag\n\n${read('user')}`)
    await backend.stageNote(ME, note('Works at night.'), TARGET)
    expect(read('user')).toBe('Steps:\n  - test\n  - tag\n\nLikes short answers.\n\nWorks at night.\n')
    expect((await notes()).map(row => row.from?.because)).toEqual([undefined, 'Likes short answers.', 'Works at night.'])
  })

  it('drops a note whose block was deleted or changed, and keeps what waits', async () => {
    const store = openLearningStore(join(root, 'memory'))
    const held = createFileLearningBackend({ store, skillsDir: join(root, 'skills'), review: true })
    const { backend, write, notes } = await setup()
    await backend.stageNote(ME, note('Likes short answers.'), TARGET)
    await backend.stageNote(ME, note('Works at night.'), TARGET)
    await held.stageNote(ME, note('Has a cat.'), TARGET)
    write('user', 'Works at night.\n')
    expect((await notes()).map(row => row.content)).toEqual(['Works at night.'])
    expect((await backend.listNotes(ME, undefined)).map(row => [row.content, row.status])).toEqual([['Works at night.', 'active'], ['Has a cat.', 'pending']])
    // An old note that was changed by hand is a new one; the old words written again get their own id.
    write('user', 'Works at night.\n\nHas a dog.\n')
    expect(new Set((await notes()).map(row => row.id)).size).toBe(2)
  })

  it('does not take a file it cannot read for an empty one', async () => {
    const { backend, library } = await setup()
    mkdirSync((await library.state()).files.user.path, { recursive: true })
    await expect(backend.stageNote(ME, note('Likes tea.', 'work'), TARGET)).rejects.toThrow()
  })
})

describe('the owner writes on the page', () => {
  it('adds at the end, and edits in place without the old proof', async () => {
    const { backend, library, read, notes } = await setup()
    await backend.stageNote(ME, note('Likes short answers.'), TARGET)
    await library.act({ action: 'add-note', kind: 'user', content: 'Speaks Malay.\r\n\r\nAnd English. ' })
    const [first] = await notes()
    await library.act({ action: 'edit-note', id: first!.id, content: 'Likes very short answers.' })
    expect(read('user')).toBe('Likes very short answers.\n\nSpeaks Malay.\nAnd English.\n')
    const [edited] = await notes()
    expect([edited!.id, edited!.from]).toEqual([first!.id, undefined])
  })

  it('counts the other notes only, and refuses an empty note, a key and an unknown id', async () => {
    const { library, notes } = await setup({ user: 20, work: 2_200 })
    await library.act({ action: 'add-note', kind: 'user', content: 'x'.repeat(15) })
    await expect(library.act({ action: 'add-note', kind: 'user', content: 'y'.repeat(6) })).rejects.toMatchObject({ status: 409, message: expect.stringContaining('21/20') })
    const [row] = await notes()
    await library.act({ action: 'edit-note', id: row!.id, content: 'z'.repeat(20) })
    await expect(library.act({ action: 'edit-note', id: row!.id, content: 'z'.repeat(21) })).rejects.toMatchObject({ status: 409 })
    await expect(library.act({ action: 'edit-note', id: row!.id, content: ' \n ' })).rejects.toMatchObject({ status: 409 })
    await expect(library.act({ action: 'add-note', kind: 'work', content: 'password: hunter2xyz' })).rejects.toMatchObject({ status: 409, message: SECRET_REFUSED })
    await expect(library.act({ action: 'edit-note', id: `note_${'0'.repeat(32)}`, content: 'a' })).rejects.toMatchObject({ status: 404 })
    expect((await notes()).map(note => note.content)).toEqual(['z'.repeat(20)])
  })

  it('lets a note get shorter in a file that a hand edit made too long, but not longer', async () => {
    const { backend, library, write, notes } = await setup({ user: 20, work: 20 })
    write('user', `${'a'.repeat(30)}\n\n${'b'.repeat(15)}\n`)
    const [long, other] = await notes()
    await expect(library.act({ action: 'edit-note', id: other!.id, content: 'b'.repeat(16) })).rejects.toMatchObject({ status: 409 })
    await library.act({ action: 'edit-note', id: long!.id, content: 'a'.repeat(18) })
    expect(await backend.stageNote(ME, { ...note('b'.repeat(10)), action: 'replace', id: other!.id }, TARGET)).toMatchObject({ ok: true })
    expect((await notes()).map(row => row.content.length)).toEqual([18, 10])
  })

  it('takes a "no" back when the owner writes the refused lesson', async () => {
    const { backend, library, notes } = await setup()
    await backend.stageNote(ME, note('Likes tea.'), TARGET)
    await library.act({ action: 'remove-note', id: (await notes())[0]!.id })
    await library.act({ action: 'add-note', kind: 'user', content: 'likes TEA' })
    expect(await backend.refusedLines(ME)).toEqual([])
  })

  it('holds the agent to the configured limit, on add and on replace', async () => {
    const { backend, notes } = await setup({ user: 30, work: 30 })
    await backend.stageNote(ME, note('a'.repeat(20)), TARGET)
    await backend.stageNote(ME, note('b'.repeat(10)), TARGET)
    expect(await backend.stageNote(ME, note('c'), TARGET)).toMatchObject({ ok: false, message: expect.stringContaining('30/30') })
    const [, second] = await notes()
    const replace = (content: string) => backend.stageNote(ME, { ...note(content), action: 'replace', id: second!.id }, TARGET)
    expect(await replace('d'.repeat(11))).toMatchObject({ ok: false })
    expect(await replace('e'.repeat(10))).toMatchObject({ ok: true })
  })

  it('says where each file is and how full it is', async () => {
    const { library } = await setup({ user: 100, work: 200 })
    await library.act({ action: 'add-note', kind: 'work', content: 'one\ntwo' })
    const { files } = await library.state()
    expect(files).toMatchObject({ user: { used: 0, limit: 100 }, work: { used: 7, limit: 200 } })
    expect(files.work.path).toMatch(/^\/.*MEMORY\.md$/u)
  })

  it('answers 400 to a note request that is not well formed', async () => {
    const { library } = await setup()
    const post = routes(library)[1]!
    const status = async (body: unknown): Promise<number> => (await post.fetch(new Request('http://x/', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    }))).status
    for (const body of [
      { action: 'add-note', kind: 'other', content: 'a' },
      { action: 'add-note', kind: 'user', content: 5 },
      { action: 'add-note', kind: 'user', content: 'a'.repeat(20_000) },
      { action: 'edit-note', id: '../USER.md', content: 'a' },
      { action: 'edit-note', id: `note_${'0'.repeat(32)}` },
    ]) expect(await status(body), JSON.stringify(body).slice(0, 80)).toBe(400)
    // A long note reaches the limit check, not the size check of the route.
    expect(await status({ action: 'add-note', kind: 'work', content: '字'.repeat(8_000) })).toBe(409)
  })
})
