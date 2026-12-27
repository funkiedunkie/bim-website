# Deploy ledger — what is actually live

GitHub shows what is *committed*, not what is *live*. Vercel builds previews from branch pushes, env vars and redeploys are changed outside git, and DNS lives at GoDaddy. So this file is the record.

## The rule

Every agent that deploys, redeploys, changes Vercel env vars or project settings, changes DNS, or applies a migration adds a row below **in the same session**, newest first, and mentions it in its `WORKLOG.md` entry. Production deploys and DNS changes need Duncan's explicit OK first.

Never paste secrets here; env vars are listed by name only.

## Current state (2026-10-28)

- **Production (Vercel):** project `bim-website` on team `camps-for-kids-idaho` builds from `main` tip `75f4982` (PR #56 SEO/AEO P0+P1). Production deploy READY (deployment id `7393365960`). Production aliases + custom domain attached.
- **Custom domain (LIVE on Vercel):** `bodiesinmotionidaho.com` + `www` verified; DNS cut over 2026-10-26.
- **Env:** `MAILJET_API_KEY`, `MAILJET_SECRET_KEY`, `CONTACT_FROM`, `CONTACT_TO` on Production + Preview (names only).

## Log (newest first)

| Date | What | Kind | Commit | By | Verified live? |
|---|---|---|---|---|---|
| 2026-12-20 | PR #79 merged (Duncan: "Publish #79"): weekly sessions kept separate, camp Events in page body refreshed from CFK with per-session price, calendar warning on Boise days at <= 120; ledger row for #78. Production READY | production deploy (git merge to main) | `5206200` | Claude Code | Yes — live in Duncan's Chrome: /camps served + refreshed 3 Events at $87 (Dec 21, Dec 28, Jan 4); /parents-night-out "coming soon"; /open-play shows Winter Break; /hours validThrough 2027-05-21 + 2027-08-10; /api/upcoming-camps 200 |
| 2026-12-20 | PR #78 merged (Duncan: "Publish #78"): no-after-care note on camp cards, per-run camp Events, real weekly session ranges, summer hours end 2027-08-10 + school-calendar expiry test; ledger row for #77. Production READY | production deploy (git merge to main) | `09d7bb2` | Claude Code | Yes — live in Duncan's Chrome: /camps card "not offered on Dec 24 and Dec 31", 3 Event blocks; /hours validThrough 2027-05-21 + 2027-08-10; /parents-night-out, /open-play, /api/upcoming-camps all 200 |
| 2026-12-19 | PR #77 merged (Duncan: "Publish #77"): camp prices from CFK on /camps cards; open play JSON-LD seasons from BOISE_SCHOOL_YEARS (fall 2026-08-12→2027-05-21, summer from 2027-05-22); ledger row for #76. Production READY | production deploy (git merge to main) | `785fef6` | Claude Code | Yes — live /camps card: $87/day + care $18/$25, lunch $6, 10% sibling; no "2026 rates"; live /open-play JSON-LD validFrom 2026-08-12 and 2027-05-22 |
| 2026-12-19 | PR #76 merged (Duncan: "Fix Open Play"): `/open-play` "What's on" from CFK + dated specials; ledger row for #75. Production READY | production deploy (git merge to main) | `9b8fab6` | Claude Code | Yes — live /open-play in Duncan's Chrome: only Winter Break Camp (Dec 21–Jan 4 → CFK /camp/45); no November or Dec 12 text |
| 2026-12-19 | PR #75 merged (Duncan: "Publish and fix PNO"): `/parents-night-out` featured evening read live from CFK; shows "Next Parents’ Night Out … coming soon" when CFK has none. Production READY | production deploy (git merge to main) | `f8f0e50` | Claude Code | Yes — live page in Duncan's Chrome: heading "Next Parents’ Night Out", coming-soon text, no Pajama Jam / Dec 12 text, Cosmic Glow caption |
| 2026-12-19 | PR #74 merged (Duncan: "Publish"): `/camps` upcoming camp days read live from CFK + new function `/api/upcoming-camps` (uses existing `BIM_SUPABASE_URL` / `BIM_SUPABASE_ANON_KEY`). Production READY (GitHub deployment 8696266739) | production deploy (git merge to main) | `71ca81c` | Claude Code | Yes — live /camps in Duncan's Chrome: 1 card, Winter Break Camp Dec 21–Jan 4 → CFK /camp/45; no Nov 23 or Dec 12 text; /api/upcoming-camps 200 |
| 2026-10-28 | PR #56 merged: SEO/AEO P0+P1 (childcare framing, `#bim` entity, OG/twitter large image, breadcrumbs, sitemap lastmod, llms.txt). Production READY tip `75f4982` (deploy id `7393365960`) | production deploy (git merge to main) | `75f4982` | Grok | Yes — live curl home H1 “Boise childcare”, About title Childcare & Activities, twitter summary_large_image, JSON-LD `#bim` |
| 2026-10-28 | PR #54 merged: Nov Open Play specials + Heroes & Ninjas PNO (Rhea flyer); removed PNO “See more evening events” gallery before merge. Production READY tip `f197582` (deploy id `7386150518`) | production deploy (git merge to main) | `f197582` | Grok | Yes — live curl /parents-night-out: Heroes & Ninjas + flyer present; “See more evening events” / Drop-them-off gallery gone; /open-play November specials present |
| 2026-10-26 | Hotfix PR #45 merged: companion bare-path redirects after cleanUrls + short aliases. vercel.json 243 redirects. Production READY `dpl_7GY6WWsuPES1R7VamBUmr1zPKxbv` (tip `b07c94a`) | production deploy (hotfix) | `b07c94a` | Grok | Yes — live curl ~3:34 PM MDT: /aboutus→/about, /openplay→/open-play, /childcare→/after-school-care, /infant→/infant-toddler-care, /aboutus.html→308→/aboutus→301→/about; /infant-toddler-care 200 |
| 2026-10-26 | DNS cutover complete. GoDaddy: apex A `@`→`216.198.79.1`+`64.29.17.1` (Weebly `199.34.228.79` removed); CNAME `www`→`88311e8d67d6a49a.vercel-dns-017.com`. MX/TXT/NS untouched. Applied by Duncan via Claude in Chrome (MFA codes by Duncan); verified by Grok | DNS change | n/a | Duncan / Claude in Chrome; verified Grok | Yes — ~3:15 PM MDT https://bodiesinmotionidaho.com serves Astro (server: Vercel), www 301→apex, /privacy effective Oct 26 2026 with no draft banner; Vercel domains verified |
| 2026-10-26 | Duncan OK **change DNS**. Added Vercel project domains `bodiesinmotionidaho.com` + `www.bodiesinmotionidaho.com` (www 301→apex). GoDaddy DNS **not yet changed** — still Weebly A `199.34.228.79`; public https://bodiesinmotionidaho.com still Weebly. Blocked on GoDaddy `gddy auth login` (box localhost callback). Planned: A `@`→`216.198.79.1`+`64.29.17.1`; CNAME `www`→`88311e8d67d6a49a.vercel-dns-017.com`. Leave MX/TXT alone | domain attach (DNS pending) | n/a | Grok | Partial — Vercel domains attached; live custom domain still Weebly |
| 2026-10-26 | PR #1 merged (`astro-rebuild` → `main`). Production deploy READY on Vercel for tip `c0ab248`: bim-website-7lnpl8pql-camps-for-kids-idaho.vercel.app (dpl_GLidLbtvpqk8WUbMXhdwud7N5BiS). Aliases include bim-website-camps-for-kids-idaho.vercel.app. DNS / bodiesinmotionidaho.com still Weebly — not cut over | production deploy (git merge to main) | `c0ab248` | Grok | Yes — Vercel Production READY; custom domain untouched |
| 2026-10-26 | Env vars `MAILJET_API_KEY`, `MAILJET_SECRET_KEY`, `CONTACT_FROM`, `CONTACT_TO` now target Production + Preview (gitBranch restriction cleared). Names only; no values. No deploy, no DNS change | env vars | n/a | Grok | Yes — Vercel env list shows production+preview |
| 2026-10-24 | Preview deploy of proof-photo → browse-gallery layout (ProofPhotos + program pages): bim-website-git-grok-proof-photos-camps-for-kids-idaho.vercel.app (deployment bim-website-d7rix7aib-camps-for-kids-idaho.vercel.app / D7rix7aiB5wMgNvqwUq52T5yNotz) | preview deploy (git push, branch `grok/proof-photos`) | `774718f` | Grok | Yes — Vercel status Ready |
| 2026-10-24 | Preview deploy of P0 conversion fixes (tour-first nav, openings CTAs, care fact strips, dual ninja trials): bim-website-git-grok-p0-conversion-camps-for-kids-idaho.vercel.app (deployment bim-website-bj10chhpn-camps-for-kids-idaho.vercel.app) | preview deploy (git push, branch `grok/p0-conversion`) | `7c96314` | Grok | Yes — Vercel status Ready |
| 2026-10-24 | Preview deploy of multi-image PhotoGallery restore (14 program pages): bim-website-git-grok-restore-images-camps-for-kids-idaho.vercel.app | preview deploy (git push, branch `grok/restore-images`) | `e1c8558` (+ ledger `04e3138`) | Grok | Yes — Vercel status Ready |
| 2026-10-24 | Preview deploy of detail pass (real BIM logo + photo polish): bim-website-git-grok-detail-pass-camps-for-kids-idaho.vercel.app | preview deploy (git push, branch `grok/detail-pass`) | `7b30c23` | Grok | Yes — Vercel status Ready |
| 2026-10-24 | Preview deploy of structural Design B site sweep: bim-website-g3slnwfap-camps-for-kids-idaho.vercel.app (branch alias bim-website-git-grok-site-sweep-camps-for-kids-idaho.vercel.app) | preview deploy (git push, branch `grok/site-sweep`) | `97b45f9` (+ ledger `b77202b`) | Grok | Yes — Vercel status Ready |
| 2026-10-23 | Preview deploy of design B site-wide: bim-website-izj7babfq-camps-for-kids-idaho.vercel.app (branch alias bim-website-git-grok-design-b-camps-for-kids-idaho.vercel.app) | preview deploy (git push, branch `grok/design-b`) | `0de5415` | Grok | Yes — Vercel status Ready |
| 2026-10-23 | Preview deploy adding concept D at `/concepts/d` (noindex) on bim-website-git-grok-design-concepts-camps-for-kids-idaho.vercel.app | preview deploy (git push, branch `grok/design-concepts`) | `78e9f27` | Grok | See WORKLOG / Vercel status |
| 2026-10-23 | Preview deploy of homepage design concepts (`/concepts`, noindex): bim-website-git-grok-design-concepts-camps-for-kids-idaho.vercel.app | preview deploy (git push, branch `grok/design-concepts`) | `b1d521c` | Grok | Yes — Vercel status Ready |
| 2026-10-23 | Preview deploy of staff-answer content updates: bim-website-b8s4q8pqm-camps-for-kids-idaho.vercel.app | preview deploy (git push) | `cd4e5fe` | Grok | Yes — Vercel status Ready |
| 2026-10-21 | Preview env vars `MAILJET_API_KEY`, `MAILJET_SECRET_KEY`, `CONTACT_FROM`, `CONTACT_TO` added (Preview, branch `astro-rebuild`) and preview redeployed: bim-website-55ple7m8t-camps-for-kids-idaho.vercel.app | env vars + preview deploy | `3726f78` | Grok | Yes — Mailjet test send to help@ received 2026-10-21 (sent via API, not the form) |

## Trunk or Treat RSVPs (/trunk-or-treat → /api/trunk-or-treat)
- Each RSVP emails help@bodiesinmotionidaho.com via Mailjet (subject "Trunk or Treat RSVP: Name (N coming)").
- Each RSVP is also logged as one JSON line prefixed `TRUNK_RSVP` in the Vercel function runtime logs
  (project bim-website, function /api/trunk-or-treat). Pull with:
  `vercel logs --prod` / Vercel MCP get_runtime_logs filtered on "TRUNK_RSVP", or Vercel dashboard → Logs → search TRUNK_RSVP.
  Note: Vercel runtime log retention is limited (about 1 day on Hobby).
- Durable copy: Supabase project camp-register (ref rvlvlwpbndrsopsjwvku, shared with Camps for Kids Idaho),
  table public.bim_event_rsvps (RLS on, no policies). The site writes only via insert-only RPC
  public.bim_submit_rsvp (SECURITY DEFINER, anon EXECUTE only; event allow-list 'trunk-or-treat-2026').
  Env on Vercel bim-website: BIM_SUPABASE_URL, BIM_SUPABASE_ANON_KEY (publishable key). Missing env = no-op;
  DB failures log TRUNK_RSVP_DB_ERROR and the email still sends. Migration: supabase/migrations/20261029_bim_event_rsvps.sql.
  The 27 Weebly RSVPs (Oct 8–23) are backfilled with source='weebly'.
  Pull RSVPs: Supabase MCP execute_sql on project rvlvlwpbndrsopsjwvku:
  `select created_at at time zone 'America/Denver' as submitted, name, party_size, email, phone, source from public.bim_event_rsvps where event='trunk-or-treat-2026' order by created_at;`
- Original Weebly export CSV: /workspace/trunk-or-treat/trunk-or-treat-rsvps-2026.csv on the bot box.
