// Upcoming camp days, read live from the Camps for Kids Idaho (CFK) app.
//
// Why this exists: /camps used to list camps from a hand-typed array that was filtered at BUILD time.
// The site only rebuilds when someone merges, so after Nov 19 the page kept showing Thanksgiving Break
// Camp (Nov 23–25) and never showed Winter Break Camp. CFK is the source of truth for camp dates and
// prices, so the list now comes from its `camps` table (shared Supabase project), filtered by the
// current time wherever it runs:
//   - at build time (src/pages/camps.astro) so the HTML and Event JSON-LD have real dates,
//   - in /api/upcoming-camps (Vercel Function, cached a few minutes) which the page calls on load,
//     so the list stays current with no rebuild,
//   - in the browser, which also drops any built card whose last day has ended if the API call fails.
//
// Plain JS (not TS) so the Vercel Function, the Astro page and the browser script share one copy.
// Never hardcode camp dates or prices here.

export const CFK_CAMP_URL = 'https://www.campsforkidsidaho.com/camp'

// Only the columns the page needs. Never select pricing.member_codes (promo codes) or anything else.
export const CAMP_SELECT = [
  'id',
  'title',
  'description',
  'time_slot',
  'age_range',
  'mode:form_config->>date_selection_mode',
  'available_days:form_config->available_days',
  'sessions:form_config->sessions',
  'daily_rate:form_config->pricing->>base_daily_rate',
  'weekly_rate:form_config->pricing->>weekly_rate',
  'sibling_pct:form_config->pricing->sibling_discount->>value',
  'before_care:form_config->pricing->>before_camp_care',
  'after_care:form_config->pricing->>after_camp_care',
  'lunch_rate:form_config->pricing->>lunch_daily_rate',
  'show_care:form_config->field_toggles->>show_extended_care',
  'show_lunch:form_config->field_toggles->>show_lunch_options',
  'no_after_care:form_config->no_after_care_dates',
].join(',')

