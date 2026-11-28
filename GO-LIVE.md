# Go-live checklist

What is left between the current `master` and DataDeal running on
`https://datadeal.app`. Everything in the code is done; these are the
account and hosting steps.

## 1. Cloudflare

- [ ] Point `datadeal.app` (and `www`, redirecting to the apex) at the Coolify
      server. Proxy on is fine; SSL mode **Full (strict)**.
- [ ] Do not let Cloudflare rewrite or minify HTML/JS (Rocket Loader off):
      it breaks the AdSense tag and Next.js hydration.

## 2. Coolify

Deploy `compose.yaml` from `TheDanniCraft/datadeal` (`master`). Build secret:
`HEROUI_AUTH_TOKEN` (HeroUI Pro installer).

Settings that are not secret (origin, points, AdSense, Creem mode and product
ids, Umami, mail sender and transport, Claude model, worker limits, operator
and legal details, trusted client IP header `CF-Connecting-IP`) are committed
in `packages/config/site.ts` under the **production** profile. Change them
there and redeploy; they are not environment variables.

Environment (secrets only):

| Variable                                              | Value                                         |
| ----------------------------------------------------- | --------------------------------------------- |
| `BETTER_AUTH_SECRET`                                  | 32+ random characters                         |
| `DATADEAL_SCAN_LIMIT_SECRET`                          | 32+ random characters                         |
| `DATADEAL_DB_PASSWORD` / `DATADEAL_DB_ADMIN_PASSWORD` | strong, different                             |
| `USESEND_API_KEY`                                     | useSend API key (sign-in links, watch alerts) |
| `ANTHROPIC_API_KEY`                                   | Claude API key (worker; optional, see below)  |
| `CREEM_API_KEY`, `CREEM_WEBHOOK_SECRET`               | live Creem credentials                        |

Without `ANTHROPIC_API_KEY` the worker starts, logs
`{"event":"scans_paused","reason":"no_api_key"}` and keeps pruning expired
data, but claims no scans and starts no watch or monitor rechecks. Requested
scans stay queued and run once the key is set.

Mail goes through the self-hosted useSend at
`https://newsletter.cloud.thedannicraft.de` (Amazon SES) from
`DataDeal <noreply@datadeal.app>`. Verify `datadeal.app` as a sending domain
in useSend/SES first.

Billing (Creem, **live** mode):

- [ ] In Creem switch to live and create the same products as in test mode:
      Pro Monthly €3.99, Pro Yearly €34.99, point packs 10,000 / €5,
      25,000 / €11, 50,000 / €20 (EUR, tax included, digital goods,
      abandoned-cart emails off).
- [ ] Live webhook → `https://datadeal.app/api/v1/billing/creem` with
      `checkout.completed`, `refund.created` and the `subscription.*` events.
- [ ] Put the live product ids into `siteProfiles.production.creem` in
      `packages/config/site.ts` (`monthlyProduct`, `yearlyProduct` and each
      `pointPacks[].product`). Until then checkout and point packs are simply
      unavailable.

Features (production profile): points on, sample ads off, Developer API off,
Umami website `eeb2ddca-3ee8-4c41-aac9-db53f26b57da` proxied through
`/insights/*`. Set `extensionUrl` once the extension is in the stores.

Legal: `/imprint` (§ 5 DDG) and the controller block on `/privacy` read the
`operator` details in `packages/config/site.ts`; `/privacy#cookies` lists the
cookies. Footer links: Privacy, Cookies, Terms, Imprint.

## 3. Google AdSense

- [ ] Websites → datadeal.app → request review once the site is live. The
      `google-adsense-account` meta tag and `/ads.txt` are already served.
- [ ] Privacy & messaging → European regulations → message
      **"DataDeal EU consent"** (draft, already created for datadeal.app):
  - turn on the **Do not consent** button,
  - Websites → datadeal.app → site name `DataDeal`, privacy policy
    `https://datadeal.app/privacy`,
  - publish it once the site is live.
- [ ] Optionally publish the US state regulations message.
- [ ] After approval: create two display ad units (responsive banner, vertical
      rail) and put their ids into `siteProfiles.production.adsense.slots`
      (`banner`, `rail`) in `packages/config/site.ts`. The AdSense tag and
      consent message already load in production. Leave Auto ads off.

How consent works: the AdSense tag loads Google's certified consent message
(IAB TCF) for non-Pro visitors; "Privacy settings" in the footer reopens it.
Pro visitors load no Google script. Umami is cookieless, runs first-party
(`/insights/script.js`, `/insights/api/send`) without recorder or heatmaps,
and skips GPC/DNT.

## 4. Later

- **Rewarded ads (earn points by watching ads, paper-plane flights)** need a
  Google Ad Manager account with a rewarded web ad unit and server-side
  verification of completed views. Until then earning is shown as
  "coming soon"; buying packs works.
- Extension store listings (Chrome Web Store, Firefox Add-ons).
