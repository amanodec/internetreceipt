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

**In session.** Show time remaining or elapsed, phase, policy, **Pause**, **Finish now** and a secondary **Cancel session**. A Focus slip offers **Return to focus** (closes the still-matching blocked website tab and navigates to the timer page) and **End session** with confirmation (returns to the intact tab). Leaving a slip never grants an exception. Count a block only on a verified presentation for a distinct disallowed entry, once despite retries or reloads. No count if uncertain. Never show a category, URL list or purported time saved.

| State or event | Transition and consequence |
| --- | --- |
| Start / resume | Commit a unique session and phase revision, anchor and remaining duration or open-ended flag. Apply current policy and badge. A resumed phase retains its accumulated elapsed time. |
| Focus pause | Freeze elapsed, release Focus restrictions, stop badge countdown and sound. Ordinary measurement, budgets and intentions continue if enabled. Resume explicitly. |
| Deadline or Finish now | Close the focus interval at the earlier valid boundary, release restrictions, finalize exactly one miniature receipt, and offer the chosen break. A manually shortened session says “Finished early”. |
| Break | Starts only on request. No Focus restrictions or focus statistics. Allow pause, resume, skip and finish. At expiry return to ready with the receipt available, and notify completion like a finished focus interval. Next session always requires Start. |
| Cancel | Confirm discarding the active timer and its miniature receipt data. Clear its effects. Ordinary browsing records remain. Cancelling a break preserves the completed slip. |
| Tracking pause during focus | Release policy immediately, remove list and end activity attribution. Continue elapsed timer only. Mark any retained stats incomplete. Resume tracking never silently resumes a policy or attribution for this session. |
| Reset / loss of trusted state | Reset cancels everything. On fault suspend policy and side effects, show recovery, never restart activity from untrusted data. |

