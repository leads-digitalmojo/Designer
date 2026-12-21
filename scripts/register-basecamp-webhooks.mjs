#!/usr/bin/env node
// Registers the Designer-board webhook (to-dos + comments) on every active Basecamp project.
// Safe to re-run: projects that already have the webhook are skipped, so run it again after new projects are created.
//
// Usage (from the Designer folder):
//   BASECAMP_CLIENT_ID=... BASECAMP_CLIENT_SECRET=... BASECAMP_REDIRECT_URI=... \
//   WEBHOOK_URL='https://...cloudfunctions.net/basecampWebhook?key=...' \
//   BASECAMP_USER_AGENT='Designer Board Sync (you@yourcompany.com)' \
//   node scripts/register-basecamp-webhooks.mjs
//
// Add DRY_RUN=1 to only list what it would do.
import { createInterface } from 'node:readline/promises';

const env = (k) => { const v = process.env[k]; if (!v) { console.error(`Missing ${k}`); process.exit(1); } return v; };
const CLIENT_ID = env('BASECAMP_CLIENT_ID'), CLIENT_SECRET = env('BASECAMP_CLIENT_SECRET'), REDIRECT = env('BASECAMP_REDIRECT_URI');
const WEBHOOK_URL = env('WEBHOOK_URL');
const UA = env('BASECAMP_USER_AGENT'); // Basecamp requires an app name and a contact in the User-Agent
const DRY = !!process.env.DRY_RUN;
const TYPES = ['Todo', 'Comment'];

// 1. One-time sign-in: open the link, approve, then paste the `code` from the page you are sent to.
const authUrl = `https://launchpad.37signals.com/authorization/new?type=web_server&client_id=${encodeURIComponent(CLIENT_ID)}&redirect_uri=${encodeURIComponent(REDIRECT)}`;
console.log(`\nOpen this link, approve access, then copy the "code" value from the address bar of the page it sends you to:\n\n${authUrl}\n`);
const rl = createInterface({ input: process.stdin, output: process.stdout });
const code = (await rl.question('Paste the code: ')).trim();
rl.close();

const tokenRes = await fetch('https://launchpad.37signals.com/authorization/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
    body: new URLSearchParams({ type: 'web_server', grant_type: 'authorization_code', client_id: CLIENT_ID, client_secret: CLIENT_SECRET, redirect_uri: REDIRECT, code }),
});
if (!tokenRes.ok) { console.error('Sign-in failed:', tokenRes.status, await tokenRes.text()); process.exit(1); }
const { access_token, refresh_token } = await tokenRes.json();
// PRINT_TOKEN=1: only show the refresh token, for `firebase functions:secrets:set BASECAMP_REFRESH_TOKEN`
if (process.env.PRINT_TOKEN) { console.log(`\nRefresh token:\n${refresh_token}\n`); process.exit(0); }
const H = { Authorization: `Bearer ${access_token}`, 'User-Agent': UA, 'Content-Type': 'application/json' };

// 2. Find the Basecamp account
const auth = await (await fetch('https://launchpad.37signals.com/authorization.json', { headers: H })).json();
const account = auth.accounts.find(a => a.product === 'bc3');
if (!account) { console.error('No Basecamp account found for this login'); process.exit(1); }
console.log(`Account: ${account.name}`);

// GET every page of a collection by following the Link header
async function getAll(url) {
    const out = [];
    while (url) {
        const r = await fetch(url, { headers: H });
        if (r.status === 429) { await new Promise(s => setTimeout(s, (Number(r.headers.get('Retry-After')) || 10) * 1000)); continue; }
        if (!r.ok) throw new Error(`${r.status} ${url}`);
        out.push(...await r.json());
        url = /<([^>]+)>;\s*rel="next"/.exec(r.headers.get('link') || '')?.[1];
    }
    return out;
}

// 3. Every active project: add the webhook unless it is already there
const projects = await getAll(`${account.href}/projects.json`);
console.log(`${projects.length} active projects\n`);
let added = 0, skipped = 0, failed = 0;
for (const p of projects) {
    try {
        const hooks = await getAll(`${account.href}/buckets/${p.id}/webhooks.json`);
        if (hooks.some(h => h.payload_url === WEBHOOK_URL)) { skipped++; console.log(`  = ${p.name} (already set)`); continue; }
        if (DRY) { added++; console.log(`  + ${p.name} (would add)`); continue; }
        const r = await fetch(`${account.href}/buckets/${p.id}/webhooks.json`, { method: 'POST', headers: H, body: JSON.stringify({ payload_url: WEBHOOK_URL, types: TYPES }) });
        if (r.status === 429) { await new Promise(s => setTimeout(s, 10000)); projects.push(p); continue; } // rate limited: retry later
        if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
        added++; console.log(`  + ${p.name}`);
    } catch (e) {
        failed++; console.log(`  ! ${p.name}: ${e.message}`);
    }
}
console.log(`\nDone. ${DRY ? 'Would add' : 'Added'} ${added}, already set ${skipped}, failed ${failed}.`);
