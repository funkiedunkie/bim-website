import test from 'node:test'
import assert from 'node:assert/strict'
import handler, { validateRsvp, buildMailjetMessage, originAllowed, rateLimited, RSVP_TO, CLOSES_AT } from '../api/open-play-rsvp.js'

const good = (o = {}) => ({ firstName: 'Jamie', email: 'jamie@example.com', people: '3', ...o })

test('recipient is the event organizer inbox', () => {
  assert.equal(RSVP_TO, 'reeserichardson005@gmail.com')
})
test('closes at Jan 29 2027 8 PM Boise', () => {
  assert.equal(CLOSES_AT, Date.parse('2027-01-30T03:00:00Z'))
})
test('valid RSVP passes and normalizes', () => {
  const v = validateRsvp(good({ firstName: '  Jamie  ', people: 4 }))
  assert.deepEqual(v, { ok: true, value: { firstName: 'Jamie', email: 'jamie@example.com', people: 4 } })
})
test('required fields and ranges', () => {
  assert.equal(validateRsvp(good({ firstName: '' })).ok, false)
  assert.equal(validateRsvp(good({ firstName: 'a\u0007b' })).ok, false)
  assert.equal(validateRsvp(good({ email: '' })).ok, false)
  assert.equal(validateRsvp(good({ email: 'nope' })).ok, false)
  assert.equal(validateRsvp(good({ email: 'a b@example.com' })).ok, false)
  for (const p of ['', '0', '21', '2.5', '-1', 'two', '1e1']) assert.equal(validateRsvp(good({ people: p })).ok, false, p)
  assert.equal(validateRsvp(good({ people: '1' })).ok, true)
  assert.equal(validateRsvp(good({ people: '20' })).ok, true)
  assert.equal(validateRsvp(null).ok, false)
  assert.equal(validateRsvp([]).ok, false)
})
test('honeypot is silently accepted', () => {
  const v = validateRsvp(good({ company: 'bot' }))
  assert.equal(v.ok, false); assert.equal(v.silent, true); assert.equal(v.status, 200)
})
test('email goes to organizer with guest Reply-To and escaped HTML', () => {
  const m = buildMailjetMessage({ firstName: '<b>Jo</b>', email: 'jo@example.com', people: 2 }, { from: { Email: 'w@bodiesinmotionidaho.com', Name: 'BIM' } }).Messages[0]
  assert.deepEqual(m.To, [{ Email: 'reeserichardson005@gmail.com' }])
  assert.deepEqual(m.ReplyTo, { Email: 'jo@example.com', Name: '<b>Jo</b>' })
  assert.ok(m.HTMLPart.includes('&lt;b&gt;Jo&lt;/b&gt;'))
  assert.ok(!m.HTMLPart.includes('<b>Jo'))
  assert.match(m.Subject, /Jo.*2 people/)
})
test('origin check', () => {
  assert.equal(originAllowed({ headers: {} }), true)
  assert.equal(originAllowed({ headers: { origin: 'https://bodiesinmotionidaho.com' } }), true)
  assert.equal(originAllowed({ headers: { origin: 'https://evil.example' } }), false)
  assert.equal(originAllowed({ headers: { origin: 'https://preview.vercel.app', host: 'preview.vercel.app' } }), true)
  assert.equal(originAllowed({ headers: { origin: 'not a url' } }), false)
})

function mockRes() {
  const r = { statusCode: 200, body: null, headers: {} }
  r.status = (c) => { r.statusCode = c; return r }
  r.setHeader = (k, v) => { r.headers[k] = v; return r }
  r.json = (b) => { r.body = b; return r }
  return r
}
const req = (body, headers = {}, method = 'POST') => ({ method, headers: { 'content-type': 'application/json', 'x-forwarded-for': 'ip-' + Math.random(), ...headers }, body })

test('handler: success sends one email to organizer', async () => {
  const sent = []
  const orig = globalThis.fetch
  globalThis.fetch = async (u, init) => { sent.push(JSON.parse(init.body)); return { ok: true, status: 200, json: async () => ({ Messages: [{ Status: 'success', To: [{ MessageID: 1 }] }] }) } }
  process.env.MAILJET_API_KEY = 'k'; process.env.MAILJET_SECRET_KEY = 's'; process.env.CONTACT_FROM = 'BIM <w@bodiesinmotionidaho.com>'
  try {
    const res = mockRes()
    await handler(req(good()), res)
    assert.equal(res.statusCode, 200); assert.equal(res.body.ok, true)
    assert.equal(sent.length, 1)
    assert.equal(sent[0].Messages[0].To[0].Email, 'reeserichardson005@gmail.com')
    assert.equal(sent[0].Messages[0].ReplyTo.Email, 'jamie@example.com')

    const bad = mockRes(); await handler(req(good({ people: '0' })), bad)
    assert.equal(bad.statusCode, 400); assert.equal(sent.length, 1)

    const hp = mockRes(); await handler(req(good({ company: 'x' })), hp)
    assert.equal(hp.statusCode, 200); assert.equal(sent.length, 1)

    const xo = mockRes(); await handler(req(good(), { origin: 'https://evil.example' }), xo)
    assert.equal(xo.statusCode, 403)

    const get = mockRes(); await handler(req(good(), {}, 'GET'), get)
    assert.equal(get.statusCode, 405)

    const closed = mockRes(); await handler(req(good()), closed, CLOSES_AT)
    assert.equal(closed.statusCode, 410); assert.equal(sent.length, 1)

    const ip = { 'x-forwarded-for': 'same-ip' }
    let last
    for (let i = 0; i < 6; i++) { last = mockRes(); await handler(req(good(), ip), last) }
    assert.equal(last.statusCode, 429)

    globalThis.fetch = async () => ({ ok: false, status: 500, json: async () => ({}) })
    const fail = mockRes(); await handler(req(good()), fail)
    assert.equal(fail.statusCode, 502)
  } finally { globalThis.fetch = orig }
})
test('rate limiter counts per IP', () => {
  const r = { headers: { 'x-forwarded-for': 'rl-test' } }
  const out = []
  for (let i = 0; i < 6; i++) out.push(rateLimited(r))
  assert.deepEqual(out, [false, false, false, false, false, true])
})
