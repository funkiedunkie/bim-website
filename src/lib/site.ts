// Single source of truth for name/address/phone (NAP), URLs and JSON-LD builders.
// All facts come from the crawl of the live Weebly site (/workspace/bim-site/inventory).

export const SITE_URL = 'https://bodiesinmotionidaho.com'

/** Single primary entity for ChildCare / LocalBusiness / activity aliases (JSON-LD graph). */
export const ENTITY_ID = `${SITE_URL}/#bim`

export const NAP = {
  email: 'help@bodiesinmotionidaho.com',
  // Visitor-facing email (shown as a real mailto link in page markup).
  emailDisplay: 'help@bodiesinmotionidaho.com',
  name: 'Bodies in Motion',
  street: '729 W. Diamond St',
  city: 'Boise',
  state: 'ID',
  zip: '83705',
  phoneDisplay: '(208) 381-0587',
  phoneTel: 'tel:+12083810587',
  phoneE164: '+12083810587',
  // Coordinates and place id taken from the Google Maps embed on the Weebly site.
  lat: 43.56817925792643,
  lng: -116.19230022434759,
} as const

export const MAP_EMBED_URL =
  'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2890.841809157325!2d-116.19230022434759!3d43.56817925792643!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x54aef7f7cfe9119b%3A0x9018121aa163a2f0!2s729%20W%20Diamond%20St%2C%20Boise%2C%20ID%2083705!5e0!3m2!1sen!2sus!4v1791938202904!5m2!1sen!2sus'

export const LINKS = {
  calendlyInfant: 'https://calendly.com/bodiesinmotion1/infant-toddler-tour',
  calendly30: 'https://calendly.com/bodiesinmotion1/30min',
  // Calendly slugs verified in the raw HTML of the live Weebly pages (kids-birthday-parties, ninja-warrior-trial, kickboxing-trial).
  calendlyBirthday: 'https://calendly.com/bodiesinmotion1/birthday-party-rsvp',
  calendlyNinja58: 'https://calendly.com/bodiesinmotion1/ninja-warrior-trial-5-8-yrs-old',
  calendlyKickboxing: 'https://calendly.com/bodiesinmotion1/kickboxing',
  calendlyNinja9: 'https://calendly.com/bodiesinmotion1/ninja-warrior-trial-9-yrs-old',
  camps: 'https://www.campsforkidsidaho.com/camp',
  waiverPortal: 'https://bodiesinmotion.gymmasteronline.com/portal/enquiry',
} as const

// Social profiles linked from every page of the Weebly site.
// Confirmed by Duncan (2026-10-21).
export const SOCIAL = [
  { label: 'Facebook', href: 'https://www.facebook.com/bodiesinmotion/' },
  { label: 'Instagram', href: 'https://www.instagram.com/bodies_in_motion_idaho/' },
  { label: 'X (Twitter)', href: 'https://twitter.com/bodiesinmotion1' },
  { label: 'YouTube', href: 'https://www.youtube.com/channel/UC9j0odw1B_Jw1jLxWo0qJDw' },
] as const

// Confirmed by Duncan (2026-10-23).
export const LICENSE_NUMBER = '28-11875'
export const HOLIDAYS_CLOSED = ['Easter', 'Memorial Day', 'July 4th', 'Labor Day', 'Thanksgiving Day', 'Christmas Day', "New Year's Day"]
export const HOLIDAYS_EARLY_CLOSE = ['Halloween', 'Christmas Eve', "New Year's Eve"]
export const HOLIDAY_TEXT = `We are closed on ${HOLIDAYS_CLOSED.join(', ')}. We close at 3 pm on ${HOLIDAYS_EARLY_CLOSE.join(', ')}.`
export const OPEN_PLAY_HOURS = {
  summer: 'Summer hours (from the day after Boise School District’s last day of school): Monday–Friday 9:30 am–6:00 pm, Saturday and Sunday 9:30 am–5:00 pm.',
  fallWinter: 'Fall and winter hours (from the Boise School District’s first day of school): Monday–Thursday 9:30 am–7:00 pm, Friday 9:30 am–6:00 pm, Saturday and Sunday 9:30 am–5:00 pm.',
}
// Open play season switch (Duncan 2026-12-19): summer hours start the day after the Boise School District's last day
// of school; fall/winter hours return on the district's first day of school (assumed, same rule in reverse).
// Each school year is one row, with dates taken ONLY from the district's own calendar (boiseschools.org →
// School Calendars & Bell Times). UPDATE EACH YEAR: when the district publishes the next calendar, add its row.
// Until the next year's first day is known, summer hours end on an ESTIMATE: the same weekday 52 weeks after this
// year's first day (2026-08-12 → 2027-08-11), so search engines never keep summer hours into the fall.
export const BOISE_SCHOOL_YEARS: { year: string; firstDay: string; lastDay: string }[] = [
  // 2026-27: first day Aug 12, 2026 (K-12); last day May 21, 2027 (K-12). Source: district 2026-2027 calendar,
  // linked from https://www.boiseschools.org/205185_3 (checked 2026-12-19).
  { year: '2026-27', firstDay: '2026-08-12', lastDay: '2027-05-21' },
]

