// node --test scripts/apply.test.mjs — job application endpoint (/api/apply) validation and Mailjet payload.
import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import handler, { validateApplication, safeFilename, buildMailjetMessage, MAX_RESUME_BYTES } from '../api/apply.js'
import { DEFAULT_POSITION, ACTIVE_OPENINGS, allowedPositions, showPositionDropdown } from '../src/lib/open-positions.js'

const pdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n%%EOF\n')
const doc = Buffer.concat([Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), Buffer.alloc(64)])
const docx = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('....[Content_Types].xml....word/document.xml....')])
const b64 = (b) => b.toString('base64')
const good = (resume = { name: 'Jane Doe Resume.pdf', data: b64(pdf) }) => ({
  name: 'Jane Doe', email: 'jane@example.com', phone: '(208) 555-0100', position: 'General Motioneer Application', note: 'Weekday afternoons',
  company: '', resume,
})

test('valid PDF application passes and keeps fields', () => {
  const v = validateApplication(good())
  assert.equal(v.ok, true)
  assert.equal(v.value.position, 'General Motioneer Application')
  assert.equal(v.value.resume.ext, 'pdf')
  assert.equal(v.value.resume.filename, 'Jane Doe Resume.pdf')
  assert.ok(v.value.resume.buf.equals(pdf))
})
test('valid DOC and DOCX pass', () => {
  assert.equal(validateApplication(good({ name: 'r.doc', data: b64(doc) })).ok, true)
  assert.equal(validateApplication(good({ name: 'R.DOCX', data: b64(docx) })).ok, true)
  assert.equal(validateApplication(good({ name: 'r.pdf', data: 'data:application/pdf;base64,' + b64(pdf) })).ok, true)
})
test('missing or empty resume is rejected', () => {
  const a = good(); delete a.resume
  assert.match(validateApplication(a).message, /attach your resume/)
  assert.equal(validateApplication(good({ name: 'r.pdf', data: '' })).ok, false)
  assert.equal(validateApplication(good({ name: 'r.pdf', data: b64(Buffer.alloc(0)) })).ok, false)
})
test('disallowed extensions are rejected', () => {
  for (const name of ['resume.exe', 'resume.html', 'resume.png', 'resume', 'resume.pdf.exe', 'resume.js']) {
    const v = validateApplication(good({ name, data: b64(pdf) }))
    assert.equal(v.ok, false, name)
    assert.match(v.message, /PDF, DOC or DOCX/)
  }
})
test('bad magic bytes are rejected (renamed exe/html/zip)', () => {
  const exe = Buffer.from('MZ\x90\x00\x03')
  const html = Buffer.from('<html><script>alert(1)</script></html>')
  const zip = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('xl/workbook.xml')])
  assert.equal(validateApplication(good({ name: 'a.pdf', data: b64(exe) })).ok, false)
  assert.equal(validateApplication(good({ name: 'a.pdf', data: b64(html) })).ok, false)
  assert.equal(validateApplication(good({ name: 'a.doc', data: b64(pdf) })).ok, false)
  assert.equal(validateApplication(good({ name: 'a.docx', data: b64(zip) })).ok, false)
  assert.equal(validateApplication(good({ name: 'a.docx', data: b64(doc) })).ok, false)
})
test('oversized resume is rejected with 413', () => {
  const big = Buffer.concat([pdf, Buffer.alloc(MAX_RESUME_BYTES)])
  const v = validateApplication(good({ name: 'big.pdf', data: b64(big) }))
  assert.equal(v.ok, false)
  assert.equal(v.status, 413)
  const justOver = Buffer.concat([pdf, Buffer.alloc(MAX_RESUME_BYTES - pdf.length + 1)])
  assert.equal(validateApplication(good({ name: 'x.pdf', data: b64(justOver) })).status, 413)
  const exact = Buffer.concat([pdf, Buffer.alloc(MAX_RESUME_BYTES - pdf.length)])
  assert.equal(validateApplication(good({ name: 'x.pdf', data: b64(exact) })).ok, true)
})
test('required text fields are validated', () => {
  assert.equal(validateApplication({ ...good(), name: '  ' }).ok, false)
  assert.equal(validateApplication({ ...good(), email: 'not-an-email' }).ok, false)
  assert.equal(validateApplication({ ...good(), email: 'a@b"><script>' }).ok, false)
  assert.equal(validateApplication({ ...good(), phone: '' }).ok, false)
  assert.equal(validateApplication({ ...good(), phone: '12' }).ok, false)
  assert.equal(validateApplication({ ...good(), position: '' }).value.position, 'General Motioneer Application')
  assert.equal(validateApplication({ ...good(), position: 'CEO' }).ok, false)
  assert.equal(validateApplication({ ...good(), note: '' }).ok, true)
  assert.equal(validateApplication(null).ok, false)
})
test('honeypot is silently accepted', () => {
  const v = validateApplication({ ...good(), company: 'spam co' })
  assert.equal(v.ok, false)
  assert.equal(v.silent, true)
  assert.equal(v.status, 200)
})
test('filename is sanitized to safe ASCII and keeps the extension', () => {
  assert.equal(safeFilename('../../etc/pa ss wd.pdf', 'pdf'), 'pa ss wd.pdf')
  assert.equal(safeFilename('C:\\Users\\x\\résumé<script>.docx', 'docx'), 'resume_script_.docx')
  assert.equal(safeFilename('"evil"; name.doc', 'doc'), 'evil__ name.doc')
  assert.equal(safeFilename('....pdf', 'pdf'), 'resume.pdf')
  assert.equal(safeFilename('履歴書.pdf', 'pdf'), 'resume.pdf')
  assert.equal(safeFilename('a'.repeat(200) + '.pdf', 'pdf').length, 84)
  assert.equal(safeFilename('x.pdf\r\nBcc: a@b', 'pdf').includes('\n'), false)
})
test('Mailjet payload attaches the resume and sets ReplyTo to the applicant', () => {
  const v = validateApplication(good({ name: '../Jane <b>.docx', data: b64(docx) })).value
  const msg = buildMailjetMessage(v, { from: { Email: 'website@bodiesinmotionidaho.com', Name: 'BIM' }, to: 'help@bodiesinmotionidaho.com' }).Messages[0]
  assert.deepEqual(msg.To, [{ Email: 'help@bodiesinmotionidaho.com' }])
  assert.deepEqual(msg.ReplyTo, { Email: 'jane@example.com', Name: 'Jane Doe' })
  assert.equal(msg.Attachments.length, 1)
  assert.equal(msg.Attachments[0].ContentType, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
  assert.equal(msg.Attachments[0].Filename, 'Jane _b_.docx')
  assert.ok(Buffer.from(msg.Attachments[0].Base64Content, 'base64').equals(docx))
  assert.match(msg.Subject, /^Job application: General Motioneer Application \(Jane Doe\)$/)
  assert.match(msg.TextPart, /Weekday afternoons/)
  assert.equal(msg.CustomID, 'bim-website-apply')
  const h = validateApplication({ ...good(), note: '<img src=x onerror=alert(1)>' }).value
  assert.ok(!buildMailjetMessage(h, { from: {}, to: 'x@y.z' }).Messages[0].HTMLPart.includes('<img'))
})

// ---- handler ----
function mockRes() {
  const r = { code: 0, body: null, headers: {} }
  r.status = (c) => { r.code = c; return r }
  r.setHeader = (k, v) => { r.headers[k] = v; return r }
  r.json = (b) => { r.body = b; return r }
  r.end = () => r
  return r
}
let ip = 0
const req = (body, o = {}) => ({
  method: o.method || 'POST',
  headers: { 'content-type': 'application/json', 'x-forwarded-for': o.ip || '10.0.0.' + (++ip), ...(o.headers || {}) },
  body,
})
const realFetch = globalThis.fetch
const realEnv = { ...process.env }
let calls
beforeEach(() => {
  calls = []
  globalThis.fetch = async (url, init) => { calls.push({ url, init }); return { ok: true, status: 200, json: async () => ({ Messages: [{ Status: 'success', To: [{ MessageID: 1 }] }] }) } }
  process.env.MAILJET_API_KEY = 'k'; process.env.MAILJET_SECRET_KEY = 's'; process.env.CONTACT_FROM = 'Bodies in Motion Website <website@bodiesinmotionidaho.com>'
  delete process.env.CONTACT_TO
})
afterEach(() => { globalThis.fetch = realFetch; process.env = { ...realEnv } })

test('handler sends a valid application to help@ with the attachment', async () => {
  const res = mockRes()
  await handler(req(good()), res)
  assert.equal(res.code, 200)
  assert.equal(res.body.ok, true)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://api.mailjet.com/v3.1/send')
  const sent = JSON.parse(calls[0].init.body).Messages[0]
  assert.equal(sent.To[0].Email, 'help@bodiesinmotionidaho.com')
  assert.equal(sent.From.Email, 'website@bodiesinmotionidaho.com')
  assert.equal(sent.Attachments[0].Filename, 'Jane Doe Resume.pdf')
})
test('handler rejects missing resume, bad file, honeypot sends nothing', async () => {
  let res = mockRes(); const a = good(); delete a.resume
  await handler(req(a), res); assert.equal(res.code, 400)
  res = mockRes(); await handler(req(good({ name: 'x.pdf', data: b64(Buffer.from('<html>')) })), res); assert.equal(res.code, 400)
  res = mockRes(); await handler(req({ ...good(), company: 'bot' }), res); assert.equal(res.code, 200); assert.equal(res.body.ok, true)
  assert.equal(calls.length, 0)
})
test('handler: 405 for GET, 415 for non-JSON, 403 for foreign origin, preview origin allowed', async () => {
  let res = mockRes(); await handler(req(undefined, { method: 'GET' }), res); assert.equal(res.code, 405)
  res = mockRes(); await handler(req(good(), { headers: { 'content-type': 'multipart/form-data' } }), res); assert.equal(res.code, 415)
  res = mockRes(); await handler(req(good(), { headers: { origin: 'https://evil.example' } }), res); assert.equal(res.code, 403)
  res = mockRes(); await handler(req(good(), { headers: { origin: 'https://bodiesinmotionidaho.com' } }), res); assert.equal(res.code, 200)
  res = mockRes(); await handler(req(good(), { headers: { origin: 'https://bim-website-abc.vercel.app', 'x-forwarded-host': 'bim-website-abc.vercel.app' } }), res); assert.equal(res.code, 200)
  assert.equal(calls.length, 2)
})
test('handler: best-effort rate limit after 5 per IP', async () => {
  const codes = []
  for (let i = 0; i < 7; i++) { const res = mockRes(); await handler(req(good(), { ip: '10.9.9.9' }), res); codes.push(res.code) }
  assert.deepEqual(codes, [200, 200, 200, 200, 200, 429, 429])
})
test('handler: 503 when Mailjet is not configured, 502 when Mailjet fails; no applicant details logged', async () => {
  const logs = []
  const oe = console.error, ol = console.log
  console.error = (...a) => logs.push(JSON.stringify(a)); console.log = (...a) => logs.push(JSON.stringify(a))
  try {
    delete process.env.MAILJET_API_KEY
    let res = mockRes(); await handler(req(good()), res); assert.equal(res.code, 503)
    process.env.MAILJET_API_KEY = 'k'
    globalThis.fetch = async () => ({ ok: false, status: 400, json: async () => ({ Messages: [{ Status: 'error', Errors: [{ ErrorMessage: 'x' }] }] }) })
    res = mockRes(); await handler(req(good()), res); assert.equal(res.code, 502)
  } finally { console.error = oe; console.log = ol }
  const all = logs.join(' ')
  for (const pii of ['Jane', 'jane@example.com', '555-0100', 'Weekday', 'Resume.pdf']) assert.ok(!all.includes(pii), pii)
})
test('default config: general Motioneer application only, no dropdown', () => {
  assert.equal(DEFAULT_POSITION, 'General Motioneer Application')
  assert.deepEqual(ACTIVE_OPENINGS, [])
  assert.deepEqual(allowedPositions(), ['General Motioneer Application'])
  assert.equal(showPositionDropdown(), false)
  assert.equal(validateApplication(good()).value.position, 'General Motioneer Application')
  // no dropdown: a missing position is treated as the general application
  const a = good(); delete a.position
  assert.equal(validateApplication(a).value.position, 'General Motioneer Application')
  assert.equal(validateApplication({ ...good(), position: '' }).value.position, 'General Motioneer Application')
  // roles that are not actively listed are rejected
  assert.equal(validateApplication({ ...good(), position: 'Ninja Warrior Coach' }).ok, false)
  assert.equal(validateApplication({ ...good(), position: 'Other / General Application' }).ok, false)
})
test('with ACTIVE_OPENINGS configured: listed roles plus the general application are accepted', () => {
  const open = ['Preschool Teacher', 'Shuttle Driver']
  assert.deepEqual(allowedPositions(open), ['Preschool Teacher', 'Shuttle Driver', 'General Motioneer Application'])
  assert.equal(showPositionDropdown(open), true)
  assert.equal(validateApplication({ ...good(), position: 'Preschool Teacher' }, open).value.position, 'Preschool Teacher')
  assert.equal(validateApplication({ ...good(), position: 'Shuttle Driver' }, open).ok, true)
  assert.equal(validateApplication({ ...good(), position: 'General Motioneer Application' }, open).ok, true)
  assert.equal(validateApplication({ ...good(), position: 'Cafe Barista' }, open).ok, false)
  // dropdown mode: a missing position is not assumed
  assert.equal(validateApplication({ ...good(), position: '' }, open).ok, false)
  // duplicates and the general label inside the list don't create a one-item dropdown
  assert.deepEqual(allowedPositions(['General Motioneer Application']), ['General Motioneer Application'])
  assert.equal(showPositionDropdown(['General Motioneer Application']), false)
  assert.deepEqual(allowedPositions(['Cafe Barista', 'Cafe Barista', ' ']), ['Cafe Barista', 'General Motioneer Application'])
})
