# SkillBook marketplace design synchronization

**Catalog update:** the user subsequently requested the 20 demo teachers in the
main Find tutors list, with unique portraits and no pagination controls. This
supersedes the original pagination design below. `/discover` now combines all
matching API results and demo profiles in one continuous, sorted list. See
[DEMO-TEACHERS.md](DEMO-TEACHERS.md) for the current behavior and verification.

## Design audit and route coverage

The completed homepage is the visual source of truth: self-hosted Manrope,
pink `#ff75a8`, ink `#121117`, turquoise `#36ceb8`, white surfaces, and thin
`#dadae3` borders. Product controls use 4px corners, panels 8px corners, and
48px primary controls. Pink buttons use dark text for contrast.

The audit found a pink editorial homepage, dark gradient workspace shells,
serif authentication headings, and a small-card discovery grid. The implementation
consolidates their active styling and navigation into one product design system.
The supplied reference screenshots were not accessible in the conversation or
repository; exact reference-image matching could not be verified.

| Route | Implementation |
| --- | --- |
| `/` | Existing photographic sections retained; shared pink navbar and global font/palette tokens. Remains available when signed in. |
| `/discover` | Horizontal tutor results, approximately 69/31 desktop columns, two-row sticky filters, dynamic preview, pagination, mobile filter drawer. |
| `/tutors/:userId` | Portrait introduction, subjects, biography, reviews, video/photo sidebar, guest-accessible calendar, request review steps. |
| `/login`, `/register` | Shared white navbar, photographic pink panel, Manrope headings, consistent form controls and actions. |
| `/bookings` | Real lesson summary counts, approval-status filtering, shared status/action styling; existing payment, cancellation and lesson tools retained. |
| `/account` | Settings sections, saved tutors, profile photo and role-specific shortcuts. |
| `/tutor/setup` | Teaching-profile form and tutor-studio shortcuts in a consistent two-column settings layout. |
| `/tutor/availability` | Existing weekly rules and generated-slot tools inherit the shared forms, panels, typography and actions. |
| `/admin/accounts` | Shared navigation, panels, feedback and destructive confirmation styling. |
| `/inbox` | Full-height workspace, pinned composer, pink message bubbles, white panels, existing chat/request tabs and permission gates. No product footer within the workspace. |
| Unknown routes | Dedicated branded 404 with working home/discovery destinations. |

## Discovery behavior and backend mapping

- `GET /skills` supplies the subject selector. A subject already in the URL remains
  selectable if this request fails or has not completed.
- `GET /tutors` receives `q`, `skill`, `minRate`, `maxRate`, `minRating`, `sort`,
  `page`, and a page size of six. Result counts come from `totalElements`.
- Sort choices are highest rated, price ascending/descending, and name ascending.
- URL parameters are the committed filter state. Search submits explicitly;
  desktop selects submit immediately and price inputs on blur. Mobile filters
  apply together. Filter changes reset pagination.
- URL normalization rejects invalid numeric values and unsupported sorting,
  normalizes inverted price ranges, and removes empty/default parameters.
  Reload, browser history, pagination, and profile return links preserve filters.
- Desktop hover and keyboard focus select the preview. Mobile cards expose an
  explicit preview button. Profile fetches are delayed briefly and cached by tutor
  ID; stale results do not replace the active tutor.
- `GET /tutors/:id` supplies introduction videos. YouTube uses a privacy-enhanced
  embed; direct MP4/WebM/OGG links use native controls. Playback opens only after
  interaction, with no autoplay. Other supported web links open the original
  source. Missing/invalid video URLs show a photo or initials and an honest notice.
- `GET /tutors/:id/availability?from=...&to=...` supplies weekly schedules.
  Only future `AVAILABLE` slots in the requested interval are displayed. Week
  navigation, local timezone labels, duration, empty states and retry are included.
- Guests can inspect dates and choose a time. Sign-in preserves tutor, slot,
  subject, consultation intent, and discovery return context. The public profile
  restores the actual slot and submits to the existing booking endpoint.
- Favourites use the existing `/favourites` API. Conversation links appear for
  accepted contacts returned by `/inbox`; discovery does not invent approval.
- Conversation-request drafts and discovery context survive authentication.

### Backend features deliberately not represented as search filters

The search controller has no language, nationality, native-speaker, learning-goal,
focus-area, or availability filters. Account-level learning-goal matching remains
in the account page where its existing API supports it.

Tutor search summaries do not supply review counts, verified qualifications,
lesson/student counts, online presence, or promotional badges. Cards do not invent
these. Profile reviews use the existing reviews endpoint. Unrated tutors say
“No rating yet”; they are not presented as newly joined tutors.

## Shared components and interaction details

- `AppNavbar`: pink marketing and white product surfaces, role-aware links,
  notification/request counts, account menu, mobile navigation and Escape handling.
- `Button`, `Input`, `Avatar`, `Icon`: shared presentation across product pages.
- `Modal`: native dialog focus containment, Escape, backdrop dismissal, scroll
  locking, labelled headings and focus restoration. Used for discovery filters,
  schedules, video previews and conversation requests.
- Discovery exposes loading skeletons, retry states, empty results, favourite
  failures and pagination controls.
- Preview height is bounded by the viewport; its actions remain reachable on a
  1440×768 laptop screen. Mobile switches to explicit preview dialogs.
- Messaging retains independent scrolling and the visible composer. Student
  accounts do not receive call-initiation controls; pending requests do not render
  an accepted-conversation composer.
- The requested light product theme replaces the previous automatic dark-theme
  bootstrap. Homepage artwork and the active call surface retain their intentional
  dark accents.

## Changed-file inventory

