# Collector trust: keeping volunteer scans honest

Status: concept, 29 Nov 2026. Builds on `docs/volunteer-collector.md` (work mode) and what is already in place: assigned jobs only, one open job, agreement across account + device + network, hidden worker spot checks, quiet untrusting.

## The threat

Work mode lets strangers' browsers measure sites. A forged result could make a tracking site look clean (or a clean site look bad). The hard case is **collusion**: two people, or one person with two devices on two networks, sending the same fake result for a site they care about (`myscampage.com` → "score 100").

Two limits are worth stating plainly:

- No code running in someone's browser can be made unforgeable; the extension can always be rewritten.
- A site can serve a clean page to anyone measuring it (cloaking). Volunteer data can show what a site serves to browsers like ours, not prove what it serves to everyone.

The goal is therefore not "impossible to fake" but **expensive to fake, unlikely to publish, and quickly undone**.

## Prior art

Volunteer computing (BOINC, Bayanihan) solved this for untrusted machines decades ago, with four tools that combine well:

- **Voting (replication)**: a result counts only when independent hosts agree. BOINC requires matching results from hosts of different volunteers.
- **Spot-checking**: occasional jobs whose answer the server already knows. Checkers must not be recognisable. Error rates drop roughly with the share of spot checks, at little extra cost.
- **Credibility-based fault tolerance** (Sarmenta, MIT 2001): every host gets a credibility from its spot-check record. A result is accepted when the combined credibility of agreeing results passes a threshold. This lets trusted hosts need less replication and new hosts more, and it beats plain voting by orders of magnitude.
- **Backtracking and blacklisting**: when a host is caught, everything it contributed is re-checked or discarded.

BOINC's _adaptive replication_ is the same idea in production: hosts with a long validation streak are replicated less often.

Sources:

