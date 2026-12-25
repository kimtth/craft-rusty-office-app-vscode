/**
 * Packs the VS Code extension for macOS and Linux by default.
 * Run `npm run build:web` first. The extension edits documents only, so the Teams pages and program stay out.
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { basename, join } from 'node:path'
import { assertNoPrivatePaths, scrubPrivatePaths } from './private-paths.mjs'

const HUB = join(import.meta.dirname, '..')
const ROOT = join(HUB, '..')
const EXTENSION = join(HUB, 'vscode')
const STAGE = join(HUB, 'dist', 'vsix')
const WEB = join(HUB, 'dist', 'web')
const DEFAULT_TARGETS = ['darwin-x64', 'darwin-arm64', 'linux-x64', 'linux-arm64']
const TARGETS = new Set(['win32-x64', ...DEFAULT_TARGETS])
const requested = process.argv.slice(2)
const targets = requested.length ? requested : DEFAULT_TARGETS

if (!existsSync(join(WEB, 'editor.html'))) throw new Error(`build this first: ${join(WEB, 'editor.html')}`)
for (const target of targets) {
  if (!TARGETS.has(target)) throw new Error(`unsupported target: ${target}. Targets: ${[...TARGETS].join(', ')}`)
}

rmSync(STAGE, { recursive: true, force: true })
mkdirSync(STAGE, { recursive: true })
try {
  for (const file of ['package.json', 'package.nls.json', 'package.nls.ko.json', 'package.nls.ja.json', 'extension.js', 'icon.png', 'activity.svg', 'README.md']) copyFileSync(join(EXTENSION, file), join(STAGE, file))
  cpSync(join(EXTENSION, 'l10n'), join(STAGE, 'l10n'), { recursive: true })
  for (const file of ['NOTICE.md', 'LICENSE-MIT', 'LICENSE-APACHE']) copyFileSync(join(ROOT, file), join(STAGE, file))
  cpSync(WEB, join(STAGE, 'web'), { recursive: true, filter: (source) => !basename(source).startsWith('teams.') })
  scrubPrivatePaths(STAGE)
  assertNoPrivatePaths(STAGE)

  const vsce = join(HUB, 'node_modules', '@vscode', 'vsce', 'vsce')
  for (const target of targets) {
    const output = join(HUB, 'dist', `rusty-office-${target}.vsix`)
    const options = ['package', '--target', target, '--no-dependencies', '--skip-license', '--out', output]
    const { status, error } = spawnSync(process.execPath, [vsce, ...options], { cwd: STAGE, stdio: 'inherit' })
    if (error) throw error
    if (status !== 0) throw new Error(`vsce package failed for ${target} with exit code ${status}`)
    console.log(output)
  }
} finally {
  rmSync(STAGE, { recursive: true, force: true })
}
