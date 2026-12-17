# InternetReceipt · Delivery and validation plan

**Direction approved. Phases 2, 3 and 4 authorized on 17 December 2026.** The runnable fictional demo is isolated in [prototype/](prototype/README.md). The real private tracker is isolated in [tracker/](tracker/README.md). The Phase 2 exit depends on the checks below. Publication, user studies and broadening to public V1 require separate authorization.

## Phase 0 · Approved baseline

[Product](SPEC.md), [design](DESIGN.md), [engineering](ARCHITECTURE.md) and [privacy](PRIVACY.md) share one scope. Defer public name clearance, publisher contact, support address and static policy hosting decisions until required for submission.

## Phase 1 · Visual product validation

**1A · Static review completed.** Present clearly fictional branding and toolbar mark, welcome and first glance, private itemization, share choices, three print styles, character concepts and the weekly sequence. These are design studies. Do not start code, scaffolding, manifests, dependency installation, generated source assets or real tracking.

**1B · Runnable visual prototype authorized.** Build a local, installable unpacked Chrome demo with no browsing permissions, external network, sampling or behavioral storage. Use only well-labeled fictional fixtures in a dedicated build. Start with monograms. Include Try the sample, actual toolbar popup, full private receipt, reviewable public projections, all three print directions, all three ratios, personality-only artwork and four manually navigable weekly scenes. Validate responsive layout, keyboard paths, filename safety and exact demo PNG previews. Keep real API adapters and personal storage entirely absent.

**Exit** when the owner has local run and load-unpacked instructions, screenshots, scope limitations and the chance to evaluate the product visually. Check phone-size legibility, desire to keep a print without names, private versus public comprehension, character recognition at small sizes, three reveal paths and accidental leakage. Stop for visual review before any real tracker work. No fabricated data can appear as personal data.

## Phase 2 · First working tracker in a private build

The authorized implementation lives in [tracker/](tracker/README.md). Build, synthetic and isolated Brave results are in [VERIFICATION.md](tracker/VERIFICATION.md). The full exit matrix remains a gate for ordinary-profile use.

Only after the prototype review and explicit go-ahead for real tracking. Deliver an installable, usable slice before full V1. Include opt-in onboarding, disclosure, pause/resume, exclusion, deletion, reset, fixed zone, 90-day detailed retention, local monograms, private daily popup with estimates, site breakdown, observed tabs, one daily private receipt and a safe Numbers only Original portrait export. Scope the disclosure to functions actually present. Omit unsupported controls and claims. No historical import, experimental grants, long-term archive, full story or unsafely exposed private exports.

