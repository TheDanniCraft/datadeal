# Cookie banner analysis

Status: decided (29 Nov 2026), ready to build. Built so far: "pay or accept" detection only.

## Why

Today the scanner finds the cookie banner's buttons by matching words ("Accept all", "Alle akzeptieren") and the
fixed button IDs of a few consent platforms. That misses banners that say "OK" or "Einwilligen und weiter",
and it says nothing about the banner itself.

How a banner treats the visitor is part of how private a site is. If refusing takes twenty clicks, costs
money, or hides behind a grey link while "Accept" glows green, most people accept. The report should show
that, and it should count in the score, but only a little: the score stays about what the site does with data.

Two goals:

1. **Find the right buttons on any banner**, so every scan gets its accept and reject visits.
2. **Describe and grade the banner** against the GDPR guidance for a fair banner, mostly by measuring rather
   than by AI judgement.

## What a fair banner looks like

Our yardstick, not a legal verdict. Sources:

- **EDPB Cookie Banner Taskforce report** (18 Jan 2023), the shared position of the EU data protection
  authorities on common banner practices.
- **CNIL** (France): refusing must be as easy as accepting, in one click at the same place. A
  "customise your choices" button that leads to a second layer is not enough.
- **DSK Orientierungshilfe Telemedien/Digitale Dienste** (Germany): accept and reject must carry equal weight
  and take no extra clicks. A "Settings" button leading to another layer is not enough. LG München I ruled
  against Focus Online's banner, which had only "Akzeptieren" and "Einstellungen" on the first layer.
- **CJEU Planet49** (C-673/17, 2019): pre-ticked boxes are not valid consent.
- **"Pay or accept"**: EDPB Opinion 08/2024 doubts it gives valid consent on large platforms; the DSK (2023)
  allows it under conditions. Contested, so the report explains it and never calls the site illegal.

The checklist. Each check is pass, fail or not measured on the report.

| #   | Check                     | Fair when                                                                                                                                                                         | Measured by         |
| --- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| 1   | Reject on the first layer | "Reject all" sits next to "Accept all": one click each                                                                                                                            | Reject walk         |
| 2   | A reject-all exists       | One control refuses everything; nobody has to switch purposes or vendors off one by one                                                                                           | Reject walk         |
| 3   | Refusing is free          | No subscription is the only way to avoid tracking                                                                                                                                 | Reject walk         |
| 4   | Nothing pre-ticked        | Optional purposes start off, on every layer; "Save" without changes refuses                                                                                                       | Toggles, TCF        |
| 5   | No "legitimate interest"  | Tracking purposes aren't switched on under legitimate interest                                                                                                                    | Toggles, TCF        |
| 6   | Reject is a real button   | Not a text link next to an accept button                                                                                                                                          | Capture             |
| 7   | Equal look                | Similar size and contrast; reject not red against a green accept, not greyed out like disabled                                                                                    | Capture             |
| 8   | Rejecting works           | After reject, tracking purposes are not consented                                                                                                                                 | TCF, CMP state      |
| 9   | Essential means essential | Everything the banner files as "strictly necessary" is essential in our inventory. Ads, analytics, social, and also a support chat or other "functional" extras are not essential | CMP list, inventory |
| 10  | Easy to change later      | A button stays visible after the choice (best), or a footer link reopens it                                                                                                       | Capture             |
| 11  | Honest wording            | No guilt or pressure ("Accept to support us")                                                                                                                                     | AI flag             |

## Pipeline

### 1. Capture (first page load, no screenshot)

On the before-choice visit the worker extracts the banner as structured data. It doesn't take a screenshot:
an image costs far more tokens and the AI doesn't need it.

- **Banner**:
  - position: bottom bar, top bar, centre modal or corner;
  - box as a share of the viewport;
  - whether it covers the page or locks scrolling;
  - its frame (for example a Sourcepoint iframe);
  - its heading and up to 600 characters of text.
- **Each control** (button, link, toggle, checkbox):
  - accessible name (aria-label, aria-labelledby, visible text, title);
  - element type (button or link);
  - box: position and size;
  - background and text colour, contrast ratio, font size and weight;
  - for toggles and checkboxes: default state, plus the purpose or vendor it belongs to.
- **Consent platform**: detected from known scripts and globals (OneTrust, Sourcepoint, Didomi, Usercentrics,
  Cookiebot, consentmanager), and whether the IAB `__tcfapi` interface is present.

### 2. Classify (AI, text only, cached)

The AI gets the banner's text and the control labels, never the page or an image. For each control it says
what it does:

- `accept_all`
- `reject_all`
- `settings`
- `save_choices`
- `subscribe`
- `close`
- `other`

It also flags pushy or guilt-tripping wording, and only wording.

**Cost:**

- The result is cached by a hash of the normalised text and labels.
- Most sites use the same few banner setups, so most scans need no call.
- A new banner is one small request of a few hundred tokens.

The existing word list and platform IDs stay as the fallback when the AI is unavailable, and they are checked
first. When they find exactly one accept and one reject button, no AI call is needed.

### 3. Walk the reject flow (measured, not judged)

The worker records how a visitor would refuse:

The result is one of five outcomes. The number of toggles never matters; only the kind of path does.

1. **First layer**: a reject-all control next to accept-all, so reject takes as many clicks as accept.
2. **One layer deeper**: `Settings → Reject all`, one click more than accepting.
3. **No reject-all**: the visitor must switch purposes or vendors off one by one, or go two or more layers
   deep. Also when "Save" in the settings would consent to everything because all options start ticked.