const dayAfter = (ymd: string) => new Date(Date.parse(`${ymd}T12:00:00Z`) + 86400000).toISOString().slice(0, 10)
const estimatedNextFirstDay = (firstDay: string) =>
  new Date(Date.parse(`${firstDay}T12:00:00Z`) + 364 * 86400000).toISOString().slice(0, 10)
const dayBefore = (ymd: string) => new Date(Date.parse(`${ymd}T12:00:00Z`) - 86400000).toISOString().slice(0, 10)

const FALL_WINTER_SPEC = [
  { dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday'], opens: '09:30', closes: '19:00' },
  { dayOfWeek: ['Friday'], opens: '09:30', closes: '18:00' },
  { dayOfWeek: ['Saturday', 'Sunday'], opens: '09:30', closes: '17:00' },
]
const SUMMER_SPEC = [
  { dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '09:30', closes: '18:00' },
  { dayOfWeek: ['Saturday', 'Sunday'], opens: '09:30', closes: '17:00' },
]

// Open play hours for JSON-LD with validFrom/validThrough per season, so search engines switch seasons on the right
// dates without a rebuild. Must match OPEN_PLAY_HOURS above.
export const OPEN_PLAY_HOURS_SPEC = BOISE_SCHOOL_YEARS.flatMap((y, i) => {
  const next = BOISE_SCHOOL_YEARS[i + 1]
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
    validFrom: dayAfter(y.lastDay),
    validThrough: dayBefore(next ? next.firstDay : estimatedNextFirstDay(y.firstDay)),
  }))
  return [...fall, ...summer]
})

export const AREA_SERVED = ['Boise', 'Meridian', 'Garden City']

/** Licensed childcare hours (infant/toddler, preschool & care, before/after school). */
export const CHILDCARE_OPENING_HOURS = ['Mo-Fr 07:30-18:00'] as const

export interface FaqItem {
  q: string
  a: string
}

export function absoluteUrl(path: string) {
  return path === '/' ? `${SITE_URL}/` : SITE_URL + path.replace(/\/$/, '')
}

interface ChildCareOptions {
  /** Care hours, only where the Weebly page states them. */
  openingHours?: string[]
  description: string
}

export function childCareSchema({ openingHours, description }: ChildCareOptions) {
  return {
    '@context': 'https://schema.org',
    '@type': ['ChildCare', 'LocalBusiness'],
    '@id': ENTITY_ID,
    name: NAP.name,
    description,
    url: SITE_URL + '/',
    telephone: NAP.phoneE164,
    image: `${SITE_URL}/logo.png`,
    logo: `${SITE_URL}/logo.png`,
    address: {
      '@type': 'PostalAddress',
      streetAddress: NAP.street,
      addressLocality: NAP.city,
      addressRegion: NAP.state,
      postalCode: NAP.zip,
      addressCountry: 'US',
    },
    geo: { '@type': 'GeoCoordinates', latitude: NAP.lat, longitude: NAP.lng },
    areaServed: AREA_SERVED.map((name) => ({ '@type': 'City', name })),
    sameAs: SOCIAL.map((s) => s.href),
    priceRange: '$$',
    ...(openingHours ? { openingHours } : {}),
  }
}

interface ActivityOptions {
  description: string
  /** Only pass hours that are sourced and not in conflict anywhere on the old site. */
  openingHoursSpecification?: object[]
}

