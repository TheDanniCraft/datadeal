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

- **Score beside sign-in forms:** turn on one switch and the extension places a site's score next to its sign-in, registration and checkout forms on every site, except the ones you skip. Forms are detected on your device. Each site with a sign-in form is looked up by its domain; nothing you type is read or sent.
- **Work mode:** help DataDeal measure websites from a real browser, as visitors see them. While it is on, the extension opens sites from DataDeal's queue (not ones you picked) in a separate private window, about one a minute, clicks their cookie banner to measure each choice, and closes them again. It sends DataDeal the measurement: the companies each site contacted, cookie and storage names (never their values) and the page HTML of the homepage and privacy pages. It never touches your own tabs, logins or history, and it is not a proxy or bandwidth-sharing service. Before it starts, the extension shows what it does and asks you to agree; you earn DataDeal points (no cash value) and can turn it off any time from the popup.

What the extension sends: the registrable domain of the site you look up (for example example.com, never the page path, query or form entries) to datadeal.app. It shows no ads and sells no data.

## Permissions (Chrome privacy tab, Firefox reviewer notes)

- **Single purpose:** Show a website's DataDeal privacy report, so people understand how a site handles their data before they register or pay.
- **activeTab:** Read the address of the tab the user opens the popup on, to look up that site's report.
- **tabs:** Read the open tab's address to show the site's published rating on the toolbar icon.
- **storage:** Keep the user's settings on the device: form scores on or off, sites to skip, work mode on or off.
- **scripting:** Place a site's score beside its sign-in forms, only after the user turns this on, and never on sites they skip.
- **alarms:** Wake work mode once a minute to check for the next queued site, only while work mode is on.
- **Host permission https://datadeal.app/\*:** Fetch reports and send work-mode measurements to DataDeal.
- **Optional host permissions (all sites):** Requested only when the user turns on "Show scores on all sites" in the settings, to find sign-in forms and show the score beside them, or when the user presses Allow for work mode or a browser scan. Turning form scores off removes it again (unless work mode is running).
- **Optional webRequest, cookies:** Requested only for work mode, from an Allow button in the extension, or when the user starts a browser scan from a report page, to measure which companies a queued site contacts and which cookies it sets in the scan window.
- **incognito "spanning" (Chrome) / contextualIdentities (Firefox):** Work-mode visits run in a private window or throwaway container, so they start clean and never touch the user's own browsing.
- **Remote code:** No. All code ships in the package.

## Data use (Chrome privacy tab)

Declare:

- **Web history:** the domain of the site the user looks up.
- **Website content:** work-mode measurements of queued public sites (contacted domains, cookie and storage names, page HTML of the homepage and privacy pages), only while work mode is on and after the person agreed in the extension.

Certify that data is not sold to third parties, not used or transferred for purposes unrelated to the single purpose, and not used to determine creditworthiness or for lending.

## Images

- **Icon:** 128 × 128, from the package.
- **Screenshot (Chrome required):** 1280 × 800.
- **Small promo tile (Chrome):** 440 × 280.