Pin stable compatible tooling and inspect the production manifest. Write the [acceptance traces](ARCHITECTURE.md#acceptance-traces-to-write-first) as failing tests before the pure reducer. Build the URL boundary, encrypted repository, consent and stop fences, event adapters and alarm repair in a dedicated synthetic test profile. The smaller scope does not relax privacy or integrity gates.

The owner's everyday browser is Brave on macOS. Use an isolated Brave test profile for the first private-build compatibility and measurement checks. Verify the MV3 lifecycle, planned permissions, private-window exclusion and no-network behavior in Brave before owner use. Retain the Chrome release matrix for public compatibility.

**Exit** requires all of the following.

- Strict typecheck and production build pass. Only reviewed manifest entries and local assets exist. Unit tests cover domain normalization, time splitting, rule thresholds, active/idle semantics, ledger, date coverage and comparison arithmetic. Generated traces assert invariants after every commit.
- Integration tests recreate the worker, reorder callbacks and abort reads, crypto operations and transactions. Check absent nonce, stale revision, quota, corrupted data, missing key, blocked migration, unknown schema and rejection recovery. Assert no missed interval is replayed and no disabled, paused or excluded site yields activity.
- Test in real Brave with DevTools detached. Exercise focus, media and idle matrix below, sleep, restoration, natural suspension and forced worker termination. Record elapsed errors and discarded intervals. Test 3 minutes and foreground sound on before treating them as dependable defaults. Repeat the relevant matrix in Chrome before public release.
- Verify a failed pause is visible. Reset from normal and damaged storage must leave the extension off after restart. Inspect raw IndexedDB, Chrome storage, logs, requests and messages for synthetic secret canaries.

**Exit** when the local build can be used to check a real day's estimate and safely stop and erase it. Report limitations and observed behavior before broadening scope. This build is private.

## Phase 3 · Complete V1 personal experience

Authorized on 17 December 2026. Reuse the approved Phase 1B visual components and keep the fictional demo isolated. See the [private build verification](tracker/VERIFICATION.md) for implemented scope and measured checks.

Deliver day/week overview, hourly distribution, history and valid partial comparisons. Complete all retention choices (7/30/90/365 detailed, separate opt-in 400-day summaries), voice modes and site controls, reviewed local catalogue, eight original illustrated characters, accessible themes and four-scene Weekly Wrapped. Preserve missing/partial states and evidence. Default to monograms unless the [favicon release gate](PRIVACY.md#favicon-release-gate) is documented as passed. Failure to verify means no favicon permission.

**Exit** when all surfaces reconcile with synthetic clock traces and real Chrome checks. Exercise opt-in on a partial day, both expiry limits, archive deletion, disable/re-enable, deletion by date, lost key and migrations. Validate the next-day comparable window, personality thresholds on recorded activity (including partial dates), tone fallback and disabled observations. The owner authorized the removal of character-specific complete-quarter and partial-period gates on 18 December 2026.

## Phase 4 · Public V1 sharing quality

The owner authorized Phase 4 implementation on 17 December 2026. The private 0.4.0 build reuses the isolated Phase 1B demo’s reviewed share editor and print layouts with real private aggregates from the Phase 3 tracker. See [Phase 4 verification](tracker/VERIFICATION.md) for observed results and outstanding gates.

- **Disclosure choices.** Connect daily and weekly receipts to Numbers only, explicitly confirmed Highlights (up to three leading recorded sites by time, excluding user-excluded sites), individual website selection and personality-only review. Keep eligible character and observation controls, separate approval of exact site jokes, pooled hidden totals, private coverage and disclosure information alongside the brand-footer print, visible name count and immediate invalidation of withdrawn copy. Start each editor visit fresh.
- **Social-ready imagery.** Deliver the full Original, Midnight and Terminal templates in Story (9:16), Portrait (4:5) and Square (1:1). Keep the original illustrated characters and wordmark prominent. Make Story easy to choose for stories/status and Portrait or Square easy to choose for feed posts and messaging. Test the final art at phone size and with applicable social-format safe areas.
- **Share experience.** Add a polished, preview-first **Share image** action alongside **Save PNG**, available for approved receipt and personality-only images. Where the browser and operating system support native PNG file sharing, hand the exact reviewed bitmap to their chooser after a deliberate user action. The person selects the app or destination and confirms sharing there. Verify the capability on Brave/macOS and Chrome; if unavailable, use the dependable Save PNG flow with concise instructions for uploading the image in the person's chosen app. Never open a social site, authenticate, publish, upload, contact a platform API or create a hosted link on the user's behalf. Preserve the extension's local-only processing, stable permission set and explicit control over any data leaving the device.
- **Reliable delivery.** Use the exact previewed PNG, safe filename and current generation for both Save and Share. Clear stale pixels and pending operations on invalidation. Handle cancellation, unavailable file sharing, failed encoding, and repeated clicks with clear feedback; cancellation must not create a download. Keep daily and weekly share entry points consistent and provide a separate eligible personality-only entry from its illustration or recap.

**Exit** requires daily and weekly tests across 3 templates × 3 shapes × 3 receipt disclosure paths, plus all 9 personality-only combinations. Include no names, one hidden site, all permitted, unusually long domains, large counts, incomplete dates, selection caps, removal of linked jokes, global Off, font failure, repeated clicks and deletion during rendering. Check pixels, accessible summary, filename, PNG metadata and pending render invalidation. At fixed approved inputs, changing a hidden name cannot change the output. At fixed character and style, source dates, sites and counts must not affect personality-only output. Verify desktop-to-phone legibility and safe margins. Exercise the actual Save PNG path and a mocked native chooser for supported, unsupported, cancelled, rejected, duplicate and stale-preview cases, including deletion during preparation. Verify equal bytes for preview, download and native file payload, exact visible-name count, zero personality-only date/evidence fields and no tracking or destination identifiers. Check actual native PNG sharing capability in disposable Brave and Chrome profiles using a clearly fictional print and dismiss the chooser without posting. If native sharing is unavailable, verify the save-and-manual-share fallback end to end and state the platform limitation. Inspect the packaged manifest and network behavior. No automatic transfer or real social publication during validation.

Public V1 requires Phases 2–5 together. The private tracker and fictional demo are separate evaluation milestones.

## Authorized reminder follow-up

The user approved the optional daily receipt reminder after Phase 4. Deliver an adjustable 22:00 default in the fixed reporting time zone, opt-in optional notifications grant, silent generic copy, one local alarm, and a private receipt click action. Verify denied/revoked permission, duplicate and stale alarms, DST, settings migration, restart, pause/disable/reset and deletion. Phase 5 and publication remain independently gated.

## Phase 5 · Private evaluation and release review

**P0.** Use an explicitly authorized private trial, no product telemetry. Observe fictional examples first. Let participants try their own activity privately without screen recording, data exports or screenshots. Ask for voluntary answers about comprehension and return reasons. Keep consent and study notes separate from the extension.

| Question | Proposed pilot decision rule |
| --- | --- |
| Is it understood? | In five moderated sessions at least four participants explain estimated time, locate the top site and pause unaided. Everyone must recognize what a save will reveal. Any surprise disclosure blocks release. |
| Is it worth keeping? | Invite ten consenting testers to a 14-day diary. Ask at the end whether they independently returned on at least three days including the second week, and why. If fewer than half did, revise the core glance before adding recap formats. Record nonresponse separately. |
| Is it shareable? | Show a fictional image at phone width outside the app. At least four of five readers identify the product and main number. Ask what, if anything, they would feel comfortable keeping or sharing. Never require a post. |
| Is discovery working? | After release review store impressions, installs, weekly users, uninstalls and themes in reviews at weeks 1, 2 and 4. Compare like periods and note listing changes. Treat enabled installs as a distribution signal only. |

These small-sample gates guide iteration. They do not estimate population retention. Avoid adding in-product event tracking to resolve uncertainty. No remote experiments, referral links, streaks, ratings nags or social pressure.

**Distribution hypotheses.** Competing store listings show feature overlap, not proof of adoption or unmet demand. [Store counts](https://developer.chrome.com/docs/webstore/metrics) cannot establish active usage. At the first 100 installs test the listing, fictional prints and voluntary interviews. Toward 1,000 test whether independent recommendations, search and permitted community demonstrations repeat. Toward 10,000 assess whether weekly recaps, recognizable character prints and creator coverage bring sustained discovery. These are investigation milestones, not forecasts. Evaluate day 2, first eligible week, day 30 and day 90 return motives separately. Watch for privacy discomfort and desktop-to-phone friction. Do not run outreach or trials without authorization.

**Exit** when manual checks below pass, privacy disclosures match the final ZIP, publisher and policy details are complete, release notes and rollback plan are reviewed, and the owner authorizes publication separately. Halt rollout for a privacy leak, broken stop/reset, unexplained inflation or data loss. Preserve affected data without reading it. Prepare a corrected, higher-version build that can read the deployed schema or safely stop. Never blindly downgrade a database.

## Proposed engineering budgets

Use a named mid-range reference laptop and record Chrome, OS, hardware and profile size. Report median and p95 over at least 30 runs with DevTools detached for latency. These are targets, not measurements.

| Check | Initial target |
| --- | --- |
| Popup open to usable, correct status and totals | p95 ≤300 ms warm and ≤750 ms worker cold. Prioritize stop control during recovery. |
| Local PNG preview ready after a change | p95 ≤500 ms after fonts are ready. No partially rendered save. |
| Typical production package | Aim for ≤2 MB compressed. Investigate changes above 10% and record font/parser contributions. |
| Retained load | Test 365 days × 250 grouped sites per day, 400 summary dates and burst navigation. Popup reads only relevant days. No unbounded queue, stalled controls or full archive rewrite per alarm. |
| Scripted foreground run | Over 30 minutes with regular input, timely alarms and no induced loss, target ≤2% absolute elapsed error. Separately measure delayed signals and lost-tail undercount. Any duplicate or sleep-gap credit above the cutoff fails. |
| Privacy and idle cost | Zero extension-originated remote requests. No sampling alarms when off or paused. No per-second worker wakeups. Profile a quiet hour and high-event hour and justify any additional work. |

## Manual Chrome release matrix

Use clean, separate Chrome profiles and synthetic pages. Verify the production package on current stable on macOS and Windows, smoke test Linux focus transitions and test the declared minimum version. Record exact versions, expected result, actual result and sanitized failure notes. Do not use the user's ordinary profile for lifecycle or deletion tests.

1. **Install and decline.** Inspect actual warnings, manifest, onboarding and incognito restriction. Decline and browse, restart and update. Verify no site keys, time or samples. Activate with an exclusion and confirm only subsequent eligible time appears.
2. **Switch.** Use two windows, background tabs, split view if available, a new blank tab, redirects, reload, tab move, close and application switch. Compare to a timestamped synthetic script. The sum never exceeds one foreground timeline. No credit for inactive windows or this dashboard.
3. **Idle and power.** In real Chrome compare 1/3/5/10 minutes with default 3. Script regular input, silent reading, 45 minutes of sustained foreground sound, muted playback, silent segments of meetings, a notification chirp, background audio, picture-in-picture, autoplay after walking away, mute, blur and lock. Repeat with the exception off. Verify the pooled audio-only subset and no double count. Record both missed and excess time, especially unattended playback. Sleep past 90 seconds and wake, then test a shorter sleep. The estimate cannot validate human attention.
4. **MV3.** Close inspector to allow suspension. Observe natural worker restart, deliberately stop the worker in a test profile, remove a named alarm, reopen popup and restart Chrome with restored tabs. Distinguish worker death from extension reload. Verify repaired alarms, fresh nonce after reload and no bridging browser shutdown.
5. **Calendar.** Use a disposable test environment with a controlled clock for midnight, week rollover, DST in both directions, a half-hour offset, travel, clock rollback and retention. Never change a user's system clock. Compare the same cutoff and suppress incomplete baselines.
6. **Controls.** Pause during a rapid switch, restart, resume, exclude the current site, remove the exclusion, shorten retention and delete today while a second editor is open. Confirm no stale export. Reset twice. Test local storage failure and recovery and upgrade from a prior fixture.
7. **Presentation.** Keyboard-only activation through export and deletion, screen reader, dark and light browser chrome, system changes, reduced motion, increased contrast, 200% zoom and the smallest popup. Inspect all PNG variants offline, including a blocked download. Ensure user-facing failures are actionable.
8. **Privacy audit.** Inspect network activity attributed to the service worker and every extension page, including first run and failures. Scan production ZIP, storage and messages for remote loading, forbidden fields and artificial secret markers. Check the [submission worksheet](PRIVACY.md#chrome-web-store-submission-worksheet) against the result.

## After V1

Monthly and annual presentations remain deferred. The separately authorized optional receipt reminder is included in the private V1 build and remains subject to the notification and release gates. Cloud services, accounts, exports to third parties, gamification, blocking, cross-browser ports and other scope expansions remain deferred.
