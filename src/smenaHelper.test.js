import assert from 'node:assert/strict'
import { test } from 'node:test'
import { daLiMozeDaSeKreiraNovaSmena, odrediAktivnuSmenu } from './smenaHelper.js'

test('nova smena se ne kreira dok postoji aktivna smena', () => {
  assert.equal(daLiMozeDaSeKreiraNovaSmena([]), true)
  assert.equal(daLiMozeDaSeKreiraNovaSmena([{ id: 'dnevna', status: 'u_toku' }]), false)
  assert.equal(daLiMozeDaSeKreiraNovaSmena(null), true)
})

test('dnevna smena se preuzima od 06:00, a noćna od 18:00', () => {
  const preDnevne = new Date('2026-12-08T04:59:00.000Z')
  const pocetakDnevne = new Date('2026-12-08T05:00:00.000Z')
  const preNocne = new Date('2026-12-08T16:59:00.000Z')
  const pocetakNocne = new Date('2026-12-08T17:00:00.000Z')

  assert.equal(odrediAktivnuSmenu(preDnevne).tip, 'nocna')
  assert.equal(odrediAktivnuSmenu(pocetakDnevne).tip, 'dnevna')
  assert.equal(odrediAktivnuSmenu(preNocne).tip, 'dnevna')
  assert.equal(odrediAktivnuSmenu(pocetakNocne).tip, 'nocna')
})

test('noćni datum ostaje prethodni lokalni dan i posle ponoći u letnjem vremenu', () => {
  const smena = odrediAktivnuSmenu(new Date('2026-07-07T22:30:00.000Z'))

  assert.equal(smena.tip, 'nocna')
  assert.equal(smena.datum, '2026-07-07')
})
