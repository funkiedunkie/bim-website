// node --test scripts/school-calendar.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BOISE_SCHOOL_YEARS, CALENDAR_WARNING_DAYS, daysOfCalendarLeft, openPlayHoursSpec } from '../src/lib/school-calendar.js'

test('the Boise School District calendar is not about to run out (add next year from boiseschools.org)', () => {
  const left = daysOfCalendarLeft()
  assert.ok(
    left >= CALENDAR_WARNING_DAYS,
    `Only ${left} days left on BOISE_SCHOOL_YEARS. Add the next school year's first and last day from the district's own calendar.`,
  )
})

test('rows are well formed and in order', () => {
  for (const y of BOISE_SCHOOL_YEARS) {
    assert.match(y.firstDay, /^\d{4}-\d{2}-\d{2}$/)
    assert.match(y.lastDay, /^\d{4}-\d{2}-\d{2}$/)
    assert.ok(y.firstDay < y.lastDay)
  }
})

test('seasons chain with no gaps or overlaps, and the last summer always ends', () => {
  const spec = openPlayHoursSpec([
    { year: '2026-27', firstDay: '2026-08-12', lastDay: '2027-05-21' },
    { year: '2027-28', firstDay: '2027-08-11', lastDay: '2028-05-19' },
  ])
  const windows = [...new Map(spec.map((s) => [s.validFrom, s])).values()].map((s) => [s.name, s.validFrom, s.validThrough])
  assert.deepEqual(windows, [
    ['Open play (fall/winter)', '2026-08-12', '2027-05-21'],
    ['Open play (summer)', '2027-05-22', '2027-08-10'],
    ['Open play (fall/winter)', '2027-08-11', '2028-05-19'],
    ['Open play (summer)', '2028-05-20', '2028-08-08'],
  ])
  assert.ok(spec.every((s) => s.validThrough))
})

test('the warning trips 120 days before the last school day', () => {
  const years = [{ year: 'x', firstDay: '2026-08-12', lastDay: '2027-05-21' }]
  assert.equal(daysOfCalendarLeft(years, Date.parse('2027-01-21T12:00:00Z')), 120)
  assert.equal(daysOfCalendarLeft(years, Date.parse('2027-01-22T12:00:00Z')), 119)
})
