// Open play season switch (Duncan 2026-12-19): summer hours start the day after the Boise School District's last day
// of school; fall/winter hours return on the district's first day of school (assumed, same rule in reverse).
//
// UPDATE EACH YEAR: when the district publishes the next calendar (boiseschools.org → School Calendars & Bell Times),
// add its row below, using ONLY dates from the district's own calendar. `node --test scripts/school-calendar.test.mjs`
// starts failing 120 days before the last listed school year ends, and the build prints a warning, so this is not
// forgotten. Until the next row exists, summer hours end on an ESTIMATE (same weekday 52 weeks after this year's first
// day, minus a day) so search engines never keep summer hours into the fall.
//
// Plain JS so the node test can import it; src/lib/site.ts re-exports it.

/** @type {{ year: string, firstDay: string, lastDay: string }[]} */
export const BOISE_SCHOOL_YEARS = [
  // 2026-27: first day Aug 12, 2026 (K-12); last day May 21, 2027 (K-12). Source: district 2026-2027 calendar,
  // linked from https://www.boiseschools.org/205185_3 (checked 2026-12-19).
  { year: '2026-27', firstDay: '2026-08-12', lastDay: '2027-05-21' },
]

/** Days of warning before the last listed school year ends. */
export const CALENDAR_WARNING_DAYS = 120

const DAY = 86400000
const shift = (ymd, days) => new Date(Date.parse(`${ymd}T12:00:00Z`) + days * DAY).toISOString().slice(0, 10)

const BOISE_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Boise', year: 'numeric', month: '2-digit', day: '2-digit' })
/** Today's calendar date in Boise (YYYY-MM-DD), whatever time of day or server time zone. */
export const boiseToday = (now = Date.now()) => BOISE_DAY.format(new Date(now))

/** Whole Boise calendar days from today until the last listed school year's last day (negative once it has passed). */
export function daysOfCalendarLeft(years = BOISE_SCHOOL_YEARS, now = Date.now()) {
  const last = years.map((y) => y.lastDay).sort().pop()
  return Math.round((Date.parse(`${last}T12:00:00Z`) - Date.parse(`${boiseToday(now)}T12:00:00Z`)) / DAY)
}

/** True from CALENDAR_WARNING_DAYS (inclusive) before the last listed school day: time to add the next year. */
export function calendarNeedsUpdate(years = BOISE_SCHOOL_YEARS, now = Date.now()) {
  return daysOfCalendarLeft(years, now) <= CALENDAR_WARNING_DAYS
}

const FALL_WINTER_SPEC = [
  { dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday'], opens: '09:30', closes: '19:00' },
  { dayOfWeek: ['Friday'], opens: '09:30', closes: '18:00' },
  { dayOfWeek: ['Saturday', 'Sunday'], opens: '09:30', closes: '17:00' },
]
const SUMMER_SPEC = [
  { dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '09:30', closes: '18:00' },
  { dayOfWeek: ['Saturday', 'Sunday'], opens: '09:30', closes: '17:00' },
]

/**
 * Open play hours for JSON-LD with validFrom/validThrough per season, so search engines switch seasons on the right
 * dates without a rebuild. Must match OPEN_PLAY_HOURS in site.ts.
 */
export function openPlayHoursSpec(years = BOISE_SCHOOL_YEARS) {
  const sorted = [...years].sort((a, b) => (a.firstDay < b.firstDay ? -1 : 1))
  return sorted.flatMap((y, i) => {
    const next = sorted[i + 1]
    const fall = FALL_WINTER_SPEC.map((h) => ({
      '@type': 'OpeningHoursSpecification',
      name: 'Open play (fall/winter)',
      ...h,
      validFrom: y.firstDay,
      validThrough: y.lastDay,
    }))
    const summer = SUMMER_SPEC.map((h) => ({
      '@type': 'OpeningHoursSpecification',
      name: 'Open play (summer)',
      ...h,
      validFrom: shift(y.lastDay, 1),
      validThrough: shift(next ? next.firstDay : shift(y.firstDay, 364), -1),
    }))
    return [...fall, ...summer]
  })
}

export const OPEN_PLAY_HOURS_SPEC = openPlayHoursSpec()

// Loud reminder in every build once the calendar is close to running out (does not fail the build).
if (calendarNeedsUpdate()) {
  console.warn(
    `[school-calendar] Only ${daysOfCalendarLeft()} days left on the Boise School District calendar in src/lib/school-calendar.js. Add the next school year from boiseschools.org.`,
  )
}
