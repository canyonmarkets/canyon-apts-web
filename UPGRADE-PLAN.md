# canyon-apts.com: Canyon Glass upgrade + SEO pass

Audit and plan written Dec 6 2026 (Opus), copied from the canyon-markets.com plan (`CANYON-MARKETS/CANYON-MARKETS-WEBSITE/canyon-markets-web/UPGRADE-PLAN.md`).
Audited: `app/page.tsx`, `app/layout.tsx`, `app/globals.css`, every public component, the landing templates, `lib/site.ts`, `lib/cities.ts`, sitemap and robots, the 24 unit photos, the live site at 1440px, and a crawl of all 42 sitemap URLs (title, description, canonical, H1, headings, word count, schema types).

**How to use this file.** Jeff answers section 2 first. Nothing gets built until he OKs the plan. Then one phase at a time: Jeff says "start phase N", it gets built and checked on localhost, boxes get ticked, one local commit per phase on branch `glass-upgrade`. Redesign first, SEO second.

**The firewall inside this repo.** This app also runs the LIVE booking system (`/book`, `/available-now`), e-signing (`/sign/[token]`), Emily's back office (`/staff/*`, already on Canyon Glass under `.cg-staff`) and Jeff's lead pad (`/leads`). The redesign is scoped under a new `.cg-site` class on the public shell only, so none of those routes change unless a phase says so. No API route, no `lib/` booking logic, no Supabase, no `middleware.ts` gets touched. No link to or branding from canyonprojecthousing.com (none exists today; keep it that way).

---

## 1. The verdict

The bones are good: a 42-page SEO mesh that's live and indexed, GA4 running (G-ML6PSFKSJ1), real unit photos, an honest offer ($495 a week, no credit check) and an in-house booking flow that went live today. It doesn't need saving. It needs the Canyon Glass finish, a hero that shows what you actually rent, and one moment people remember.

What reads flat or wrong today, most costly first:

1. **The hero isn't us.** It's a 21 MB stock video of a family in a leafy autumn park, in coats. Nothing in it is Phoenix, an apartment, or a Canyon guest. It's also the heaviest thing on the site by far (the whole `public/` folder minus it is a few MB), so it slows the first paint on phones, which is where Craigslist and Facebook traffic lands.
2. **Stripes, not a surface.** The homepage alternates white, dark navy, slate and off-white bands with wave dividers between them (10 sections, 5 background colors). It reads as a template.
3. **Nokian everywhere.** 47 uses across components, including card titles at small sizes ("NO CREDIT CHECK", "FULLY FURNISHED" wrap awkwardly at 1440). Same mistake Markets and MCV had.
4. **Too much orange.** Gradient-animated headline, pulse ring and shimmer on the main button, orange icon squares, a full orange "Rates start at $495 / week" band, orange eyebrows.
5. **Hover-only motion.** `TiltCard`, `btn-shine`, `nav-link` underline: none of it exists on a phone.
6. **Nothing shows the promise.** The whole offer is "bring a suitcase, we handle the rest, keys this week." No section shows that happening.

What must survive: every URL and the SEO mesh, the funnel (no phone number in the UI, no lead form, the 4-item screen before booking), the real photos, the $495 per week line, the travel-nurse and hospital content, the FAQ content, `BookCallButton` and its GA4 events.

### Rule breaks and bugs (fixed in Phase 1 regardless)

- [x] **Live blur on persistent things:** 9 `backdrop-blur` uses on public components (hero chips, hero secondary button, navbar and others). All go, except the phone menu sheet.
- [x] **Looping box-shadow:** `.btn-pulse` animates `box-shadow` forever. Loops may only move or fade.
- [x] **`.reveal` hidden state isn't gated behind `.js`:** with JS off, every revealed section stays invisible. Also `will-change` stays on forever (it already broke a modal once, see the booking memory).
- [x] **Em dashes:** about 220 lines in public code and metadata (homepage description, all 7 guides, city hubs, `available-now` title, schema FAQ answers).
- [x] **Text under 12px:** 7 spots (`text-[10px]`, `text-[11px]`, `0.65rem` scroll label).
- [ ] **`public/` cleanup:** starter files (`next.svg`, `vercel.svg`, `globe.svg`, `file.svg`, `window.svg`), 26 leftover GoDaddy exports named `rs=w_1160,...webp` and `download.webp` (grep first, delete if unused), duplicate unit photos (23 and 24 are byte-identical; 05/06, 07/08 and 19/20 look the same but differ in bytes, so compare by eye before cutting), and `apt-01.webp` is only 300x225 but it's the site's main OG and schema image.  *Moved to Phase 7 (needs a by-eye photo compare).*
- [ ] **Stale docs:** `README.md` "Going live (not done yet)" is wrong since today; `CLAUDE.md` has the old path, the "magic link" staff login, "DO NOT push the booking system" and the stale LOCATION note.  *Moved to Phase 7, with the README pass.*
- [x] **Typo:** `lib/guides.ts:219` "calling Cox or Cox or T-Mobile".
- [x] **City hub H1** renders "Furnished Apartments in Tempe , AZ" (stray space before the comma, the Turbopack JSX-space bug). Scan every rendered page for glued or split words.

