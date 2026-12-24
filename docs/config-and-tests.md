# Evidence packet waitlist: config and tests

Moved here from the README on Dec 24, 2026, so the README stays a short front door. The notes are unchanged.

## Config (two small files)
- `web/analytics.js`: the PostHog project key (`phc_...`, public by design) and host.
- `web/waitlist.js`: the Google Form `formResponse` URL and the email field id. Until both are set, the form stays closed.

## Tests
`node tests/e2e/waitlist.test.mjs` serves a copy with fake keys and fake services, then checks that the email goes only to the form, PostHog payloads hold fixed event names only, a bad email and the honeypot send nothing, and the shipped placeholders send nothing.
