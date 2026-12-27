import type { SessionEvent } from '@deepseek-ai/dsh-session'

/** One recorded session event; `time` defaults to `seq` seconds so ordering is visible. */
export function logEvent(type: string, data: unknown, seq: number, time = seq * 1000): SessionEvent {
  return { type, seq, time, data } as unknown as SessionEvent
}
