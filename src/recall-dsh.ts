/**
 * `SessionSearchSource` for a plain DSH profile: DSH's own full-text session search
 * (`ctx.sessionSearch`) finds, and `ctx.sessionQuery`, where the profile has it, reads the
 * messages around a match. One plugin tool keeps the same modes and caps as a host's backend.
 * Both services are duck-typed so the plugin imports no DSH session package.
 */

import type { RecallMessage, RecallScope, SessionSearchSource } from './recall.ts'

interface SearchMatch {
  seq: number | null
  snippet: string
  time: number
}

interface SessionSearchLike {
  capabilities?: () => { enabled?: boolean }
  search(query: { query: string; limit?: number; excludeSessionIds?: readonly string[] }): Promise<{ items: readonly {
    sessionId: unknown
    title?: unknown
    match: SearchMatch
  }[] }>
  searchSession(query: { sessionId: string; query: string; limit?: number }): Promise<{ items: readonly SearchMatch[] }>
}

interface SessionQueryLike {
  readSurface(sessionId: string): Promise<{ session?: { title?: unknown }; events: readonly unknown[] }>
}

interface SurfaceMessage {
  index: number
  seq: number | undefined
  role: string
  text: string
}

/** A service of the context, or nothing: never an error, whether or not the profile has it. */
export function lookup(ctx: unknown, name: string): unknown {
  try {
    const host = ctx as { get?: (name: string, strict?: boolean) => unknown } & Record<string, unknown>
    return (typeof host.get === 'function' ? host.get(name, false) : undefined) ?? host[name] ?? undefined
  } catch {
    return undefined
  }
}

function search(ctx: unknown): SessionSearchLike | undefined {
  const service = lookup(ctx, 'sessionSearch') as SessionSearchLike | undefined
  return typeof service?.search === 'function' && service.capabilities?.().enabled !== false ? service : undefined
}

/** Whether this profile can search past chats. */
export function searchEnabled(ctx: unknown): boolean {
  return search(ctx) !== undefined
}

function blocksText(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .map(block => (block !== null && typeof block === 'object' && (block as { type?: unknown }).type === 'text' ? String((block as { text?: unknown }).text ?? '') : ''))
    .filter(text => text !== '')
    .join('\n')
}

/** User and assistant text from a surface; other events are skipped. */
function surfaceMessages(events: readonly unknown[]): SurfaceMessage[] {
  const found: SurfaceMessage[] = []
  events.forEach((event, index) => {
    const data = (event as { data?: { message?: unknown } } | null)?.data
    const message = (data?.message ?? (event as { message?: unknown } | null)?.message) as { role?: unknown; content?: unknown } | undefined
    const role = message?.role
    if (role !== 'user' && role !== 'assistant') return
    const text = blocksText(message?.content).trim()
    if (text === '') return
    const seq = (event as { seq?: unknown } | null)?.seq
    found.push({ index, seq: typeof seq === 'number' ? seq : undefined, role, text })
  })
  return found
}

const titleOf = (value: unknown, fallback: string): string => (typeof value === 'string' && value.trim() !== '' ? value.trim() : fallback)

export function createDshSessionSource(ctx: unknown): SessionSearchSource {
  const service = (): SessionSearchLike => {
    const found = search(ctx)
    if (found === undefined) throw new Error('session search is unavailable in this profile')
    return found
  }
  const read = async (sessionId: string): Promise<{ title: unknown; messages: SurfaceMessage[] } | undefined> => {
    const query = lookup(ctx, 'sessionQuery') as SessionQueryLike | undefined
    if (typeof query?.readSurface !== 'function') return undefined
    try {
      const surface = await query.readSurface(sessionId)
      return { title: surface.session?.title, messages: surfaceMessages(surface.events) }
    } catch {
      return undefined
    }
  }
  const toMessage = (message: SurfaceMessage): RecallMessage => ({ ref: message.index, role: message.role, text: message.text })
  const snippet = (match: SearchMatch): RecallMessage => ({ ref: match.seq ?? 0, role: 'match', text: match.snippet })

  return {
    async discover(scope: RecallScope, text, limit) {
      const excluded = scope.excludeSessionId === undefined || scope.excludeSessionId === '' ? {} : { excludeSessionIds: [scope.excludeSessionId] }
      const page = await service().search({ query: text, limit: limit + 1, ...excluded })
      const hits = []
      for (const item of page.items) {
        const sessionId = String(item.sessionId ?? '')
        if (sessionId === '' || sessionId === scope.excludeSessionId) continue
        let messages: RecallMessage[] = [snippet(item.match)]
        const chat = await read(sessionId)
        const at = chat?.messages.findIndex(message => message.seq === item.match.seq) ?? -1
        if (chat !== undefined && at >= 0) messages = chat.messages.slice(Math.max(0, at - 1), at + 2).map(toMessage)
        hits.push({ sessionId, title: titleOf(item.title, sessionId), at: new Date(item.match.time).toISOString(), messages })
        if (hits.length >= limit) break
      }
      return hits
    },
    async within(scope, sessionId, text, limit) {
      if (sessionId === scope.excludeSessionId) return undefined
      try {
        return (await service().searchSession({ sessionId, query: text, limit })).items.map(snippet)
      } catch {
        return undefined
      }
    },
    async around(scope, sessionId, ref, radius) {
      if (sessionId === scope.excludeSessionId) return undefined
      const chat = await read(sessionId)
      if (chat === undefined) return undefined
      // `ref` is a position in the chat, or the event number of a match found by the search.
      const bySeq = chat.messages.findIndex(message => message.seq === ref)
      const at = bySeq >= 0 ? bySeq : chat.messages.findIndex(message => message.index >= ref)
      if (at < 0) return []
      return chat.messages.slice(Math.max(0, at - radius), at + radius + 1).map(toMessage)
    },
    async read(scope, sessionId, which, count) {
      if (sessionId === scope.excludeSessionId) return undefined
      const chat = await read(sessionId)
      if (chat === undefined) return undefined
      const slice = which === 'head' ? chat.messages.slice(0, count) : chat.messages.slice(-count)
      return { sessionId, title: titleOf(chat.title, sessionId), at: '', total: chat.messages.length, messages: slice.map(toMessage) }
    },
  }
}
