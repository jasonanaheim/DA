# GA4 analytics implementation

Owner approved Google Analytics 4 and a privacy-first consent experience on September 3, 2026. This resolves D5 for the six current marketing pages using Measurement ID `G-9N49QPVB24`. The ID is public client configuration, not a secret.

## Scope

- Add one lightweight shared `javascript/analytics.js` and `css/analytics.css` to Home, Pricing, Gallery, About, Contact and FAQ. Legacy `booknow.html` remains excluded pending its D4 lifecycle decision.
- Before a choice, show a compact accessible notice with **Accept analytics** and **Decline**. Do not load Google or transmit analytics before acceptance. Store only `accepted` or `declined` locally under a versioned key. Always provide a small **Privacy choices** button so the decision can be reviewed or changed.
- On acceptance, load `gtag.js` once, configure GA4 once, and allow only bounded events from the approved measurement contract. On decline/revocation, do not load Google in a fresh visit and send a consent update if it was already loaded; Google cookies previously written may remain until browser expiry/removal.
- Do not enable advertising/remarketing, cross-domain decoration, User-ID, signals, form values, raw URLs/referrers/query strings, or custom demographics. A click is not a completed booking; a Netlify HTTP 200 is `unknown`, not delivered.

## Events

- Automatic GA4 page view after accepted configuration; normalized six-route `page_path` only.
- `book_now_click`: one native anchor click, fixed placement and `booking_provider: acuity`; fixed package key where applicable.
- `contact_click`: tel/mailto, fixed method and placement.
- `contact_submit_attempt`: after valid, hosted, non-bot form enters pending.
- `contact_submit_result`: `unknown` for HTTP 200 acceptance, `error` otherwise.
- `gallery_image_open`: immediately after the native dialog opens, fixed filename key.

Analytics calls must be nonblocking and exception-safe. Existing anchors, form delivery and dialog behavior remain unchanged when consent is declined, Google is blocked or analytics throws.

## Acceptance and verification

- No request/script injection/event before acceptance; declined/reloaded state remains off.
- Accept loads exactly one Google script/config/page view; eligible semantic action emits once with no PII.
- Consent controls are keyboard usable, visibly focused, readable at 320px, and do not obscure the mobile menu. Preference can be reopened and changed.
- Existing SEO/contact/gallery/navigation tests pass. Use a mocked sink for event-count/payload checks; do not generate real production analytics during local automated tests.
- Production verification on `doubleadetailing.netlify.app` confirmed no Google script or data layer before consent; acceptance loaded the exact `G-9N49QPVB24` tag, produced a GA4 `page_view` request with an HTTP 204 response, and persisted after reload. The owner may additionally confirm receipt in GA4 Realtime/Test installation. Retention configuration, legal compliance, reporting baseline and Acuity completed-booking attribution remain NOT VERIFIED.

## Dashboard follow-up

In the GA4 web stream's Enhanced Measurement settings, keep Page views enabled but disable Scrolls, Outbound clicks, Site search, Video engagement, File downloads and Form interactions. The authored integration owns the approved action events, and disabling these automatic extras keeps collection aligned with this bounded contract. Do not enable Google Signals, advertising personalization or a Google Ads link under this approval.

No analytics target or historical baseline is invented. No commit, push, deploy or Google-account mutation is included automatically.

## Local results

PASS: `node tests/analytics.cjs` verifies no script/data layer before consent, saved decline remains off, saved/active acceptance loads one GA4 script, exact public ID/config sequence, reopen control, header booking event count and bounded payload. `node tests/contact-form.cjs` verifies hosted accepted submissions emit one attempt and one `unknown` result while all existing transport/error/input-preservation cases pass. SEO tests, JavaScript syntax and `git diff --check` pass. Static scan confirms the shared assets appear on exactly six marketing pages and not legacy Book Now.

PASS: real-browser QA at 390×844 and 1280×800. The consent panel and persistent Privacy choices control render without horizontal overflow; decline persists; reopening the panel moves focus to the appropriate choice; acceptance persists and closes the panel. Localhost correctly makes no Google request. The only observed console error was the pre-existing missing `/favicon.ico`, which is unrelated to analytics. Production verification confirmed pre-consent blocking, post-consent tag loading, successful `page_view` delivery, and persistence after reload. GA4 Realtime/Test installation, Enhanced Measurement dashboard settings, CSP/ad-blocker behavior and reporting remain NOT VERIFIED. No real form, phone, email or booking action was created during tests.

