import assert from 'node:assert/strict'
import { test } from 'node:test'
import { odrediAktivnuSmenu } from './smenaHelper.js'

test('dnevna smena je od 07:00 do 19:00, a noćna počinje u 19:00', () => {
  const preDnevne = new Date('2026-12-08T05:59:00.000Z')
  const pocetakDnevne = new Date('2026-12-08T06:00:00.000Z')
  const prePocetka = new Date('2026-12-08T17:59:00.000Z')
  const pocetak = new Date('2026-12-08T18:00:00.000Z')

  assert.equal(odrediAktivnuSmenu(preDnevne).tip, 'nocna')
  assert.equal(odrediAktivnuSmenu(pocetakDnevne).tip, 'dnevna')
  assert.equal(odrediAktivnuSmenu(prePocetka).tip, 'dnevna')
  assert.equal(odrediAktivnuSmenu(pocetak).tip, 'nocna')
})

test('noćni datum ostaje prethodni lokalni dan i posle ponoći u letnjem vremenu', () => {
  const smena = odrediAktivnuSmenu(new Date('2026-07-07T22:30:00.000Z'))

  assert.equal(smena.tip, 'nocna')
  assert.equal(smena.datum, '2026-07-07')
})
