import { expect, test } from 'vitest'
import { chartBuckets, chartIsWeekly } from '../../src/components/Chart'

const row = (date: string, ...values: number[]) => ({ date, values })

test('data project yang hilang dibedakan dari nol pada hari yang sama', () => {
  const [bucket] = chartBuckets([{ ...row('2026-01-01', 0, 0, 2), missingGroups: [1] }], 0)
  expect(bucket.available.slice(0, 3)).toEqual([1, 0, 1])
  expect(bucket.total).toBe(2)
})

test('hari kosong tetap celah, nol tetap angka, rentang memakai UTC', () => {
  const days = [row('2025-12-31', 0), row('2026-01-02', 2, 1)]
  expect(chartBuckets(days, 0).map(b => b.total)).toEqual([0, null, 3])
  expect(chartBuckets(days, 2).map(b => b.total)).toEqual([null, 3])
  expect(chartBuckets([], 0)).toEqual([])
})

test('180 hari masih harian, 181 hari menjadi mingguan', () => {
  const days = [row('2026-01-01', 4), row('2026-06-30', 1)]
  expect(chartIsWeekly(days, 0)).toBe(true)
  expect(chartIsWeekly(days, 180)).toBe(false)
  expect(chartIsWeekly(days, 90)).toBe(false)
})

test('minggu dipisah Senin UTC dan menandai data parsial', () => {
  const days = [row('2026-01-03', 1), row('2026-01-04', 2, 5),
    row('2026-01-05', 3), row('2026-10-01', 1)]
  const [first, second, third] = chartBuckets(days, 0)
  expect(first).toMatchObject({ total: 8, values: [3, 5, 0, 0, 0, 0], missing: 0 })
  expect(second).toMatchObject({ total: 3, missing: 6 })
  expect(third.total).toBeNull()
})
