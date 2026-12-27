/** Layout only; colours and type are the harness's own tokens, so light and dark follow it. */
export const CSS = `
.sl-page { width: 100%; height: 100%; overflow: auto; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-size: 14px; line-height: 1.6; }
.sl-content { max-width: 960px; margin: 0 auto; padding: 28px clamp(16px, 4vw, 48px) 48px; box-sizing: border-box; }
.sl-content h1 { margin: 0 0 16px; font-size: 20px; line-height: 28px; font-weight: 500; }
.sl-content h2 { margin: 24px 0 8px; font-size: 14px; font-weight: 500; color: var(--dsw-alias-label-secondary); }
.sl-list { display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; list-style: none; }
.sl-item { border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 12px; padding: 12px 14px; min-width: 0; }
.sl-archived { opacity: 0.6; }
.sl-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-width: 0; }
.sl-name { font-weight: 500; overflow-wrap: anywhere; }
.sl-grow { flex: 1 1 140px; min-width: 0; overflow-wrap: anywhere; }
.sl-actions { display: flex; flex-wrap: wrap; gap: 4px; margin-left: auto; }
.sl-dim { color: var(--dsw-alias-label-tertiary); font-size: 12px; }
.sl-text { margin: 8px 0 0; overflow-wrap: anywhere; }
.sl-body { margin: 8px 0 0; padding: 10px 12px; border-radius: 8px; border: 0.5px solid var(--dsw-alias-border-l2); font: 12px/1.6 var(--ds-font-family-code, monospace); white-space: pre-wrap; overflow-wrap: anywhere; max-height: 320px; overflow: auto; }
.sl-diff { margin-top: 8px; }
.sl-proof { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; margin-top: 8px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.sl-quote { margin: 0; padding-left: 8px; border-left: 2px solid var(--dsw-alias-border-l2); overflow-wrap: anywhere; }
.sl-link { border: 0; padding: 0; background: none; color: var(--dsw-alias-link); font: inherit; font-weight: 500; cursor: pointer; }
@media (hover: hover) { .sl-link:hover { text-decoration: underline dotted; text-underline-offset: 3px; } }
.sl-version { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 6px; }
.sl-note { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.sl-bar { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.sl-error { color: var(--dsw-alias-state-error-primary); }
@media (max-width: 767px) { .sl-content { padding-top: 16px; } }
`
