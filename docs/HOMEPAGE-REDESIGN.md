# SkillBook homepage redesign

## Design

The homepage now uses a dedicated, scoped marketplace layout: solid pink
navigation and hero, oversized Manrope headings, human photography, thin borders,
small corner radii, and generous editorial spacing. The former dark gradient
app-shell homepage has been replaced.

Sections, in order:

1. Responsive navigation with guest and authenticated states.
2. Pink hero with a learner/tutor photo composition, illustrative progress
   graphic, session insight, and public tutor-discovery CTA.
3. Five truthful feature statements instead of unverified business metrics.
4. Three-column subject discovery grid (two columns on tablets, one on phones).
5. Editorial image-and-text learning benefits.
6. Three large visual learning-step cards. Tablet cards use a horizontal layout;
   mobile cards stack their text and imagery.
7. Full-width pink promotional statement.
8. Bordered portrait/turquoise tutor-recruitment section.
9. Native keyboard-accessible FAQ accordions.
10. Near-black four-column footer with real destinations and back-to-top link.

The six referenced screenshots were **not attached to the conversation or
available in the repository**. Implementation follows the detailed supplied
design specifications and the section structure of the live Preply homepage.
Pixel-by-pixel comparison with the six screenshots remains unavailable.
No Preply assets or business statistics were copied.

## Integration

- `/` stays accessible to guests and signed-in users.
- Primary discovery CTAs go directly to `/discover`.
- Subject cards load exact names from the existing `/skills` API and link to
  `/discover?skill=...`. Nine are initially visible; Show more reveals the rest.
- Discovery now applies URL subject filters, persists subject changes in the
  URL, and handles refresh and browser back/forward navigation.
- When the skills API is empty or unavailable, clearly labelled subject ideas
  remain searchable. No tutor counts or availability are invented.
- Guest tutor recruitment uses `/register?role=tutor&returnTo=%2Ftutor%2Fsetup`,
  retaining the existing password/Google registration component.
- Signed-in tutors go to `/tutor/setup`. Students/admins see the tutor FAQ:
  existing student accounts cannot switch roles, so the UI explains the
  existing separate-account requirement.
- Role-appropriate dashboard destinations, account navigation, messages, and
  the existing `NotificationBell` are available to signed-in users.
- FAQ anchors automatically reveal the relevant answer.
- Messaging requires tutor approval; only tutors initiate calls. FAQ and
  marketing copy reflect the implemented request/booking flow.

## Assets and accessibility

- Seven locally served WebP images, approximately 255 KB total.
- Self-hosted Manrope Latin variable font with its SIL Open Font License.
- Photograph provenance: `frontend/public/images/home/README.md`.
- Sample tutor identities and progress are explicitly illustrative.
- Intrinsic image dimensions, eager/high-priority hero photo, lazy below-fold
  images, responsive sizing, meaningful alternative text.
- Semantic landmarks, skip link, visible focus, native accordions, mobile
  disclosure navigation with Escape support, and reduced-motion rules.
- Homepage tokens and styles are scoped under `.home-page`; the existing
  dashboard theme is independent.
- No new dependencies, API contracts, backend code, or schema changes.

## Files

Modified:
- `frontend/src/pages/Home.tsx`
- `frontend/src/pages/Discover.tsx`

Created:
- `frontend/src/components/home/HomeIcon.tsx`
- `frontend/src/components/home/HomeNavigation.tsx`
- `frontend/src/components/home/HomeSections.tsx`
- `frontend/src/components/home/SubjectGrid.tsx`
- `frontend/src/styles/home.css`
- `frontend/e2e/homepage.spec.ts`
- `frontend/public/fonts/manrope-latin-variable.woff2`
- `frontend/public/fonts/Manrope-OFL.txt`
- `frontend/public/images/home/{learner,tutor,tutor-small,mentor,teacher,online-lesson,studying}.webp`
- `frontend/public/images/home/README.md`
- `docs/screenshots/homepage/` — six full-page and two first-screen captures
- `docs/HOMEPAGE-REDESIGN.md`

## Verification

From `frontend`:

```sh
npm run build
npx playwright test e2e/homepage.spec.ts --reporter=list
```

- TypeScript and Vite production build: passed.
- Homepage browser suite: 14 passed.
- Existing authentication return-destination regression: 1 passed (15 checks
  passed in the final combined run).
- Viewports: 1440, 1280, 1024, 768, 390, and 320 px.
- Every viewport checked for document and element overflow, decoded images,
  hero CTA separation/touch size, and browser console/runtime errors.
- Interactions verified: primary CTA, subject expansion, applied API filter,
  reload/back/forward, public tutor profile, unavailable skills API, mobile
  menu/Escape, FAQ deep links/keyboard, back to top, tutor registration role,
  student/tutor/admin navigation, notifications, and link destinations.
- API responses in these tests are fixtures. No test users or database writes.
- No lint script/configuration is present in the project.
- The live backend at `localhost:8080` was unavailable. Backend-dependent
  booking, payment, Google authentication, messaging, and calling integration
  suites were not rerun.

## Screenshots

Captured with deterministic subject fixtures:

- [Desktop first screen](screenshots/homepage/first-screen-1440.png)
- [Mobile first screen](screenshots/homepage/first-screen-390.png)
- [1440 desktop](screenshots/homepage/home-1440.png)
- [1280 laptop](screenshots/homepage/home-1280.png)
- [1024 landscape tablet](screenshots/homepage/home-1024.png)
- [768 tablet](screenshots/homepage/home-768.png)
- [390 mobile](screenshots/homepage/home-390.png)
- [320 small mobile](screenshots/homepage/home-320.png)

## Missing destinations and integrations

The current app has no dedicated About, Mission, Community Guidelines, Contact,
Help Centre, Tutor Resources, Privacy Policy, Terms of Service, or company social
pages/URLs. These links are omitted; the footer uses implemented routes and
relevant homepage sections. Legal documents and contact details need to be
provided before those links can be added.

Language/currency switching is not implemented, so no inert selector is shown.
No public aggregate statistics API was found. Google sign-in and payment
providers retain their existing configuration requirements. No refund,
replacement-lesson, secure-payout, or outcome guarantee is advertised.