---

## 2. Decisions for Jeff

**ANSWERED Dec 6 2026: Jeff said "Yes, use yours" to all nine.** So, as built:
1. Dark Canyon Glass. 2. Hero direction A (own unit cinemagraph). Until Jeff sends the new photo or clip, Phase 2 builds the hero with a swappable media slot and the best existing unit photo as a placeholder (Direction B style, no stock). 3. Signature A, "Suitcase to keys". 4. Unverified facts (washer/dryer, gated, pool and gym, 8 to 8 hours, payment methods, Wi-Fi, pets) come out of the schema and site-wide claims; where copy needs them it says "ask on your call". 5. Hero chip and `/available-now` follow the live unit count, waitlist when none. 6. `/book` and `/available-now` restyled, look only, test booking at the end. 7. Phoenix hub and hospital pages yes, after GSC data. 8. GSC: check verification at the start of Phase 8; verify if missing, otherwise get the 3-month export. 9. Two pushes: redesign, then SEO.

Original questions and recommendations, for the record:

| # | Question | My recommendation |
|---|---|---|
| 1 | **Dark or light?** The public site has always been white with orange. Canyon Glass is dark (charcoal, three soft glows, glass cards). Markets, MCV and the staff back office are all dark now. | **Dark, same as Markets.** It makes the unit photos glow and ties the brand family together. The one risk: "no credit check" shoppers on cheap phones in bright sun. I'd keep body text large and contrast at 4.5:1 or better to cover it. |
| 2 | **The hero (you said you're not in love with it).** See section 3b for four directions and a photo shot list. | **Direction A: your own best unit, shot fresh at golden hour, as a slow cinemagraph.** Real, local, and it's what they're renting. |
| 3 | **Signature section.** Two ideas in section 3. | **A, "Suitcase to keys."** It sells the speed and the "everything included" in one scroll. |
| 4 | **Facts the site states that I can't verify.** Schema and copy claim: in-unit washer and dryer, gated community, pool and fitness center (all as site-wide amenities); open 8 AM to 8 PM daily; payment by cash, card or bank transfer; Wi-Fi included (a guide implies it); pet-friendly options. | Tell me which are true **at every unit**. Anything that's "some units" becomes "ask on your call", anything unsure comes out of the schema. |
| 5 | **Zero vacancies right now.** The hero says "Keys this week" and "Move in as soon as this week", the schema says `InStock`. If people book and there's nothing open, that's a bad first call for Emily. | Keep the line (it's true when a unit is open) but have `/available-now` and the hero chip read the live count: units open shows "Keys this week", none open shows "Join the waitlist" pointing at the existing waitlist. Needs your OK because it touches the inventory read (read-only). |
| 6 | **Restyle `/book` and `/available-now`?** Both are public and still light. `/book` is the live booking flow. | **Yes, visual only, as the last design phase**, with a full test booking at the end. No change to steps, questions, or the 4-item screen. `/staff`, `/sign` and `/leads` stay as they are. |
| 7 | **New URLs in the SEO phase.** Ideas in section 5: a Phoenix city hub (`/apartments/phoenix` doesn't exist; Phoenix is covered by the 5 flat pages), and travel-nurse pages per hospital (for example "housing near Banner University Medical Center"). | Yes to both, but only after we look at Search Console data. See question 8. |
| 8 | **Search Console.** The site has no GSC meta tag, so it's either verified by DNS or not at all. | If it's verified, export the last 3 months of Performance (Pages and Queries) or add me a way to read it. Pruning or merging the 20 city spokes should be decided on impressions, not guesses. If it's not verified, verifying it is step 1 of the SEO phase. |
| 9 | **One push or two?** | **Two.** Push the redesign once you OK it on localhost, then the SEO changes a week or two later. Then any ranking change can be tied to the right push. |

---

## 3. The one idea

> **Bring a suitcase. Everything else is already here, and you can have the keys this week.**

Three jobs: the suitcase (furnished, utilities, nothing to buy), the "already here" (real photos, real units, inventory), the keys this week (no credit check, a 15-minute call, sign on your phone).

**Signature option A: "Suitcase to keys" (recommended).** A pinned scroll section, about four screens. One line drawing of a 1-bedroom floor plan, empty at the start. As you scroll, a clock and a day counter run and the steps play out: book a 15-minute call (Day 0), the call and photos of open units, sign on your phone (the e-signing is real, so it's honest to show it), then the room furnishes itself piece by piece (bed, couch, TV, kitchen, towels, the lights and water "switch on" for utilities) and a key drops in the door. Ends on "Bring a suitcase." with the one ember button. Technique: **scroll-driven SVG draw** plus a **counter**, one `--sp` variable like Markets' `ThreeShifts`. No numbers beyond the real ones ($495, 15 minutes). Days stay generic ("Day 1", "this week"), never a claimed average.

**Signature option B: "What $495 a week covers."** A pinned section where one real unit photo is split into **hotspots** that light up one at a time: bed and bedding, kitchen, TV, utilities, parking. Calmer, cheaper to build, but closer to what the Amenities grid already does.

Rule for the whole job: one unforgettable moment, calm everywhere else.

---

## 3b. The hero: four directions and a shot list

Why the current one misses: it's generic stock, it's not Phoenix (green autumn park, coats), it shows a family when most guests are a single worker or a nurse, and it shows no apartment. A renter deciding whether to trust a no-credit-check place wants proof the apartment is real and decent.

| | Direction | What it is | Cost | My take |
|---|---|---|---|---|
| **A** | **Real unit, cinemagraph** | One fresh, wide photo of your best living room at golden hour, window light, no people. The ceiling fan turns and the light through the blinds drifts (a **cinemagraph**: a still photo where one thing moves). Slow **Ken Burns** push on scroll. | A phone and 10 minutes in a unit, or Joleen takes it. The fan loop is built from the photo (image-to-video, paid but cheap) or a 5-second phone clip on a tripod. | **Pick this.** It's honest, local, light (a 2 MB loop vs 21 MB), and nearly every unit already has a ceiling fan. |
| B | **Photo stack / gallery hero** | Three of your real photos fanned like prints (living room, kitchen, bedroom) that slide apart as you scroll, headline on the left. | Free, uses photos already on the site. | Good fallback if you can't shoot a new photo soon. The existing photos are HDR real-estate style, so they look a bit "listing". |
| C | **Phoenix at dusk** | A wide Phoenix skyline or Camelback at dusk from a balcony, warm sky, city lights. Says "local" instantly. | Stock photo (Unsplash or Pexels, free with credit) or one you take. | Pretty, but it's still not the apartment. Better as the background of the Locations section. |
| D | **Keys in hand** | Close-up of a hand taking a key on a fob at an apartment door. Says "move in today". | Stock, or staged with any door. | Strong idea, but stock key photos look like stock. Works if it's your own door and fob. |

**Shot list if you go with A (or want photos for anything):**
1. **The hero:** your best living room, landscape, at least 3000px wide (any modern phone in 1x is fine; no ultrawide, it bends the walls). Golden hour or bright afternoon with blinds half open. Lights on. No people, no clutter, nothing with a complex name or address visible. Leave the left third calm (that's where the headline sits). Keep the ceiling fan in frame and switched on for a 5 to 8 second steady clip if you can (tripod or phone propped on something).
2. **A bedroom,** made up, same light.
3. **The kitchen** with a few items out (coffee maker, dishes) so it reads "ready to use".
4. **Detail shots:** towels folded, a key on the counter, the TV on.
5. **Outside:** pool or a palm-lined walkway at the complex if it's allowed, nothing with the complex's name or sign.

Send them in any format; I'll grade them to match and convert to WebP.

---

## 4. Canyon Glass for this site

Same tokens and rules as Markets (`canyon-markets-web/app/globals.css` is the working reference), but **scoped**: the remap lives under `.cg-site` (set by `SiteShell` on public pages only), not in `@theme`, so `/book`, `/sign` and `/leads` keep their light tokens and `/staff` keeps `.cg-staff`.

| Token | Now | Change to |
|---|---|---|
| Page background | white, `iron-900`, `iron-800`, `stone-50` bands with wave dividers | `#0F0E10`, sections transparent, three fixed glows (ember, slate blue, plum) + the existing grain |
| Main text | `#111827` on white | `#FAF6F0` warm white |
| Secondary / labels | `iron-500` / `iron-400` | `#DDD3C6` / `#B9AD9D` |
| Ember as text | `#C94B0C` | `#F0824C` |
| Card | white with border, `TiltCard` | glass fill, light rim, top highlight, shadow, no blur, 12px corners |
| Buttons | gradient + pulse + shimmer, rounded-xl | one ember lens pill for the one main action per screen ("Book a free 15-min call"), clear glass pills for the rest |

**Fonts:** Nokian for hero and section titles only (22px or more, two lines max, always uppercase: it has no lowercase and no `$`, so "$495" moves to Oswald). Oswald for card titles, numbers, buttons, FAQ questions (`next/font`). Body Geist (already loaded). Geist Mono for eyebrows at one size.
**Tailwind v4 check:** watch for a `text-base` / `--color-base` clash if a `base` token gets added (bit Markets).
**Hard rules:** no `backdrop-filter` on anything persistent; loops move or fade only; one ember lens per screen; every button a pill; custom CSS in `@layer components` (the existing `.cg-staff` block stays unlayered on purpose, don't move it); `prefers-reduced-motion` block kept and extended; every hover effect gets a phone version (scroll, tap or always-on); reveal hidden states only under `.js`; tap targets 44px; nothing under 12px.

**Motion engine.** No library today (good). Port Markets' `Reveal` v2 and the small scroll hooks; retire `TiltCard`'s hover-only tilt in favour of a **pointer-tracked light** on desktop plus a scroll-driven version on phones.

---

## 5. SEO: what the crawl found and what I'd do

### What the crawl found (42 sitemap URLs, Dec 6)
- **Doubled titles** on 8 pages: `/available-now` and all 7 guides end "| Canyon Apartments | Canyon Apartments".
- **Titles too long:** 39 of 42 run 64 to 105 characters, so Google cuts them. Descriptions: most 140 to 200, several over 155.
- **The business schema and a homepage FAQPage are on every page** (they're in `layout.tsx`). So every spoke and guide ships two FAQPage blocks, and every page claims to be the business. Google prefers one entity on the homepage, referenced by `@id` elsewhere.
- **Schema type and facts.** `ApartmentComplex` with a Phoenix 85001 street-less address and fixed geo. Canyon isn't one complex; it's a service-area operator. Better: `LodgingBusiness` (or `Organization` + `LocalBusiness`) with `areaServed`, no fake postal code, `priceRange`, and only the amenities that are true everywhere (decision 4). The `Offer` says `InStock` at all times.
- **Sitemap** lists 4 `/#anchor` URLs (Google ignores fragments; they're noise) and stamps every page `lastModified: now` on every build, which teaches Google to ignore the date.
- **Indexing leaks:** `/leads` (your private lead pad) is `index, follow` and only blocked in robots.txt, which doesn't stop indexing if anything links to it. `/sign/[token]` pages are `index, follow`. `/api` and `/staff` aren't disallowed in robots (staff login is noindex already).
- **Thin and near-duplicate:** the 20 city spokes run about 700 to 820 words, mostly the same template with the city swapped. `/available-now` is 190 words with no H2 (it's mostly cards). City hubs are about 685 words.
- **Missing:** no Phoenix city hub; no visible breadcrumbs on spokes (schema only); no author or "last reviewed" on guides; OG image for the homepage is the 300x225 `apt-01`; GSC verification unknown.
- **Speed:** the 21 MB hero video is the biggest Core Web Vitals risk on mobile (LCP).

### What I'd do (current practice, late 2026)

**Technical (do first, low risk):**
1. Titles under 60 characters, descriptions 120 to 155, no doubles, no em dashes. Pattern: "Furnished Apartments Tempe AZ, From $495/Week".
2. One business entity on the homepage only; every other page gets its own `WebPage` + `BreadcrumbList` + its page-type schema, pointing at the business by `@id`. One FAQPage per page, and only where the FAQ is visible on that page. Note: since 2023 Google only shows FAQ rich results for government and health sites, so FAQ schema won't win stars or dropdowns. Keep it anyway: it feeds AI answers and Bing, and the visible FAQ content is what ranks.
3. `/available-now`: `ItemList` of the open units (`Accommodation` with `numberOfRooms`, `offers` with the real weekly price) read from the live inventory, plus a short intro and H2s so it isn't 190 words. `Offer` availability follows the real count.
4. Sitemap: drop the `#` URLs, real `lastModified` (from the data files or git), drop `changefreq`/`priority` (Google ignores both).
5. `noindex` on `/leads`, `/sign/*`, `/book/confirmed`; robots disallow `/api/` and `/staff/`.
6. Speed: hero under 2 MB with a WebP poster as the LCP image, `next/image` with real sizes on every photo, fonts subset. Target mobile LCP under 2.5s on the live URL.
7. Visible breadcrumbs on spokes, hubs and guides (match the schema).

**Content (the real ranking lever):**
8. **Make each spoke earn its place.** For each city: the real hospitals and employers nearby (already in `lib/hospitals.ts`), freeway access, what a week there costs vs an extended-stay hotel (only with sourced, labelled averages, the Project Housing discipline), and a short note from Joleen's calls (what people in that city usually ask). Where GSC shows a spoke with no impressions after this, merge it into its city hub with a 301.
9. **Hospital pages for travel nurses** (decision 7): one page per major hospital in the 5 cities, "Furnished housing near [hospital]", with drive times stated as approximate and sourced from a map, contract-length terms, and links to the city spokes. This is the highest-intent search the site can win and almost nobody local targets it.
10. **Guides: refresh and prove first-hand.** Shorter titles, a "Written by Canyon Apartments, last reviewed Dec 2026" line, real process detail (the 15-minute call, phone signing, what's in the unit), and one or two new guides from real call questions (for example "Can I rent with an eviction in Arizona" already exists; "How weekly rent works" and "What a travel nurse stipend covers in Phoenix" are good gaps). People-first, no filler, which is what Google's helpful-content system rewards.
11. **Answer-first blocks for AI search.** Google AI Overviews, ChatGPT and Perplexity quote short, direct answers. Each money page opens with a two or three sentence plain answer ("Yes, we rent furnished apartments in Tempe with no credit check, from $495 a week, utilities included."), then the detail. Same facts, same wording everywhere, so the entity is consistent.

**Local and off-site (Jeff, Paige, Emily):**
12. **Google Business Profile is the biggest single lever for "near me" and map-pack searches.** Confirm it points at canyon-apts.com, categories (primary "Furnished apartment building" or "Corporate housing" per what GBP offers), service areas = the 5 cities, real photos (the new shoot), and weekly posts. Then **reviews**: a review link in the move-in email the booking system already sends (one line, Emily's voice). When there are real reviews, flip `lib/reviews.ts` on.
13. Citations with identical name, phone, email: Furnished Finder (critical for nurses), Bing Places, Apple Business Connect, Apartments.com, Zillow/HotPads, Yelp, Nextdoor. `SEO-CHECKLIST.md` has the list.

**Measurement:**
14. GSC verified + sitemap submitted (decision 8). GA4 is live: add a `generate_lead` event on `/book` submit success (today it only fires on the button click, which over-counts), and `view_inventory` on `/available-now`. Then compare organic leads to Facebook ad leads month by month before cutting ad spend.

---

## 6. The work

### Phase 0. Baseline and safety
- [x] Branch `glass-upgrade` from `origin/main` (e618697; local `main` is stale at 09cc4d6, don't branch from it). Netlify only builds `main`. Upstream deliberately unset so a bare `git push` can't land on main.
- [x] Dev server: the one already running on port 3001 is this repo. Never `next build` while it runs (shared `.next`); use `NEXT_DIST_DIR`-style check builds or stop it first.
- [ ] Read the Next 16 guides in `node_modules/next/dist/docs/` for fonts, images, metadata.
- [x] Before screenshots into `assets/before/` (gitignored): home at 2560 fold, 1440 and 390 full page; Tempe spoke 1440 and 390; available-now; one guide; /book. Taken with puppeteer-core + installed Chrome (scratchpad `shooter/shoot.mjs`; run with `MSYS_NO_PATHCONV=1` in Git Bash). Seen in the shots: /available-now already has an empty state ("Nothing is listed right now"), and its footer link columns rendered blank; check in Phase 1.
- [x] Smoke test before touching anything (Dec 6: /, /available-now, /book, /staff/login, /leads, /sign/x, spoke, hub, guides, /api/book/availability all 200; /staff 307 to login): `/book` loads the screen, `/available-now` lists inventory, `/staff/login` loads. Repeat after every phase.

### Phase 1. Foundation (public shell only)
- [x] `.cg-site` on `SiteShell`'s public branch; tokens remapped under it; bands, wave dividers and blobs removed; fixed glow field.
- [x] Glass primitives in `@layer components`: `.glass`, `.btn-lens`, `.btn-glass`, `.pill-tag`, `.glass-input`. No blur.  *Done except `.glass-input`, which comes with the /book restyle in Phase 6.*
- [ ] Section rhythm: space, a fading hairline and a ghost section number (**type as graphic**). Shared `SectionHeader` so openings don't all look the same.  *Moved to Phase 3: the hairline (`.section-rule`) and ghost-number classes exist; the shared `SectionHeader` gets built with the sections.*
- [x] Navbar: transparent over the hero, dark glass pill bar once scrolled, **scroll spy** with a sliding ember lens, one "Book a call" lens pill. Phone sheet keeps its blur. Sticky mobile CTA (`PageChrome`) restyled as a glass bar.
- [x] Oswald on card titles, stats, buttons; body 16px.
- [x] Reveal v2 (`.js` gate, one IntersectionObserver).
- [x] Every bug in section 1. Em dashes out of copy and metadata (no other title or description changes yet).  *Done Dec 6 except the `public/` cleanup and stale docs, now in Phase 7. The Tempe H1 already renders "Tempe, AZ" on this branch.*
- [x] Build and lint clean, booking and staff smoke test. *(Dec 6: build passes; lint has 17 older `react-hooks` errors, all in staff, booking, leads and PhotoCarousel code this phase did not change; tsc clean; overflow scan clean at 2560/1920/1440/768/390 on 6 pages; nothing under 12px; carousel dots now 44px tall; all routes 200, /staff 307.)* Commit "Glass foundation". **Stop and show Jeff.**

### Phase 2. The hero
- [ ] New media per decision 2 (poster first, WebP LCP image, loop under 2 MB, desktop only; phones get the poster).
- [ ] Headline kept ("Furnished Apartments / No Credit Check / Required") at display scale with a **line-by-line mask reveal**; "No Credit Check" lands last in ember text (no gradient animation).
- [ ] Scrim dark only behind the text; the room shows on the right.
- [ ] The four chips (4,000+ guests, since 2017, no credit check, keys this week) become one **glass spec bar** with a **counter** and **split-flap** reveal; "keys this week" follows decision 5.
- [ ] **Scroll-linked exit:** slow Ken Burns push and parallax, scroll-driven so it moves on touch.
- [ ] Commit "Hero".

### Phase 3. Homepage sections on glass
Each section a different layout, same glass.
- [ ] **StatBar:** folds into the hero spec bar (no repeat).
- [ ] **The Difference:** four promises as glass rows with Oswald titles, not four narrow Nokian cards.
- [ ] **Pricing banner:** the full orange band becomes a calm glass price card ("$495 a week, everything included") with the inventory link; one lens only.
- [ ] **Who We Help:** a **selector** (nurses, workers on assignment, between homes, rebuilding credit, families relocating): glass pills, one panel each with a link to the matching money page. Auto-advances until touched; pills scroll sideways with snap on phones.
- [ ] **Marquee:** glass pills, slower, pauses on reduced motion.
- [ ] **Amenities:** glass grid; hover tilt replaced by scroll-in highlight.
- [ ] **Photo gallery:** **horizontal snap gallery** of the real photos (duplicates removed) with scroll-linked Ken Burns; tap to open full size.
- [ ] **Live inventory teaser:** glass cards fed by the existing read; empty state points at the waitlist.
- [ ] **How It Works:** short here, because the signature section tells it in full.
- [ ] **Locations:** the five cities as glass cards on a soft line map (optional dusk Phoenix photo behind, direction C), each linking to its city hub.
- [ ] **FAQ:** glass accordion with `::details-content` + `interpolate-size` (works with JS off).
- [ ] **CTA finale + footer:** ghost "CANYON APARTMENTS" wordmark, housing-type and city link columns kept (internal link mesh), no phone number.
- [ ] Commit "Sections on glass".

### Phase 4. Signature section
- [ ] The option Jeff picks in decision 3, between The Difference and Who We Help. One scroll variable, chapter rail, tap to jump.
- [ ] Phones: same pin, portrait crop, must not trap scroll. Reduced motion and no-JS: static glass cards, one per step.
- [ ] No claimed averages or invented numbers.
- [ ] Commit "Signature section".

### Phase 5. Landing pages (40 URLs)
- [ ] Shared `PageHero` with a real photo behind a gradient, scroll zoom, visible breadcrumbs.
- [ ] Flat Phoenix pages, city hubs, spokes, guides index and articles: glass cards, numbered rows, glass FAQ accordion, shared CTA band. Guides get a reading progress bar and sticky contents.
- [ ] `/available-now`: glass unit cards and carousel, live count, waitlist empty state.
- [ ] URLs, titles, descriptions untouched except em dashes. Scan rendered HTML for glued words.
- [ ] Commit "Landing pages".

### Phase 6. `/book` visual pass (only if decision 6 is yes)
- [ ] Same glass look on the booking steps; no change to steps, fields, validation, the 4-item screen, or API calls. Modals stay portalled to `document.body`.
- [ ] One full test booking on localhost (with a test name Jeff picks, cancelled in `/staff` after).
- [ ] Commit "Booking look".

### Phase 7. Check and ship the redesign
- [ ] `npm run build` and `npm run lint` clean (dev server stopped first).
- [ ] Overflow scan at 2560, 1920, 1440, 768, 390. Tap targets 44px. Body contrast 4.5:1 on glass. Nothing under 12px.
- [ ] Reduced motion: all visible, nothing loops, nothing pins. JS off: all content visible.
- [ ] Grep: no `backdrop-filter` outside the phone menu; no `infinite` animation on anything but transform or opacity.
- [ ] Copy: no em dashes, no invented numbers; every new or changed sentence through `node "CANYON-HQ/Writing Voice/check-writing.js" <file> --scope web` until clean.
- [ ] Regression: `/staff` (Jeff types the PIN himself), `/sign/[token]` with a test token, `/leads`, `/book` end to end.
- [ ] Jeff OKs localhost. Merge to `main`, push once from Git Bash: `git -c credential.helper= -c credential.helper='!gh auth git-credential' push`. Watch the Netlify deploy, then check the live site.

### Phase 8. SEO (second push)
- [ ] Items 1 to 7 of section 5 (technical).
- [ ] Items 8 to 11 (content), scoped by GSC data; new URLs only as agreed in decision 7.
- [ ] Item 14 (events). Hand Jeff the off-site list (12, 13) as a short checklist with direct links.
- [ ] Rich Results Test and schema validator on one page of each template; Lighthouse mobile on the live URL.
- [ ] Copy check as in Phase 7. Commit, Jeff OKs, push.
- [ ] Update `CANYON-APTS/README.md`, this repo's `README.md` and `CLAUDE.md` (path, design system, live status), the Canyon HQ card, and the `canyon-apts-seo` memory.

---

## 7. Gotchas

- `clip-path` as an observed element's hidden state deadlocks IntersectionObserver. Wipe a pseudo-element instead.
- `transform` or `will-change` on an ancestor makes `position: fixed` children position against it (the old booking-modal outage). Portal every modal to `document.body`.
- Unlayered CSS beats Tailwind v4 utilities. New rules in `@layer components`; the `.cg-staff` block is unlayered on purpose.
- Stale `.next` can serve an old hero or stale CSS: stop, `rm -rf .next`, restart.
- A TypeScript error quietly blocks a Netlify deploy. Build before pushing.
- `lib/email/templates.ts`: the Edit tool turns apostrophes curly. Not in scope here, but don't touch it.
- A hidden browser tab doesn't fire IntersectionObserver; judge motion in Jeff's real Chrome.

## 8. What not to do

- Don't change URLs, titles or descriptions during the redesign (em dashes aside).
- Don't add a phone number, a lead form, a login, PIN or gate.
- Don't touch `/staff`, `/sign`, `/leads`, the API routes, Supabase or `middleware.ts`.
- Don't link to or borrow from canyonprojecthousing.com.
- Don't write new claims. Facts come from `lib/site.ts` and Jeff's answers to decision 4.
- Don't spread effects evenly. The signature gets the budget.

## 9. If the budget runs out

Phase 1 > Phase 2 > Phase 8 technical items (1 to 7) > Phase 4 > Phase 3 > Phase 5 > Phase 6.
