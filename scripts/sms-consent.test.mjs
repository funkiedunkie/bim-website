import test from 'node:test'
import assert from 'node:assert/strict'
import { SMS_CONSENT_TEXT, SMS_CONSENT_VERSION, smsConsentRecord } from '../src/lib/sms-consent.js'

const now = new Date('2026-12-22T17:15:00Z') // 10:15 AM Boise

test('unchecked box records no consent', () => {
  const r = smsConsentRecord({ phone: '208-555-0100' }, now)
  assert.equal(r.ok, true)
  assert.equal(r.consented, false)
  assert.equal(r.line, 'Text consent: No (box not checked)')
})

test('checked box with a phone records wording, version, Boise time and page', () => {
  const r = smsConsentRecord({ phone: '208-555-0100', sms_consent: 'yes', page: '/contact' }, now)
  assert.equal(r.ok, true)
  assert.equal(r.consented, true)
  assert.match(r.line, /^Text consent: YES for 208-555-0100/)
  assert.match(r.line, /Dec 22, 2026, 10:15 AM Mountain/)
  assert.match(r.line, /page \/contact/)
  assert.ok(r.line.includes(`wording ${SMS_CONSENT_VERSION}`))
  assert.ok(r.line.includes(SMS_CONSENT_TEXT))
})

test('checked box without a phone is refused with a plain message', () => {
  const r = smsConsentRecord({ phone: '  ', sms_consent: 'yes' }, now)
  assert.equal(r.ok, false)
  assert.match(r.message, /mobile number/)
})

test('page field cannot inject junk', () => {
  const r = smsConsentRecord({ phone: '2085550100', sms_consent: 'yes', page: 'https://evil.example/x\n<b>' }, now)
  assert.match(r.line, /page \(unknown\)/)
})

test('consent wording carries the required disclosures', () => {
  for (const s of ['recurring', 'not a condition', 'frequency varies', 'data rates may apply', 'HELP', 'STOP']) {
    assert.ok(SMS_CONSENT_TEXT.includes(s), s)
  }
})