/**
 * Business schema for the non-childcare activity pages (camps, parties, Parents' Night Out,
 * open play). Same NAP/areaServed/sameAs as the ChildCare node; no openingHours on purpose
 * (hours differ by program and season), except where a page passes sourced, non-conflicting hours.
 */
export function activityBusinessSchema({ description, openingHoursSpecification }: ActivityOptions) {
  return {
    '@context': 'https://schema.org',
    '@type': ['EntertainmentBusiness', 'SportsActivityLocation', 'LocalBusiness'],
    '@id': ENTITY_ID,
    name: NAP.name,
    description,
    url: SITE_URL + '/',
    telephone: NAP.phoneE164,
    image: `${SITE_URL}/logo.png`,
    logo: `${SITE_URL}/logo.png`,
    address: {
      '@type': 'PostalAddress',
      streetAddress: NAP.street,
      addressLocality: NAP.city,
      addressRegion: NAP.state,
      postalCode: NAP.zip,
      addressCountry: 'US',
    },
    geo: { '@type': 'GeoCoordinates', latitude: NAP.lat, longitude: NAP.lng },
    areaServed: AREA_SERVED.map((name) => ({ '@type': 'City', name })),
    sameAs: SOCIAL.map((s) => s.href),
    priceRange: '$$',
    ...(openingHoursSpecification ? { openingHoursSpecification } : {}),
  }
}

/** ContactPage node for /contact; points at the business node emitted by activityBusinessSchema. */
export function contactPageSchema({ description }: ActivityOptions) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ContactPage',
    '@id': `${SITE_URL}/contact#contactpage`,
    url: `${SITE_URL}/contact`,
    name: `Contact ${NAP.name}`,
    description,
    about: { '@id': ENTITY_ID },
  }
}

interface EventOptions {
  name: string
  description: string
  startDate: string
  endDate: string
  url: string
  price: string
  typicalAgeRange: string
}

/** Only call this for events that have a concrete date/time in the source. */
export function eventSchema({ name, description, startDate, endDate, url, price, typicalAgeRange }: EventOptions) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name,
    description,
    startDate,
    endDate,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    typicalAgeRange,
    image: `${SITE_URL}/logo.png`,
    location: {
      '@type': 'Place',
      name: NAP.name,
      address: {
        '@type': 'PostalAddress',
        streetAddress: NAP.street,
        addressLocality: NAP.city,
        addressRegion: NAP.state,
        postalCode: NAP.zip,
        addressCountry: 'US',
      },
    },
    organizer: { '@type': 'Organization', '@id': ENTITY_ID, name: NAP.name, url: SITE_URL + '/' },
    offers: { '@type': 'Offer', url, price, priceCurrency: 'USD' },
  }
}

/** AboutPage node for /about; the founders and founding date come from the old About page. */
export function aboutPageSchema({ description }: ActivityOptions) {
  return {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    '@id': `${SITE_URL}/about#aboutpage`,
    url: `${SITE_URL}/about`,
    name: `About ${NAP.name}`,
    description,
    // Same @id as ChildCare / activity LocalBusiness so crawlers merge one entity graph.
    mainEntity: {
      '@type': 'Organization',
      '@id': ENTITY_ID,
      name: NAP.name,
      url: SITE_URL + '/',
      logo: `${SITE_URL}/logo.png`,
      telephone: NAP.phoneE164,
      email: NAP.email,
      // "In January of 2011, Duncan and Rachel closed their martial art school ... and re-opened it in Bodies in Motion."
      foundingDate: '2011-01',
      founder: [
        { '@type': 'Person', name: 'Duncan Richardson', jobTitle: 'Owner' },
        { '@type': 'Person', name: 'Rachel Richardson', jobTitle: 'Owner' },
      ],
      address: {
        '@type': 'PostalAddress',
        streetAddress: NAP.street,
        addressLocality: NAP.city,
        addressRegion: NAP.state,
        postalCode: NAP.zip,
        addressCountry: 'US',
      },
      areaServed: AREA_SERVED.map((name) => ({ '@type': 'City', name })),
      sameAs: SOCIAL.map((s) => s.href),
    },
  }
}


export interface BreadcrumbItem {
  name: string
  /** Site path, e.g. "/preschool" or "/" for home. */
  path: string
}

/** BreadcrumbList for program and blog pages (Home → section → page). */
export function breadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  }
}

export function faqSchema(items: FaqItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  }
}
