// Vercel Function: POST /api/apply
// Job application form on /jobs (Brian, #bim-website, 2026-12-18; Duncan OK 2026-12-21). Emails the application with the
// applicant's resume attached to help@ via Mailjet's Send API v3.1, using the same env vars as /api/contact:
//   MAILJET_API_KEY, MAILJET_SECRET_KEY, CONTACT_FROM (required); CONTACT_TO (optional, defaults to help@).
// Never logs applicant details (name, email, phone, note, resume or filename).
import { DEFAULT_POSITION, allowedPositions } from '../src/lib/open-positions.js'
export const MAX_RESUME_BYTES = 3 * 1024 * 1024
const MAX_BODY_BYTES = 4_400_000 // Vercel rejects request bodies over 4.5 MB
const TO_DEFAULT = 'help@bodiesinmotionidaho.com'
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

const TYPES = {
  pdf: { mime: 'application/pdf', ok: (b) => b.subarray(0, 1024).includes('%PDF-') },
  doc: { mime: 'application/msword', ok: (b) => b.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) },
  docx: {
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    // ZIP container that holds the Word document part.
    ok: (b) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04 && b.includes('word/document.xml'),
  },
}

/** Safe ASCII attachment name that keeps the checked extension. */
export function safeFilename(name, ext) {
  let base = String(name || '').split(/[\\/]/).pop().replace(/\.[^.]*$/, '')
  base = base.normalize('NFKD').replace(/[^\x20-\x7e]/g, '').replace(/[^A-Za-z0-9._ -]/g, '_').replace(/^[.\s_-]+|[.\s]+$/g, '').slice(0, 80)
  return (base || 'resume') + '.' + ext
}

/** Returns { ok: true, value } or { ok: false, status, message, silent? }. */
export function validateApplication(b, openings) {
  const bad = (message, status = 400) => ({ ok: false, status, message })
  if (!b || typeof b !== 'object' || Array.isArray(b)) return bad('Invalid request')
  if (b.company) return { ok: false, status: 200, message: 'Thanks!', silent: true } // honeypot
  const str = (v) => (typeof v === 'string' ? v.trim() : '')
  const name = str(b.name).slice(0, 120)
  const email = str(b.email).slice(0, 200)
  const phone = str(b.phone).slice(0, 40)
  const allowed = allowedPositions(openings)
  // General-only mode has no dropdown, so a missing position means the general application.
  const position = str(b.position) || (allowed.length === 1 ? DEFAULT_POSITION : '')
  const note = str(b.note).slice(0, 3000)
  if (!name) return bad('Please enter your full name.')
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) return bad('Please enter a valid email address.')
  if (!phone || phone.replace(/\D/g, '').length < 7) return bad('Please enter your phone number.')
  if (!allowed.includes(position)) return bad('Please choose the position you are applying for.')

  const r = b.resume
  if (!r || typeof r !== 'object' || typeof r.data !== 'string' || !r.data) return bad('Please attach your resume (PDF, DOC or DOCX).')
  const filename = typeof r.name === 'string' ? r.name : ''
  const m = filename.toLowerCase().match(/\.([a-z0-9]+)$/)
  const ext = m && TYPES[m[1]] ? m[1] : null
  if (!ext) return bad('Your resume must be a PDF, DOC or DOCX file.')
  const data = r.data.replace(/^data:[^;,]*;base64,/, '')
  if (!/^[A-Za-z0-9+/\r\n]*={0,2}$/.test(data) || data.length > Math.ceil(MAX_RESUME_BYTES / 3) * 4 + 4) {
    return data.length > Math.ceil(MAX_RESUME_BYTES / 3) * 4 + 4 ? bad('Your resume is larger than 3 MB. Please upload a smaller file.', 413) : bad('Your resume could not be read. Please choose the file again.')
  }
  const buf = Buffer.from(data, 'base64')
  if (!buf.length) return bad('Your resume file is empty. Please choose the file again.')
  if (buf.length > MAX_RESUME_BYTES) return bad('Your resume is larger than 3 MB. Please upload a smaller file.', 413)
  if (!TYPES[ext].ok(buf)) return bad('That file does not look like a real PDF, DOC or DOCX. Please upload your resume as a PDF, DOC or DOCX.')
  return { ok: true, value: { name, email, phone, position, note, resume: { buf, ext, mime: TYPES[ext].mime, filename: safeFilename(filename, ext) } } }
}

