import test from 'node:test'
import assert from 'node:assert/strict'
import JSZip from 'jszip'
import { contractDocx } from '../src/app/pages/chat/agreements/document.js'
import { DOCX_MIME } from '../src/app/state/document-store.js'

test('editable draft includes negotiated values and escapes user input', async () => {
  const blob = await contractDocx({
    id: '123',
    listing_title: 'А & Б',
    owner_name: 'Бат',
    rent: 700000,
    deposit: 500000,
    start_date: '2027-01-02',
    months: 8,
    terms: '<test/>\nУс багтсан',
  })
  assert.equal(blob.type, DOCX_MIME)
  const zip = await JSZip.loadAsync(await blob.arrayBuffer())
  const xml = await zip.file('word/document.xml').async('string')
  for (const part of [
    'А &amp; Б',
    'Бат',
    '________',
    '2027-01-02',
    '8 сар',
    '&lt;test/&gt;',
    'Ус багтсан',
    '700000',
    '500000',
  ])
    assert.ok(xml.replace(/[,\u00a0]/g, '').includes(part), part)
})
