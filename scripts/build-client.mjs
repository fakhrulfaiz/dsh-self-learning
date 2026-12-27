// The web part in the form the harness's page loads: one script that hands a CommonJS body to `__ModuleLoader__`.
// What the page already has (React, the harness's controls) stays a `require`.
import { readFile } from 'node:fs/promises'
import { build } from 'esbuild'

const { name } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))

await build({
  entryPoints: ['src/client/index.tsx'],
  outfile: 'lib/client.js',
  bundle: true,
  format: 'cjs',
  platform: 'browser',
  target: 'es2023',
  jsx: 'automatic',
  minifySyntax: true,
  external: ['react', 'react/jsx-runtime', '@deepseek-ai/cordis', '@deepseek-ai/dsh-client-ui-primitives/client'],
  banner: { js: `window.__ModuleLoader__.load({id:${JSON.stringify(name)},factory:require=>{var module={exports:{}};var exports=module.exports;` },
  footer: { js: 'return module.exports;}});' },
})
