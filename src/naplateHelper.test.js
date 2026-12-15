import test from 'node:test'
import assert from 'node:assert/strict'
import { sumirajNaplate } from './naplateHelper.js'

test('broji svaki unos naplate i sabira njegove iznose', () => {
  const rezultat = sumirajNaplate([
    { tablica: 'BG123AA', iznos: 1000 },
    { tablica: 'BG123AA', iznos: 500 },
    { tablica: 'NS456BB', iznos: 750 },
  ])

  assert.deepEqual(rezultat, { broj: 3, iznos: 2250 })
})

test('vraća nulu kada nema naplata', () => {
  assert.deepEqual(sumirajNaplate([]), { broj: 0, iznos: 0 })
})
