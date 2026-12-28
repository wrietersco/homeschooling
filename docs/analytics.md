# Analytics (GA4)

Google Analytics 4 on the app and on the static `/learn` pages, set up for a site
children use: no cookies, no personal data, no ads features.

## Setting the ID

Put the measurement ID in `web/.env.production` (not committed), then build and deploy:

```
VITE_GA_MEASUREMENT_ID=G-XXXXXXXXXX
```

With no ID, or one that is not shaped like `G-…`, nothing is loaded and `/learn`
pages carry no script. Dev servers and emulator builds never send anything.

## Required GA settings

**Current state (2026-12-28): Enhanced measurement is switched off entirely in
Google.** Leave it off. If it is ever switched on, the first two points below
apply.

Do these **before** setting the ID. In Admin → Data streams → the web stream:

- **Enhanced measurement → Page views → Show advanced settings: turn OFF "Page
  changes based on browser history events".** Required. With it on, gtag reports
  the raw URL of in-app navigations, including ids, and counts pages twice.
- Enhanced measurement: turn OFF **Form interactions** and **Site search**.

And in Admin:

- Keep **Google signals** off, and do not link Google Ads.
- Keep **User-provided data collection** off.

## What is collected

- Page views, as the route pattern (`/activity/:activityId`, never the real id).
  Public Wikido pages are sent as `/wikido/<topicId>/<sceneId>`, and `/learn`
  pages as their own address.
- A fixed page title per route (`/learn` pages use their public title).
- The referrer: another site is reduced to its origin.
- Events: `sign_up` and `login` (with `method`: password or google),
  `onboarding_complete`, `subscription_request`.
- Google's standard technical data: browser, operating system, screen size,
  language, and a location derived from the IP address (GA4 does not store the IP).
  gtag also sends its own `session_start`, `first_visit` and `user_engagement`,
  with the same sanitised address.

## What is not collected

- Names, emails, user, family, child or activity ids.
- Search text, query strings and `#` fragments.
- Anything at all on `/play/…`, `/invite/…` (secret links), `/platform` (owner)
  and `/session` (a child working).
- Activation of a package: it happens when the owner approves a request on
  `/platform`, so only the request is counted.

## No cookies, and what that costs

`gtag.js` ignores `client_storage: 'none'` (checked in a browser, December 2026:
it still wrote `_ga`). So `lib/analyticsCore.js` catches Google's cookie writes
and keeps them in the tab's `sessionStorage`, with a random client id beside them.
Nothing lands in the browser's cookie jar and everything is gone when the tab
closes.

By design, **returning visitors cannot be recognised**: every new tab is a new
user. "Users" means roughly "visits", and retention reports are meaningless.

After a change to gtag or to this code, check in a real browser that no `_ga`
cookie exists.

## Privacy page

`/privacy` (`web/src/views/PrivacyView.vue`) tells parents what is collected. It
is linked from the homepage, the sign-in page and the `/learn` footer. Change it
whenever what is collected changes.

## Code

- `web/src/lib/analyticsCore.js`: settings, client id, cookie holding.
- `web/src/lib/analytics.js`: route hooks, excluded pages, events.
- `web/scripts/seo/analytics.mjs`: the one script `/learn` may carry.
  `check:seo` rejects any other.
- `firebase.json`: the CSP allows `www.googletagmanager.com`,
  `*.google-analytics.com` and, for sending only, `*.google.com` (Google's list
  for GA4 without ads features; a browser test showed hits going to
  `www.google.com`).
