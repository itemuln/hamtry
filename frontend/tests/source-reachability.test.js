import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const frontend = fileURLToPath(new URL('../', import.meta.url))
const source = resolve(frontend, 'src')
const fileTypes = /\.(?:js|jsx|mjs|css|html|jsonc?)$/

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = resolve(dir, entry.name)
    return entry.isDirectory() ? files(path) : [path]
  })
}

function reachableFrom(entries) {
  const seen = new Set()
  const visit = file => {
    if (seen.has(file)) return
    seen.add(file)
    if (!fileTypes.test(file)) return
    const text = readFileSync(file, 'utf8')
    // Relative static and lazy imports, HTML entry attributes, CSS URLs and worker URLs.
    const references = [
      ...text.matchAll(/["'](\.{1,2}\/[^"'\n]+|@hamtry\/library)["']/g),
      ...text.matchAll(/url\(\s*["']?(\.{1,2}\/[^)"'\s]+)/g),
    ]
    for (const [, specifier] of references) {
      const path = specifier === '@hamtry/library'
        ? resolve(source, 'library/index.js')
        : resolve(dirname(file), specifier.split(/[?#]/)[0])
      if (path.startsWith(source + sep) && existsSync(path) && statSync(path).isFile()) visit(path)
    }
  }
  entries.forEach(visit)
  return seen
}

test('all frontend source files belong to an application or tooling entry point', () => {
  const pages = files(resolve(source, 'pages')).filter(path => path.endsWith('.html'))
  for (const page of pages) {
    const text = readFileSync(page, 'utf8')
    for (const [, path] of text.matchAll(/(?:src|href)="((?:\.\.\/)+(?:app|node_modules)\/[^"]+)"/g))
      assert.ok(existsSync(resolve(dirname(page), path)), `Missing HTML entry dependency: ${path}`)
  }
  const entries = [...pages, ...files(resolve(frontend, 'server'))]
  const reachable = reachableFrom(entries)
  const orphaned = files(source)
    .filter(path => !path.endsWith('.md') && !reachable.has(path))
    .map(path => relative(frontend, path))
  assert.deepEqual(orphaned, [], 'Remove dead files or explicitly connect them to their owning entry point.')
})
