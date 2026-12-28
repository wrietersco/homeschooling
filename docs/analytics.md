# Analytics (GA4)

Google Analytics 4 on the app and on the static `/learn` pages, set up for a site
children use: no cookies, no personal data, no ads features.

## How it is kept private

**Google's script never runs in our pages.** It runs in `web/public/ga-frame.html`,
a hidden frame loaded from the same hosting files under a different site,
`https://homeschooling-b3e57.web.app`. The browser therefore keeps it away from
our address, title, text, forms, storage and `snapkodex.com` cookies, whatever
Google's remote settings say today or later.

- Our page posts the frame only sanitised values: a route pattern, a fixed title,
  a reduced referrer, an event name and the sign-in method.
- Inside the frame every way out (`sendBeacon`, `fetch`, XHR) goes through one
  filter. It lets out only an event our page asked for, once, rebuilt from a list
  of allowed fields with our own address, title and client id. The frame's own
  policy blocks images and other hosts.
- Cookies and storage inside the frame are held in memory. Our page keeps the
  session's copy in the tab's `sessionStorage`.

The isolation is the guarantee. The filter keeps counts right and is a second
layer. If anything breaks (frame blocked, Google changes `gtag.js`), the result
is **no statistics, not raw ones**.

Only `homeschooling.snapkodex.com` is measured: not localhost, previews or the
`web.app` address.

Needed in `firebase.json` (tested in `tests/rules/hosting-config.test.js`):

- `/ga-frame.html`: `Content-Security-Policy: frame-ancestors https://homeschooling.snapkodex.com`.
  A browser ignores the site-wide `X-Frame-Options: DENY` when this is present.
- `frame-src https://homeschooling-b3e57.web.app` on `/learn`, `/learn/**`,
  `/free-encyclopedia-for-kids` and the app's report-only policy. No Google host
  is needed there.

## Checking against Google's real script

```
cd web
node scripts/check-ga-real.mjs G-XXXXXXXXXX
```

It builds the app into a temporary folder, runs it and a `/learn` page in Chrome
against that ID's real `gtag.js` with the `firebase.json` headers, and repeats
with code added to the script that tries to read the page. Chrome has DNS
disabled, so nothing reaches Google Analytics. **Run it before switching
analytics on and after changing this code. A fake ID proves nothing:** its
script has none of the property's settings.

After a deploy, also check in a real browser: `ga-frame.html` loads (its headers
could not be tested on real hosting beforehand), hits appear in GA Realtime, and
`/privacy?check=x` sends one hit without the query.

## Incident, 2026-12-28

The first version ran `gtag.js` in the page and was switched on with the real ID.
The live check showed two `page_view` hits on `/privacy?check=…` and on
`/learn`: first Google's own, with the raw address including the query and the
document title, then ours. The client id came from older `_ga` cookies set on
`snapkodex.com` by sibling sites. Hosting was rolled back and the ID removed.

Reproduced offline with the real script: the tag it runs for the ID at start-up
sends a `page_view` from the page as it finds it, although we had asked for
`send_page_view: false`, and it took the cookie's id over our `client_id`.
Turning off Google's duplicate-config or automatic-event settings in a copy of
the script did not stop it. The earlier test used a made-up ID, whose script does
not behave this way. How long the faulty version was live, and whether hits from
real visitors reached the property, is not recorded here: check GA.

## Setting the ID

Put the measurement ID in `web/.env.production` (not committed), then build and deploy:

```
VITE_GA_MEASUREMENT_ID=G-XXXXXXXXXX
```

With no ID, or one that is not shaped like `G-…`, nothing is loaded and `/learn`
pages carry no script. Dev servers and emulator builds never send anything.

## GA settings

**State on 2026-12-28: Enhanced measurement is switched off entirely in Google.**
Privacy no longer depends on any GA setting, but keep these so reports stay
clean and Google holds nothing extra:

- Enhanced measurement off.
- **Google signals** off, no Google Ads link.
- **User-provided data collection** off.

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
  A visit's first hit is flagged as a session start (and first visit).

## What is not collected

- Time spent on a page and engagement: the hidden frame cannot see them. GA's
  engagement time and "engaged sessions" will be near zero.
- Names, emails, user, family, child or activity ids.
- Search text, query strings and `#` fragments.
- Anything at all on `/play/…`, `/invite/…` (secret links), `/platform` (owner)
  and `/session` (a child working).
- Activation of a package: it happens when the owner approves a request on
  `/platform`, so only the request is counted.

## No cookies, and what that costs

Nothing is put in the browser's cookie jar. A random client id and Google's
session values live in the tab's `sessionStorage` and go when the tab closes.

By design, **returning visitors cannot be recognised**: every new tab is a new
user. "Users" means roughly "visits", and retention reports are meaningless.

## Privacy page

`/privacy` (`web/src/views/PrivacyView.vue`) tells parents what is collected. It
is linked from the homepage, the sign-in page and the `/learn` footer. Change it
whenever what is collected changes.

## Code

- `web/public/ga-frame.html`: the frame, its filter and Google's script.
- `web/src/lib/analyticsCore.js`: the frame's address, client id, referrer.
- `web/src/lib/analytics.js`: route hooks, excluded pages, events.
- `web/scripts/seo/analytics.mjs`: the one script `/learn` may carry.
  `check:seo` rejects any other.
- `web/scripts/check-ga-real.mjs`: the real-script check.
