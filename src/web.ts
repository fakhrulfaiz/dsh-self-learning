/**
 * The server side of the Learning page: two exact routes under `/api`. The harness's connection
 * checks Host, Origin and sign-in before a request gets here, and lets the owner only through:
 * an exact route answers 403 to every other peer.
 */
import type { Context } from '@deepseek-ai/cordis'
import { LibraryError, type Library } from './library.ts'

export const name = 'self-learning-web'
export const STATE_PATH = '/api/self-learning/state'
export const ACTION_PATH = '/api/self-learning/action'

/** A note may be 8,000 characters, escaped. */
const MAX_BODY = 40_000

interface FetchRoute {
  path: string
  methods: readonly ('GET' | 'POST')[]
  requestBody: 'buffered'
  fetch(request: Request): Promise<Response>
}

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })

async function answer(work: () => Promise<unknown>, warn: (message: string) => void): Promise<Response> {
  try {
    return json(200, await work())
  } catch (error) {
    if (error instanceof LibraryError) return json(error.status, { error: error.message })
    warn(`self-learning: ${error instanceof Error ? error.message : String(error)}`)
    return json(500, { error: 'it did not work; the reason is in the log' })
  }
}

export function routes(library: Library, warn: (message: string) => void = () => {}): FetchRoute[] {
  return [
    { path: STATE_PATH, methods: ['GET'], requestBody: 'buffered', fetch: () => answer(() => library.state(), warn) },
    {
      path: ACTION_PATH,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: request => answer(async () => {
        // A form on another site cannot send this type without asking first.
        if (!(request.headers.get('content-type') ?? '').startsWith('application/json')) throw new LibraryError(415, 'send JSON')
        const text = await request.text()
        if (text.length > MAX_BODY) throw new LibraryError(413, 'too large')
        let body: unknown
        try { body = JSON.parse(text) } catch { throw new LibraryError(400, 'not JSON') }
        await library.act(body)
        return { ok: true }
      }, warn),
    },
  ]
}

export function apply(ctx: Context): void {
  // Without a web server (terminal, SDK) these services are not there and nothing is registered.
  ctx.inject(['selfLearning', 'connection'] as never[], (child) => {
    const host = child as unknown as {
      selfLearning: { library?: Library }
      connection: { fetch: { register(route: FetchRoute): () => Promise<void> } }
      logger: { warn(message: string): void }
    }
    const { library } = host.selfLearning
    if (library === undefined) return
    for (const route of routes(library, message => host.logger.warn(message))) {
      child.effect(() => host.connection.fetch.register(route))
    }
  })
}