- [Sarmenta, sabotage tolerance (CCGRID 2001)](https://sciweavers.org/node/191376)
- [Sarmenta PhD thesis](https://groups.csail.mit.edu/cag/bayanihan/papers/phd/sarmenta-phd-abstract.html)
- [BOINC platform paper](https://arxiv.org/pdf/1903.01699)
- [Einstein@Home quorum](https://arxiv.org/pdf/1303.0028)

A different, cryptographic tool exists for the page content itself: **zkTLS / TLSNotary**. A notary holds part of the TLS session keys, so the browser can prove that a response really came from the site's server without being able to forge it ([TLSNotary review](https://arxiv.org/html/2409.17670v1), [FOSDEM 2026 talk](https://fosdem.org/schedule/event/QZ8NAZ-tlsnotary)). It proves _what the server sent_, not what the browser did with it (cookies, third-party requests). It is heavy, so it is listed as a later phase.

## The design

### 1. Credibility per device (replaces the yes/no "untrusted" flag)

Each device has a credibility `c` between 0 and 1, from its record on spot checks (worker-checked jobs):

- `c = (passed + 1) / (passed + failed + 2) × min(1, passed / 10)`: smoothed pass rate, held low until 10 checks are passed.
- A failed spot check halves `c` at once. Two failures with more failures than passes: `c = 0` (today's untrusted).
- An account's trust rating is the best credibility among its devices. **It is never shown to volunteers**, nor is any sign that it exists: no level, no warning when it drops. Cheaters get no target to aim at and no signal that they were caught. A low-credibility device keeps working normally; its results just never count. Only moderators and admins see credibility, in the moderation queue.
- The privacy policy says in general terms that volunteer results are checked for reliability to prevent abuse, and that unreliable results earn no points (GDPR transparency). It does not describe the mechanics.

### 2. Publishing needs credibility, not only a second vote

A blocked-site result publishes when agreeing results (different account, device and network) reach a combined credibility of at least 0.99, computed as `1 − ∏(1 − cᵢ)`.

- Two brand-new devices (`c ≈ 0.05` each) can never publish anything alone. Colluders must first pass dozens of hidden spot checks honestly, over weeks.
- One highly trusted device plus one more agreeing device publishes quickly. This is BOINC's adaptive replication.
- Below the threshold the report stays "waiting", and the job keeps being offered to more volunteers, preferring trusted ones.

### 3. Random assignment and conflict exclusion

- Eligible jobs are handed out in random order among volunteers, not by queue position, so colluders can't arrange to receive the same site.
- Whoever requested a scan of a site, and accounts whose verified email is on that domain, are never given that site.

### 4. Verify runs: spot checks that also raise report confidence

Spot checks are the worker-checked jobs (`kind = verify`). They are mixed into normal work, never labelled.

- **When there are no blocked sites to measure, every job is a verify run.** Volunteers are never idle, and their trust grows.
- Pay: blocked-site confirmation 25 points, verify run or re-check 5 points. Both are paid only once checked.
- Every agreeing verify run is also community confirmation for that report. The report shows "Confirmed by N visitors' browsers" next to DataDeal's own scan, which raises the report's confidence.

### 5. Re-checks and backtracking

- Published visitor-only reports are re-measured by random trusted devices: after 7 days, then monthly, and immediately when a report is flagged (section 6).
- If re-checks disagree, the report goes to the moderation queue and is shown as "under review".
- When a device is caught (spot-check failure or a moderator decision), every report it helped publish is re-queued for re-checks (backtracking), and its unpaid points are cancelled.

### 6. "Report a problem" on every report page

- A button opens a short form with a reason (score looks wrong, site behaves differently, other; an outdated report just needs a rescan) and an optional note. Signed-in users only, rate-limited.
- Each flag carries its reporter's trust. Flags with enough combined weight, for example three independent users or one trusted user, trigger an immediate re-check job and put the report in the moderation queue.
- Reporters whose flags moderators keep rejecting lose report weight; confirmed flags raise it.

### 7. Roles: admin and moderator

- New `role` on accounts: `user` (default), `moderator`, `admin`. Admins grant roles.
- Moderation queue at `/admin` shows:
  - flagged reports,
  - disputed re-checks,
  - devices that failed spot checks,
  - unusual agreement patterns: the same pair of devices agreeing much more often than chance.
- Moderator actions:
  - **Run a scan themselves:** with the worker, or in their own extension as a moderator job.
  - **Decide on a report:** confirm it, withdraw it, or re-queue it.
  - **Act on an account or device:** reset trust, ban an account or device (all its jobs and uploads stop counting, backtracking runs), or lift a ban.
- Every action is written to an audit log: who, what, when and why.

### 8. Honest labels

- A report built only from visitor browsers says so and states how many independent browsers agreed.
- It cannot reach the top grade without either a DataDeal scan or re-checks over time.
- "This site blocks independent scanners" is shown as a fact on its report.

### 9. Later: page-content proof with zkTLS

The homepage fetch could run through a TLSNotary session. DataDeal would then hold cryptographic proof that the captured HTML came from the site's server. That removes forged page content, though not cookie or request data. Worth a prototype once work mode has real volume.

### 10. Ideas borrowed from blockchain oracles

Oracle networks (e.g. Chainlink, UMA, Kleros) bring outside facts into blockchains from anonymous, untrusted participants, which is the same problem. Four of their mechanisms carry over without running a blockchain:

- **Stake and slash.** A volunteer puts points at stake on each result: say 25 points held back from their balance until the result is confirmed. A result that fails a spot check, or that a moderator rules forged, loses the stake. Like credibility, this stays invisible. Volunteers only see points "pending until confirmed"; a slashed result simply never pays, with no message. Faking then costs real points, and many fresh accounts are worthless because they have nothing to stake. That is Sybil resistance through cost rather than identity. New volunteers start with a small stake allowance earned from verify runs.
- **Commit, then reveal.** A volunteer first sends only a hash of their result, and sends the result itself once the round closes. Nobody can copy or adapt to another's answer: colluders can't see what an honest volunteer reported and match it. DataDeal already keeps pending results hidden; commit-reveal makes that verifiable.
- **Optimistic acceptance with bonded disputes** (UMA style). A published result stands unless someone disputes it. To dispute, the reporter stakes points too. If moderators uphold the dispute, the reporter gets their stake back plus a share of the slashed stake. If not, the reporter loses their stake. This makes the "Report a problem" button costly to abuse and rewarding when right.
- **A tamper-evident history.** Every published report and every moderation decision is appended to a hash-chained log, the way Certificate Transparency logs work. Each entry includes the hash of the previous one. Anyone can verify that a report wasn't quietly changed afterwards, and DataDeal can publish the chain head regularly. This gives the "can't be rewritten" property people want from a blockchain, at no cost, and keeps personal data off any public ledger.

What is deliberately not borrowed: a public blockchain itself. It would put scan data, which contains timing and network facts about volunteers, on a permanent public record. It would also cost fees, and it adds nothing the hash-chained log doesn't already give.

## Build order

1. Random assignment, conflict exclusion, verify runs when idle, lower verify pay, community confirmation count on reports.
2. Device credibility (hidden) and the credibility threshold for publishing.
3. Stake and slash on every result; commit-then-reveal submissions.
4. Roles (admin, moderator), moderation queue, hash-chained audit log, ban and backtracking.
5. "Report a problem" button as a bonded dispute, weighted by reporter trust, triggering re-checks.
6. Scheduled re-checks of visitor-only reports, the visitor-only label and grade cap.
7. zkTLS prototype.
