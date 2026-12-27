import test from 'node:test'
import assert from 'node:assert/strict'
import { testDatabase } from './d1.js'
import { listingSchema } from '../src/features/listings/schema.js'
import { d1ListingsRepository } from '../src/features/listings/repository.js'

test('listing detail fields survive create and update; older records keep empty defaults', async (t) => {
  const db = testDatabase()
  t.after(() => db.close())
  await db.exec(
    "INSERT INTO user (id,name,email,createdAt,updatedAt) VALUES ('owner','Owner','owner@example.test','now','now')",
  )
  const repository = d1ListingsRepository(db)
  const base = {
    kind: 'rooms',
    title: 'Room title',
    description: 'A room description',
    district: 'Хан-Уул',
    price: 900000,
    available: '2027-01-01',
    location: [106.9, 47.9],
  }
  const details = {
    bills: 'Багтсан',
    deposit: '1800000 ₮',
    depositAmount: 1800000,
    utilities: 'included',
    propertyType: 'Хувийн байшин',
    furnishing: 'Тавилгатай',
    preferredGender: 'Хос зөвшөөрөхгүй',
    stayLength: '3–24 сар',
  }
  assert.equal(await repository.create('owner', 'new', listingSchema.parse({ ...base, ...details }), 1), true)
  let saved = (await repository.listOwned('owner')).find((item) => item.id === 'new')
  for (const [key, value] of Object.entries(details)) assert.equal(saved[key], value)
  await repository.update(
    'owner',
    'new',
    listingSchema.parse({ ...base, ...details, bills: 'Тусдаа', depositAmount: 0, utilities: 'partial' }),
  )
  saved = (await repository.listOwned('owner')).find((item) => item.id === 'new')
  assert.equal(saved.bills, 'Тусдаа')
  assert.equal(saved.stayLength, details.stayLength)
  assert.equal(saved.deposit, details.deposit)
  assert.equal(saved.depositAmount, 0)
  assert.equal(saved.utilities, 'partial')
  await repository.create('owner', 'old', listingSchema.parse(base), 2)
  const old = (await repository.listOwned('owner')).find((item) => item.id === 'old')
  assert.equal(old.propertyType, '')
  assert.equal(old.deposit, '')
  assert.equal(old.depositAmount, null)
  assert.equal(old.utilities, null)
  assert.equal(listingSchema.safeParse({ ...base, bills: 'x'.repeat(101) }).success, false)
})