Paths below are relative to the repository root. Earlier homepage work and assets
are inventoried separately in [HOMEPAGE-REDESIGN.md](HOMEPAGE-REDESIGN.md).

**Application entry and design foundation**

- `frontend/index.html`
- `frontend/src/App.tsx`
- `frontend/src/main.tsx`
- `frontend/src/types/index.ts`
- `frontend/src/styles/index.css`
- `frontend/src/styles/tokens.css`
- `frontend/src/styles/design-system.css`
- `frontend/src/styles/discovery.css`
- `frontend/src/styles/profile.css`
- `frontend/src/styles/home.css`

**Shared components**

- `frontend/src/components/AppNavbar.tsx`
- `frontend/src/components/AppShell.tsx`
- `frontend/src/components/AuthLayout.tsx`
- `frontend/src/components/RequestModal.tsx`
- `frontend/src/components/TutorExtras.tsx`
- `frontend/src/components/ui/Button.tsx`
- `frontend/src/components/ui/Input.tsx`
- `frontend/src/components/ui/Avatar.tsx`
- `frontend/src/components/ui/Icon.tsx`
- `frontend/src/components/ui/Modal.tsx`
- `frontend/src/components/home/HomeNavigation.tsx`
- `frontend/src/components/home/HomeIcon.tsx`

**Discovery and schedules**

- `frontend/src/services/discovery.ts`
- `frontend/src/components/tutors/TutorSearchFilters.tsx`
- `frontend/src/components/tutors/TutorCard.tsx`
- `frontend/src/components/tutors/TutorPreviewPanel.tsx`
- `frontend/src/components/tutors/TutorVideo.tsx`
- `frontend/src/components/tutors/AvailabilityCalendar.tsx`
- `frontend/src/components/tutors/ScheduleModal.tsx`

**Pages**

- `frontend/src/pages/Discover.tsx`
- `frontend/src/pages/TutorProfilePage.tsx`
- `frontend/src/pages/MyBookingsPage.tsx`
- `frontend/src/pages/Account.tsx`
- `frontend/src/pages/TutorSetup.tsx`
- `frontend/src/pages/AdminAccounts.tsx`
- `frontend/src/pages/NotFound.tsx`

Login, registration, inbox, and tutor availability receive synchronization through
their existing shared components and the design-system stylesheet.

**Verification and handoff**

- `frontend/e2e/homepage.spec.ts`
- `frontend/e2e/marketplace.spec.ts`
- `frontend/e2e/fixtures/marketplace.ts`
- `docs/screenshots/marketplace/`
- `docs/screenshots/homepage/`
- `docs/MARKETPLACE-DESIGN-SYNC.md`

## Screenshots

Screenshots use deterministic browser-only API fixtures. Names, photos, rates,
reviews, messages, counts, and availability in these captures are test data,
not production marketplace claims. Fixture portraits reuse the licensed homepage
assets; production tutor photos continue to come from `/people/:id/photo`.

Discovery is captured at **1920, 1440, 1280, 1024, 768, 390 and 320px**.
The remaining route captures include desktop 1440px and mobile 390px:

- [Desktop discovery](screenshots/marketplace/discovery-1440.png)
- [Mobile discovery](screenshots/marketplace/discovery-390.png)
- [Mobile filters](screenshots/marketplace/filter-drawer-390.png)
- [Schedule and selected time](screenshots/marketplace/schedule-1440.png)
- [Desktop profile](screenshots/marketplace/profile-1440.png)
- [Mobile profile](screenshots/marketplace/profile-390.png)
- [Authentication](screenshots/marketplace/-login-1440.png)
- [Mobile registration](screenshots/marketplace/-register-390.png)
- [Bookings](screenshots/marketplace/-bookings-student-390.png)
- [Account](screenshots/marketplace/-account-student-1440.png)
- [Tutor setup](screenshots/marketplace/-tutor-setup-tutor-390.png)
- [Availability management](screenshots/marketplace/-tutor-availability-tutor-1440.png)
- [Messaging](screenshots/marketplace/-inbox-student-390.png)
- [Tutor requests](screenshots/marketplace/-inbox-tutor-1440.png)
- [Admin](screenshots/marketplace/-admin-accounts-admin-390.png)
- [404](screenshots/marketplace/-not-a-real-page-1440.png)

## Verification and limitations

Commands run from `frontend/`:

```sh
npm run build
npx playwright test e2e/homepage.spec.ts e2e/marketplace.spec.ts e2e/advanced-journey.spec.ts --grep 'homepage.spec.ts|marketplace.spec.ts|return destinations' --reporter=list
```

- Production build and TypeScript check: passed.
- Final browser/unit-contract run: **42 passed**, zero failures (40.9 seconds).
- Browser verification: homepage, discovery, and all 11 remaining route variants
  at the seven requested widths; no horizontal document overflow.
- Interaction coverage: URL normalization/history/reload, pagination, asynchronous
  subject options, profile return, preview selection, mobile dialog focus,
  on-demand videos, favourite persistence, public schedule filtering/retry,
  consultation and conversation-request authentication returns, tutor-only calls,
  pending-request gates, and short-viewport preview access.
- `git diff --check`: passed.
- Lint: not run; this frontend has no lint script or lint configuration.
- Browser checks use Chromium. Safari/Firefox and physical-device testing were
  not performed.
- The live backend at `http://localhost:8080/skills` refused the connection.
  Live authentication, payment providers, booking transactions, realtime
  messaging and media calls therefore remain integration-verification gaps.
  The existing backend-dependent journey suite was not represented as passing.
- Google sign-in needs the existing environment configuration; screenshots show
  its actual unavailable state when the client ID is absent.
- No database services, migrations, backend APIs, or payment rules were changed.
  No commits were created.
