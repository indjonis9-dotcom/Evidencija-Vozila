import assert from 'node:assert/strict'
import { test } from 'node:test'
import { kljucZaPoredjenjeTablice } from './tablicaHelper.js'

test('poređenje tablica zanemaruje Č, Ć i C', () => {
  assert.equal(kljucZaPoredjenjeTablice('BČ-042 IJ'), 'BC042IJ')
  assert.equal(kljucZaPoredjenjeTablice('BĆ-042 IJ'), 'BC042IJ')
  assert.equal(kljucZaPoredjenjeTablice('BC-042 IJ'), 'BC042IJ')
})

test('poređenje tablica zanemaruje Ž i Z, kao i Đ i D', () => {
  assert.equal(kljucZaPoredjenjeTablice('ŽA-123-Z'), 'ZA123Z')
  assert.equal(kljucZaPoredjenjeTablice('ĐK-123-D'), 'DK123D')
})
