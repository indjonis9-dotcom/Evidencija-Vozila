import assert from 'node:assert/strict'
import { test } from 'node:test'
import { izracunajCenu } from './dnevnaVozilaHelper.js'

const pocetak = new Date('2026-12-07T10:00:00.000Z').getTime()
const SAT = 60 * 60 * 1000

test('naplaćuje 1.000 dinara do isteka jednog sata tolerancije nakon 24 sata', () => {
  assert.equal(izracunajCenu(pocetak, pocetak), 1000)
  assert.equal(izracunajCenu(pocetak, pocetak + 25 * SAT), 1000)
})

test('dodaje 1.000 dinara za svaki započeti naredni period od 24 sata', () => {
  assert.equal(izracunajCenu(pocetak, pocetak + 25 * SAT + 1), 2000)
  assert.equal(izracunajCenu(pocetak, pocetak + 49 * SAT), 2000)
  assert.equal(izracunajCenu(pocetak, pocetak + 49 * SAT + 1), 3000)
})