**Elapsed time.** Wall time in running focus segments, excluding pauses and breaks. It advances during reading, inactivity, other applications, lock, sleep and browser shutdown. A countdown stops at its stored deadline even if delivery is late. If due while closed, show the completed receipt on next open. Never auto-start a missed break. An open-ended session continues until finished or cancelled, including across restart. Show an explicit “Still running since …” on return and an easy Finish. No arbitrary countdown imposed. Verify clock changes as in [deadline recovery](ARCHITECTURE.md#deadlines-and-recovery).

**Icon, popup, and sound.** Show ceiling minutes on the action badge during countdown, including a distinguishable break state. Use a compact symbol for untimed and paused sessions with accessible phase text in the popup. Show plain minutes while focusing and a B prefix during breaks. Clear on completion or cancellation. Offer a badge visibility switch. Update on reconciliation and minute boundaries, allowing delayed wakes. While a Focus session owns the badge, show only its phase and time. Restore the current-site badge after Focus ends if its independent display choice is enabled. No Focus behavior is implemented by the 0.5.3 toolbar change.

When a Focus session or break completes naturally during verified active browsing and no intervention slip or popup is already open, attempt to open the toolbar popup once (`chrome.action.openPopup`), enabled by default with an opt-out in Focus preferences. Never auto-open retrospectively after sleep, browser restart, or delayed (>30s) recovery. Show a rewarding compact completion card in the popup (Deep Diver host, Focus summary with **Start break** / **View Focus receipt** / **Dismiss**, or Break complete with **Start another Focus** / **View receipt** / **Dismiss**). Keep a persistent visual dot on the toolbar mark whenever a Focus or break completion is unacknowledged, coexisting cleanly with the daily receipt reminder indicator and without replacing the independent current-site duration badge. Clear the Focus completion cue on dismissal, starting a break or new Focus session, viewing the Focus page, date deletion, retention expiry, or reset.

An optional, initially silent, short local chime can mark a natural focus or break end whenever an extension tab or the auto-opened completion popup is present, using single-claim deduplication. Provide a preview gesture and visual equivalent. Suppress duplicate, late (>30s), locked, cancelled or recovered-after-restart chimes. Because MV3 service workers cannot synthesize audio without adding an `offscreen` permission, sound cannot play if all extension views are closed and the popup does not open; keep the visual completion card and fallback dot dependable in every case. No automatic system notification or website sound.

### Focus Receipt

One private perforated slip at completion, available on return if the popup was closed. Show planned duration or “Open-ended”, **Elapsed focus session**, and separately **Estimated browsing during session** if enabled. Optionally include accepted audio-only time as a subset, observed regular tabs opened during running segments and confirmed Focus interventions. Omit unavailable rows. Read “No browsing recorded” for an observed zero, “Browsing unavailable” for disabled or missing measurement, and “Partial recording” for gaps. No claim about work, distraction avoided, attendance or intent. Use the Deep Diver as a decorative host with a short reviewed line such as “Back at the surface.” This grants no earned personality.

Derive recorded time only from intersections of accepted half-open intervals with running focus segments. Clamp at deadline even if a checkpoint arrives later. Split across reporting dates for normal accounting. Focus pauses do not pause the main receipt. Do not subtract daily totals before and after, attribute whole quarter buckets, add timer time to daily totals, store a second site list of activity or reconstruct a lost tail. Link the latest slip from Focus and the applicable private daily receipt when available. No separate session archive or public Focus export in this scope.

Keep only the active session and latest completed slip, with [bounded retention and deletion](PRIVACY.md#expansion-privacy-review). Dismiss clears the slip. A new completion replaces it. On deletion of any spanned date discard the whole associated slip. Cancel an affected live session and erase its anchors and statistics with the date after explaining this in the confirmation. When the earliest covered date ages out during a live session, drop its statistics, policy and old date references. Fold elapsed time into one duration, re-anchor at recovery, continue timer only and explain why. Never recreate an expired session receipt on a late wake. Never require keeping history to run a clock.

## Internet Fingerprint

**Removed at the owner’s request.** No quantization, canvas renderer, print mode, or UI entry point ships in this version.

## Time Valuation

Off by default. Offer **What would this time be worth?** inside a private daily or weekly receipt. Explain the calculation before saving a preference. Choose a supported ISO 4217 currency and a positive hourly value. No inferred salary, automatic currency conversion, location lookup or exchange-rate service. Show the code and example formatted amount before confirming. Editing the currency requires re-entering the rate. **Turn off** clears the rate, currency and any pending previews.

- Use a documented local set of supported currencies including INR, USD, EUR, JPY and KWD. Respect 0, 2 and 3 minor digits as applicable. Provide a localized decimal input with unambiguous validation. Reject mixed separators, grouping ambiguities, exponent notation, zero, negatives, excess precision and amounts above 1,000,000 major units per hour. Use integer minor units and overflow-safe arithmetic such as BigInt internally. Never pass BigInt through JSON messages.
- Compute each amount from raw accepted milliseconds × hourly minor units / 3,600,000. Round once to nearest minor unit, halves up. Calculate the total independently, label possible line-rounding differences. Show code alongside ambiguous currency symbols. Change of rate recalculates on demand across retained detail, never rewrites history.
- Show a private itemized slip with original durations, hypothetical amounts, rate, estimated total, coverage and “so far” where applicable. Treat zero, partial and missing dates consistently with the receipt. No estimate for unavailable data. Never price elapsed focus time, unused extensions, projections or guessed minutes.
- Keep **Hypothetical value of recorded time** and “No money was spent or lost in this calculation” on the slip and in every export. No earnings, loss, savings or advice language. Offer a separately approved total-only print with no rate, duration, date, character or sites. Warn that someone who knows the duration could infer the rate. Never include this value in ordinary or personality prints.

## Acceptance examples to write first

- 25m focus, 6m recorded A, 4m recorded B and 15m away gives 25m elapsed and 10m estimated browsing. A 5m break adds neither. A fully offline writing session can yield a useful 25m receipt with no observed browsing.
- Pause the timer after 10m, browse for 3m, resume for 15m. Finish at wall minute 28. The 3m remains on the daily receipt only. A valid 60s site slice straddling the deadline by 20s contributes 40s to Focus and 60s to the day. Duplicate expiry cannot repeat receipt or chime.
- Start 50/10 at 23:45, sleep past 00:35. Recover one 50m receipt, no invented time during the unverified gap, no automatic break, stale policy, badge or chime. Test open-ended restart, break pause, clock rollback and two simultaneous Start commands.
- Focus denies A while A's budget and visit are due. One Focus slip. End Focus and revisit A, then apply its budget before any intention. An allowed site can still hit Strict. Global pause releases restrictions even if the timer is running.
- At INR 500/hour, 2h 45m gives INR 1,375.00. At JPY 1/hour, 30m rounds to JPY 1. Test KWD precision, two lines rounding differently from their sum, maximum values, currency changes, disabled state, clearing and a stale share attempt.
