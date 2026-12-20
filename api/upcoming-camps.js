// Vercel Function: GET /api/upcoming-camps
// Live list of camp days that have not ended yet, read from the Camps for Kids Idaho `camps` table
// (shared Supabase project) with the publishable key. /camps calls this on load so the list stays
// current between deploys. Env: BIM_SUPABASE_URL, BIM_SUPABASE_ANON_KEY (already set for /api/trunk-or-treat).
// Shared logic: src/lib/upcoming-camps.js.
import { fetchCampRows, upcomingFromRows } from '../src/lib/upcoming-camps.js'

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).setHeader('Allow', 'GET, HEAD').end()
  try {
    const rows = await fetchCampRows(process.env.BIM_SUPABASE_URL, process.env.BIM_SUPABASE_ANON_KEY)
    const { camps, evenings } = upcomingFromRows(rows)
    // Cache at Vercel's edge for 10 minutes so page views do not each hit Supabase.
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=600, stale-while-revalidate=3600')
    return res.status(200).json({ ok: true, generatedAt: new Date().toISOString(), camps, evenings })
  } catch (e) {
    console.error('UPCOMING_CAMPS_ERROR ' + (e?.message || e))
    res.setHeader('Cache-Control', 'no-store')
    return res.status(502).json({ ok: false, message: 'Could not load camp dates from Camps for Kids Idaho.' })
  }
}
