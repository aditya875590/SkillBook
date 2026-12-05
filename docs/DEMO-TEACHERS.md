# Demo teachers

Open **`/discover`**. The 20 demo teachers now appear directly alongside API-backed
tutors in the normal Find tutors list.

- 20 fictional profiles, each with a different locally stored portrait, example
  rates and ratings.
- Search, subject/price/rating filters, and sorting apply to the combined list.
- All matching results appear in one continuous vertical list. There are no
  page 1–4 controls. Backend pages are fetched automatically and deduplicated.
- Desktop: hover/focus a card or choose **Watch demo video** to select its
  right-hand player. Press Play inside the player; no autoplay.
- Mobile: **Watch demo video** opens an accessible preview dialog.
- Demo profiles preserve the filtered catalog when navigating back.
- Demo teachers remain visible if the backend is unavailable; an inline notice
  explains that live results could not load. Videos require an internet connection and
  YouTube availability; **Watch on original site** provides an alternate link.
- Demo profiles are not database accounts and cannot be booked or messaged.
  Real tutor booking and messaging continue to use the existing APIs.
- Old `/demo/tutors` links redirect to `/discover`, preserving search filters;
  obsolete `page` parameters are removed.

## Video sources

The samples are illustrative educational lessons from MIT OpenCourseWare, not
recordings of the fictional profiles. The UI credits the lecturer/source.
Three lessons are reused across the 20 profiles:

1. [The geometry of linear equations — Gilbert Strang](https://ocw.mit.edu/courses/18-06sc-linear-algebra-fall-2011/resources/the-geometry-of-linear-equations/)
2. [What is computation? — Ana Bell](https://ocw.mit.edu/courses/6-0001-introduction-to-computer-science-and-programming-in-python-fall-2016/resources/lecture-1-what-is-computation/)
3. [Branching and iteration — Ana Bell](https://ocw.mit.edu/courses/6-0001-introduction-to-computer-science-and-programming-in-python-fall-2016/resources/lecture-2-branching-and-iteration/)

Videos use the publisher's YouTube embeds; no videos were downloaded or modified.
The 20 portraits come from Random User Generator's authorized UI Faces set.
Sources are recorded in `frontend/public/images/demo-teachers/README.md`.
Tests check that all 20 files have distinct hashes and decode in the browser.

Demo data: `frontend/src/services/demoTutors.ts`.
Tests: `frontend/e2e/demo-tutors.spec.ts` (external player responses are mocked;
these tests verify integration, not third-party streaming availability).

Verification: production build and 44 relevant browser/contract checks passed.
The live Gilbert Strang YouTube embed was also opened in Chromium, and playback
was verified to advance after pressing Play.
