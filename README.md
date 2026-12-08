# Evidence packet waitlist

A one-page demand test. It asks merchants one question: would a ready-made evidence packet help with “delivered, not received” disputes? Nothing is built, and there is no date. **Not legal advice.**

The page takes an email and nothing else. No card, no name, no store name. The email goes to a private Google Sheet through a Google Form. The page counts visits and clicks through PostHog (page view, link clicks, waitlist submit), never the email or anything typed. No cookies, no stored ID, no session recording, and it stays off if your browser sends Do Not Track. No model calls.

Related, and separate: the [DNR Agent](https://github.com/aIdvalor/dnr-agent) proof of concept (synthetic orders, simulated refunds).

## Config (two small files)
- `web/analytics.js`: the PostHog project key (`phc_...`, public by design) and host.
- `web/waitlist.js`: the Google Form `formResponse` URL and the email field id. Until both are set, the form stays closed.

## Tests
`node tests/e2e/waitlist.test.mjs` serves a copy with fake keys and fake services, then checks that the email goes only to the form, PostHog payloads hold fixed event names only, a bad email and the honeypot send nothing, and the shipped placeholders send nothing.
