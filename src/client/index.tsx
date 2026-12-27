/** The web part: a Learning entry in the left panel and its page. */
import { createElement, type ComponentType } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import { IconSparkleRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { en, NS, zh } from './locales.ts'
import { LearningPage, type PageProps, type Translate } from './page.tsx'
import { CSS } from './style.ts'

export const name = 'self-learning-web'
export const inject = ['slots', 'locale', 'uiWorkspace']

const PANEL = 'self-learning'

/** What this file uses of the page's services. */
interface Host {
  locale: { register(namespace: string, dictionaries: unknown): () => void; bind(namespace: string): Translate }
  uiWorkspace: { openSession(sessionId: string): void }
  slots: {
    inject(slot: string, work: () => unknown): unknown
    register(options: Record<string, unknown>, component: ComponentType<never>): unknown
  }
}

export function apply(ctx: Context): void {
  const host = ctx as unknown as Host
  ctx.effect(() => {
    const style = document.createElement('style')
    style.textContent = CSS
    document.head.append(style)
    return () => { style.remove() }
  })
  ctx.effect(() => host.locale.register(NS, { en, zh }))
  const t = host.locale.bind(NS)
  const openChat = (sessionId: string): void => { host.uiWorkspace.openSession(sessionId) }
  function Page({ t: live }: { t: Translate }) {
    return createElement(LearningPage, { t: live, openChat } satisfies PageProps)
  }
  function Icon({ size }: { size: number }) {
    return createElement(IconSparkleRegular, { size })
  }
  host.slots.inject('main', () => host.slots.register({ name: 'main', key: PANEL, locale: NS }, Page as ComponentType<never>))
  host.slots.inject('sidebar.panellist', () => host.slots.register({
    name: 'sidebar.panellist', id: PANEL, order: 20, locale: NS, label: () => t('title'),
  }, Icon as ComponentType<never>))
}