/** Fetch the active camp rows from the CFK Supabase project (publishable key; camps are publicly readable). */
export async function fetchCampRows(supabaseUrl, key, { timeoutMs = 8000 } = {}) {
  if (!supabaseUrl || !key) throw new Error('Supabase URL or key is not set')
  const url = `${supabaseUrl.replace(/\/$/, '')}/rest/v1/camps?select=${encodeURIComponent(CAMP_SELECT)}&is_active=eq.true&order=id`
  const r = await fetch(url, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (!r.ok) throw new Error(`CFK camps request failed: ${r.status} ${(await r.text()).slice(0, 200)}`)
  const rows = await r.json()
  if (!Array.isArray(rows)) throw new Error('CFK camps response was not a list')
  return rows
}

const TZ = 'America/Boise'

/** UTC offset ("-07:00") for a Boise calendar date, so DST is handled without a hardcoded offset. */
export function boiseOffset(ymd) {
  const probe = new Date(`${ymd}T12:00:00Z`)
  const name = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' })
    .formatToParts(probe)
    .find((p) => p.type === 'timeZoneName')?.value // "GMT-07:00"
  const m = /GMT([+-]\d{2}):?(\d{2})?/.exec(name || '')
  return m ? `${m[1]}:${m[2] || '00'}` : '-07:00'
}

/** "9:00 AM - 3:00 PM" → { start: '09:00', end: '15:00', startHour: 9 }. Defaults to 9–3 (CFK's default). */
export function parseTimeSlot(slot) {
  const times = [...String(slot || '').matchAll(/(\d{1,2})(?::(\d{2}))?\s*([AaPp])\.?[Mm]/g)].map((m) => {
    let h = Number(m[1]) % 12
    if (/p/i.test(m[3])) h += 12
    return `${String(h).padStart(2, '0')}:${m[2] || '00'}`
  })
  const start = times[0] || '09:00'
  const end = times[1] || '15:00'
  return { start, end, startHour: Number(start.slice(0, 2)) }
}

/** "5 - 12 Years" → "5–12". Anything unexpected is shown as CFK wrote it. */
export function formatAges(ageRange) {
  const m = /(\d+)\s*[-–to]+\s*(\d+)/.exec(String(ageRange || ''))
  if (m) return `${m[1]}–${m[2]}`
  return String(ageRange || '').trim()
}

/** "9:00 AM - 3:00 PM" → "9:00 am–3:00 pm" (the site's style). */
export function formatTimeSlot(slot) {
  const s = String(slot || '9:00 AM - 3:00 PM').trim()
  return s.replace(/\s*[-–]\s*/, '–').replace(/\b(AM|PM)\b/g, (x) => x.toLowerCase())
}

const isoAt = (ymd, hhmm) => `${ymd}T${hhmm}:00${boiseOffset(ymd)}`
const ms = (ymd, hhmm) => Date.parse(isoAt(ymd, hhmm))

const MONTH = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' })
const day = (ymd) => Number(ymd.slice(8, 10))
const month = (ymd) => MONTH.format(new Date(`${ymd}T12:00:00Z`))
const year = (ymd) => ymd.slice(0, 4)
const nextDay = (ymd) => new Date(Date.parse(`${ymd}T12:00:00Z`) + 86400000).toISOString().slice(0, 10)

/**
 * Sorted YYYY-MM-DD dates → "December 21–24, December 28–31, 2026 and January 4, 2027".
 * Consecutive days are joined into a range; the year is added once per year.
 */
export function dateRuns(dates) {
  const runs = []
  for (const d of [...new Set(dates)].sort()) {
    const last = runs[runs.length - 1]
    if (last && nextDay(last.to) === d) last.to = d
    else runs.push({ from: d, to: d })
  }
  return runs
}

export function formatDateRuns(dates) {
  return formatRanges(dateRuns(dates))
}

/** [{ from, to }] (sorted, YYYY-MM-DD) → "June 14–20 and June 21–27, 2027". Each range stays separate, even when adjacent. */
export function formatRanges(runs) {
  const parts = runs.map((r, i) => {
    let text = month(r.from) + ' ' + day(r.from)
    if (r.to !== r.from) text += month(r.to) === month(r.from) ? `–${day(r.to)}` : ` – ${month(r.to)} ${day(r.to)}`
    const nextRun = runs[i + 1]
    if (!nextRun || year(nextRun.from) !== year(r.to)) text += `, ${year(r.to)}`
    return text
  })
  if (parts.length <= 1) return parts.join('')
  return parts.slice(0, -1).join('; ') + ' and ' + parts[parts.length - 1]
}

const SHORT = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const shortDate = (ymd) => SHORT.format(new Date(`${ymd}T12:00:00Z`))
const listJoin = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

const spanDays = (from, to) => {
  const out = []
  for (let d = from; d <= to; d = nextDay(d)) out.push(d)
  return out
}

const cleanTitle = (t) => String(t || '').replace(/\s*[-–]\s*Camp Day\s*$/i, '').trim()
const cleanText = (t) =>
  String(t || '')
    .replace(/\s+/g, ' ')
    .trim()
const money = (n) => {
  const v = Number(n)
  if (!Number.isFinite(v) || v <= 0) return null
  return Number.isInteger(v) ? `$${v}` : `$${v.toFixed(2)}`
}

/**
 * Turn CFK camp rows into what the site shows, keeping only days/sessions that have not ended yet.
 * Daytime camps go in `camps`; evening events (start at 4 PM or later, e.g. Parents' Night Out) go in
 * `evenings`. Both are sorted by their next date.
 */
export function upcomingFromRows(rows, now = Date.now()) {
  const camps = []
  const evenings = []
  for (const row of rows || []) {
    const slot = parseTimeSlot(row.time_slot)
    let dates = []
    let priceText = null
    let endDate = null
    let weekCount = 0
    let ranges = []
    if (row.mode === 'weeks') {
      const sessions = (Array.isArray(row.sessions) ? row.sessions : []).filter(
        (s) => s && s.start_date && s.end_date && now < ms(s.end_date, slot.end),
      )
      if (!sessions.length) continue
      // Each session keeps its identity (adjacent sessions stay separate) and only its days still to come, so an
      // in-progress week doesn't list days already gone.
      for (const s of sessions) {
        const left = []
        for (let d = s.start_date; d <= s.end_date; d = nextDay(d)) if (now < ms(d, slot.end)) left.push(d)
        if (!left.length) continue
        dates.push(...left)
        ranges.push({ from: left[0], to: left[left.length - 1], price: Number(s.price) || Number(row.weekly_rate) || null })
      }
      ranges.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0))
      endDate = sessions.map((s) => s.end_date).sort().pop()
      weekCount = sessions.length
      const prices = sessions.map((s) => Number(s.price) || Number(row.weekly_rate)).filter((p) => p > 0)
      const low = prices.length ? Math.min(...prices) : null
      priceText = low ? `${prices.some((p) => p !== low) ? 'from ' : ''}${money(low)} per week` : null
      dates = [...new Set(dates)].sort()
    } else {
      dates = (Array.isArray(row.available_days) ? row.available_days : [])
        .map((d) => (typeof d === 'string' ? d : d?.date))
        .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && now < ms(d, slot.end))
        .sort()
      if (!dates.length) continue
      endDate = dates[dates.length - 1]
      ranges = dateRuns(dates).map((r) => ({ ...r, price: Number(row.daily_rate) || null }))
      const rate = money(row.daily_rate)
      priceText = rate ? `${rate} per ${slot.startHour >= 16 ? 'child' : 'day'}` : null
    }
    const item = {
      id: row.id,
      title: cleanTitle(row.title),
      firstDate: dates[0],
      lastDate: endDate,
      dayCount: row.mode === 'weeks' ? null : dates.length,
      // Real remaining ranges, never one span over gaps: weekly camps list each session's remaining days plus a week
      // count ("June 14–18; June 28 – July 2, 2027, 2 weeks"); day camps list their days.
      dateText:
        row.mode === 'weeks'
          ? `${formatRanges(ranges)}, ${weekCount} ${weekCount === 1 ? 'week' : 'weeks'}`
          : formatDateRuns(dates),
      startIso: isoAt(dates[0], slot.start),
      endIso: isoAt(endDate, slot.end),
      endsAt: ms(endDate, slot.end),
      // One entry per weekly session, or per stretch of consecutive camp days (e.g. Dec 21–24, Dec 28–31, Jan 4), so
      // structured data never claims camp on the holidays in between; each carries its own numeric price (or null).
      runs: ranges.map((r) => ({ startIso: isoAt(r.from, slot.start), endIso: isoAt(r.to, slot.end), price: r.price })),
      time: formatTimeSlot(row.time_slot),
      ages: formatAges(row.age_range),
      priceText,
      price: row.mode === 'weeks' ? null : Number(row.daily_rate) || null,
      siblingPct: Number(row.sibling_pct) || null,
      // Per-day add-ons, only when the camp offers them (CFK's toggles: missing/true = offered) and has a rate.
      addOns: {
        beforeCare: String(row.show_care) === 'false' ? null : Number(row.before_care) || null,
        afterCare: String(row.show_care) === 'false' ? null : Number(row.after_care) || null,
        // Upcoming camp days with no after care (CFK form_config.no_after_care_dates, e.g. early-close holidays).
        noAfterCareDates: (Array.isArray(row.no_after_care) ? row.no_after_care : []).filter((d) => dates.includes(d)).sort(),
        lunch: String(row.show_lunch) === 'false' ? null : Number(row.lunch_rate) || null,
      },
      blurb: cleanText(row.description),
      url: `${CFK_CAMP_URL}/${row.id}`,
    }
    ;(slot.startHour >= 16 ? evenings : camps).push(item)
  }
  const byDate = (a, b) => (a.firstDate < b.firstDate ? -1 : a.firstDate > b.firstDate ? 1 : a.id - b.id)
  return { camps: camps.sort(byDate), evenings: evenings.sort(byDate) }
}

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

