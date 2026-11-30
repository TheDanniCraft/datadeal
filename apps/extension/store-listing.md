# DataDeal store listing

Text for the Chrome Web Store and Firefox Add-ons listings. Keep it in step
with what the packaged manifest does.

## Basics

- **Name:** DataDeal
- **Summary** (Chrome ≤ 132 characters, Firefox ≤ 250): See a website's privacy score before you sign up or pay: what it tracks, how fair its cookie banner is and where your data goes.
- **Category:** Chrome: Privacy & Security · Firefox: Privacy & Security
- **Language:** English
- **Homepage:** https://datadeal.app
- **Support:** https://datadeal.app/reporting
- **Privacy policy:** https://datadeal.app/privacy
- **Licence (Firefox):** All Rights Reserved

## Description

DataDeal rates how websites handle your data, so you can decide before you register, subscribe or check out.

Open the popup on any website to see its DataDeal score and the main findings:

- Trackers and third parties the site contacts before you make a cookie choice
- Whether the cookie banner makes "Reject" as easy as "Accept"
- Companies that receive data, and whether it leaves the EU
- Browser fingerprinting
- The scan date and the evidence behind every finding, linked to the full report

The toolbar icon can show a site's published rating at a glance. If a site has no report yet, you can request a scan in one click.

Optional, and only when you switch it on:

- **Score beside sign-in forms:** for a site you choose, the extension places the site's score next to its sign-in and registration forms. Forms are detected on your device; nothing you type is read or sent.
- **Work mode:** help DataDeal scan sites that block its servers. Your browser visits queued sites in a separate private window, then sends only the measurement (cookie names and the companies contacted, never cookie values or page content) to DataDeal. It asks for the extra permissions it needs at the moment you turn it on, and you can turn it off any time from the popup.

What the extension sends: the registrable domain of the site you look up (for example example.com, never the page path, query or form entries) to datadeal.app. It shows no ads and sells no data.

## Permissions (Chrome privacy tab, Firefox reviewer notes)

- **Single purpose:** Show a website's DataDeal privacy report, so people understand how a site handles their data before they register or pay.
- **activeTab:** Read the address of the tab the user opens the popup on, to look up that site's report.
- **tabs:** Read the open tab's address to show the site's published rating on the toolbar icon.
- **storage:** Keep the user's settings on the device: sites with form scores turned on, work mode on or off.
- **scripting:** Place a site's score beside its sign-in forms, only on sites the user turned this on for.
- **alarms:** Wake work mode once a minute to check for the next queued site, only while work mode is on.
- **Host permission https://datadeal.app/\*:** Fetch reports and send work-mode measurements to DataDeal.
- **Optional host permissions (all sites), webRequest, cookies:** Requested only when the user turns on work mode or form scores, to measure which companies a visited site contacts and which cookies it sets.
- **incognito "spanning" (Chrome) / contextualIdentities (Firefox):** Work-mode visits run in a private window or throwaway container, so they start clean and never touch the user's own browsing.
- **Remote code:** No. All code ships in the package.

## Data use (Chrome privacy tab)

Declare:

- **Web history:** the domain of the site the user looks up.
- **Website content:** work-mode measurements (cookie names and contacted domains of queued sites), only while work mode is on.

Certify that data is not sold to third parties, not used or transferred for purposes unrelated to the single purpose, and not used to determine creditworthiness or for lending.

## Images

- **Icon:** 128 × 128, from the package.
- **Screenshot (Chrome required):** 1280 × 800.
- **Small promo tile (Chrome):** 440 × 280.
