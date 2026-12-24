# Evidence packet waitlist

A one-page demand test. It asks merchants one question: would a ready-made evidence packet help with “delivered, not received” disputes? Nothing is built, and there is no date. **Not legal advice.**

[![The live waitlist page: the question "Would a ready-made evidence packet help you with delivered, not received disputes?", the idea in two sentences, an email-only signup box, and the privacy line under it.](docs/screenshot.png)](https://aidvalor.github.io/evidence-packet-waitlist/)

**[Open the live page](https://aidvalor.github.io/evidence-packet-waitlist/)**

The page takes an email and nothing else. No card, no name, no store name. The email goes to a private Google Sheet through a Google Form. The page counts visits and clicks through PostHog (page view, link clicks, waitlist submit), never the email or anything typed. No cookies, no stored ID, no session recording, and it stays off if your browser sends Do Not Track. No model calls.

Related, and separate: the [DNR Agent](https://github.com/aIdvalor/dnr-agent) proof of concept (synthetic orders, simulated refunds).

Setup and test notes: [docs/config-and-tests.md](docs/config-and-tests.md).