/** One template for the camp cards, used by the build and by the browser refresh. */
export function renderCampCards(camps) {
  if (!camps.length) {
    return `<p class="camp-empty">No camp days are open for registration right now. Check <a href="${CFK_CAMP_URL}" target="_blank" rel="noopener noreferrer">Camps for Kids Idaho</a> or call us at (208) 381-0587 for the next date.</p>`
  }
  const cards = camps.map((c) => {
    const meta = [c.dateText, c.time, c.ages ? `Ages ${c.ages}` : null, c.priceText].filter(Boolean).map(esc).join(' · ')
    const a = c.addOns || {}
    const extras = [
      a.beforeCare ? `before care (7:30–9:00 am) ${money(a.beforeCare)}` : null,
      a.afterCare
        ? `after care (3:00–6:00 pm) ${money(a.afterCare)}` +
          (a.noAfterCareDates?.length ? ` (not offered on ${listJoin(a.noAfterCareDates.map(shortDate))})` : '')
        : null,
      a.lunch ? `lunch ${money(a.lunch)}` : null,
    ].filter(Boolean)
    const addOnLine = [
      extras.length ? `Optional, per day: ${extras.join(', ')}` : null,
      c.siblingPct ? `${c.siblingPct}% off for each additional sibling` : null,
    ].filter(Boolean).join('. ')
    const label = c.dayCount && c.dayCount > 1 ? 'Register for this camp' : c.dayCount === 1 ? 'Register for this camp day' : 'Register for this camp'
    return (
      `<li class="camp-card" data-ends="${c.endsAt}">` +
      `<h3>${esc(c.title)}</h3>` +
      `<p class="camp-card__meta">${meta}</p>` +
      (addOnLine ? `<p class="camp-card__addons">${esc(addOnLine)}.</p>` : '') +
      (c.blurb ? `<p>${esc(c.blurb)}</p>` : '') +
      `<a class="btn-primary" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${label}</a>` +
      `</li>`
    )
  })
  return `<ul class="camp-list">${cards.join('')}</ul>`
}

