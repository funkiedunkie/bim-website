// node --test scripts/upcoming-camps.test.mjs
// Fixture = the 5 active CFK camps as returned by the live REST query on 2026-12-19 (descriptions shortened).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { upcomingFromRows, formatDateRuns, renderCampCards, renderEveningNote, boiseOffset, parseTimeSlot } from '../src/lib/upcoming-camps.js'

const day = (date) => ({ date })
const rows = [
  { id: 42, title: 'The Great Fall Escape - Camp Day', description: 'Spy mystery.', time_slot: '9:00 AM - 3:00 PM', age_range: '5 - 12 Years', mode: 'days', available_days: [day('2026-11-03')], sessions: [], daily_rate: '87', weekly_rate: '350' },
  { id: 43, title: 'Thanksgiving Break Camp', description: 'Turkey Trot.', time_slot: '9:00 AM - 3:00 PM', age_range: '5 - 12 Years', mode: 'days', available_days: ['2026-11-23', '2026-11-24', '2026-11-25'].map(day), sessions: [], daily_rate: '87', weekly_rate: '350' },
  { id: 44, title: "Parents' Night Out - Heros and Ninjas", description: 'Superheroes.', time_slot: '5:00 PM - 9:00 PM', age_range: '4 - 11 Years', mode: 'days', available_days: [day('2026-11-14')], sessions: [], daily_rate: '51', weekly_rate: null },
  { id: 45, sibling_pct: '10', before_care: '18', after_care: '25', lunch_rate: '6', show_care: 'true', show_lunch: null, no_after_care: ['2026-12-24', '2026-12-31'], title: 'Winter Break Camp', description: 'Please note: Bodies in Motion will close at 3:00 PM on December 24 and December 31.\n\nSpend Winter Break at BIM <with> fun! \n\n', time_slot: '9:00 AM - 3:00 PM', age_range: '5 - 12 Years', mode: 'days', available_days: ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-04'].map(day), sessions: [], daily_rate: '87', weekly_rate: '350' },
  { id: 46, title: "Parents' Night out - Pajama Jam", description: 'Cozy night.', time_slot: '5:00 PM - 9:00 PM', age_range: '4 - 11 Years', mode: 'days', available_days: [day('2026-12-12')], sessions: [], daily_rate: '51', weekly_rate: null },
]
const at = (iso) => Date.parse(iso)

test('on Dec 19 2026 only Winter Break Camp is upcoming, no evening event', () => {
  const { camps, evenings } = upcomingFromRows(rows, at('2026-12-19T12:00:00-07:00'))
  assert.deepEqual(camps.map((c) => c.id), [45])
  assert.equal(evenings.length, 0)
  const w = camps[0]
  assert.equal(w.dateText, 'December 21–24; December 28–31, 2026 and January 4, 2027')
  assert.equal(w.priceText, '$87 per day')
  assert.equal(w.ages, '5–12')
  assert.equal(w.time, '9:00 am–3:00 pm')
  assert.equal(w.url, 'https://www.campsforkidsidaho.com/camp/45')
  assert.equal(w.startIso, '2026-12-21T09:00:00-07:00')
  assert.equal(w.endIso, '2027-01-04T15:00:00-07:00')
  assert.ok(!w.blurb.includes('\n'))
})

test('Nov 19 build would have shown Thanksgiving + Winter + Pajama Jam', () => {
  const { camps, evenings } = upcomingFromRows(rows, at('2026-11-19T16:37:00-07:00'))
  assert.deepEqual(camps.map((c) => c.id), [43, 45])
  assert.deepEqual(evenings.map((c) => c.id), [46])
  assert.equal(evenings[0].priceText, '$51 per child')
})

test('days already past drop off mid-camp, and the camp ends after its last day closes', () => {
  let { camps } = upcomingFromRows(rows, at('2026-12-29T10:00:00-07:00'))
  assert.equal(camps[0].dateText, 'December 29–31, 2026 and January 4, 2027')
  ;({ camps } = upcomingFromRows(rows, at('2027-01-04T14:59:00-07:00')))
  assert.equal(camps.length, 1)
  ;({ camps } = upcomingFromRows(rows, at('2027-01-04T15:01:00-07:00')))
  assert.equal(camps.length, 0)
})

test('weekly camps show their remaining span and lowest weekly price', () => {
  const summer = { id: 50, title: 'Summer Camp 2027', time_slot: null, age_range: '4 - 12 Years', mode: 'weeks', weekly_rate: '370',
    sessions: [
      { start_date: '2027-06-07', end_date: '2027-06-11', price: 370 },
      { start_date: '2027-06-14', end_date: '2027-06-18', price: 470 },
      { start_date: '2027-06-21', end_date: '2027-06-25' },
    ] }
  const { camps } = upcomingFromRows([summer], at('2027-06-12T12:00:00-06:00'))
  assert.equal(camps[0].dateText, 'June 14–18 and June 21–25, 2027, 2 weeks')
  assert.equal(camps[0].priceText, 'from $370 per week')
})

test('DST offsets come from the date, not a constant', () => {
  assert.equal(boiseOffset('2027-07-01'), '-06:00')
  assert.equal(boiseOffset('2027-01-04'), '-07:00')
  assert.deepEqual(parseTimeSlot('5:00 PM - 9:00 PM'), { start: '17:00', end: '21:00', startHour: 17 })
  assert.deepEqual(parseTimeSlot(null), { start: '09:00', end: '15:00', startHour: 9 })
})

test('date runs', () => {
  assert.equal(formatDateRuns(['2026-11-03']), 'November 3, 2026')
  assert.equal(formatDateRuns(['2026-11-30', '2026-12-01']), 'November 30 – December 1, 2026')
})

test('rendering escapes CFK text and handles empty lists', () => {
  const { camps } = upcomingFromRows(rows, at('2026-12-19T12:00:00-07:00'))
  const html = renderCampCards(camps)
  assert.ok(html.includes('&lt;with&gt;'))
  assert.ok(html.includes('data-ends="'))
  assert.ok(html.includes('Register for this camp'))
  assert.ok(renderCampCards([]).includes('No camp days are open'))
  assert.ok(renderEveningNote([]).includes('/parents-night-out'))
})

test('Parents’ Night Out feature: next evening, or coming soon', async () => {
  const { renderEveningFeature, eveningTitle } = await import('../src/lib/upcoming-camps.js')
  assert.equal(eveningTitle("Parents' Night out - Pajama Jam"), 'Pajama Jam – Parents’ Night Out')
  assert.equal(eveningTitle('Family Night Out'), 'Family Night Out')
  const pj = { ...rows[4], sibling_pct: '20' }
  let { evenings } = upcomingFromRows([pj], at('2026-12-01T12:00:00-07:00'))
  const html = renderEveningFeature(evenings[0])
  assert.ok(html.includes('Pajama Jam – Parents’ Night Out'))
  assert.ok(html.includes('Saturday, December 12, 2026'))
  assert.ok(html.includes('5:00 pm–9:00 pm'))
  assert.ok(html.includes('$51 per child; 20% sibling discount ($40.80 per additional sibling)'))
  assert.ok(html.includes('https://www.campsforkidsidaho.com/camp/46'))
  ;({ evenings } = upcomingFromRows([pj], at('2026-12-12T21:01:00-07:00')))
  assert.equal(evenings.length, 0)
  assert.ok(renderEveningFeature(undefined).includes('The next date is coming soon'))
})

test('Open Play "What’s on": dated specials drop off, CFK camps and evenings merge in by date', async () => {
  const { renderWhatsOn } = await import('../src/lib/upcoming-camps.js')
  const specials = [
    { date: '2026-11-12', title: 'Happy Hour Day', note: '50% admission all day long!' },
    { date: '2026-12-20', title: 'Holiday Cookie Day' },
    { date: '2026-12-26', endDate: '2026-12-27', title: 'Pajama Weekend' },
  ]
  const now = at('2026-12-19T12:00:00-07:00')
  const pj = { ...rows[4], available_days: [{ date: '2027-01-16' }] }
  const { camps, evenings } = upcomingFromRows([...rows, pj], now)
  const html = renderWhatsOn(camps, evenings, specials, now)
  assert.ok(!html.includes('Happy Hour'))
  const order = ['Holiday Cookie Day', 'Winter Break Camp', 'Pajama Weekend', 'Pajama Jam – Parents’ Night Out'].map((t) => html.indexOf(t))
  assert.ok(order.every((v, i) => v > -1 && (i === 0 || v > order[i - 1])), html)
  assert.ok(html.includes('December 26–27, 2026'))
  // A one-day special stays up through the end of its day in Boise, then drops.
  assert.ok(renderWhatsOn([], [], specials, at('2026-12-20T23:30:00-07:00')).includes('Holiday Cookie Day'))
  assert.ok(!renderWhatsOn([], [], specials, at('2026-12-21T00:01:00-07:00')).includes('Holiday Cookie Day'))
  assert.ok(renderWhatsOn([], [], [], now).includes('Nothing special is on the calendar'))
})

test('camp cards show CFK add-on prices and sibling discount, and hide toggled-off add-ons', () => {
  const { camps } = upcomingFromRows(rows, at('2026-12-19T12:00:00-07:00'))
  const html = renderCampCards(camps)
  assert.ok(html.includes('Optional, per day: before care (7:30–9:00 am) $18, after care (3:00–6:00 pm) $25 (not offered on Dec 24 and Dec 31), lunch $6. 10% off for each additional sibling.'), html)
  const off = upcomingFromRows([{ ...rows[3], show_care: 'false', show_lunch: 'false', sibling_pct: null }], at('2026-12-19T12:00:00-07:00'))
  assert.ok(!renderCampCards(off.camps).includes('camp-card__addons'))
})

test('runs split camp days at gaps, and past no-after-care dates drop off', () => {
  let { camps } = upcomingFromRows(rows, at('2026-12-19T12:00:00-07:00'))
  assert.deepEqual(camps[0].runs, [
    { startIso: '2026-12-21T09:00:00-07:00', endIso: '2026-12-24T15:00:00-07:00', price: 87 },
    { startIso: '2026-12-28T09:00:00-07:00', endIso: '2026-12-31T15:00:00-07:00', price: 87 },
    { startIso: '2027-01-04T09:00:00-07:00', endIso: '2027-01-04T15:00:00-07:00', price: 87 },
  ])
  ;({ camps } = upcomingFromRows(rows, at('2026-12-26T12:00:00-07:00')))
  assert.deepEqual(camps[0].addOns.noAfterCareDates, ['2026-12-31'])
  assert.ok(renderCampCards(camps).includes('(not offered on Dec 31)'))
})

test('weekly camps: gaps between sessions are not shown as camp, and elapsed days of a running week drop off', () => {
  const summer = { id: 51, title: 'Summer Camp 2027', time_slot: '9:00 AM - 3:00 PM', age_range: '4 - 12 Years', mode: 'weeks', weekly_rate: '370',
    sessions: [
      { start_date: '2027-06-14', end_date: '2027-06-18', price: 370 },
      { start_date: '2027-06-28', end_date: '2027-07-02', price: 370 },
    ] }
  let { camps } = upcomingFromRows([summer], at('2027-06-10T12:00:00-06:00'))
  assert.equal(camps[0].dateText, 'June 14–18 and June 28 – July 2, 2027, 2 weeks')
  assert.equal(camps[0].runs.length, 2)
  ;({ camps } = upcomingFromRows([summer], at('2027-06-16T16:00:00-06:00')))
  assert.equal(camps[0].dateText, 'June 17–18 and June 28 – July 2, 2027, 2 weeks')
  assert.equal(camps[0].runs[0].startIso, '2027-06-17T09:00:00-06:00')
})

test('Codex #1: adjacent weekly sessions stay separate (one range and one run per session)', () => {
  const summer = { id: 52, title: 'Summer Camp 2027', time_slot: '9:00 AM - 3:00 PM', age_range: '4 - 12 Years', mode: 'weeks', weekly_rate: '370',
    sessions: [
      { start_date: '2027-06-14', end_date: '2027-06-20', price: 370 },
      { start_date: '2027-06-21', end_date: '2027-06-27', price: 470 },
    ] }
  const { camps } = upcomingFromRows([summer], at('2027-06-01T12:00:00-06:00'))
  assert.equal(camps[0].dateText, 'June 14–20 and June 21–27, 2027, 2 weeks')
  assert.equal(camps[0].runs.length, 2)
  assert.deepEqual(camps[0].runs.map((r) => r.price), [370, 470])
})

test('Codex #4: per-run numeric price; weekly session without a price falls back to weekly_rate, else omitted', async () => {
  const { campEvents } = await import('../src/lib/upcoming-camps.js')
  const summer = { id: 53, title: 'Summer', time_slot: null, age_range: '4 - 12 Years', mode: 'weeks', weekly_rate: null,
    sessions: [{ start_date: '2027-06-14', end_date: '2027-06-18', price: 470 }, { start_date: '2027-06-21', end_date: '2027-06-25' }] }
  const { camps } = upcomingFromRows([summer, rows[3]], at('2027-06-01T12:00:00-06:00'))
  const base = { '@context': 'https://schema.org', '@type': 'Event', location: { name: 'BIM' } }
  const events = campEvents(camps, base)
  assert.equal(events.length, 2)
  assert.deepEqual(events[0].offers, { '@type': 'Offer', url: 'https://www.campsforkidsidaho.com/camp/53', price: '470', priceCurrency: 'USD' })
  assert.equal(events[1].offers, undefined)
  assert.equal(events[0].location.name, 'BIM')
  const winter = campEvents(upcomingFromRows(rows, at('2026-12-19T12:00:00-07:00')).camps, base)
  assert.equal(winter.length, 3)
  assert.ok(winter.every((e) => e.offers.price === '87'))
})