## Square click coverage follow-up, December 31, 2026 (supersedes original scope and event provider)

The October migration replaced the legacy embed with a direct link. The page now covers its header,
fallback and main action with the existing consent UI and normalized route. The tracker normalizes live extensionless aliases to the same allowlisted HTML routes. It corrects
the four Home package placements and keys in javascript/analytics.js.
Local Chrome checks with intercepted traffic confirmed each Square anchor queues exactly
one book_now_click with its route, placement and booking_provider=square after acceptance, zero
before acceptance or after decline, including reload. The 34 anchors include 7 normally hidden
fallback links, which require analytics JavaScript to run. Tests cover 320, 390,
768 and 1280px, including mobile and desktop comparisons of the new notice.
The data layer proves enqueueing only. Delivery, account settings, completion
and revenue are unverified. No provider, destination or account changes.

### Consent recovery follow-up

In javascript/analytics.js, disable the loaded Google tag on withdrawal and
restore analytics storage on same-page acceptance without a second config.
In tests/analytics.cjs, check both transitions, one script and config, and the
actual package wrappers, titles and links on Home and Pricing. Keep destinations,
contact details, presentation and account settings unchanged.

Verified with intercepted Chrome traffic at all four widths across seven pages.
Withdrawal set the [Google tag opt-out flag](https://developers.google.com/tag-platform/security/guides/privacy)
and queued denied. Reacceptance cleared the flag, queued granted and restored
one event per click with a single config. All four Node checks passed. In-memory
renames of menu-row, menu-title and package-card each failed the markup check.

### Cross-tab consent and keyboard focus follow-up

Synchronize javascript/analytics.js with same-origin preference changes, including
withdrawal before the next queued click and restoration without duplicate setup.
Keep page-only choices when storage is unavailable. In css/analytics.css, keep
the Book Now footer keyboard stops clear of the open notice. Cover both cases
in tests/analytics.cjs and verify in two browser tabs and at 320×568, 390×844
and desktop. No contact, booking destination or account changes.

Verified in Chrome with the tag and Square navigation intercepted. At all three
sizes the second tab queued zero booking events after withdrawal and one after
reacceptance. All eleven Book Now footer links passed keyboard focus hit tests
with the notice in normal flow, followed by the Accept control. All 34 anchors
passed the eight consent and navigation states. All four Node suites passed.
The existing icon CSS 404 and directory script error remain outside this change.

### Fixed notice follow-up

Keep the Book Now notice fixed during footer focus. Reserve space while it is
open in css/analytics.css and javascript/analytics.js so keyboard focus remains
visible. Replace the obsolete in-flow assertion in tests/analytics.cjs with a
browser regression check for footer navigation and the first pointer activation
of each choice at 320×568 and 1280×800. Preserve consent semantics and links.

Both first clicks failed on bca23c9 at 1280×800. With the fixed notice, both
choices persisted on the first click at 320×568, 390×844 and 1280×800. The
notice stayed visible after placeholder navigation and every footer link passed
keyboard hit testing. Run `node tests/browser/booking-consent.cjs` with Chrome,
Playwright available to Node, and the root served on port 8000 (or set PORT).
The four Node suites and the 34-link intercepted consent matrix also passed.

### Bidirectional keyboard follow-up after PR 7

Retain the updated phone header and both analytics assets on Book Now. Reserve
space above focused links for the fixed header and compact the open notice on
short screens in css/analytics.css. Update tests/browser/booking-consent.cjs to
traverse the new phone links, check every footer link both ways and keep the
first-click checks. No changes to contact details, tracking or destinations.

Chrome verified all 11 footer links using Tab and Shift+Tab from the consent
controls at 320×568, 390×844, 667×375, 844×390, 932×430, 1280×600 and 1280×800.
Each first click on Accept or Decline persisted. All four Node suites and the
34-link intercepted consent matrix passed after integrating main at cb9276a.
