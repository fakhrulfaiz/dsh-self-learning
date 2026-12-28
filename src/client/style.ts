/** Layout only; colours and type are the harness's own tokens, so light and dark follow it. */
export const CSS = `
.sl-page { width: 100%; height: 100%; overflow: auto; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-size: 14px; line-height: 1.6; }
.sl-content { max-width: 1040px; margin: 0 auto; padding: 28px clamp(16px, 4vw, 48px) 48px; box-sizing: border-box; }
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
.sl-files { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(420px, 100%), 1fr)); align-items: start; gap: 12px; margin-top: 24px; }
.sl-card { padding: 14px 16px 10px; }
.sl-content h2.sl-file { margin: 0; font-size: 14px; color: var(--dsw-alias-label-primary); }
.sl-right { margin-left: auto; }
.sl-meter-row { display: flex; align-items: center; gap: 10px; margin-top: 10px; }
.sl-meter { flex: 1; height: 6px; border-radius: 999px; overflow: hidden; background: var(--dsw-alias-border-l2); }
.sl-fill { height: 100%; border-radius: inherit; background: var(--dsw-alias-state-business-primary); }
.sl-fill[data-level='almost'] { background: var(--dsw-alias-state-warn-primary); }
.sl-fill[data-level='full'] { background: var(--dsw-alias-state-error-primary); }
.sl-percent { min-width: 4ch; text-align: right; font-variant-numeric: tabular-nums; }
.sl-usage { font-size: 12px; color: var(--dsw-alias-label-secondary); }
.sl-usage strong { font-weight: 600; color: var(--dsw-alias-label-primary); }
.sl-undo { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-top: 10px; }
.sl-notes { margin: 10px 0 0; padding: 0; list-style: none; }
.sl-notes li { border-top: 0.5px solid var(--dsw-alias-border-l2); padding: 8px 0; min-width: 0; }
.sl-notes .sl-proof { margin-top: 2px; }
.sl-note { display: flex; align-items: flex-start; gap: 8px; }
.sl-note > .sl-grow { padding-top: 5px; }
.sl-lines { white-space: pre-line; overflow-wrap: anywhere; }
.sl-icons { display: flex; flex: none; gap: 2px; margin-right: -8px; }
.sl-content .sl-icon { width: 32px; height: 32px; padding: 0; color: var(--dsw-alias-label-secondary); }
.sl-add { border-top: 0.5px solid var(--dsw-alias-border-l2); padding-top: 8px; }
.sl-usage + .sl-add, .sl-undo + .sl-add { margin-top: 10px; }
.sl-content .sl-add-button { height: 32px; margin-left: -10px; }
.sl-input { display: block; width: 100%; box-sizing: border-box; min-height: 76px; resize: vertical; field-sizing: content; max-height: 320px; padding: 8px 10px; border: 0.5px solid var(--dsw-alias-border-l3); border-radius: 8px; background: transparent; color: inherit; font: inherit; }
.sl-input:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -1px; }
.sl-editor .sl-head { margin-top: 8px; }
.sl-editor .sl-error { margin: 6px 0 0; }
.sl-count { font-variant-numeric: tabular-nums; }
.sl-bar { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.sl-error { color: var(--dsw-alias-state-error-primary); }
@media (max-width: 767px) { .sl-content { padding-top: 16px; } .sl-input { font-size: 16px; } }
`
