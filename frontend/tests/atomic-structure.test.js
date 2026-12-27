import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { resolve, dirname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const src = fileURLToPath(new URL('../src/', import.meta.url))
const levels = ['atoms', 'molecules', 'organisms']

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(resolve(dir, entry.name)) : [resolve(dir, entry.name)],
  )
}

function levelOf(file) {
  const parts = relative(src, file).split('/')
  const level = parts.find(part => levels.includes(part))
  return levels.indexOf(level)
}

test('atomic components cannot depend on a higher level, even across features', () => {
  for (const file of files(src).filter(name => name.endsWith('.js'))) {
    const rank = levelOf(file)
    if (rank === -1) continue
    const imports = readFileSync(file, 'utf8').matchAll(/(?:from\s*|import\s*\(?\s*)['"](\.[^'"]+)['"]/g)
    for (const [, specifier] of imports) {
      const target = resolve(dirname(file), specifier.split('?')[0])
      assert.ok(existsSync(target), `Missing import: ${relative(src, file)} → ${specifier}`)
      assert.ok(levelOf(target) <= rank,
        `${relative(src, file)} must not import ${relative(src, target)}`)
    }
  }
})

test('feature templates, component folders and the public registry remain stable', () => {
  for (const path of [
    'app/features/home/templates/home.js',
    'app/features/chat/templates/chat.js',
    'app/features/chat/molecules/chat-bubble/chat-bubble.js',
    'app/features/chat/organisms/chat-thread/markup.js',
    'app/features/discovery/molecules/swipe-card/swipe-card.js',
    'library/index.js', 'library/components/index.js',
  ]) assert.ok(existsSync(resolve(src, path)), path)
  for (const path of ['app/components', 'app/pages', 'app/templates'])
    assert.ok(!existsSync(resolve(src, path)), `Retired global UI folder: ${path}`)
})
