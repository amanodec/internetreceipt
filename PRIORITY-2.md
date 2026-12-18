# Priority 2 · Extended experience

**Future behavior only.** Start after the [Priority 1 gates](ROADMAP.md#expansion-delivery) are evidenced. Use its site rules, intervention precedence, accepted intervals, deadline reconciliation, receipt annotations and safe image delivery. Read [baseline metrics](SPEC.md#what-counts), [engineering](ARCHITECTURE.md#expansion-engineering), [design](DESIGN.md#expansion-surfaces) and [privacy](PRIVACY.md#expansion-privacy-review). No second tracker, scheduler or export pipeline.

## Focus Sessions

**Start.** From the popup or full page choose **Focus**. One session across this profile, including all windows. A second Start returns to the existing session. Offer 25m focus / 5m break, 50m / 10m, custom (1–1,440 whole focus minutes, 0–120 break minutes) and **Until I finish** with elapsed time and optional break. Zero disables the break. Timer only is the initial mode. No automatic cycles, streaks or work score.

Focus is a voluntary way to set aside time after setup. Starting a timer never starts tracking. With tracking paused, timer only remains available with elapsed time alone. No browsing query, policy or recorded-activity claim in that state. Before first consent keep the existing welcome and off experience. Explain the effects of a global pause separately from pausing a timer.

| Policy during a running focus interval | Behavior |
| --- | --- |
| Timer only | No additional restrictions. Existing site budgets and intentions still apply. |
| Block distractions | Require one or more deliberately selected groups. Apply the Priority 1 foreground block only to those groups. |
| Allowlist only | Require one or more explicitly allowed groups. Apply that same block to other eligible websites. Show the exact exceptions before Start. |

Use the same hostname entry, grouping preview and exclusion checks as Priority 1. No inferred categories or suggested sensitive lists. Session list changes require an explicit edit and fresh evaluation. Discard the list on finish, cancellation or conversion to timer only. Excluded sites, unsupported addresses, incognito, browser UI and extension controls remain outside both policies. An allowed site still obeys its daily budget. Do not claim control over other apps, background playback, private windows or unobserved browsing.

**In session.** Show time remaining or elapsed, phase, policy, **Pause**, **Finish now** and a secondary **Cancel session**. A Focus slip offers **Return to focus** (the timer page) and **End session** with confirmation. Leaving a slip never grants an exception. Count a block only on a verified presentation for a distinct disallowed entry, once despite retries or reloads. No count if uncertain. Never show a category, URL list or purported time saved.

| State or event | Transition and consequence |
| --- | --- |
| Start / resume | Commit a unique session and phase revision, anchor and remaining duration or open-ended flag. Apply current policy and badge. A resumed phase retains its accumulated elapsed time. |
| Focus pause | Freeze elapsed, release Focus restrictions, stop badge countdown and sound. Ordinary measurement, budgets and intentions continue if enabled. Resume explicitly. |
| Deadline or Finish now | Close the focus interval at the earlier valid boundary, release restrictions, finalize exactly one miniature receipt, and offer the chosen break. A manually shortened session says “Finished early”. |
| Break | Starts only on request. No Focus restrictions or focus statistics. Allow pause, resume, skip and finish. At expiry return to ready with the receipt available. Next session always requires Start. |
| Cancel | Confirm discarding the active timer and its miniature receipt data. Clear its effects. Ordinary browsing records remain. Cancelling a break preserves the completed slip. |
| Tracking pause during focus | Release policy immediately, remove list and end activity attribution. Continue elapsed timer only. Mark any retained stats incomplete. Resume tracking never silently resumes a policy or attribution for this session. |
| Reset / loss of trusted state | Reset cancels everything. On fault suspend policy and side effects, show recovery, never restart activity from untrusted data. |

**Elapsed time.** Wall time in running focus segments, excluding pauses and breaks. It advances during reading, inactivity, other applications, lock, sleep and browser shutdown. A countdown stops at its stored deadline even if delivery is late. If due while closed, show the completed receipt on next open. Never auto-start a missed break. An open-ended session continues until finished or cancelled, including across restart. Show an explicit “Still running since …” on return and an easy Finish. No arbitrary countdown imposed. Verify clock changes as in [deadline recovery](ARCHITECTURE.md#deadlines-and-recovery).

**Icon and sound.** Show ceiling minutes on the action badge during countdown, including a distinguishable break state. Use a compact symbol for untimed and paused sessions with accessible phase text in the popup. Show plain minutes while focusing and a B prefix during breaks. Clear on completion or cancellation. Offer a badge visibility switch. Update on reconciliation and minute boundaries, allowing delayed wakes. While a Focus session owns the badge, show only its phase and time. Restore the current-site badge after Focus ends if its independent display choice is enabled. No Focus behavior is implemented by the 0.5.3 toolbar change. An optional, initially silent, short local chime can mark a natural focus or break end. Provide a preview gesture and visual equivalent. Suppress duplicate, late (>30s), locked, cancelled or recovered-after-restart chimes. If unavailable, keep a visible completion state. No automatic notification or website sound.

### Focus Receipt

One private perforated slip at completion, available on return if the popup was closed. Show planned duration or “Open-ended”, **Elapsed focus session**, and separately **Estimated browsing during session** if enabled. Optionally include accepted audio-only time as a subset, observed regular tabs opened during running segments and confirmed Focus interventions. Omit unavailable rows. Read “No browsing recorded” for an observed zero, “Browsing unavailable” for disabled or missing measurement, and “Partial recording” for gaps. No claim about work, distraction avoided, attendance or intent. Use the Deep Diver as a decorative host with a short reviewed line such as “Back at the surface.” This grants no earned personality.

Derive recorded time only from intersections of accepted half-open intervals with running focus segments. Clamp at deadline even if a checkpoint arrives later. Split across reporting dates for normal accounting. Focus pauses do not pause the main receipt. Do not subtract daily totals before and after, attribute whole quarter buckets, add timer time to daily totals, store a second site list of activity or reconstruct a lost tail. Link the latest slip from Focus and the applicable private daily receipt when available. No separate session archive or public Focus export in this scope.

Keep only the active session and latest completed slip, with [bounded retention and deletion](PRIVACY.md#expansion-privacy-review). Dismiss clears the slip. A new completion replaces it. On deletion of any spanned date discard the whole associated slip. Cancel an affected live session and erase its anchors and statistics with the date after explaining this in the confirmation. When the earliest covered date ages out during a live session, drop its statistics, policy and old date references. Fold elapsed time into one duration, re-anchor at recovery, continue timer only and explain why. Never recreate an expired session receipt on a late wake. Never require keeping history to run a clock.

## Internet Fingerprint

**From a weekly receipt**, choose **Make fingerprint**. Use a completed Monday–Sunday week with at least three positive retained dates and at least 30 recorded minutes in total. Show coverage and the source week privately. Offer the normal receipt on insufficient data, missing detail or rendering failure. Never fetch an earlier history, reconstruct expired detail or keep generated images.

**Visual direction.** A tactile oval of fine curved ink ridges, interrupted along a small number of flowing channels, with generous unprinted paper around it. Use the existing print palette. At phone width the silhouette and branching should remain legible. Generate from coarse aggregate values alone, without biometrics, AI, external libraries requiring network access or a persistent user seed. “Fingerprint” describes a print style. Never claim identification, uniqueness or anonymity.

**Proposed deterministic version 1.** Pool weekly recorded time across sites. Reduce to the following small vector in the private projector, discard intermediate arrays, then render from the vector alone.

| Input | Quantization | Visual use |
| --- | --- | --- |
| Mean minutes per positive date | <30, 30–<90, 90–<180, ≥180 | Four ridge densities, for example 18/22/26/30 |
| Largest site's share of total | <25%, 25–<50%, 50–<75%, ≥75% | Four curvature strengths |
| Largest six-hour block share | <40%, 40–<65%, ≥65% | Three whorl offsets. Pool by reporting clock across days, discard which block won. |
| Visits per recorded hour | <4, 4–<10, ≥10 | Three branching patterns |

Use raw positive denominators and exact threshold comparisons. Version the mapping, ridge construction, stroke widths and local deterministic variation. Generate a bounded number of nonintersecting paths, for example nested elliptical contours warped by a shared smooth displacement, with clipped gaps for branches. No hash of keys, dates, clock position, exact totals, device, seed from the profile or stable identifier. No embedded legend. Provide a text alternative describing the art. The small palette of combinations deliberately permits collisions.

**Sharing.** Explain that similar weeks can look alike and broad habits may be inferred. Open a separate art-only preview with explicit approval, generic title and wordmark. Identical coarse vectors and output settings must yield identical pixels in the same renderer. Test whether a viewer with the code can recover broad patterns, correlate repeated shares or isolate a distinctive schedule. Assume the bins are recoverable from the pixels. The proposed encoding has at most 144 combinations. Approve only if disclosure is limited to the explained bins and no precise timing, website or stable cross-week identifier is encoded. Coarsen further or withhold sharing on failed review. See [public fields](PRIVACY.md#future-public-images).

## Time Valuation

Off by default. Offer **What would this time be worth?** inside a private daily or weekly receipt. Explain the calculation before saving a preference. Choose a supported ISO 4217 currency and a positive hourly value. No inferred salary, automatic currency conversion, location lookup or exchange-rate service. Show the code and example formatted amount before confirming. Editing the currency requires re-entering the rate. **Turn off** clears the rate, currency and any pending previews.

- Use a documented local set of supported currencies including INR, USD, EUR, JPY and KWD. Respect 0, 2 and 3 minor digits as applicable. Provide a localized decimal input with unambiguous validation. Reject mixed separators, grouping ambiguities, exponent notation, zero, negatives, excess precision and amounts above 1,000,000 major units per hour. Use integer minor units and overflow-safe arithmetic such as BigInt internally. Never pass BigInt through JSON messages.
- Compute each amount from raw accepted milliseconds × hourly minor units / 3,600,000. Round once to nearest minor unit, halves up. Calculate the total independently, label possible line-rounding differences. Show code alongside ambiguous currency symbols. Change of rate recalculates on demand across retained detail, never rewrites history.
- Show a private itemized slip with original durations, hypothetical amounts, rate, estimated total, coverage and “so far” where applicable. Treat zero, partial and missing dates consistently with the receipt. No estimate for unavailable data. Never price elapsed focus time, unused extensions, projections or guessed minutes.
- Keep **Hypothetical value of recorded time** and “No money was spent or lost in this calculation” on the slip and in every export. No earnings, loss, savings or advice language. Offer a separately approved total-only print with no rate, duration, date, character or sites. Warn that someone who knows the duration could infer the rate. Never include this value in ordinary, Guess, fingerprint or personality prints.

## Acceptance examples to write first

- 25m focus, 6m recorded A, 4m recorded B and 15m away gives 25m elapsed and 10m estimated browsing. A 5m break adds neither. A fully offline writing session can yield a useful 25m receipt with no observed browsing.
- Pause the timer after 10m, browse for 3m, resume for 15m. Finish at wall minute 28. The 3m remains on the daily receipt only. A valid 60s site slice straddling the deadline by 20s contributes 40s to Focus and 60s to the day. Duplicate expiry cannot repeat receipt or chime.
- Start 50/10 at 23:45, sleep past 00:35. Recover one 50m receipt, no invented time during the unverified gap, no automatic break, stale policy, badge or chime. Test open-ended restart, break pause, clock rollback and two simultaneous Start commands.
- Focus denies A while A's budget and visit are due. One Focus slip. End Focus and revisit A, then apply its budget before any intention. An allowed site can still hit Strict. Global pause releases restrictions even if the timer is running.
- Change every domain, permute dates within the week or move the dominant six-hour block while preserving the four bins. The fingerprint must remain identical. Test all bin boundaries, ties, low data, invalidation and an adversarial inference review.
- At INR 500/hour, 2h 45m gives INR 1,375.00. At JPY 1/hour, 30m rounds to JPY 1. Test KWD precision, two lines rounding differently from their sum, maximum values, currency changes, disabled state, clearing and a stale share attempt.
