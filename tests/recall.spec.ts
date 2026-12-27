/** `session_search` in a plain profile: DSH's search finds, and the running chat stays out. */
import { describe, expect, it } from 'vitest'
import { createDshSessionSource, runSessionSearch, searchEnabled, type RecallScope } from '../src/index.ts'

const events = ['Set up the release pipeline', 'Create a workflow file first.', 'Then add the deploy job'].map((text, i) =>
  ({ seq: i + 1, data: { message: { role: i === 1 ? 'assistant' : 'user', content: [{ type: 'text', text }] } } }))
const match = { seq: 2, snippet: 'workflow file', time: 1_700_000_000_000 }
const ctx = {
  sessionSearch: {
    search: async () => ({ items: [{ sessionId: 'old_1', title: 'Pipeline setup', match }, { sessionId: 'current', title: 'This chat', match }] }),
    searchSession: async () => ({ items: [match] }),
  },
  sessionQuery: { readSurface: async () => ({ session: { title: 'Pipeline setup' }, events }) },
}

describe('session_search over the harness', () => {
  const scope: RecallScope = { principal: { kind: 'profile', id: 'local' }, agent: undefined, excludeSessionId: 'current' }

  it('finds, searches within and reads, leaving out the running chat', async () => {
    const source = createDshSessionSource(ctx)
    const found = await runSessionSearch(source, scope, { query: 'workflow' }) as { results: Array<{ session_id: string; messages: unknown[] }> }
    expect(found.results.map(hit => hit.session_id)).toEqual(['old_1'])
    expect(found.results[0]!.messages).toHaveLength(3)
    expect(await runSessionSearch(source, scope, { query: 'workflow', session_id: 'old_1' })).toMatchObject({ mode: 'within' })
    expect(await runSessionSearch(source, scope, { session_id: 'old_1', read: 'head' })).toMatchObject({ total_messages: 3 })
    expect(await runSessionSearch(source, scope, { session_id: 'current', read: 'head' })).toMatchObject({ ok: false })
  })

  it('is off where the harness has no search', () => {
    expect(searchEnabled({})).toBe(false)
    expect(searchEnabled({ sessionSearch: { ...ctx.sessionSearch, capabilities: () => ({ enabled: false }) } })).toBe(false)
    expect(searchEnabled(ctx)).toBe(true)
  })
})
