// Positions offered by the job application form on /jobs (src/components/ApplyForm.astro) and accepted by /api/apply
// (api/apply.js). Plain JS so both Astro and the Vercel function can import it (same pattern as src/lib/upcoming-camps.js).
//
// Brian (#bim-website, 2026-12-21): the form should be a general Motioneer application, because not every position is
// hiring at the same time, and specific positions should be addable when hiring for one in particular.

export const DEFAULT_POSITION = 'General Motioneer Application'

// Specific roles to offer while actively hiring for them. Empty = general application only (no dropdown).
// To feature roles, list them here, e.g.:
//   export const ACTIVE_OPENINGS = ['Preschool Teacher', 'Shuttle Driver']
// The form then shows a "Position Applying For" dropdown with those roles plus "General Motioneer Application".
// Set it back to [] when those roles are filled. Changing this needs a commit + merge to go live.
export const ACTIVE_OPENINGS = []

/** Positions the server accepts. With no active openings, only the general application. */
export function allowedPositions(openings = ACTIVE_OPENINGS) {
  const specific = [...new Set(openings.map((s) => String(s).trim()).filter((s) => s && s !== DEFAULT_POSITION))]
  return specific.length ? [...specific, DEFAULT_POSITION] : [DEFAULT_POSITION]
}

/** True when the form should show the position dropdown. */
export function showPositionDropdown(openings = ACTIVE_OPENINGS) {
  return allowedPositions(openings).length > 1
}
