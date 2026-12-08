import assert from 'node:assert/strict'
import { test } from 'node:test'
import { izracunajMaksimumPoDanuISmeni } from './popisHelper.js'

test('broji maksimum vozila po smeni, a ne uniju popisa u danu', () => {
  const maksimumi = izracunajMaksimumPoDanuISmeni([
    { vreme: '2026-12-08T07:00:00Z', smena_id: 'dnevna', tablica: 'BG 111' },
    { vreme: '2026-12-08T07:01:00Z', smena_id: 'dnevna', tablica: 'BG 222' },
    { vreme: '2026-12-08T07:02:00Z', smena_id: 'dnevna', tablica: 'BG 333' },
    { vreme: '2026-12-08T19:00:00Z', smena_id: 'nocna', tablica: 'BG 444' },
    { vreme: '2026-12-08T19:01:00Z', smena_id: 'nocna', tablica: 'BG 555' },
    { vreme: '2026-12-08T19:02:00Z', smena_id: 'nocna', tablica: 'BG 666' },
  ])

  assert.equal(maksimumi.get('2026-12-08'), 3)
})

test('uzima najveći popis u danu i ne broji duplirane tablice u istoj smeni', () => {
  const maksimumi = izracunajMaksimumPoDanuISmeni([
    { vreme: '2026-12-08T07:00:00Z', smena_id: 'dnevna', tablica: 'BG 111' },
    { vreme: '2026-12-08T07:01:00Z', smena_id: 'dnevna', tablica: 'BG 111' },
    { vreme: '2026-12-08T07:02:00Z', smena_id: 'dnevna', tablica: 'BG 222' },
    { vreme: '2026-12-08T19:00:00Z', smena_id: 'nocna', tablica: 'BG 444' },
  ])

  assert.equal(maksimumi.get('2026-12-08'), 2)
})