const LONG = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

/** The "evening out" line under the camp list: next Parents' Night Out from CFK, or a plain link. */
export function renderEveningNote(evenings) {
  const next = evenings[0]
  if (!next) return `Looking for an evening out? See <a href="/parents-night-out">Parents’ Night Out</a>.`
  const when = LONG.format(new Date(`${next.firstDate}T12:00:00Z`))
  return `Looking for an evening out? <a href="${esc(next.url)}" target="_blank" rel="noopener noreferrer">${esc(eveningTitle(next.title))}</a> is on ${esc(when)}. More about <a href="/parents-night-out">Parents’ Night Out</a>.`
}

/** "Parents' Night out - Pajama Jam" → "Pajama Jam – Parents’ Night Out". Other titles are left as CFK wrote them. */
export function eveningTitle(title) {
  const m = /^\s*Parents[’']?\s*Night\s*Out\s*[-–:]\s*(.+?)\s*$/i.exec(String(title || ''))
  return m ? `${m[1]} – Parents’ Night Out` : String(title || '').trim()
}

/**
 * The featured evening block on /parents-night-out: the next evening event from CFK, or a
 * "next date coming soon" block when CFK has none. Used by the build and by the browser refresh.
 */
export function renderEveningFeature(next) {
  if (!next) {
    return (
      `<h2>Next Parents’ Night Out</h2>` +
      `<p>The next date is coming soon. Each evening has its own theme, posted at Camps for Kids Idaho when registration opens.</p>` +
      `<ul class="bullets"><li><strong>Usually:</strong> 5:00–9:00 PM for ages 4–11, with dinner included</li>` +
      `<li><strong>Questions:</strong> call <a href="tel:+12083810587">(208) 381-0587</a></li></ul>` +
      `<div class="stub-actions"><a class="btn-primary" href="${CFK_CAMP_URL}" target="_blank" rel="noopener noreferrer">See dates at Camps for Kids Idaho</a></div>`
    )
  }
  const when = LONG.format(new Date(`${next.firstDate}T12:00:00Z`))
  const more = next.dayCount > 1 ? ` (and ${next.dayCount - 1} more ${next.dayCount === 2 ? 'date' : 'dates'})` : ''
  let cost = next.priceText ? esc(next.priceText) : ''
  if (cost && next.price && next.siblingPct) {
    const sib = Math.round(next.price * (100 - next.siblingPct)) / 100
    cost += `; ${esc(next.siblingPct)}% sibling discount (${esc(money(sib))} per additional sibling)`
  }
  const items = [
    `<li><strong>Date:</strong> ${esc(when)}${esc(more)}</li>`,
    `<li><strong>Time:</strong> ${esc(next.time)}</li>`,
    next.ages ? `<li><strong>For:</strong> ages ${esc(next.ages)}</li>` : '',
    cost ? `<li><strong>Cost:</strong> ${cost}</li>` : '',
  ].join('')
  return (
    `<h2>${esc(eveningTitle(next.title))}</h2>` +
    (next.blurb ? `<p>${esc(next.blurb)}</p>` : '') +
    `<ul class="bullets">${items}</ul>` +
    `<div class="stub-actions"><a class="btn-primary" href="${esc(next.url)}" target="_blank" rel="noopener noreferrer">Register for this evening</a></div>`
  )
}

/**
 * The "What's on" list on /open-play: gym specials typed in the page (dated, so they drop off on their own) plus
 * the camps and evening events CFK has open, sorted by date. Used by the build and by the browser refresh.
 * A special is { date: 'YYYY-MM-DD', endDate?: 'YYYY-MM-DD', title, note? } and counts as over after its last day.
 */
export function renderWhatsOn(camps, evenings, specials = [], now = Date.now()) {
  const items = []
  for (const s of specials || []) {
    const last = s.endDate || s.date
    if (!/^\d{4}-\d{2}-\d{2}$/.test(last || '') || now >= ms(nextDay(last), '00:00')) continue
    const when = s.endDate ? formatDateRuns(spanDays(s.date, s.endDate)) : LONG.format(new Date(`${s.date}T12:00:00Z`))
    items.push({ sort: s.date, html: `<strong>${esc(when)}</strong> — ${esc(s.title)}${s.note ? ` — ${esc(s.note)}` : ''}` })
  }
  for (const c of camps || []) {
    items.push({
      sort: c.firstDate,
      html:
        `<strong>${esc(c.dateText)}</strong> — ${esc(c.title)}. <a href="/camps">Camp details</a> · ` +
        `<a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">Register</a>`,
    })
  }
  for (const e of evenings || []) {
    items.push({
      sort: e.firstDate,
      html:
        `<strong>${esc(LONG.format(new Date(`${e.firstDate}T12:00:00Z`)))}</strong> — ` +
        `<a href="/parents-night-out">${esc(eveningTitle(e.title))}</a>. ` +
        `<a href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">Register</a>`,
    })
  }
  if (!items.length) {
    return `<p>Nothing special is on the calendar right now. See <a href="/camps">camps</a> and <a href="/parents-night-out">Parents’ Night Out</a> for what’s next.</p>`
  }
  items.sort((a, b) => (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0))
  return `<ul class="bullets">${items.map((i) => `<li>${i.html}</li>`).join('')}</ul>`
}

/**
 * Event JSON-LD for the camp list: one Event per run (see `runs`), built on `base` (the site's shared Event fields:
 * location, organizer, image, status). Used at build time and again in the browser after the live refresh, so the
 * structured data never lags the visible cards. `offers` is left out when CFK has no price for that run.
 */
export function campEvents(camps, base = {}) {
  return (camps || []).flatMap((c) =>
    (c.runs || []).map((r) => {
      const ev = {
        ...base,
        name: c.title,
        description: `${c.blurb ? c.blurb + ' ' : ''}Ages ${c.ages}, ${c.time}. All dates: ${c.dateText}.`,
        startDate: r.startIso,
        endDate: r.endIso,
        typicalAgeRange: String(c.ages || '').replace('–', '-'),
      }
      delete ev.offers
      if (r.price) ev.offers = { '@type': 'Offer', url: c.url, price: String(r.price), priceCurrency: 'USD' }
      return ev
    }),
  )
}
