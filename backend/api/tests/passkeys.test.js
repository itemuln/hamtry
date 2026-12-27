import assert from 'node:assert/strict'
import { test } from 'node:test'
import { api } from '../src/app.js'
import { testDatabase } from './d1.js'

test('passkey options use the canonical origin and management requires the owning account', async (t) => {
  const DB = testDatabase()
  t.after(() => DB.close())
  const origin = 'https://hamtry.example'
  const alias = 'https://hamtry.workers.dev'
  const env = { DB, APP_ORIGIN: origin, TRUSTED_ORIGINS: alias, AUTH_SECRET: 'local-test-secret-'.repeat(3) }
  const call = (path, { host = origin, cookie, body } = {}) =>
    api.request(
      host + path,
      {
        method: body ? 'POST' : 'GET',
        headers: {
          'CF-Connecting-IP': 'fd00::2',
          ...(cookie && { Cookie: cookie }),
          ...(body && { Origin: host, 'Content-Type': 'application/json' }),
        },
        body: body && JSON.stringify(body),
      },
      env,
    )
  const passkey = (action, options) => call('/api/auth/passkey/' + action, options)
  const register = async (name) => {
    const response = await call('/api/auth/sign-up/email', {
      body: { name, email: `${name}@example.test`, password: 'local-test-password' },
    })
    assert.equal(response.status, 200)
    return {
      cookie: response.headers
        .getSetCookie()
        .map((item) => item.split(';')[0])
        .join('; '),
      id: (await response.json()).user.id,
    }
  }

  const authOptions = await (await passkey('generate-authenticate-options')).json()
  assert.equal(authOptions.rpId, 'hamtry.example')
  assert.equal(authOptions.userVerification, 'required')
  assert.equal((await passkey('generate-authenticate-options', { host: alias })).status, 404)
  assert.equal((await passkey('generate-register-options')).status, 401)

  const owner = await register('owner')
  const other = await register('other')
  const options = await (await passkey('generate-register-options', owner)).json()
  assert.equal(options.rp.id, 'hamtry.example')
  assert.equal(options.authenticatorSelection.residentKey, 'required')
  assert.equal(options.authenticatorSelection.userVerification, 'required')

  await DB.prepare(
    `INSERT INTO passkey (id, publicKey, userId, credentialID, counter, deviceType, backedUp)
     VALUES ('key', 'public', ?, 'credential', 0, 'singleDevice', 0)`,
  )
    .bind(owner.id)
    .run()
  assert.equal((await (await passkey('list-user-passkeys', owner)).json())[0].id, 'key')
  assert.deepEqual(await (await passkey('list-user-passkeys', other)).json(), [])
  const remove = (account) => passkey('delete-passkey', { ...account, body: { id: 'key' } })
  assert.equal((await remove(other)).status, 401)
  assert.equal((await remove(owner)).status, 200)
  assert.deepEqual(await (await passkey('list-user-passkeys', owner)).json(), [])
})
