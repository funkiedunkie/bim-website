// Text-message (SMS) consent on the website contact form. Plain JS so the form component and the
// /api/contact function read the same wording. Twilio's campaign registration checks that the public
// opt-in shows this wording with an unchecked box, so change SMS_CONSENT_VERSION whenever the words change:
// every consent email records the version the person agreed to.
export const SMS_CONSENT_VERSION = '2026-12-22'

// Shown next to the box, followed by links to /terms and /privacy.
export const SMS_CONSENT_TEXT =
  'Yes, text me at this number. I agree to receive recurring text messages from Bodies in Motion about my account ' +
  '(such as payment problems), closures and schedule changes, events, and offers. Messages may be sent using automated ' +
  'technology. Consent is not a condition of any purchase or membership. Message frequency varies. Message and data ' +
  'rates may apply. Reply HELP for help, STOP to opt out.'

const boiseStamp = (now) =>
  new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Boise', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  }).format(now) + ' Mountain'

/**
 * What the form's email says about texting. The email to help@ is the only record the website keeps,
 * so a "yes" line carries the number, the time, the page and the exact wording agreed to.
 */
export function smsConsentRecord(body, now = new Date()) {
  const phone = String(body?.phone || '').trim().slice(0, 40)
  const yes = String(body?.sms_consent || '').toLowerCase() === 'yes'
  if (!yes) return { ok: true, consented: false, line: 'Text consent: No (box not checked)' }
  if (!phone) return { ok: false, message: 'To get texts from us, please add your mobile number, or uncheck the text box.' }
  const rawPage = String(body?.page || '')
  const page = /^\/[a-z0-9\-/]{0,60}$/i.test(rawPage) ? rawPage : '(unknown)'
  return {
    ok: true,
    consented: true,
    line: `Text consent: YES for ${phone}, given ${boiseStamp(now)} on page ${page} (wording ${SMS_CONSENT_VERSION}): "${SMS_CONSENT_TEXT}"`,
  }
}