export function buildMailjetMessage(v, { from, to }) {
  const rows = [['Name', v.name], ['Email', v.email], ['Phone', v.phone], ['Position', v.position]]
  const text = rows.map(([k, x]) => k + ': ' + x).join('\n') + '\n\nAvailability / note:\n' + (v.note || '(none)') + '\n\nResume attached: ' + v.resume.filename
  const html = '<p>' + rows.map(([k, x]) => '<b>' + k + ':</b> ' + esc(x)).join('<br>') + '</p><p><b>Availability / note:</b><br>' + (v.note ? esc(v.note).replace(/\n/g, '<br>') : '(none)') + '</p><p>Resume attached: ' + esc(v.resume.filename) + '</p>'
  return {
    Messages: [{
      From: from,
      To: [{ Email: to }],
      ReplyTo: { Email: v.email, Name: v.name },
      Subject: 'Job application: ' + v.position + ' (' + v.name + ')',
      TextPart: text,
      HTMLPart: html,
      Attachments: [{ ContentType: v.resume.mime, Filename: v.resume.filename, Base64Content: v.resume.buf.toString('base64') }],
      CustomID: 'bim-website-apply',
    }],
  }
}

const ALLOWED_HOSTS = new Set(['bodiesinmotionidaho.com', 'www.bodiesinmotionidaho.com', 'localhost', '127.0.0.1'])
function originAllowed(req) {
  const o = req.headers.origin
  if (!o) return true // non-browser clients; honeypot and validation still apply
  try {
    const h = new URL(o).hostname
    if (ALLOWED_HOSTS.has(h)) return true
    const self = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(':')[0]
    return !!self && h === self // Vercel preview deployments
  } catch { return false }
}

// Best-effort per-instance limit (serverless instances don't share memory): 5 submissions per IP per 10 minutes.
const hits = new Map()
function rateLimited(req, now = Date.now()) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim()
  const recent = (hits.get(ip) || []).filter((t) => now - t < 600_000)
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 5000) hits.clear()
  return recent.length > 5
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object') {
    if (Buffer.byteLength(JSON.stringify(req.body)) > MAX_BODY_BYTES) throw Object.assign(new Error('too large'), { status: 413 })
    return req.body
  }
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

export default async function handler(req, res) {
  const done = (status, ok, msg) => res.status(status).json({ ok, message: msg })
  if (req.method !== 'POST') return res.status(405).setHeader('Allow', 'POST').json({ ok: false, message: 'Method not allowed' })
  if (!String(req.headers['content-type'] || '').includes('application/json')) return done(415, false, 'Invalid request')
  if (!originAllowed(req)) return done(403, false, 'Invalid request')
  if (rateLimited(req)) return done(429, false, 'Too many applications from this connection. Please try again later.')

  let b
  try { b = await readJson(req) } catch (e) {
    return e?.status === 413 ? done(413, false, 'Your resume is larger than 3 MB. Please upload a smaller file.') : done(400, false, 'Invalid request')
  }
  const v = validateApplication(b)
  if (!v.ok) return done(v.status, !!v.silent, v.message)

  const key = process.env.MAILJET_API_KEY
  const secret = process.env.MAILJET_SECRET_KEY
  const fromRaw = process.env.CONTACT_FROM
  if (!key || !secret || !fromRaw) {
    console.error('[apply] not configured', { key: !!key, secret: !!secret, from: !!fromRaw })
    return done(503, false, 'Applications cannot be sent right now.')
  }
  const m = fromRaw.match(/^\s*(?:"?([^"<]*?)"?\s*)?<([^>]+)>\s*$/)
  const from = m ? { Email: m[2].trim(), Name: (m[1] || 'Bodies in Motion Website').trim() } : { Email: fromRaw.trim(), Name: 'Bodies in Motion Website' }
  const to = process.env.CONTACT_TO || TO_DEFAULT
  try {
    const r = await fetch('https://api.mailjet.com/v3.1/send', {
      method: 'POST',
      headers: { Authorization: 'Basic ' + Buffer.from(key + ':' + secret).toString('base64'), 'Content-Type': 'application/json' },
      body: JSON.stringify(buildMailjetMessage(v.value, { from, to })),
    })
    const j = await r.json().catch(() => ({}))
    const m0 = j?.Messages?.[0]
    const toDomain = String(to).split('@')[1]
    if (!r.ok || m0?.Status !== 'success') {
      console.error('[apply] mailjet failed', { http: r.status, status: m0?.Status, errors: m0?.Errors || j?.ErrorMessage || null, toDomain })
      return done(502, false, 'Delivery failed.')
    }
    console.log('[apply] mailjet accepted', { position: v.value.position, resumeType: v.value.resume.ext, toDomain, messageId: m0?.To?.[0]?.MessageID })
  } catch (err) { console.error('[apply] mailjet request error', err?.name || 'error'); return done(502, false, 'Delivery failed.') }
  return done(200, true, 'Thanks! Your application was sent.')
}