4. **Pay or accept**: the alternative to accepting is `subscribe`.
5. **Not followed**: deeper than 3 layers; counted like outcome 3 and shown as "deeper than we followed".

The walk also records each toggle's default state and whether it is a consent or a "legitimate interest"
toggle, for checks 4 and 5. The report shows the path, for example `Settings → Reject all` or
`Settings → switch purposes off one by one → Save`.

### 4. Verify (objective)

After each choice the worker checks what the site recorded. This happens wherever possible.

- **When the site exposes the standard IAB interface**: `__tcfapi('getTCData')` lists the purposes and vendors
  consented to.
- **When it doesn't**: the consent platform's own state (for example OneTrust's `OptanonConsent` groups).

The checks:

- **Tracking purposes already consented before any choice**: the banner counts as pre-ticked.
- **"Reject" leaves tracking purposes consented**: there are two possible causes, so we look at how sure we
  were about the button.
  - **We were sure.** Two independent sources agree that the clicked control is reject-all: the consent
    platform's own reject ID, our word list, or the AI. The visit stays measured, and this becomes a finding
    about the site: "Rejecting did not withdraw consent." It is serious, and the consent penalty from scoring
    v2 already applies to whatever tracking runs after reject.
  - **Only one source said so.** We may have pressed the wrong button. Only then is the visit inconclusive and
    a scan problem filed for `/admin`.

### 5. Grade (deterministic)

Measured facts decide; the AI's only input is the wording flag (check 11). Check 9 compares the consent
platform's own "strictly necessary" list (OneTrust, Usercentrics, Cookiebot expose it in the page) with our
inventory's purposes, which the existing classifier already sets. When the platform list isn't available, check
9 is "not measured".

## On the report

The banner gets its own **Cookie banner** section, below the score and outside the privacy findings. It has
three parts:

1. **A reconstruction, not a screenshot**:
   - a neutral sketch drawn from the captured data: banner position, size, and its buttons with their real
     labels, relative sizes and colours;
   - labelled "Reconstruction from the scan";
   - no logos or images from the site.
2. **The reject path**: "Reject: one click, like accepting", "Reject: Settings → Reject all", "Reject: no
   reject-all, purposes must be switched off one by one", or "Reject: only with a paid subscription".
3. **The checklist** from the table above. Each check shows pass, fail or not measured, with one plain sentence
   and the guidance it comes from.

The summary at the top of the report gets one sentence about the banner. Examples:

- "The cookie banner makes rejecting as easy as accepting."
- "The cookie banner makes rejecting harder than accepting: it is one layer deeper, in the settings."
- "The cookie banner makes rejecting hard: there is no reject-all, every purpose must be switched off."
- "The cookie banner offers no free way to refuse, only a paid subscription."

The sentence is chosen from the measured reject path and checks, and it cites the banner capture.

### The summary stays rule-based

The summary at the top is built by fixed rules from the measurements, not by AI. That keeps every sentence
traceable to the data and consistent with the rest of the report. It keeps the "Scan summary" label and simply
gains the banner sentence. A separate AI-written summary would make two sources of truth that can disagree, so
we don't add one.

## Effect on the score

Small and capped, so the score stays mostly about data. The banner deduction is applied after coverage and
listed under "How this score was calculated", for example "Cookie banner: −6".

The click rule: refusing may take as many clicks as accepting, but no more. Only the kind of path counts, never
how many vendors or toggles a site lists.

| Finding                                                                           | Deduction         |
| --------------------------------------------------------------------------------- | ----------------- |
| Fair banner, or no banner needed                                                  | 0                 |
| Reject one layer deeper (one extra click)                                         | −3                |
| No reject-all: switching off one by one, two or more layers deep, or not followed | −6                |
| No free way to refuse (pay or accept)                                             | −6                |
| Rejecting did not withdraw consent (confirmed, see Verify)                        | −6                |
| Pre-ticked options on any layer, or tracking under "legitimate interest"          | −3                |
| Reject made weaker: a link next to a button, or a deceptive look (check 7)        | −2                |
| Items filed as "strictly necessary" that aren't (check 9)                         | −3                |
| No way to change the choice later (check 10)                                      | −2                |
| Pushy wording (AI flag)                                                           | 0, shown only     |
| **Total deductions**                                                              | **capped at −10** |

Bonus for check 10, the only plus: **+2** when a cookie-settings button stays visible on the page after the
choice, **+1** when it's a link in the footer. It's added after the cap, so the banner's effect ranges from −10
to +2.

Decisions:

- **No bonus for a fair banner as such.** The score rates what happens to data, and a fair banner on a site with
  30 ad partners shouldn't earn points. The one exception is check 10: a choice that's easy to revisit earns up
  to +2. The section says "Fair banner" when every check passes.
- **Pushy wording costs nothing.** It's the one check only the AI can judge, and the AI never sets numbers
  (scoring v2). It is shown in the checklist.
- **"No banner, but tracking anyway"** stays with the consent penalty in scoring v2, so it isn't counted twice.
  The Cookie banner section mentions it: "No banner, yet tracking started before any choice."

Example, spiegel.de: no free way to refuse (−6). Its accept-all score of 60 becomes 54. The site stays rated by
what a normal visitor's browser does after "Einwilligen und weiter".

## Build order

1. Banner capture and the reject-flow walk in the worker, plus the TCF and platform-state check.
2. The AI classifier with its cache, used only when the word list and platform IDs are not decisive.
3. The report section: reconstruction, path and checklist, plus the banner sentence in the scan summary.
4. The score deduction, behind a new rules revision, with a rescan of the top sites to compare.
5. The extension, using the same capture code, so volunteer scans of blocked sites get the same analysis.
