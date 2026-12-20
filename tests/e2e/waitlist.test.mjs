// Waitlist guard. Serves a COPY with a fake PostHog key and a fake Google Form id, stands in for
// both services, and checks: the email goes only to the form (one field), PostHog sees fixed
// event names and no email, a bad email and the honeypot send nothing, and the shipped
// placeholders keep the form closed and send nothing. Run: node tests/e2e/waitlist.test.mjs
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { serve } from "./serve.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const CHROME = process.env.CHROME || "/usr/bin/google-chrome";
const PH = "https://us.i.posthog.com", GF = "https://docs.google.com";
const FAKE = "phc_TESTKEYTESTKEYTESTKEY1234", EMAIL = "test.sentinel@example.com";
let checks = 0; const ok = (c, m) => { assert.ok(c, m); checks++; };

const a = readFileSync(join(ROOT, "web/analytics.js"), "utf8"), w = readFileSync(join(ROOT, "web/waitlist.js"), "utf8");
ok(a.includes("phc_zt7xzu22fPbbxm7VkB6HNKqj3zTVJQM9MnWVzHhpPxFR") && w.includes("1FAIpQLScAXczepNr3uX5aKObhv--wR50kMUtT0Cq1eVRKcU6XJNdOtQ") && w.includes("entry.1899062043"), "shipped files carry the PostHog key and the Google Form id/field");
const tmp = mkdtempSync(join(tmpdir(), "wl-"));
cpSync(ROOT, tmp, { recursive: true, filter: s => !/\/(\.git|node_modules)(\/|$)/.test(s) });
writeFileSync(join(tmp, "web/analytics.js"), a.replace("phc_zt7xzu22fPbbxm7VkB6HNKqj3zTVJQM9MnWVzHhpPxFR", FAKE));
writeFileSync(join(tmp, "web/waitlist.js"), w.replace("1FAIpQLScAXczepNr3uX5aKObhv--wR50kMUtT0Cq1eVRKcU6XJNdOtQ", "1FAIpQLSfakefakefake").replace("entry.1899062043", "entry.1234567890"));

const browser = await chromium.launch({ executablePath: CHROME, args: ["--no-sandbox"] });
async function session(root, fn) {
  const { url, close } = await serve(root); const origin = new URL(url).origin;
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const ph = [], gf = [], other = [], errors = [];
  await ctx.route("**/*", r => {
    const u = r.request().url();
    if (u.startsWith(origin + "/") || /^(data|blob):/.test(u)) return r.continue();
    if (u.startsWith(PH + "/")) { ph.push({ url: u, body: r.request().postData() || "" }); return r.fulfill({ status: 200, body: "{}" }); }
    if (u.startsWith(GF + "/")) { gf.push({ url: u, method: r.request().method(), body: r.request().postData() || "" }); return r.fulfill({ status: 200, body: "ok" }); }
    if (r.request().isNavigationRequest()) return r.abort("blockedbyclient");   // a link the visitor clicked
    other.push(u); return r.abort("blockedbyclient");
  });
  const page = await ctx.newPage();
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (/Content Security Policy|Refused to/i.test(m.text())) errors.push(m.text()); });
  await page.goto(url, { waitUntil: "networkidle" });
  await fn(page);
  await page.waitForTimeout(800);
  await ctx.close(); close();
  ok(other.length === 0, `no requests except this site, PostHog and the form (${other})`);
  ok(errors.length === 0, `no page errors or CSP violations (${errors})`);
  return { ph, gf };
}

