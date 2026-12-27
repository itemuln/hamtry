import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  emptyOverrides,
  exportTheme,
  parseOverrides,
  themeCss,
} from '../src/library/design-system/theme.js'
test('theme uses scalable units and rejects unsafe values', () => {
  const overrides = emptyOverrides()
  overrides.base['radius/md'] = '1.25rem'
  assert.deepEqual(parseOverrides(exportTheme(overrides)), overrides)
  assert.match(themeCss(overrides), /--radius-md: calc\(var\(--u\) \* 1.25\)/)
  assert.match(themeCss(overrides), /--u: clamp\(/)
  assert.match(themeCss(overrides), /--layout-container: min\(calc\(var\(--u\)/)
  assert.match(themeCss(overrides), /max-width: 64em/)
  assert.doesNotMatch(themeCss(overrides), /\dpx/)
  for (const value of ['20px', 'url(unsafe)', '-1rem', '10001rem']) {
    overrides.base['radius/md'] = value
    assert.throws(() => parseOverrides(exportTheme(overrides)), /Invalid value/)
  }
})
test('shared store persists edits and serves the same CSS to every consumer', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'hamtry-theme-'))
  process.env.HAMTRY_THEME_FILE = join(folder, 'theme.json')
  const { themeRoute } = await import('../server/routes/theme-store.js')
  const server = createServer((req, res) => {
    void themeRoute(req, res)
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(async () => {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    )
    await rm(folder, { recursive: true, force: true })
    delete process.env.HAMTRY_THEME_FILE
  })
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const url = `http://127.0.0.1:${address.port}`
  const overrides = emptyOverrides()
  overrides.base['brand/primary'] = '#123456'
  overrides.mobile['type/body/md'] = '1.125rem'
  const response = await fetch(url + '/api/theme', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(exportTheme(overrides)),
  })
  assert.equal(response.status, 200)
  assert.deepEqual(
    JSON.parse(await readFile(process.env.HAMTRY_THEME_FILE, 'utf8')).overrides,
    overrides,
  )
  const theme = await (await fetch(url + '/api/theme')).json()
  assert.deepEqual(theme.overrides, overrides)
  const css = await fetch(url + '/hamtry-theme.css')
  assert.equal(css.headers.get('Cache-Control'), 'no-store')
  assert.equal(await css.text(), themeCss(overrides))
  const production = createServer((req, res) => { void themeRoute(req, res, true) })
  await new Promise(resolve => production.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => production.close(resolve)))
  const productionUrl = `http://127.0.0.1:${production.address().port}`
  const committed = parseOverrides(JSON.parse(await readFile(new URL('../config/hamtry-theme.json', import.meta.url), 'utf8')))
  assert.deepEqual((await (await fetch(productionUrl + '/api/theme')).json()).overrides, committed)
  assert.equal(await (await fetch(productionUrl + '/hamtry-theme.css')).text(), themeCss(committed))
  assert.equal((await fetch(productionUrl + '/api/theme', {
    method: 'PUT', body: JSON.stringify(exportTheme(overrides)),
  })).status, 403)
  assert.deepEqual(JSON.parse(await readFile(process.env.HAMTRY_THEME_FILE, 'utf8')).overrides, overrides)
  overrides.base['brand/primary'] = 'url(unsafe)'
  assert.equal(
    (
      await fetch(url + '/api/theme', {
        method: 'PUT',
        body: JSON.stringify(exportTheme(overrides)),
      })
    ).status,
    400,
  )
  assert.deepEqual(
    (await (await fetch(url + '/api/theme')).json()).overrides,
    theme.overrides,
  )
  assert.equal(
    (
      await fetch(url + '/api/theme', {
        method: 'PUT',
        headers: { Origin: 'https://other.example' },
        body: '{}',
      })
    ).status,
    403,
  )
})
