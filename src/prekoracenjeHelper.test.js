import assert from 'node:assert/strict'
import { test } from 'node:test'
import { izracunajUkupnoPrekoracenje, jePrekoracenjePotvrdjeno } from './prekoracenjeHelper.js'

test('prepoznaje potvrdu sačuvanu u zasebnom polju', () => {
  assert.equal(jePrekoracenjePotvrdjeno({ prekoracenje_potvrdjeno: true }), true)
})

test('prepoznaje ranije potvrde sačuvane u napomeni', () => {
  assert.equal(jePrekoracenjePotvrdjeno({ napomena: 'Ulaz — PREKORAČENJE POTVRĐENO' }), true)
})

test('ne označava običan unos kao potvrđeno prekoračenje', () => {
  assert.equal(jePrekoracenjePotvrdjeno({ prekoracenje_potvrdjeno: false, napomena: 'Redovan ulaz' }), false)
})

test('sabira svaku potvrdu sa prekoračenjem po popisu', () => {
  assert.equal(izracunajUkupnoPrekoracenje(1, 1), 2)
})
