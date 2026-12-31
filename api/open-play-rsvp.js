// Vercel Function: POST /api/open-play-rsvp
// Homepage RSVP for "Let's Play: Organized Open Play", Fri Jan 29, 2027, 6-8 PM (Duncan, 2026-12-30).
// Emails each RSVP to this event's organizer inbox (Duncan's change, 2026-12-30) via Mailjet v3.1, using the same
// Mailjet env vars as /api/contact: MAILJET_API_KEY, MAILJET_SECRET_KEY, CONTACT_FROM. Reply-To is the guest.
// Not stored in Supabase: public.bim_submit_rsvp only accepts the event 'trunk-or-treat-2026', and adding one needs a migration.
// Never logs guest details.
export const RSVP_TO = 'reeserichardson005@gmail.com'
export const CLOSES_AT = Date.parse('2027-01-30T03:00:00Z') // Jan 29, 2027 8:00 PM America/Boise
const CLOSED_MSG = 'RSVPs for this event are closed. Thanks for your interest!'
const MAX_BODY_BYTES = 10_000
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

/** Returns { ok: true, value } or { ok: false, status, message, silent? }. */
export function validateRsvp(b) {
  const bad = (message, status = 400) => ({ ok: false, status, message })
  if (!b || typeof b !== 'object' || Array.isArray(b)) return bad('Invalid request')
  if (b.company || b.hp_field) return { ok: false, status: 200, message: 'Thanks!', silent: true } // honeypot
  const str = (v) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')
  const firstName = str(b.firstName).replace(/\s+/g, ' ')
  const email = str(b.email)
  const peopleRaw = str(b.people)
  if (!firstName) return bad('Please enter your first name.')
  if (firstName.length > 60 || /[\u0000-\u001f\u007f]/.test(firstName)) return bad('Please enter your first name.')
  if (!email || email.length > 200 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) return bad('Please enter a valid email address.')
  if (!/^\d{1,2}$/.test(peopleRaw) || Number(peopleRaw) < 1 || Number(peopleRaw) > 20) return bad('Please enter how many people are coming (1–20).')
  return { ok: true, value: { firstName, email, people: Number(peopleRaw) } }
}

export function buildMailjetMessage(v, { from, to = RSVP_TO }) {
  const rows = [['First name', v.firstName], ['Email', v.email], ['People attending', String(v.people)]]
  const event = "Let's Play: Organized Open Play, Friday, January 29, 2027, 6-8 PM, Bodies in Motion, 729 W. Diamond St, Boise"
  const text = rows.map(([k, x]) => k + ': ' + x).join('\n') + '\n\nEvent: ' + event
  const html = '<p>' + rows.map(([k, x]) => '<b>' + k + ':</b> ' + esc(x)).join('<br>') + '</p><p><b>Event:</b> ' + esc(event) + '</p>'
  return {
    Messages: [{
      From: from,
      To: [{ Email: to }],
      ReplyTo: { Email: v.email, Name: v.firstName },
      Subject: 'Open Play RSVP (Jan 29): ' + v.firstName + ' (' + v.people + (v.people === 1 ? ' person' : ' people') + ')',
      TextPart: text,
      HTMLPart: html,
      CustomID: 'bim-website-open-play-rsvp',
    }],
  }
}

const ALLOWED_HOSTS = new Set(['bodiesinmotionidaho.com', 'www.bodiesinmotionidaho.com', 'localhost', '127.0.0.1'])
export function originAllowed(req) {
  const o = req.headers.origin
  if (!o) return true
  try {
    const h = new URL(o).hostname
    if (ALLOWED_HOSTS.has(h)) return true
    const self = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(':')[0]
    return !!self && h === self
  } catch { return false }
}

const hits = new Map()
export function rateLimited(req, now = Date.now()) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim()
  const recent = (hits.get(ip) || []).filter((t) => now - t < 600_000)
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 5000) hits.clear()
  return recent.length > 5
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body
  if (typeof req.body === 'string') {
    if (Buffer.byteLength(req.body) > MAX_BODY_BYTES) throw Object.assign(new Error('too large'), { status: 413 })
    return JSON.parse(req.body || '{}')
  }
  const chunks = []
  let size = 0
  for await (const c of req) {
    size += c.length
    if (size > MAX_BODY_BYTES) throw Object.assign(new Error('too large'), { status: 413 })
    chunks.push(c)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
}

export default async function handler(req, res, now = Date.now()) {
  const done = (status, ok, msg) => res.status(status).json({ ok, message: msg })
  if (req.method !== 'POST') return res.status(405).setHeader('Allow', 'POST').json({ ok: false, message: 'Method not allowed' })
  if (!String(req.headers['content-type'] || '').includes('application/json')) return done(415, false, 'Invalid request')
  if (!originAllowed(req)) return done(403, false, 'Invalid request')
  if (rateLimited(req)) return done(429, false, 'Too many RSVPs from this connection. Please try again later.')
  if (now >= CLOSES_AT) return done(410, false, CLOSED_MSG)

  let b
  try { b = await readJson(req) } catch { return done(400, false, 'Invalid request') }
  const v = validateRsvp(b)
  if (!v.ok) return done(v.status, !!v.silent, v.message)

  const key = process.env.MAILJET_API_KEY
  const secret = process.env.MAILJET_SECRET_KEY
  const fromRaw = process.env.CONTACT_FROM
  if (!key || !secret || !fromRaw) {
    console.error('[open-play-rsvp] not configured', { key: !!key, secret: !!secret, from: !!fromRaw })
    return done(503, false, 'RSVPs cannot be sent right now.')
  }
  const m = fromRaw.match(/^\s*(?:"?([^"<]*?)"?\s*)?<([^>]+)>\s*$/)
  const from = m ? { Email: m[2].trim(), Name: (m[1] || 'Bodies in Motion Website').trim() } : { Email: fromRaw.trim(), Name: 'Bodies in Motion Website' }
  try {
    const r = await fetch('https://api.mailjet.com/v3.1/send', {
      method: 'POST',
      headers: { Authorization: 'Basic ' + Buffer.from(key + ':' + secret).toString('base64'), 'Content-Type': 'application/json' },
      body: JSON.stringify(buildMailjetMessage(v.value, { from })),
    })
    const j = await r.json().catch(() => ({}))
    const m0 = j?.Messages?.[0]
    if (!r.ok || m0?.Status !== 'success') {
      console.error('[open-play-rsvp] mailjet failed', { http: r.status, status: m0?.Status })
      return done(502, false, 'Delivery failed.')
    }
    console.log('[open-play-rsvp] mailjet accepted', { people: v.value.people, messageId: m0?.To?.[0]?.MessageID })
  } catch (err) { console.error('[open-play-rsvp] mailjet request error', err?.name || 'error'); return done(502, false, 'Delivery failed.') }
  return done(200, true, 'Thanks! Your RSVP is in. We can’t wait to play with you on January 29!')
}
