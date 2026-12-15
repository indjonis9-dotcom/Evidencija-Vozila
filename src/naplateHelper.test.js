import test from 'node:test'
import assert from 'node:assert/strict'
import { sumirajNaplate } from './naplateHelper.js'

test('broji svaki unos naplate i sabira njegove iznose', () => {
  const rezultat = sumirajNaplate([
    { tablica: 'BG123AA', iznos: 1000, nacin_placanja: 'kes' },
    { tablica: 'BG123AA', iznos: 500, nacin_placanja: 'kartica' },
    { tablica: 'NS456BB', iznos: 750, nacin_placanja: 'kes' },
  ])

  assert.deepEqual(rezultat, {
    broj: 3,
    iznos: 2250,
    kes: { broj: 2, iznos: 1750 },
    kartica: { broj: 1, iznos: 500 },
  })
})

test('vraća nulu kada nema naplata', () => {
  assert.deepEqual(sumirajNaplate([]), {
    broj: 0,
    iznos: 0,
    kes: { broj: 0, iznos: 0 },
    kartica: { broj: 0, iznos: 0 },
  })
})