// 1) wired flow
const r = await session(tmp, async p => {
  ok(await p.isEnabled("#go"), "button is enabled when wired");
  await p.fill("#email", "not-an-email"); await p.click("#go");
  ok(/does not look right/.test(await p.textContent("#msg")), "bad email is refused with a message");
  await p.fill("#email", EMAIL); await p.click("#go");
  await p.waitForFunction(() => /on the list/.test(document.getElementById("msg").textContent));
  ok(/I will write only if I decide to build it/.test(await p.textContent("#msg")), "success message does not promise features or dates");
  await p.click('a[data-cta="see_dnr_demo"]', { noWaitAfter: true }).catch(() => {});
});
ok(r.gf.length === 1 && r.gf[0].method === "POST", "exactly one POST to the form");
ok(r.gf[0].body === `entry.1234567890=${encodeURIComponent(EMAIL)}`, "form body is the email field and nothing else");
const evs = r.ph.map(x => JSON.parse(x.body)), names = evs.map(e => e.event);
ok(names.includes("page_view") && names.includes("waitlist_submit") && names.includes("cta_click"), `PostHog got page_view, waitlist_submit, cta_click (${names})`);
const all = r.ph.map(x => x.body).join("\n");
for (const bad of [EMAIL, "sentinel", "example.com", "@", "not-an-email", "entry."]) ok(!all.includes(bad), `PostHog payloads never contain "${bad}"`);
const SAFE = new Set(["site", "page", "cta", "sample", "kind", "$process_person_profile", "$current_url", "$host", "$pathname", "$lib"]);
for (const e of evs) { for (const k of Object.keys(e.properties)) ok(SAFE.has(k), `property key allowed: ${k}`); ok(e.properties.site === "waitlist" && e.properties.$process_person_profile === false, "site label, no person profile"); }
ok(r.ph.every(x => x.url.includes("ip=0")), "ip=0 on every call");
ok(!evs.find(e => e.event === "waitlist_submit").properties.cta, "waitlist_submit carries no label or field");

// 2) honeypot: nothing sent to the form
const hp = await session(tmp, async p => { await p.evaluate(() => { document.getElementById("site").value = "x"; }); await p.fill("#email", EMAIL); await p.click("#go"); });
ok(hp.gf.length === 0, "honeypot filled: nothing sent to the form");

// 3) placeholders: a copy with key and form swapped back to placeholders keeps the form closed, nothing sent anywhere
const tmp0 = mkdtempSync(join(tmpdir(), "wl-ph-"));
cpSync(ROOT, tmp0, { recursive: true, filter: s => !/\/(\.git|node_modules)(\/|$)/.test(s) });
writeFileSync(join(tmp0, "web/analytics.js"), a.replace("phc_zt7xzu22fPbbxm7VkB6HNKqj3zTVJQM9MnWVzHhpPxFR", "phc_REPLACE_WITH_PROJECT_KEY"));
writeFileSync(join(tmp0, "web/waitlist.js"), w.replace("1FAIpQLScAXczepNr3uX5aKObhv--wR50kMUtT0Cq1eVRKcU6XJNdOtQ", "FORM_ID_PLACEHOLDER").replace("entry.1899062043", "entry.0000000000"));
const ph0 = await session(tmp0, async p => {
  ok(await p.isDisabled("#go") && /not open yet/.test(await p.textContent("#msg")), "placeholder: form is closed with a plain message");
});
ok(ph0.gf.length === 0 && ph0.ph.length === 0, "placeholder: nothing sent to the form or PostHog");

// 4) page text guards
const html = readFileSync(join(ROOT, "index.html"), "utf8");
ok(/Not legal advice\./.test(html), "verbatim: Not legal advice.");
ok(/Email only\./.test(html) && /No card, no name, no store name/.test(html), "privacy line next to the field");
ok(!/\b(free trial|launch(es|ing)? (in|on)|coming (soon|in)|available (now|in)|beta|q[1-4]\b|202[6-9] (launch|release))/i.test(html.replace(/<!--[\s\S]*?-->/g, "")), "no ship-date or availability promises");
ok(/Nothing exists yet, and I have no date\./.test(html), "says nothing exists and there is no date");

await browser.close(); rmSync(tmp, { recursive: true, force: true });
console.log(`waitlist: ${checks} checks passed`);
