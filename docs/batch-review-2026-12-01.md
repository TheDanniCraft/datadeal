# Batch scan review, 1 December 2026

A read-only review of the overnight local batch: about 150 sites, 8 content pages each. The batch stalled, so only these finished:

- spiegel.de: 21, Poor
- datadeal.app: unrated after Accept all, 72 before a choice
- zeit.de: failed as blocked

faz.net hung, and 49 sites stayed queued.

## Issues, by impact

1. **The worker hangs forever in the browser stage and blocks the queue.**
   - What happened: faz.net hung on both attempts. The lease expired, but the browser stayed open and the heartbeat kept saying "scanning".
   - Cause: in `apps/worker/run.ts`, `observeConsentWithCoverage` and `measureContentPages` have no overall deadline. Many awaits in `apps/worker/consent-observation.ts` have no timeout: `page.content()`, `page.title()`, evaluate, `context.cookies()`, `browser.close()`.
   - Fix: put a hard deadline around the browser stage that kills the browser, and set default timeouts on the context.

2. **Recipients contacted only after Accept all are labelled "before choice".**
   - Where: `packages/contracts/storage-inventory.ts`, around lines 305–316. When a visit has `afterChoice`, every domain in `visit.externalDomains` is marked as before choice. That list holds the whole visit, including requests made after the click.
   - spiegel.de shows it: before a choice only adobedtm.com and tisoomi.com were contacted. Yet 27 of 39 recipients are marked before choice, among them tiktok.com and doubleclick.net.
   - Effect: the 1.5× consent penalty, a false "before you agree" claim, and a before-choice score equal to the Accept-all score.
   - The same pattern shows in welt.de, morgen.so and otto.de.
   - Fix: derive before-choice from `domainActivity[].beforeChoice > 0`, add a pay-or-accept test, then rescore the existing reports.

3. **A 403 to the plain HTTP client fails the scan as blocked before the browser is tried.**
   - Where: `packages/scanner/index.ts`, lines 199–206.
   - Affected: zeit.de, plus earlier booking.com, canva.com, cnn.com, ebay, imdb.com, netflix.com, paypal.com, quora.com, reddit.com, spotify.com, stackoverflow.com and zalando.de.
   - Fix: on a homepage 403 or challenge, retry the homepage in the Playwright browser, or hand it to volunteers' browsers.

4. **datadeal.app's own consent message is not handled.**
   - Google Funding Choices is not recognised. `packages/collector/consent.ts` needs the `.fc-cta-consent` and `.fc-cta-do-not-consent` selectors, and its labels need "Consent" and "Do not consent".
   - The navigation timeout of 4 s (`consent-observation.ts:480`) is likely too short for heavy pages.
   - The coverage text says "homepage only" although 8 pages were measured. `packages/scoring/inventory.ts` (lines 207–219) counts only pages measured after Accept all, even when it rates the default visit.
   - Two bare connections, with no fields and no answer, cost 15 points each. That is arguably too harsh.
   - The category came out as "education" instead of "software".

5. **Policy summary missing.** spiegel.de and datadeal.app have 0 policy sections, 0 policy summary points and 0 claims, although their policy pages were fetched. Check the section extraction for these pages.

6. **Smaller limits.**
   - `externalDomains` is capped at 20 per visit (`consent-observation.ts:460`). Every Accept-all visit on spiegel.de hit exactly 20, so ad-heavy sites look less widespread than they are.
   - Vendor research was unavailable for xplosion.de and brwsrfrm.com, and 7 items stayed unknown.

## From older data, still to recheck

- The old ranking had facebook.com at 92 and instagram.com at 86 at the top. duckduckgo.com, mozilla.org and plausible.io had no Accept-all score, because no consent control was found.
- Many sites with an obvious banner ended as "control unavailable", among them bbc.com, n-tv.de, chip.de, focus.de, web.de, gmx.net, t-online.de, nytimes.com, yahoo.com and amazon.de.

## Fix order

1. The worker deadline.
2. The before-choice label, then rescore the existing reports.
3. A browser fallback for blocked homepages.
4. Funding Choices and the navigation timeout.
5. Coverage counting and policy extraction.
