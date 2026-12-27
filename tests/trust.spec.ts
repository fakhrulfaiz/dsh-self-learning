/**
 * What a person relies on: a lesson keeps a quote that is really in the chat, a "no" stays a
 * "no", the reviewer reads the newest skill, and only the owner can change what was learned.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import * as connection from '@deepseek-ai/dsh-client-connection'
import {
  createFileLearningBackend, createLibrary, filesystemReviewRead, openLearningStore, resolveConfig, reviewAgent, verifiedQuote,
  type AgentLearningTarget, type LearningPrincipal, type MemoryProposal, type SkillProposal, type TurnCompleteInput,
} from '../src/index.ts'
import * as web from '../src/web.ts'

const ME: LearningPrincipal = { kind: 'profile', id: 'local' }
const TARGET: AgentLearningTarget = { agentId: 'local', memory: true, autoApprove: true }
const provenance = (because?: string): SkillProposal['provenance'] => ({ sessionId: 'sess_1', model: 'm', at: new Date().toISOString(), trigger: 'user', ...(because === undefined ? {} : { because }) })
const skill = (name: string, body: string): SkillProposal => ({ name, description: 'When releasing.', body, provenance: provenance('always tag the release') })
const note = (content: string): MemoryProposal => ({ kind: 'user', content, provenance: provenance() })

let root: string
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'self-learning-trust-')) })
afterEach(() => { rmSync(root, { recursive: true, force: true }) })

function setup() {
  const store = openLearningStore(join(root, 'memory'))
  const backend = createFileLearningBackend({ store, skillsDir: join(root, 'skills'), review: 'skills' })
  return { store, backend, library: createLibrary(backend, ME, { enabled: true, review: 'skills' }) }
}

describe('what waits, and what a "no" means', () => {
  it('saves a note at once and keeps a new skill, and its change, waiting', async () => {
    const { backend, library } = setup()
    await backend.stageNote(ME, note('Likes short answers.'), TARGET)
    await backend.stage(ME, skill('release', '# Release\n1. Tag.'), TARGET)
    let state = await library.state()
    expect(state.notes.map(row => row.content)).toEqual(['Likes short answers.'])
    expect(state.waiting.map(item => [item.id, item.from?.because])).toEqual([['skill:release', 'always tag the release']])
    expect(state.skills).toEqual([])

    await library.act({ action: 'approve', id: 'skill:release' })
    await backend.stage(ME, { ...skill('release', '# Release\n1. Test.\n2. Tag.'), patch: { name: 'release', reason: 'test first' } }, TARGET)
    state = await library.state()
    expect(state.skills[0]?.body).toContain('1. Tag.')
    expect(state.waiting).toMatchObject([{ id: 'change:release', oldText: '# Release\n1. Tag.', text: '# Release\n1. Test.\n2. Tag.' }])
    await library.act({ action: 'approve', id: 'change:release' })
    await library.act({ action: 'restore', name: 'release', version: 1 })
    expect((await library.state()).skills[0]?.body).toBe('# Release\n1. Tag.')
    // Locked: nothing moves it, the clean-up included.
    await library.act({ action: 'lock', name: 'release', isLocked: true })
    await expect(library.act({ action: 'archive', name: 'release' })).rejects.toThrow()
    expect(await backend.setLifecycle(ME, TARGET, 'release', 'archived', new Date())).toBeFalsy()
  })

  it('refuses what was rejected or removed, and Undo takes the "no" back', async () => {
    const { backend, library } = setup()
    await backend.stage(ME, skill('release', '# Release\n1. Tag.'), TARGET)
    await library.act({ action: 'reject', id: 'skill:release' })
    await expect(backend.stage(ME, skill('release', '# Other\n1. Else.'), TARGET)).rejects.toThrow(/rejected/)
    await expect(backend.stage(ME, skill('other-name', '# release\n\n1.  tag'), TARGET)).rejects.toThrow(/rejected/)

    await backend.stageNote(ME, note('Likes short answers.'), TARGET)
    const [row] = (await library.state()).notes
    await library.act({ action: 'remove-note', id: row!.id })
    expect(await backend.stageNote(ME, note('likes SHORT answers'), TARGET)).toMatchObject({ ok: false })
    expect(await backend.refusedLines(ME)).toEqual(['skill: release', 'note: Likes short answers.'])
    await library.act({ action: 'undo-note', id: row!.id })
    expect((await library.state()).notes.map(note => note.content)).toEqual(['Likes short answers.'])
    expect(await backend.refusedLines(ME)).toEqual(['skill: release'])
  })
})

describe('the review', () => {
  const transcript: TurnCompleteInput['transcript'] = [{ role: 'user', text: 'No, from now on\nalways run the tests before you tag. password: hunter2xyz' }]

  it('keeps a quote only when the chat really says it, and never a key with it', () => {
    expect(verifiedQuote('from now on always   run the tests', transcript)).toBe('from now on always run the tests')
    expect(verifiedQuote('the user wants tests first', transcript)).toBeUndefined()
    expect(verifiedQuote('password: hunter2xyz', transcript)).toBeUndefined()
    expect(verifiedQuote(undefined, transcript)).toBeUndefined()
  })

  it('puts the quote on the proposal and tells the reviewer what was refused', async () => {
    const asked: string[] = []
    const answers = [
      { type: 'block-end', block: { type: 'tool-call', id: 'c1', name: 'propose_skill', arguments: JSON.stringify({ name: 'tag-release', description: 'Before tagging.', body: '# Tag\n1. Run the tests.\n2. Tag.', because: 'always run the tests before you tag' }) } },
      { type: 'text-delta', text: '{"kind":"none","reason":"done"}' },
    ]
    const llm = async function* (options: { messages: unknown }) {
      asked.push(JSON.stringify(options.messages))
      yield answers[asked.length - 1]
    }
    const input: TurnCompleteInput = { principal: ME, sessionId: 'sess_1', finalText: 'ok', transcript, userTurn: 1, toolIterations: 0, loadedSkillNames: [], model: 'p/m', trigger: 'user' }
    const read = { ...filesystemReviewRead(openLearningStore(root)), refused: async () => ['skill: release'] }
    const result = await reviewAgent(llm, input, resolveConfig({}), read)
    expect(asked[0]).toContain('skill: release')
    expect(result?.proposals).toMatchObject([{ kind: 'skill', skill: { provenance: { because: 'always run the tests before you tag' } } }])
  })

  it('reads the newest body of a skill, not the first one', async () => {
    const store = openLearningStore(root)
    await store.insertProposal(ME, skill('release', 'old body'))
    await new Promise(resolve => setTimeout(resolve, 5))
    await store.insertProposal(ME, skill('release', 'new body'))
    const read = filesystemReviewRead(store)
    expect((await read.viewSkill(ME, undefined, 'release'))?.body).toBe('new body')
    expect((await read.list(ME, undefined)).skills).toHaveLength(1)
  })
})

describe('the page routes', () => {
  async function server() {
    const { library } = setup()
    const ctx = new Context()
    ctx.provide('selfLearning', { library })
    await ctx.plugin(connection, {} as never)
    await ctx.plugin(web)
    await new Promise(resolve => setTimeout(resolve, 20))
    const handler = (ctx as unknown as { connection: { createSharedFetchHandler(path: '/api'): { fetch(request: Request, peer: unknown): Promise<Response> } } }).connection.createSharedFetchHandler('/api')
    return (path: string, kind: string, body?: unknown, type = 'application/json') => handler.fetch(
      new Request(`http://127.0.0.1${path}`, body === undefined ? {} : { method: 'POST', headers: { 'content-type': type }, body: JSON.stringify(body) }),
      { principal: { kind } },
    )
  }

  it('answer the owner and nobody else', async () => {
    const call = await server()
    expect((await call(web.STATE_PATH, 'owner')).status).toBe(200)
    expect((await call(web.STATE_PATH, 'guest')).status).toBe(403)
    expect((await call(web.ACTION_PATH, 'guest', { action: 'archive', name: 'release' })).status).toBe(403)
  })

  it('refuse a name that is not a name, and a form post', async () => {
    const call = await server()
    for (const body of [
      { action: 'archive', name: '../../etc' },
      { action: 'restore', name: 'a/b', version: 1 },
      { action: 'approve', id: 'skill:..' },
      { action: 'remove-note', id: '../refused' },
      { action: 'nothing' },
    ]) expect((await call(web.ACTION_PATH, 'owner', body)).status, JSON.stringify(body)).toBe(400)
    expect((await call(web.ACTION_PATH, 'owner', { action: 'lock', name: 'x', isLocked: true }, 'text/plain')).status).toBe(415)
  })
})
