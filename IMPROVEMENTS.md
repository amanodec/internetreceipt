# Tracking engine audit

**19 December 2026 · Private build 0.6.0 · Web Activity Time Tracker 2.5.0**

## 1. Executive summary

**Hold public release. Keep the elapsed-time engine.** The main accounting risk is how InternetReceipt decides that two observations belong to one continuous interval. Reducing the checkpoint period alone would leave the most serious failures intact.

| First decisions | Evidence from the packaged worker, with synthetic inputs |
|---|---|
| Protect Pause across every path that can sample a website. | A timer ending while paused caused two active-tab queries. No site time was added. |
| Complete Focus and retire its outstanding prompt in one commit. | Leaving the prompt selected at the deadline triggered `Invalid control`, closed the tracking permit and left the next reconciliation to recover into Paused. |
| Preserve hard stops across preference changes. | A lock at 55 s, a badge setting command and unlock at 56 s, queued together, produced 56 s on one site in one visit. |
| Reduce avoidable loss without guessing where the user was. | Two overlapping updates for an unrelated tab dropped 45 s on a stable foreground site. Fifty queued updates produced 50 samples and 150 IndexedDB puts. |
| Keep ambiguity visible and validate timing on hardware. | A 90,000 ms gap qualified. One extra millisecond discarded the whole gap. The cutoff is intentional. How often real alarms cross it remains unknown. |

While resident, the reference polls again quickly and schedules its main saves independently of navigation volume. InternetReceipt wins on attribution when evidence is good, data minimization, restart controls, day partitioning and consistency across totals. **There is no measured head-to-head accuracy, battery or stability winner.** The reported install count is context only.

[Model](#2-architectural-comparison) · [Matrix](#3-detailed-comparison-matrix) · [Defects](#6-confirmed-bugs-and-accounting-weaknesses) · [Roadmap](#10-prioritized-improvement-roadmap) · [Reproduction](#11-reproducible-test-scenarios) · [Release checks](#12-findings-requiring-manual-verification)

### Scope and evidence

- **Observed** means a result obtained here from InternetReceipt's built worker logic in Node with a synthetic clock, mocked ports and memory-only IndexedDB. These are executable counterexamples or controls, with no claim about frequency in Chrome. Section 11 gives a runnable recipe.
- **Source** means a directly visible branch, constant or data path. **Inference** means a consequence under stated timing or platform assumptions. **Unknown** requires additional evidence. All reference findings are static or conditional. No third-party code was run, installed, copied into the project or transmitted for analysis. No private browsing records, profiles or real activity were used.
- The inspected working tree had local changes against `72b912a` and was changing during review. References use the working files and the fingerprinted output, not an assertion that HEAD or every build bearing this version is identical. The source of truth for intended accounting is [SPEC.md](SPEC.md#what-counts), [ARCHITECTURE.md](ARCHITECTURE.md#observation-protocol), [PRIVACY.md](PRIVACY.md), [Priority 1](PRIORITY-1.md) and [Priority 2](PRIORITY-2.md), subject to the [current authorization](AGENTS.md). Earlier headings describing future work do not override the inspected implementation.
- **Provenance.** The worker in `tracker/.output/internetreceipt-private-0.6.0.zip` matched `tracker/.output/chrome-mv3/background.js` byte-for-byte by SHA-256. At inspection the ZIP differed from the earlier `03872655…` entry in [VERIFICATION.md](tracker/VERIFICATION.md#priority-2-private-implementation--19-december-2026). Prior test results belong to their recorded builds. This review did not rebuild, install, run the project test runner or change the verification log.

| Inspected artifact | SHA-256 |
|---|---|
| `~/Desktop/2.5.0_0/src/background.js` | `879873422d5741509d5b18c3f2ce895f7d5f823c4881ffffd7a6a90932d71b73` |
| InternetReceipt worker | `0a60dbb9ccbc57e75c644d48102a2e18713d3d8db540f56b101784fa62d94666` |
| InternetReceipt ZIP | `42fe7c3b2a40ca72065b2bd297444eea3bd0ffcbd955a648e729eb87885f6562` |

### Reading the references

InternetReceipt line numbers below are relative to [tracker/src/](tracker/src/). **C** = [coordinator.ts](tracker/src/coordinator.ts), **K** = [core.ts](tracker/src/core.ts), **B** = [browser.ts](tracker/src/browser.ts), **R** = [repository.ts](tracker/src/repository.ts), **E** = [tracker/entrypoints/background.ts](tracker/entrypoints/background.ts). Other names refer to files in the same source directory. [Build config](tracker/wxt.config.ts) and the generated manifest were both inspected.

Reference paths are relative to `~/Desktop/2.5.0_0/`. **W** = `src/background.js`. Numbers after @ are **zero-based Unicode character offsets** in UTF-8 text read with Python `Path.read_text()`, not byte positions or pretty-printed lines. Use the function names only with this hash. For instance, `s.index("function Ic(")` returns 136258. A browser polyfill declaring an API does not establish use. Findings trace actual call sites.

## 2. Architectural comparison

### How the reference earns a second

1. **Schedule.** Worker initialization invokes `Ec` (W@136199, 143055). Two independent interval callbacks request a sample every 1,000 ms and a save every 5,000 ms (`Jr`, W@128082). Startup and window focus listeners near W@142904 have empty bodies. The alarm dispatcher at W@139760 handles daily summary and old interval cleanup. Optional Pomodoro has another one-second loop. Its offscreen page plays sounds (W@140616–142487, `src/offscreen.js`), with no evidence of a tracking clock there.
2. **Find the owner.** `Ic` gets the cached site list, requests the last focused window with tabs populated, requires its focused flag and finds an active tab. `Go` checks ID and URL scheme. `Ot` splits web addresses to extract an authority-derived key, removes port/query components and returns file addresses unchanged (W@10139–10500). Actual file visibility depends on browser access. Missing focus or unsupported tab calls `Xs` to close the active interval and clear volatile state. There is no explicit normal-window, minimized, discarded or private-mode check in this path.
3. **Check settings and reuse.** `Ro` compares the key to the exclusion list via `Dt`, which splits on a `www.` substring. The main record lookup uses exact string equality. Settings are cached and refreshed by storage changes. A same-domain fast path reuses the previous record, otherwise the list is searched or a record created (W@129130–131100, 136258–136824, 142487). This reduces repeated storage reads. A newly seen domain can enter memory before the idle decision.
4. **Decide.** `Yo` passes the numeric inactivity setting to the idle API. Default 30 s (W@128070–128600), choices 30/45 s and 1/2/5/10/20/30 min (`src/dashboard.js`@14878, `miv-tokens.js`@175960). `Oc` accepts active input or an idle device with an audible selected tab. Lock fails both tests. No separate mute check or sustained-sound qualification is visible. A reached restriction can redirect and return before the increment (W@132950–133430, 134630, 136824–137913).
5. **Count.** On a changed domain, increment lifetime and local-day session counts, close the previous interval, save a new active URL/domain and open another interval. Store the favicon when available. A configured notice can delay the increment. Then add **one** to lifetime and local-day seconds, and optionally paint the tab badge from the in-memory last day (W@124497–125469, 135300–137716). The unit is confirmed by the formatter and sampling period. The counter is a domain entry count, not observed tab creations.
6. **Save two different representations.** `xc` writes the entire cached `tabs` list to local extension storage even if unchanged. Day records hold seconds and counts. Separately, `js` and `Gs` store local clock strings grouped by domain and date, initially equal start/end, later closed by read-modify-write on `time_interval` (W@125470, 129296, 131626, 137913). The reporting helpers in `dark.js`@252455–253960 and 258500–259590 reload and sum day counters. Interval views in `src/dashboard.js`@89309 and 93332 process a different series. **The interval endpoints do not drive the main seconds total.**

For site X the nominal estimate in seconds is the number of completed increments for X. It approximates elapsed time when callbacks arrive regularly and the foreground remains stable. It has no elapsed-time accumulator, missed-tick compensation, monotonic reconciliation or explicit gap clamp in this path. A callback delayed by 12 s still adds one second. A 100 ms visit covering a sample can receive one second. A 900 ms visit between ticks can disappear. Repeating one short visit at the same phase can bias the result systematically. No assumption of uniformly random timing is warranted.

**Two clocks can diverge.** When A stays open across midnight, a subsequent tick can create today's time row without a new entry count. An eventual close searches today's interval list, which may have no open A. A stale interval may retain equal endpoints. The daily cleanup at W@139381 gathers indices then splices in ascending order, so adjacent old entries can shift and survive a pass. Local-time labels also lack an offset to distinguish two occurrences of a repeated hour. These are source-derived consequences, not observations of a live dashboard.

### How InternetReceipt earns milliseconds

1. E:11–51,74–75 installs synchronous listeners, takes lifecycle IDs separately and initiates a refresh on worker load. C:237–282 timestamps delivery, captures a generation fence and sequence, then serializes work on a Promise chain. Event payloads suggest boundaries. They do not select the next billed site.
2. C:422–521 checks storage, time, consent state, permit and session. B:74–101 normally checks idle, focused windows and the selected tab twice. It uses the committed URL, canonical key and current audio flags. An explicit lock or blur can force an immediate ineligible sample without looking up a destination. The two reads reduce inconsistent snapshots but are not atomic.
3. Let **p** be the previous sample completion, **t** the new signal's arrival and **s** the new sample completion. The earlier eligible site receives **[p,t)** only if continuity passes. The next anchor is **s**. Time spent waiting or sampling **[t,s)** is deliberately uncredited. A nonnegative gap up to 90 s and a read taking at most 2 s are necessary. A changed context needs an explanatory hint. Failed or overtaken reads generally break continuity (K:143–160,173–228, C:492–520). A late alarm contributes no scheduled or missed ticks of its own.
4. K:195–221 splits positive slices at reporting boundaries and adds the same milliseconds to the previous site and its quarter bucket. Audio is a subset. Visits start on positive credit, stretches can span sites. [policy.ts](tracker/src/policy.ts#L69) consumes those slices and [focus.ts](tracker/src/focus.ts#L380) intersects them with a running segment and deadline. Elapsed timer minutes, allowances, display estimates and the [reconstructed receipt](tracker/src/recovery.ts) are separate from recorded time.
5. R:284–347 validates and seals changed snapshot contents, checks revision and cancellation inside a single IndexedDB write transaction, then commits the checkpoint alongside aggregates. A volatile queue can vanish. A durable cursor may resume across worker recreation within the same browser session. A changed session normally discards the tail. A closed permit takes precedence over an on-state record.
6. B:43–49 repairs a missing one-minute checkpoint while tracking and uses daily maintenance when stopped with retained data. C:201–229 and [guard.ts](tracker/src/guard.ts#L19) schedule earlier policy or Focus deadlines with a 30 s lower bound in the guard. C:69–79 and [badge.ts](tracker/src/badge.ts#L99) can also schedule volatile timers. A read can reconcile twice (C:678–685). The toolbar preview is not a second writer.

### Platform constraints behind the comparison

- Chrome can terminate an inactive worker after roughly 30 s. Extension API calls can reset that timer. Frequent calls can keep the reference resident during ordinary activity, but a worker interval cannot bring a terminated worker back. The actual duty cycle is unknown. [Worker lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle)
- Alarms can arrive late. They do not wake a sleeping computer, and missed repeating alarms coalesce on wake. [Alarms](https://developer.chrome.com/docs/extensions/reference/api/alarms) · [Session storage clearing rules](https://developer.chrome.com/docs/extensions/reference/api/storage)
- A selected tab can belong to an unfocused window. An activation can precede a committed URL. A transient no-focus ID can occur between windows. Recent audible output can coexist with mute. Neither input state nor sound proves attention. [Tabs](https://developer.chrome.com/docs/extensions/reference/api/tabs) · [Windows](https://developer.chrome.com/docs/extensions/reference/api/windows) · [Idle](https://developer.chrome.com/docs/extensions/reference/api/idle)


## 3. Detailed comparison matrix

Ratings describe **InternetReceipt relative to the supplied reference for the named property only**. Superior and Inferior refer to the stated failure or cost. Equivalent can mean a shared limitation. Missing identifies an absent mechanism worth considering. Not applicable identifies a different product contract. Cannot determine means source inspection cannot settle the outcome. These are engineering judgments, not scores to average.

| Mechanism and failure at stake | Reference evidence | InternetReceipt evidence and consequence | Assessment |
|---|---|---|---|
| Timer drift on a still-active site | W@136199,137452 adds one per completed tick | K:154–211 measures elapsed time inside bounds, tolerating ordinary jitter | Superior |
| Long callback stall or short sleep with identical endpoints | W@137452 has no automatic elapsed catch-up | K:157 can accept all 80 s even if asleep for 70 s | Inferior |
| Missing transition, different endpoint | W@136258 can re-establish an owner on the next tick | K:158,194 rejects the entire unexplained tail, then anchors the new site | Inferior for recoverable time |
| Missing A→B→A between observations | W@136258 can see a sufficiently long B while resident | K:143–160 accepts matching A endpoints if no hint arrived | Inferior for detection latency |
| Subsecond visits with clean event delivery | W@136199 can miss or round a visit to a second | E:35–44, K:195–210 can preserve exact positive milliseconds | Superior |
| Rapid overlapping switches or background loading | W@136258 samples the current selection irrespective of event count | C:249–265,498–510 can discard even a stable foreground gap | Inferior |
| SPA history, hash changes, reload | W@137080 domain change controls entries | E:36–38, K:213–219 same eligible grouped site keeps visit if stable. Neither needs route data | Equivalent for stable same-key activity |
| Redirect or incomplete URL | W@10139,136258 requires URL, tests once | B:82–100 checks committed URL twice and skips ambiguity. Old committed site may still qualify while loading | Superior |
| Multiple windows, split view, minimized window | W@136314 checks last window focused, first active tab | B:74–99 requires one focused normal eligible window and one active tab, rejects minimized | Superior |
| App switch or focus NONE | W@136722 clears at next unfocused poll | E:50, C:493–494 force a boundary even on transient blur, subject to D3 | Superior in ordinary ordering |
| Idle detection | W@137716 polls system idle at default 30 s | E:51, B:42,91,98 subscribe and query at default 180 s | Equivalent signal, different policy |
| Silent reading or muted passive viewing | Shorter default grace, options through 30 min | K:215–216 longer default grace, upper choice 10 min. Neither observes reading | Cannot determine attention |
| Idle unmuted foreground video, live streams | W@136824 qualifies on one audible poll | K:214–216 requires sustained evidence. Both can run indefinitely unattended | Equivalent unattended risk |
| First confirmation after already idle | W@137716 checks on next tick | K:214–216, B:43–49 no dedicated 5 s confirmation, may wait a minute | Missing bounded confirmation |
| Muted tab, chirp, unknown mute state | W@136878 tests audible only | B:88 requires explicit unmuted, K:214–216 requires 5 s between observations | Superior |
| Background music, detached picture-in-picture | W@136349 only active tab in focused window | B:74–99 no special credit. A floating video does not transfer ownership | Equivalent policy |
| Screen lock / unlock | W@136824 locked fails input and idle-sound tests | E:51, C:255–277,493, K:185,220 explicit stop plus query. D3 is an exception | Superior in ordinary ordering |
| Incognito | Manifest omits mode, no explicit guard in W@10139,136258 | Manifest forbids it, B:60–88 rechecks | Superior |
| Internal pages, IPs, file paths | W@10139–10500 accepts file scheme and unrestricted HTTP(S) hosts | [site.ts:5–24](tracker/src/site.ts#L5) rejects file, local, invalid, IP and unknown suffixes | Superior for minimization |
| Subdomains and tenants | W@10352 preserves host detail | site.ts:10–14 groups by ICANN registrable key. Two hosted tenants can merge | Not applicable to per-host analytics |
| Exclusion consistency | W@129130,130340,136258 uses different equality rules for matching and records | site.ts:20–24, K:185 and C:945–958 use one key and stop the cursor | Superior |
| Tab creations versus domain sessions | W@124497,137080 counts changed domains | K:162–171, E:39–47 count regular opens/closes independently of visit time | Not applicable to reference metric |
| Duplicate, stale and equal-time input | W@136199 asynchronous interval work can overlap | K:165–175,195, C:501–510 bounded lifecycle dedup and no repeated positive slice on duplicate timestamp | Superior |
| Sample freshness and event ordering | W@136258–137913 awaits several operations without visible sequencing | B:90–101, C:237–251,498 check stability and serialize. A fence can also drop relevant evidence | Superior with exceptions |
| Boundary specificity | Polling never uses an event to justify past elapsed time | K:146–160 broad hints can excuse unrelated discrepancies | Inferior |
| Recovery from an ordinary unstable read | W@136199 next poll while resident | C:575–577,611–612,678–684 retry depends partly on badge or UI and three errors can stop tracking | Inferior |
| Prompt debounce and selection safety | W@134630 re-queries a current active tab before replacing it | C:580–601, guard.ts:39–53 wait 80 ms then bind and recheck. Changes can still race operations | Superior |
| End of restriction at a timer deadline | W@140833 timer and ordinary increments are separate | C:523–540, R:128–130 can reject the whole checkpoint when a Focus binding survives | Inferior fault isolation |
| Service worker suspension and shutdown | W@130999,136199,142904 volatile working set and interval timers | B:33–48, C:422–486, K:176–182 restore a session-bound checkpoint without needing a final event | Superior |
| Crash loss after a long stable visit | W@137913 nominal 5 s save, with no hard bound | B:43–49 quiet site may lose most of a minute on a process restart | Inferior nominal unsaved tail |
| Crash consistency and concurrency | W@129296,131626,137913 distinct full-list saves | R:300–347 aggregate, revision and cursor in one transaction with abort guards | Superior |
| Storage corruption and migrations | W@124497,125470,129296 deserializers assign fields, no equivalent authenticated validation found | R:108–175,195–251 validates state, key, versions and conservation before use | Superior |
| Error during initial storage access | W@129296 async Promise executor can leave caller pending on rejection | R:180–194 caches a potentially rejected open, C:242–248 caches initialization. Different retry problems | Cannot determine field recovery |
| Trusted reporting date and timezone changes | W@124071 derives date from current local clock per increment | C:813, K:57–108 zone fixed on consent, split by civil time | Superior for reproducibility |
| Midnight, DST and mixed definitions | W@125470,131626 intervals and day counts can diverge | K:89–108,121–128,233–261 and period.ts:17–34 conserve elapsed time and gate comparisons | Superior |
| Clock moves backward | W@124071,137452 can resume older date without repricing elapsed gap | C:427–428,987–988 freezes against watermark, protects against replay but can block reads | Superior for integrity |
| Clock jumps far forward | W@139381 removes old intervals, no equivalent rolling day purge found | R:284–297, K:111–119 can expire good dates from a bad clock before correction | Inferior for recoverability |
| Rounding and aggregate totals | W@134855 rounds badge minutes and tenths, underlying seconds are integers | [print.ts:4–9](tracker/src/print.ts#L4), badge.ts:13–28 floor only after aggregation | Superior for avoiding premature display rounding |
| Live display versus stored total | W@137452–137913 in-memory badge may lead stored list | badge.ts:23–96 rechecks a read-only estimate. A later rejected tail can reduce displayed time | Equivalent possibility of divergence |
| Quiet sampling and writes | W@136199 two periodic jobs even when inactive while resident | B:43–49 lower steady checkpoint count, other sources of work detailed below | Superior nominal cadence |
| Write rate during tab storms | W@137913 batches the main list independently of transitions | C:540, R:300–347 reseal on each enabled event including stale work | Inferior |
| Large histories | W@130488,137913 caches and rewrites growing lists | R:253–298 selects dates by references, validates selected days. Control size grows with retention | Superior asymptotic working set for ordinary checkpoints |
| CPU time, battery, RSS, wake count and storage endurance | No runtime measurements | In-memory operation counts only | Cannot determine |

## 4. Mechanisms the reference handles better

**Short feedback loop.** A resident poll can recover from a missing activation, discover an idle video becoming audible, or sample a new foreground tab without waiting for another event. It also caps the influence of a single spurious observation to one increment in the ordinary loop. A matching pair of InternetReceipt observations can instead credit a full gap. The valuable property is a timely second observation when evidence changes. P1-C and P1-D target that property.

**Less coupling to navigation volume.** In the main sampled path, background loading does not create extra polls, invalidate an in-progress read or force a seconds-list flush. The same-site cache avoids some repeated list searches. Cached settings reduce reads. Entry transitions still cause interval writes and the cache still needs saving. P1-A and P2-A preserve the useful separation.

**Shorter nominal crash tail.** At a quiet site, a process exit 55 s after a checkpoint may cost InternetReceipt almost 55 s. With timely 5 s saves the reference would ordinarily have persisted most of it. This is a thought experiment, not a durability bound. Async overlap, process death and failed saves can make either outcome worse. P3-A treats this as a measured trade-off.

### Limits on those advantages

- **Overlap.** W@136199 schedules asynchronous functions without a visible in-flight guard. Two cold `Kt` calls can both pass the null check before either finishes loading (W@130999). Two interval list mutations can read the same predecessor (W@131626). Possible outcomes include stale saves or a missed transition. The order in a particular browser run is unknown.
- **Notice timing.** The notice check precedes the increment, uses equality or modulo, then awaits a clear and roughly 3 s delay before creation (W@135300–137452). A second callback can see the same threshold. A pending callback can increment after a tab change or midnight. This alone does not prove a duplicated second. It can shift day attribution, repeat effects or lose increments on failure.
- **Exclusion edge.** W@136258 short-circuits an excluded key when the ordinary badge path is enabled without calling the interval closer. A→excluded→A can keep one open span while skipping counter seconds. With Pomodoro enabled, the exclusion branch is gated off. Creation still checks the list, but a previously cached record can reach the credit path. Test that conditional case before claiming behavior for actual users.
- **Clear/restore edge.** `src/dashboard.js`@11023 clears interval storage separately. W@143128 clears the list or saves restored data and starts reinitialization. There is no visible shared transaction with the volatile active-record cache. A same-key fast path may retain a detached object. This is an inference about ordering, not a verified resurrection of history.

## 5. Mechanisms InternetReceipt handles better

| Preserve | Failure it prevents |
|---|---|
| **Prior-owner billing** with completion-time re-anchoring (K:154–228) | A newly selected tab cannot inherit the whole interval just because it is active when the query finishes. An alert or alarm delay does not create a fixed extra minute. |
| **One accepted stream** for site, buckets, budget, visit, audio and Focus (K:204–210, policy.ts:69–89, focus.ts:380–398) | Display ticks, a Mindful allowance or a running countdown cannot be added as independent activity. A late crossing only contributes the overlap before the Focus deadline. |
| **Two independent stop conditions** and transactional checks (C:393–418,615–638,790–830, R:324–347) | A late callback cannot ordinarily restart a paused profile. A reader with an old revision cannot overwrite a deletion. Missing permit plus readable on-state recovers to paused. |
| **Short, bounded identity** (B:33–39, K:162–182) | Browser ID reuse after restart normally cannot connect two sessions. Same-session worker recycling need not discard a valid short interval. Duplicate lifecycle delivery within the recent set cannot count twice. |
| **Local validation and isolation** (R:143–175,207–249, [summary.ts](tracker/src/summary.ts), [recovery.ts](tracker/src/recovery.ts)) | Invalid totals, unknown schema and unreadable sealed records do not silently become empty history. Separate recovery estimates cannot contaminate accepted totals. Local sealing is not protection from a compromised running browser with access to the same origin. |
| **Time-aware comparison gates** (K:233–262, [period.ts:17–34](tracker/src/period.ts#L17)) | Incomplete prior quarters, a changed measurement version or a DST day cannot silently become a like-for-like daily delta. Completeness is still a model of observation coverage, not a guarantee of continuous input. |


## 6. Confirmed bugs and accounting weaknesses

All times below are relative to a fresh stable anchor unless a date is specified. A and B are synthetic eligible sites. “Confirmed” here identifies a reachable code result with the supplied inputs. Browser delivery order, frequency and user impact in the field are separate questions.

### D1 · Paused timer completion inspects the foreground site · P0-A

**Observed privacy defect.** Pause tracking, run a one-minute timer-only Focus, allow automatic completion popup, supply an available popup API and no existing popup. The real bundled reminder and browser adapters issued idle → windows → active tab → windows → active tab → idle → popup. The permit remained false. No website duration was saved. Both tab reads processed the committed URL. This violates [the pause boundary](PRIVACY.md#consent-and-revocation) and [timer-only behavior](PRIORITY-2.md#focus-sessions) even with zero stored time.

C:184–189 claims a completion without a tracking requirement. C:442,453–465,472–478 and 298–310 can then call [reminder.ts:60–68](tracker/src/reminder.ts#L60). E:13 supplies B:90–101. Existing [timer tests](tracker/tests/focus.test.ts#L266) and [fake popup](tracker/tests/focus.test.ts#L441) separate the two halves. The latter counts calls without executing the browser sampler. Availability varies by browser. [Chrome's popup API](https://developer.chrome.com/docs/extensions/reference/api/action#method-openPopup) was restricted to policy installations before general availability in Chrome 127.

### D2 · A pending Focus prompt can stop ordinary tracking · P0-B

**Observed integrity/availability defect.** Start a 60 s Focus blocking A. Verify A at 10 s and activate the bound helper at 11 s. Keep that helper selected, with a valid document binding and a no-site sample at 60 s. The stored state contains a pending Focus action. [focus.ts:180–202,210–230](tracker/src/focus.ts#L180) finalizes the session. C:523–535 skips arbitration for a no-site sample with a pending binding. R:128–130 correctly refuses the now impossible binding without a session.

The commit threw `Invalid control`. The permit went false and revision stayed at 7. The next refresh wrote revision 8 as paused, with a completed slip and the prior 11,000 ms intact. This is **loss of future tracking until resume**, not proof of corruption of previous records. The injected guard supplied only helper identity and document plumbing. Actual tab activation and delivery timing still need headed confirmation. Other exits invalidating a binding deserve the same invariant test.

### D3 · A settings fence can erase a known break · P0-C

**Observed accounting defect.** A is verified at 0 and 10 s. Queue lock at 55 s, change badge visibility, queue active at 56 s, then drain the queue with A active. Result **56,000 ms, one visit**, including the locked second. Blur → preferences → refocus and A→B → badge setting → A produced the same total. Removing the preference command from the overlapping A→B→A trace gave only 10,000 ms, conservatively dropping the uncertain tail.

C:617–625 advances the fence immediately. C:483 can discard the queued boundary. The lock prepass at C:268–278 clears choices without stopping the time cursor. Badge and cosmetic preference paths C:919–930 preserve that cursor. C:970–973 samples A again and accepts the whole gap. A queued anonymous creation was also lost across a cosmetic preference command. This requires backlog or tightly overlapping events. It is distinct from ordinary pause, whose deliberate discard worked.

### D4 · An unrelated update can justify the wrong interval · P1-B

**Observed conditional misattribution.** A verified through 10 s, actual switch to B at 20 s with its activation missing, status completion for A at 55 s, stable B sample, next sample at 65 s. The injected event stream produced **A 55 s, B 10 s**. Relative to the stipulated timeline A gained 35 s and B lost 35 s. Even 65 s of correct total time can be incorrectly allocated to budgets, visits and receipt rows.

E:36–38 merges status, URL, discard and sound into the same hint. K:146–160 accepts any update for the previous tab as an explanation, and accepts focus or idle hints globally. The same test can excuse changed input or sound without a corresponding event. A pure refresh discovering B would have discarded the gap. Missing activation is an explicit assumption. This is a logic counterexample, not a claim that Chrome routinely loses events.

### D5 · Foreground time depends on unrelated activity · P1-A

**Observed avoidable loss.** A at 0 and 10 s. Submit two tab-55 updates at 55 s without awaiting the first. Keep A stable and verify at 65 s. Stored **20 s and two visits** instead of 65 s and one. An overlapping activation to B plus its update similarly gave A 10 s and B 10 s. In the switch case the exact old boundary may genuinely be uncertain.

Every non-refresh hint increments the same sequence (C:249–251). A queued newer signal makes the first read uncertain (C:498–510), which clears the cursor (K:222–225). The second read can only anchor afresh. Even without races, 60 sequential one-second background signals with 80 ms injected read latency after the first 10 s produced **65,280 ms at 70 s**. The 59 intervening waits cost 4,720 ms. The final sample completed another 80 ms later. Ordinary read latency is excluded by design. Its multiplication by irrelevant events is avoidable.

### D6 · Timing coverage can overstate evidence · P1-E

**Observed.** At UTC midnight, inject 450 stable signals 2 s apart, each completing 1.5 s later. No read exceeds the 2 s threshold. The first quarter got **226,500 ms** (2,000 + 449 × 500) out of 900,000, yet `coverage[0]` was true and `partial` false. This is an intentionally extreme stress input, not a measured Chrome latency. K:193–202 carries a start instant through all individually successful reads. It does not accumulate unobserved latency. K:255–261 will admit that bucket against a matching prior day.

A second observed path starts at 09:00. A regular tab creation as the first signal 10 s later produces one open, 10,000 ms and `partial=false`. An ordinary refresh at the same instant produces `partial=true`. K:162–170 creates the day before K:198–200 checks whether it already existed. [period.ts:46–52](tracker/src/period.ts#L46) trusts this flag for today. In the other direction, a read straddling a quarter end can leave the bit false because no credited slice reached that exact boundary. Do not solve any of these by inventing activity.

### D7 · Recovery has asymmetric failure modes · P1-C and P2-B

- **Observed.** Three consecutive thrown sample errors, including an injected unstable-observation error, closed the permit. The next refresh recovered to paused. Six consecutive structured `checking` results kept the permit enabled with no cursor. B:99 throws on inconsistent snapshots. C:494,611–612 counts an exception as failure and a structured ambiguity as a successful response. C:117–143,575–577 makes one source of fresh sampling depend on the badge. A read has a separate retry. With no badge recovery, one 2.1 s read at 55 s, then good signals at 115 and 175 s, yielded 70 s total including the initial 10 s.
- **Observed with unusual ordering.** After 10 s on A, rotate the session nonce, invoke maintenance at 55 s and refresh at 60 s with matching IDs. Result **60 s**. C:292–300 updates the nonce without resetting the cursor, bypassing K:176–181 on the next refresh. Ordinary maintenance is planned only when stopped. A stale maintenance delivery while enabled is a precondition whose real reachability is unknown. Normal nonce change at 20 s, followed by 30 s, correctly yielded 20 s total.
- **Observed.** A verified new-session open overtaken by a tab update yielded zero opens, even with the regular-window check returning true. C:506–510 tests the old nonce before K:176–183 rotates it. Retrying with a plain refresh after a revision or quota error also loses the original lifecycle payload (C:405–418). Never replay an event from an unverified old session to fix this.

### D8 · Forward clock error can destroy retained activity · P1-F

**Observed, documented retention trade-off.** Record 10 s, advance the synthetic clock by 91 days with default 90-day detail and archive off, let a refresh commit, restore the clock to the original day. The day reference and detail disappeared and the read returned `clock`. R:284–297 and K:111–119 apply civil retention before continuity checks. The 90 s duration safeguard does not protect erasure. C:427–430,987–988 then correctly refuse to project the future state backwards. This is expected expiry after a genuine long absence. There is no offline proof of which clock is right. Indefinite retention to hedge a clock error would itself violate the privacy contract.

## 7. Missing edge-case handling

| Condition | What can go wrong and how certain it is | Disposition |
|---|---|---|
| Idle media starts after the device is idle | **Observed.** Active through 15 s, idle silent then sound at 16 s, confirmations at 76 and 136 s. Total 75 s, audio 60 s. The 5 s rule could first qualify at 21 s. Up to 55 s after that went unobserved in this trace. K:214–216 checks on arrival only | P1-D |
| Missing or invalid API values | **Injected out-of-contract input.** Repeated unknown idle string after confirmed sound gave 10 s of audio. K:215–216 treats non-active as potential audio unless locked. B:80 rejects minimized but accepts omitted state, B:86 trusts the query's window filter. No evidence that Chrome normally returns this string | P1-C |
| No contrary event during a short sleep, missed blur, lock or silent break | **Inference.** Matching endpoints can credit an entire gap up to 90 s. A jump forward by 40 s can likewise inflate credit. Missing mute/unmute can preserve sound history. No content-free browser signal reconstructs the true interval | P1-B, P1-F and manual T9 |
| Close after worker recycling | **Source.** B:25–26,52–77 keeps ordinary self-opened tab IDs and recently regular windows in worker memory. An options tab closed after recycling can look user-created. Window removal before classification can lose ordinary closes. Helper IDs have independent sealed handling (C:268–278,489) | P2-B |
| Thousands of events, old duplicates | **Observed and source.** Repeating an open after more than 180 s counted again. K:165–170 caps recent IDs at 4,096 and marks overflow partial. This is bounded deduplication, not a lifetime guarantee | P2-B, keep bounds |
| Alarm present but wrong period | **Source.** B:43–48 checks existence only. A stale longer cadence could reject every gap. No evidence the current installer creates that state | P2-C |
| Quota, delayed opening and a dead worker | **Source.** C:405–418 retries a recognized quota exception with a fresh anchor. Generic request errors at R:160–165 may hide the underlying cause. R:180–194 and C:242–248 retain rejected promises. Real browser error shapes and recovery require injection | P2-C |
| Alarm/worker timer and Focus badge timer all fire | **Inference.** C:69–79,201–229, badge.ts:127–140 and E:22–27 can request overlapping refreshes. Queueing prevents simultaneous JS settlement, yet redundant reads and alarm repair remain possible | P2-A, T12 |

## 8. Performance and reliability opportunities

### What was counted

**Reference, nominal scheduling only.** One uninterrupted resident hour with timely callbacks schedules roughly **3,600** tracking callbacks and **720** whole-list save attempts, plus ~3,600 timer callbacks if Pomodoro runs. These are not measured wake-ups. Each tracking callback normally fetches a populated window. Eligible polls additionally query idle, check settings, search day rows and may update the action icon, colors and text even when the displayed minute is unchanged (W@131220–131626,136199–137968). A domain switch can add two full interval-list read/write cycles. There is no sample-time read of all day records from disk on the ordinary hot path. A first load reconstructs the in-memory list. W@124497–125469 scans a site's days for today's row. W@130488 searches keys linearly on cache misses. No automatic pruning of the main day array was found in the worker. Only the separate interval cleanup is evident.

**InternetReceipt, nominal scheduling only.** About **60** periodic checkpoints per enabled quiet hour if timely. Add worker initialization, events, UI commands, interventions, deadlines, maintenance, display retries and optional reminder work. On a cold alarm wake the startup refresh and alarm can both queue. A normal positive sample typically makes six browser reads (two each of idle, windows and active tab) plus storage, permission-state and scheduling work. When enabled, a site badge can recheck every second below a minute of cumulative time, then at minute, six-minute or hour boundaries. It samples again before painting and caches duplicate views (badge.ts:13–96). It can affect worker residency even though it does not directly commit activity. A worker timeout is not a guaranteed wake mechanism. With tracking off, registered listeners still receive events and may read control or reconcile alarms. R:203–205 can generate a fresh key on each empty read. There is no evidence of zero CPU cost while off.

**Observed InternetReceipt operation counts.** Node 24.19.0, installed `fake-indexeddb` 6.2.9 and Web Crypto. Synthetic UTC fixture, no recovery attachment, Focus, helper, reminder or badge adapters. A stable day held 10,000 ms per generated site. A background tab status signal arrived each simulated second. Counted object-store requests and sealed payload sizes at the adapter boundary. No network, files or real browser storage involved.

| Detail days × sites per day | Summary refs | One steady signal, sealed bytes put | 50 same-time queued updates, sealed bytes put | Decryptions for one current-week read including reconciliation |
|---|---:|---:|---:|---:|
| 1 × 1 | 0 | 1,984 | 89,397 | 4 |
| 1 × 250 | 0 | 11,838 | 582,097 | 4 |
| 365 × 250 | 399 | 51,521 | 2,566,247 | 16 |

- A normal signal in each fixture issued **7 gets, 1 count, 3 puts, 2 decryptions and 2 encryptions**. The three puts are control, day and metadata. Each 50-update burst issued **350 gets, 50 counts, 150 puts, 100 decryptions and 100 encryptions**, plus 50 sampler calls. Most intermediate cursor states were empty. Bytes above include ciphertext and IV, exclude key names, metadata, indexes, journal and filesystem effects. They do not measure physical disk writes.
- The large case had 364 previous detailed dates and 35 older summaries, plus today. It is one short of the 400-summary ceiling. The ordinary checkpoint did not decrypt 365 days. The control record still contains both reference maps. This explains why fixed operation counts can still mean more bytes and parsing at long retention. R:237–241,320–337 also decrypts, validates and reseals any existing recovery attachment even on unrelated writes. C:999 requests current and previous periods and recap dates. R:288–292 may load many missing archive days during catch-up.
- Memory risks differ. The reference retains the whole reconstructed list, active URL and settings while alive. InternetReceipt retains a pending Promise chain during bursts and repeatedly allocates decrypted day, control, JSON, buffers and validated keys. B:25–26 tracks per-worker IDs. R:145–152 revalidates site keys and totals. Neither source alone establishes heap peaks, battery cost, timer throttling, actual wake frequency or sustained throughput. See T11 for how to measure them.


## 9. Privacy and permission trade-offs

| Boundary | Reference 2.5.0 | InternetReceipt 0.6.0 |
|---|---|---|
| Declared access | `manifest.json` requires tabs, activeTab, storage, idle, unlimitedStorage, alarms, notifications and offscreen. All-URL resource visibility applies to sound assets. It is not a host grant | Five required permissions — tabs, idle, storage, alarms, favicon. Optional notifications for Gentle only. No content scripts or host grants in either supplied manifest |
| Browsing exposure | Populated last-focused window includes information about other tabs. W@131626–132900 keeps an active URL in memory. The ordinary web key is generally host-like. A visible file URL can be a full path | B:74–100 queries unpopulated windows and the selected tab, transiently groups the committed URL. Minimized and incognito checks plus `incognito: not_allowed`. D1 is a real exception to the intended pause guarantee |
| Granularity | `mail.example.com` and `shop.example.com` can remain separate. Splitting on colons can misclassify IPv6 or credentials if present. The `www.` substring rule can merge unrelated prefixes | site.ts:5–24 groups both as `example.com`. Private suffix rules are off, so separate tenants under `github.io` merge. A single exclusion covers the group. This is a disclosed accuracy trade-off |
| Stored information | W@124497,129296,137199 writes structured records with URL key and favicon to local storage, with no application-level sealing visible. W@133360–134855 builds a block-page query containing the source URL and favicon. This is not evidence of transmission to a server | R:166–175 seals local records with platform AES-GCM and record-specific associated data. Key remains in the origin. B:28–41 limits storage access. No raw navigation queue. Recovery follows separate retention and deletion paths |
| Icons and network | `dark.js`@2255–2523 binds a non-fallback favicon value to an image source. A network-capable URL is possible. No claim of a request, tracking or telemetry follows from that alone | [site-icon.tsx:6–40](tracker/src/site-icon.tsx#L6) uses the extension favicon endpoint and synthetic group roots, with a local fallback. Generated CSP blocks connections and restricts images. Browser-side DNS and cold-cache behavior still require measurement |
| Incognito and consent | No manifest prohibition found. [Default spanning mode](https://developer.chrome.com/docs/extensions/reference/manifest/incognito) matters only if the person enables private access. Worker starts its loop on load. No consent gate found in the sampled path | Default off, explicit start and separate permit. Never infer private activity from focus gaps or use private tabs to maintain continuity |

The reference's faster resampling comes from its scheduling choice. Its extra permissions do not establish a need for any extra permission to improve timing. Nor does the supplied code establish that it can observe reading, screen visibility, media position or human attention. All fixes below preserve offline operation, grouped keys, sealed records, one accounting writer and opt-in controls. No website content, raw event logs, new disclosure surface or telemetry is needed.

## 10. Prioritized improvement roadmap

**Order.** Reproduce and fix P0s first. Then tighten evidence and recovery before optimizing writes. Run the same traces after each change and with all optional features disabled. **Permissions for every retained item are unchanged, with no additional grant.** Effort is relative. Small is one localized path, medium crosses components, large changes ordering or persisted state. D numbers refer to the evidence above. T numbers identify the automated and manual scenarios in sections 11–12. All acceptance targets are proposed unless already in the project contract.

### P0 · Critical accounting, integrity and consent defects

| Item, current behavior and comparison | Independent implementation, effort and regression risk | Acceptance, status and tests |
|---|---|---|
| **P0-A · Stop foreground inspection while paused.** D1, E:13, C:184–189,298–310,442–477. Reference W@136258 polls without an equivalent stop guarantee. InternetReceipt violates its own pause contract | Require both on-state and live permit before claiming a browsing-dependent popup, again before sampling and before showing it. Pass cancellation through asynchronous adapter steps. While paused keep elapsed timer, completion indicator and manual viewing. Never retry that completion on resume. **Medium.** Risk of suppressing an eligible reminder or changing popup expectations | **Implemented (19 Dec 2026).** Zero active-tab, URL or foreground sampler calls from a paused completion; no retry on resume or permit loss mid-step. **Automated T1** in [p0.test.ts](tracker/tests/p0.test.ts) & [focus.test.ts](tracker/tests/focus.test.ts), verified on bundle. **Manual T1** pending |
| **P0-B · Retire invalid Focus bindings atomically.** D2, C:523–540, R:128–130. The reference's independent Pomodoro loop W@140833 has no corresponding sealed binding. Current failure halts later measurement | Centralize session transition cleanup (`retireFocusBinding`) before validation for finish, deadline, pause, expiry and recovery. Invalidate only a stale Focus binding in the same transaction. Notify the helper after commit. Leave the source tab alone, preserve the validator and arbitrate other rules only on a fresh eligible sample. **Medium.** Risk of double completion or lost competing prompt | **Implemented (19 Dec 2026).** Exactly one completion, stale Focus binding cleared atomically, permit stays on, time clips at deadline, next eligible minute records normally. **Automated T2** in [p0.test.ts](tracker/tests/p0.test.ts), verified on bundle. **Manual T2** pending |
| **P0-C · Make hard stops survive command fences.** D3, C:249–282,483,617–625,919–973. W@136258 can miss short changes but has no comparable queue invalidation. InternetReceipt can bill across a known lock or switch | Separate non-accounting preference invalidation from stop/deletion generations. Latch an observed break synchronously in queue metadata, invalidate any older continuity before refreshing and never transfer elapsed time past it. If the boundary cannot be settled, discard the tail and re-anchor. Retain immediate permit closure on Pause/Reset. **Large.** Risk of stale credit, reordered choices and losing independent counts | **Implemented (19 Dec 2026).** No credit after lock/blur or across an observed switch; queued anonymous opens survive cosmetic preference commands; Pause and Delete still win. **Automated T3** in [p0.test.ts](tracker/tests/p0.test.ts), verified on bundle. **Manual T3** pending |

### P1 · Meaningful accuracy and reliability improvements

| Item, current behavior and comparison | Independent implementation, effort and regression risk | Acceptance, status and tests |
|---|---|---|
| **P1-A · Separate irrelevant updates from foreground transitions.** D5, E:35–47, C:249–265,498–510. W@136199 does not scale sampling with background events. Current losses also split visits and stretches | Keep a volatile verified tab/window identity tied to the current session and fence. Combine redundant plain refreshes and skip proven unrelated background `tab` status updates before expensive work. Preserve boundary times and drain lifecycle IDs without collapsing real switches. **Large.** Risk of ignoring a navigation, mute or removal during an in-flight sample | **Implemented (19 Dec 2026).** D5 stable background pair gives 65 s, 1 visit; 60 sequential lagged background updates give 70 s; overlapping `activate`+`tab` gives A 55 s, B 10 s; 50-burst `tab(99)` takes 0 extra samples when verified. **Automated T4/T11** in [p1.test.ts](tracker/tests/p1.test.ts), verified on bundle. **Manual T4** pending |
| **P1-B · Match evidence to the change.** D4, K:146–160. The reference W@136824 increments only for its sampled owner. An unrelated status can justify a long prior tail here | Carry small `nav`/`sound` change flags and existing IDs only. Require tab selection evidence for a tab change, same-tab navigation evidence for a key change, sound evidence for sound loss, and device/window evidence for idle or blur. Accept a known old-site end only where justified. Never use hint payload as the new owner. **Medium.** Risk of extra conservative loss when Chrome bundles changes | **Implemented (19 Dec 2026).** D4 gives 10 s A, 10 s B; status-only updates never justify tab/key switches or idle sound loss. **Automated T5** in [p1.test.ts](tracker/tests/p1.test.ts) & [core.test.ts](tracker/tests/core.test.ts). **Manual T5** pending |
| **P1-C · Recover uncertainty independently of presentation.** D7 and §7, B:74–100, C:494–510,575–577,611–612. W@136199 retries naturally while resident. Current behavior can pause a healthy busy session or leave it inert | Distinguish `UnstableObservation`, no candidate, unsupported response, access failure and storage failure. Validate explicit idle values, window states and `tab.windowId`. Use a single bounded, cancellable settle retry (200 ms) independent of badge visibility. Keep fail-closed handling for persistent access errors. **Medium.** Risk of retry loops or hiding real permission errors | **Implemented (19 Dec 2026).** Zero time on unknown idle, no unknown-to-audio conversion, 1 bounded settle retry per episode even with badge off, transient unstable snapshots do not latch off. **Automated T6** in [p1.test.ts](tracker/tests/p1.test.ts). **Manual T6** pending |
| **P1-D · Confirm idle sound promptly.** §7, K:214–216. W@136878 polls promptly but qualifies on a single audible flag. Current 5 s minimum may become a 60 s wait | When already idle with a new unmuted sound candidate, schedule one in-worker recheck at `soundSince + 5000`. Cancel on any contrary signal, date/epoch change, tab update, setting, pause or lock. Use the normal serialized sample. If the worker disappears rely on the next real signal. **Small–medium.** Risk of needless wakes and false qualification on a chirp | **Implemented (19 Dec 2026).** Sound from 16 s confirms at 21 s and ends at 136 s yielding 115 s audio; mute before 5 s cancels with 0 audio and no backfill. **Automated T7** in [p1.test.ts](tracker/tests/p1.test.ts). **Manual T7** pending |
| **P1-E · Account for measurement gaps in comparison eligibility.** D6, K:121–138,162–202. W@138000–139330 compares local-day sums without corresponding coverage checks. Today's flag and comparisons can mislead | Initialize partial/coverage state even when `count()` creates the day before `observe()`. Track unobserved `[o.at, o.end)` sampling latency per quarter against `QUARTER_GAP_TOLERANCE = 15_000` ms, flag `partial` and disqualify excessive-latency quarters, allow low-latency quarter-straddling reads to close coverage without inventing time, and gate comparisons on `Day.semantics = 2`. **Large.** Risk of over-suppressing comparisons, migration mistakes or changing earned character logic | **Implemented (19 Dec 2026).** Both D6 cases report incomplete evidence (`coverage[0]=false`, `partial=true`); straddling low-latency reads close quarters; pre-P1-E legacy days (`semantics=1`) do not mix with `semantics=2`; sums and personality thresholds unchanged. **Automated T8** in [p1.test.ts](tracker/tests/p1.test.ts), verified on bundle. **Manual T8** pending |
| **P1-F · Detect suspicious time changes before destructive maintenance.** D8, C:427–430, R:284–297. W@124071,139381 lacks equivalent wholesale day expiry. A transient future date can erase retained records | Compare wall and monotonic elapsed time in live worker memory. On a >1 hour discrepancy re-read the clock before running `repo.maintain`; if the re-read disagrees, abandon the tentative purge and break continuity. Confirmed dates still break continuity and honor retention. **Medium.** Risk of confusing sleep with clock edits or delaying legitimate erasure | **Implemented (19 Dec 2026).** One-read +91-day clock spike abandons purge and preserves day/watermark; confirmed retention, deletion, reset, and rollback freeze intact. **Automated T9** in [p1.test.ts](tracker/tests/p1.test.ts). **Manual T9** pending. Clock behavior superseded by [§14](#14--final-engineering-hardening-pass-19-december-2026). |

### P2 · Performance and resilience

| Item, current behavior and comparison | Independent implementation, effort and regression risk | Acceptance, status and tests |
|---|---|---|
| **P2-A · Reduce write amplification without weakening checkpoints.** §8, C:540, R:237–241,300–347. W@137913 batches totals but rewrites history. Unchanged days and recovery data cost work here | Skip reading `recovery` on same-day timing paths (`recoveryCheckedDate`) while keeping `report`, `delete`, `retention` and daily rollover checks intact; skip re-sealing/putting unchanged `recovery` and unchanged loaded `Day` records in `commit`; omit `store.count()` when `meta`/`key`/`control` exist; defer key generation on read-only empty `off` reads. Combine redundant startup/plain refreshes. **Large.** Risk of stale attachment, lost deletion or skipped day mutation | **Implemented (19 Dec 2026).** Zero recovery reads/decrypts/encrypts/puts on steady timing ticks; unchanged days skipped on control commits; `0` gets/puts/crypto on proven-unrelated `tab(99)` bursts; 50 plain `refresh` calls coalesce to 1 commit. **Automated T11** in [p2.test.ts](tracker/tests/p2.test.ts) & benchmark below. **Manual T11** pending |
| **P2-B · Centralize session reset and anonymous counts.** D7 and §7, B:25–26,52–77, C:292–300,405–418,487–510. W@137080 tracks domain entries only. A stale nonce path can bridge restart or drop an open | Centralize `resetSession()` across `observe`, `maintenance`, `!enabled` and `enabled` reconciliation. Persist minimal session-scoped `selfTabs` and `regularWindows` integer IDs in `chrome.storage.session` (cleared on `reset`). Preserve verified current-session `life` payloads across `raced`, `StaleRevision` and `QuotaExceededError` retries while rejecting old-session signals. **Medium.** Risk of counting helpers, persisting excess IDs or resurrecting deleted events | **Implemented (19 Dec 2026).** Maintenance cannot bridge old cursor to a new nonce; overtaken new-session open and `StaleRevision` open survive; self-tab/removed-window closes survive worker recycling. **Automated T10** in [p2.test.ts](tracker/tests/p2.test.ts). **Manual T10** pending |
| **P2-C · Repair scheduling and transient initialization failures.** §7, B:43–48, R:160–194, C:242–248. W@136199 has no tracking-alarm recovery. A rejected initialization or obsolete cadence can prolong outage | Check named alarm `periodInMinutes` as well as existence, clearing and recreating only on mismatch. Clear failed `Repository.db()` and `Coordinator.trusted()` promises so explicit retry can reopen; recover `blocked` on readable `!permit && status !== 'on'`; preserve sanitized `DOMException` names on IDB request/transaction errors; keep invalid sealed data closed. **Medium.** Risk of alarm churn, retry storms or accidental data loss | **Implemented (19 Dec 2026).** Wrong-period alarm repaired once; transient open/init errors recover on explicit retry; `QuotaExceededError` preserved without leaking raw messages; persistent faults stay closed. **Automated T12** in [p2.test.ts](tracker/tests/p2.test.ts). **Manual T12** pending |

### P3 · Optional refinement

**P3-A · Evaluate checkpoint frequency only after profiling.** **Deferred — NOT implemented (per owner instruction).** B:43–48, K:154–160 leave a longer nominal browser-crash tail than W@137913. Keep the current 60 s production checkpoint and 90 s max gap pending separate approval and real-browser battery/write profiling.

### Rejected

| Alternative and evidence | Decision, cost and risk | Guard and verification |
|---|---|---|
| Copy the one-second loop, whole-list flush or offscreen keepalive. W@136199,137913,140616 vs B:43–49 and R:300–347 | Reject. The loop itself needs no new permission, offscreen and unlimited storage would expand access. Medium effort, lifecycle fragility, power, privacy and crash consistency costs. Keep P1-A/C and P2-A instead | No permanent sampling loop or offscreen document. Automated manifest and scheduler checks, manual T11/T12 |
| Read page activity, player metadata, exact routes, file paths or remote favicons. W@10352,137199, `dark.js`@2523 vs B:82–100, site.ts and site-icon.ts. No reference content script found | Reject. Capturing more data would change consent and identity semantics. Page instrumentation generally needs host access and/or scripting. Raw URLs and remote image loads can also expand exposure without a new permission. High privacy risk. Keep grouped keys and P1-D | Automated synthetic path, tenant, exclusion, message and asset checks. Manual T7/T13 with cold cache and offline network attribution |
| Backfill uncertain time, credit muted/background media on sound alone, or extend the maximum gap to cover more sleep. W@136878 accepts audible idle foreground only. K:154–160,214–216 is stricter | Reject. No new permission, low coding cost, high risk of unattended inflation and budget errors. Preserve the cutoff, explicit mute guard and prior-owner rule | Automated T5/T7/T9 negative cases, manual sleep and background-video trials. No added credit beyond verified evidence |


## 11. Reproducible test scenarios

### Executable counterexamples for this build

Run the following from the repository root with the installed tracker dependencies. This exact recipe was exercised during review. It checks the full worker fingerprint, exposes the **InternetReceipt** classes in memory before the extension bootstrap, then uses fresh random in-memory databases. It does not register listeners, load the reference, start a browser, change the computer clock or edit files. The class names are specific to this bundle. For future builds, move the same inputs to [coordinator tests](tracker/tests/coordinator.test.ts), [browser tests](tracker/tests/browser.test.ts) and [Focus tests](tracker/tests/focus.test.ts) through their source imports. Do not bypass the fingerprint guard on unreviewed files.

The printed array is permit, status, revision, pending action, A milliseconds, visits and first-quarter coverage. T1 uses the actual reminder and browser sampling adapters over fake Chrome responses. T2 supplies a synthetic helper. Other tests isolate the coordinator and repository with no toolbar recovery callbacks. Times in this recipe are milliseconds.

```sh
cd tracker && TZ=UTC node - <<'NODE'
require('fake-indexeddb/auto')
const src = require('fs').readFileSync('.output/chrome-mv3/background.js','utf8')
const hash = require('crypto').createHash('sha256').update(src).digest('hex')
if (hash !== '0a60dbb9ccbc57e75c644d48102a2e18713d3d8db540f56b101784fa62d94666')
  throw Error('Different build. Locate matching classes or port traces to source tests.')
const end = src.indexOf('try{(nf=ef.main()')
if (end < 0) throw Error('Missing bootstrap')
const [Coordinator,Repo,Browser,Reminder] = new Function(
  src.slice(0,end) + 'return [dd,td,tl,uc]})();return background'
)()
const base = Date.UTC(2026,11,19,9)
const refresh = {kind:'refresh'}
const tab = id => ({kind:'tab',tab:id})
const focus = {kind:'focusStart',focusMinutes:1,breakMinutes:0,policy:'timer',list:[]}
const a = {idle:'active',candidate:{site:'example.com',tab:1,window:1,sound:false}}
const helper = {idle:'active',candidate:null,reason:'no-site'}
async function setup(at=base) {
  const repo = new Repo(crypto.randomUUID())
  const p = {
    time:at, id:crypto.randomUUID(), enabled:false, next:a, lag:0,
    now(){return this.time}, async nonce(){return this.id},
    async latch(v){this.enabled=v}, async permit(){return this.enabled},
    async alarms(){}, threshold(){}, invalidate(){},
    async sample(){this.time+=this.lag; return this.next}
  }
  const c = new Coordinator(repo,p,async()=>true)
  const start = await c.command({kind:'start',idle:180,audio:true,exclusions:[]})
  if (!start.ok) throw Error('Setup failed')
  async function go(ms,h=refresh,s=a) {
    p.time=at+ms
    p.next=s
    await c.event(h)
  }
  async function result() {
    const snap=await repo.read(), state=snap.state
    const days=await repo.days(snap,Object.keys(state.refs))
    const d=Object.values(days)[0]
    return [p.enabled,state.status,snap.revision,state.features.pending?.action,
      d?.sites['example.com']?.ms,d?.sites['example.com']?.visits,d?.coverage[0]]
  }
  return {c,p,go,result,repo}
}
async function run(){
  {
    const {c,go,result}=await setup()
    await c.command({kind:'pause'})
    const calls=[]
    global.chrome={
      runtime:{ContextType:{POPUP:'POPUP'},async getContexts(){return []}},
      action:{async setTitle(){},async setIcon(){},async openPopup(){calls.push('popup')}},
      idle:{async queryState(){calls.push('idle');return 'active'}},
      windows:{async getAll(){
        calls.push('windows')
        return [{id:1,focused:true,incognito:false,type:'normal',state:'normal'}]
      }},
      tabs:{async query(){
        calls.push('tab')
        return [{id:1,windowId:1,incognito:false,active:true,discarded:false,url:'https://example.com/'}]
      }}
    }
    const b=new Browser()
    c.reminder=new Reminder(idle=>b.sample(idle))
    await c.command(focus)
    await go(60000)
    console.log('T1',calls,await result())
  }
  {
    const {c,go,result,repo}=await setup()
    c.guard={changed(){},async schedule(){},async prepare(){return 8},
      async document(){return crypto.randomUUID()},async show(){}}
    const commit=repo.commit.bind(repo)
    repo.commit=async(...args)=>{
      try{return await commit(...args)}catch(e){console.log('T2',e.message);throw e}
    }
    await c.command({...focus,policy:'block',list:['example.com']})
    await go(10000)
    await go(11000,{kind:'activate',window:1,tab:8},helper)
    for(const ms of [11000,60000,61000]){
      if(ms>11000) await go(ms,refresh,helper)
      console.log('T2',ms,await result())
    }
  }
  {
    const {c,p,go,result}=await setup()
    await go(10000)
    p.time=base+55000
    const lock=c.event({kind:'idle'},'locked')
    const edit=c.command({kind:'badgePreference',enabled:false})
    p.time+=1000
    await Promise.all([lock,edit,c.event({kind:'idle'},'active')])
    console.log('T3',await result())
  }
  {
    const {c,p,go,result}=await setup()
    await go(10000)
    p.time=base+55000
    await Promise.all([c.event(tab(55)),c.event(tab(55))])
    await go(65000)
    console.log('T4',await result())
  }
  {
    const {p,go,result}=await setup(Date.UTC(2026,11,19))
    p.lag=1500
    for(let i=1;i<=450;i++)await go(2000*i,tab(55))
    console.log('T8',await result())
  }
}
run().catch(e=>{console.error(e);process.exitCode=1})
NODE
```

| Trace | Observed signature before fixes | Regression oracle |
|---|---|---|
| T1 | Two `tab` entries, popup attempted, paused | No browsing query. Completion remains available |
| T2 | Pending Focus at 11 s, invalid control at 60 s, paused at 61 s | No pending action at deadline. Original 11 s and tracking permit survive |
| T3 | 56,000 ms in one visit | At most 55,000 ms by unlock, no continuity over lock |
| T4 | 20,000 ms and two visits | 65,000 ms and one visit when background identity is known |
| T8 | 226,500 ms with coverage true | Unchanged duration, quarter disqualified |

### Additional repeatable traces

Use independent instances of the same harness and change one input per run. For T10 add a fourth argument to the event call for the lifecycle record. For T11 pass the retention option at start and inspect the repository directly. Unless described as observed, these are proposed checks. Use a stable A from 0 s and compare decrypted synthetic site sums, quarter sums, visits, longest stretch, audio and Focus overlap after each commit. A test that checks only the total can miss D4.

| ID | Input and oracle |
|---|---|
| T4 | After 10 s, set `p.lag=80` and send 60 sequential updates on tab 55 at one-second intervals ending at 70 s. Observed 65,280 ms. Repeat with no lag, eligible same-key activation, SPA route changes, a true background mute and foreground mute. No background visit should appear |
| T5 | At 10 s verify A. At 55 s pass `tab(1)` with a sample for tab 2 on `example.org`. Verify B again at 65 s. Observe D4, then substitute refresh, matching activation, unrelated idle and genuine same-tab navigation. Compare which boundaries are allowed to settle A |
| T6 | Make `p.sample` throw three times, then compare six structured no-candidate checking responses. Inject a read of 2,000 then 2,001 ms in separate trials. Change idle between reads, omit mute and window fields, duplicate active tabs. Verify the retry is bounded and a failed consent/permit check prevents further sampling |
| T7 | Start silent, send idle at 15 s, sustained unmuted idle sound at 16, 76 and 136 s. Observed 75,000 ms total and 60,000 audio. Insert a 21 s confirmation for the proposed result. Repeat with muted, absent mute info, sound disappearing before 5 s, differing tab and lock. Assert audio ≤ total and never add audio twice |
| T8 | At 09:00 compare the first refresh at 10 s with a first event carrying a regular open. Inspect `partial` and `opens`. At 23:59:50 UTC verify again 30 s later. Observed 10,000 and 20,000 ms on consecutive dates, one visit each. Also test New York DST forward/back, a half-hour offset, zone travel and a read spanning the quarter boundary |
| T9 | Sample at 90,000 or 90,001 ms, then 60,000 ms later. Observed totals 150,000 vs 60,000 ms. Simulate 40 s forward change, 91-day spike, persistent jump and rollback. Test expiry of detail, summary and synthetic recovery independently. Date deletion and reset must still remove their targets |
| T10 | Change `p.id` to a new UUID at 20 s then verify at 30 s. Observed 20,000 ms after a 10 s checkpoint. Compare a maintenance-first wake (D7). Deliver an open with tab 44 twice, then again after 180 s. Test 4,097 distinct keys, moves, blank tabs, stale revisions, helper creation and exclusion. Opens and closes must never depend on reading URLs |
| T11 | Reproduce §8 with retention 365. Clone a valid 09:00 UTC day after a 10 s checkpoint. Add `sample1.com` through `sample249.com` with 10,000 ms and one visit each, increment bucket 36 equally. Set date and cutoff per clone. In the large fixture set archive start 399 days earlier, seed 35 prior domain-free summaries, summarize 364 previous dates on commit. Count object-store get/count/put and IV + ciphertext bytes per put, and Web Crypto operations. Run 24 sequential tab-99 updates spaced one second, a current-week read, then 50 simultaneous tab-99 updates at the next second. Reset counters between phases. Repeat at maximum retention with rules and synthetic recovery separately |
| T12 | Interrupt before and after the revision check and transaction completion. Recreate coordinator under same nonce and changed nonce. Deliver deadline, alarm and worker-start refresh together. Pause at 55 s after a 10 s checkpoint, resume at 60 s and sample at 70 s. Observed 20,000 ms. Inspect wrong-period alarm repair, retry after failures, deletion with late work and reset twice |
| T13 | Feed only synthetic cases through both grouping policies on paper. For InternetReceipt test `shop.example.co.uk`, two hosted tenants, trailing dot, punycode, port, IPv6, file, browser UI and a synthetic path/query marker. Assert only permitted groups appear in activated storage, no route markers, no new exposure while paused or off |

**Reference desk checks.** Use the W offsets without installing the supplied extension. Tabulate only qualifying increments and list saves. At ideal callbacks 1, 2, 3, 4 and 5 s, put B only at 1.1–1.9 s. A receives five increments and B none. Move B to 1.95–2.05 s and B receives one. Deliver only 1, 2 and 5 s to model a blocked loop and the sum becomes three. If save and tick coincide at 5 s the persisted value depends on ordering. Continue a single domain across midnight and compare time, entry count and interval keys. These are model predictions, not reference runtime results.

## 12. Findings requiring manual verification

Use clean, separate disposable profiles and offline synthetic pages. Start with Brave on macOS, repeat on Chrome stable and the declared minimum Chromium 120 where available. For each run keep exact build hash, browser/OS version, timing script, expected and observed aggregate values, coarse event counts and failure class only. No real activity traces, ordinary-profile installation, permanent instrumentation, external delivery or worker inspector keeping the worker alive. The reference's real runtime and permissions behavior remain unknown. Any future head-to-head browser trial requires an appropriately isolated, authorized environment.

| Run | Required manual evidence before relying on the result |
|---|---|
| T1–T3 · Stops and Focus | On a disposable build with test-only API call counters, complete Focus and break while globally paused and after permit loss. Distinguish zero queries from zero recorded time. Keep a Focus prompt open through expiry with both policies and with a competing site rule. Try an old answer after expiry. Switch applications while saving preferences. Inspect permit, receipt, completion count and subsequent tracking |
| T4–T6 · Foreground attribution | Two normal windows plus a popup, minimized and fullscreen, browser UI, split view where available, slow redirects, SPA history, rapid A→B→A, tab moves, discarded/restored tabs and background reload storms. Run a timestamped 30-minute active-input trace with quiet and busy variants. Compare per-site signed error, total absolute elapsed error, dropped tails, excess, visits and longest stretch. The [roadmap](ROADMAP.md) target is ≤2% absolute elapsed error on the timely controlled run. Report induced loss separately |
| T7 · Idle and media | Test all four idle thresholds with reading, muted/unmuted 45-minute streams, silence, intermittent chirps, background audio, PiP, autoplay, app switch and lock. Repeat with audio off and badge off. Verify which flags Brave and Chrome actually expose and measure time to first valid confirmation. Do not label unattended sound as verified attention |
| T8–T10 · Time and lifecycle | Use a dedicated test device for physical lock/unlock, sleep shorter and longer than 90 s, wake, quit/crash/restore, cold worker, helper lifecycle and a stale alarm. Clock edits only inside a disposable VM. Cross midnight and DST with daily budgets, visits, Focus and archive enabled. Verify both deleted and retained dates and no restoration of erased data |
| T11 · Performance | Measure at least three matched quiet and busy hours with fresh and maximum-history profiles, badge on/off, timer running and paused/off controls. Separate cold starts, callbacks and API calls. Compare worker and renderer CPU seconds, energy on a fixed-power setup, peak and settled memory, queue latency p50/p95/p99, transactions, encrypted bytes, physical writes and popup latency. Include a browser-only baseline, keep inspector detached, report spread and timing error together. A lower callback count alone cannot establish a battery win |
| T12 · Durability | Force termination during a pending save, allow natural suspension for multiple minutes, remove or misconfigure checkpoints, test quota/blocked upgrades, verify in-place reload at the same path, restore consent-off and paused fixtures. No post-restart bridging. No half-applied records. Inspect recovery without uninstalling |
| T13 · Privacy | Verify manifest and real permission prompts, private window restrictions, cold/warm favicon behavior, offline operation, DNS and extension-origin requests across install, pause, UI, failure and reset. Inspect only synthetic markers in local storage, messages and URLs. Require zero remote requests attributable to the tracker and unchanged optional notification scope |

**Release decision.** Clear all three P0 traces, establish that the accuracy and comparison failures are addressed or explicitly bounded, then repeat the relevant [existing release matrix](ROADMAP.md#manual-chrome-release-matrix) against one identified artifact. A passing synthetic trace cannot establish an app-switch, sleep, suspension or energy result. This audit grants no release approval.

---

## 13. Post-remediation verification (19 December 2026)

All P0 (`P0-A`, `P0-B`, `P0-C`), P1 (`P1-A` through `P1-F`), and P2 (`P2-A`, `P2-B`, `P2-C`) items are implemented and verified in automated regression tests and against the rebuilt production bundle. **`P3-A` was intentionally not implemented** (60 s checkpoint and 90 s max gap preserved). No new dependencies, manifest permissions (`tabs`, `idle`, `storage`, `alarms`, `favicon`, optional `notifications`), UI redesigns, or network paths (`connect-src 'none'`) were added.

| Check / Artifact | Result |
|---|---|
| `npm run typecheck` (`wxt prepare && tsc --noEmit`) | Passed |
| `npm test` (`vitest run`) | **17/17 files, 156/156 tests passed** (includes new permanent reproduction-first suites [p0.test.ts](tracker/tests/p0.test.ts), [p1.test.ts](tracker/tests/p1.test.ts), [p2.test.ts](tracker/tests/p2.test.ts)) |
| `npm run build` (`wxt build && node scripts/notices.mjs`) | Passed · `background.js` SHA-256 `107206e17eded3ce1dcaa564668cc5bd39e3815135309a0906e8c081a316c2a6`, `manifest.json` SHA-256 `795b68860e8088e9385d175594de3d02185b677a23e1f290c2ae2085f363e3a7` |

### Counterexample comparison on the rebuilt production bundle

| Trace | Before fixes (baseline `0.6.0` bundle) | After P0–P2 (`background.js` `107206e1…`) |
|---|---|---|
| T1 (Paused Focus completion) | `['idle','windows','tab','windows','tab','idle','popup']` (`[false,'paused',5,undefined,undefined,undefined,false]`) | `[]` (`[false,'paused',5,undefined,undefined,undefined,false]`) — **0 browser/popup calls** |
| T2 (Pending Focus binding at 60 s deadline) | `Invalid control` at 60 s; permit `false`; recovered to `paused` at 61 s (`[false,'paused',8,undefined,11000,1,false]`) | `[true,'on',8,undefined,11000,1,false]` at 60 s, `[true,'on',9,undefined,11000,1,false]` at 61 s — **permit stays `true`, binding retired** |
| T3 (`lock` → `badgePreference` → `active`) | `[true,'on',6,undefined,56000,1,false]` (billed across lock) | `[true,'on',7,undefined,10000,1,false]` — **0 ms across lock** |
| T4 (Overlapping `tab(55)` background pair) | `[true,'on',6,undefined,20000,2,false]` (dropped 45 s, split visits) | `[true,'on',4,undefined,65000,1,false]` — **65,000 ms, 1 visit** |
| T8 (450 × 1.5 s lag reads in Q0, `refresh`) | `[true,'on',452,undefined,226500,1,true]` (Q0 falsely qualified) | `[true,'on',452,undefined,226500,1,false]` — **226,500 ms preserved, Q0 disqualified** |

### Before-and-after operation counts, timing accuracy, and write amplification

Measured on the §8 / T11 synthetic UTC fixtures (`fake-indexeddb` + Web Crypto) against the pre-fix `0.6.0` bundle and the rebuilt post-P2 bundle (`107206e1…`). Bytes count sealed `IV + ciphertext` written via `IDBObjectStore.put`.

| Fixture & workload | Before (pre-fix `0.6.0`) | After (post-P2 `107206e1…`) |
|---|---|---|
| `1 × 1` · 1 steady refresh | 7 gets, 1 count, 3 puts (1,896 B), 2 dec, 2 enc, 1 sample | 6 gets, 0 counts, 3 puts (1,959 B), 2 dec, 2 enc, 1 sample |
| `1 × 250` · 1 steady refresh | 7 gets, 1 count, 3 puts (11,750 B), 2 dec, 2 enc, 1 sample | 6 gets, 0 counts, 3 puts (11,813 B), 2 dec, 2 enc, 1 sample |
| `365 × 250` (`399` summaries, no recovery) · 1 steady refresh | 7 gets, 1 count, 3 puts (51,425 B), 2 dec, 2 enc, 1 sample | 6 gets, 0 counts, 3 puts (51,488 B), 2 dec, 2 enc, 1 sample |
| `365 × 250` (`399` summaries, **with recovery**) · 1 steady refresh | 8 gets, 1 count, 4 puts (51,610 B), 3 dec, 3 enc, 1 sample | **6 gets, 0 counts, 3 puts (51,488 B), 2 dec, 2 enc, 1 sample** |
| `365 × 250` · 24 sequential `tab(99)` updates | 168 gets, 24 counts, 72 puts (1,234,216 B), 48 dec, 48 enc, 24 samples | **0 gets, 0 counts, 0 puts (0 B), 0 dec, 0 enc, 0 samples** |
| `365 × 250` · 1 current-week `read` (no recovery) | 25 gets, 2 counts, 3 puts (51,426 B), 16 dec, 2 enc, 1 sample | 24 gets, 0 counts, 3 puts (51,489 B), 16 dec, 2 enc, 1 sample |
| `365 × 250` · 1 current-week `read` (**with recovery**) | 25 gets, 2 counts, 3 puts (51,610 B), 18 dec, 3 enc, 1 sample | 24 gets, 0 counts, 3 puts (51,489 B), 17 dec, 2 enc, 1 sample |
| `365 × 250` · 50 simultaneous `tab(99)` (no recovery) | 350 gets, 50 counts, 150 puts (2,561,447 B), 100 dec, 100 enc, 50 samples | **0 gets, 0 counts, 0 puts (0 B), 0 dec, 0 enc, 0 samples** |
| `365 × 250` · 50 simultaneous `tab(99)` (**with recovery**) | 350 gets, 50 counts, 200 puts (2,570,647 B), 150 dec, 150 enc, 50 samples | **0 gets, 0 counts, 0 puts (0 B), 0 dec, 0 enc, 0 samples** |
| `365 × 250` · 50 simultaneous plain `refresh` (**with recovery**) | (not coalesced; 50 commits) | **6 gets, 0 counts, 3 puts (51,489 B), 2 dec, 2 enc, 1 sample** |

- **Timing accuracy summary.** Under synthetic traces: D5 60 sequential 80 ms-lagged background `tab(55)` updates improved from `65,280 ms` (4,720 ms lost to irrelevant waits) to `70,000 ms` (0 ms lost); overlapping `activate` + `tab` improved from `10,000 ms` to `55,000 ms` on prior owner `A`; D4 misattribution (`tab(1)` status during switch to `B`) dropped from `55,000 ms` A / `10,000 ms` B to `10,000 ms` A / `10,000 ms` B; P1-D idle sound starting at 16 s confirmed at 21 s instead of waiting up to 60 s (`115,000 ms` vs `60,000 ms` audio); and P1-E disqualified excessive cumulative sampling latency (`673,500 ms` > `15,000 ms` tolerance) without inventing milliseconds.

### Remaining risks and manual verification requirements

Synthetic tests in Node (`fake-indexeddb`, mocked `chrome` globals, synthetic clocks) **do not establish launch readiness**. Before relying on these improvements in real profiles or public release:

1. **Real browser & macOS checks (Section 12 T1–T13).** Run in clean disposable Brave on macOS and Chrome stable (plus Chrome 120 baseline where available), with the inspector detached:
   - [ ] **T1–T3 (Stops & Focus):** Paused Focus and break completion emits zero `tabs.query`/`windows.getAll`/`openPopup` calls; Focus helper left foreground across deadline completes once without halting tracking and rejects stale answers; changing settings under rapid tab churn and app switches (`WINDOW_ID_NONE`, macOS lock) preserves hard stops and Pause/Delete priority.
   - [ ] **T4–T6 (Foreground attribution):** Multi-window + popup + minimized + fullscreen + split view + slow redirects + SPA history + background reload storms; 30-minute timestamped active-input run verifying `<= 2%` absolute elapsed error; transient window switching with duration badge OFF and ON verifying single bounded settle retry without latching off.
   - [ ] **T7 (Idle & media):** All 4 idle thresholds (1/3/5/10 min) with muted/unmuted streams, chirps, PiP, background audio, and lock; measure actual time to 5 s idle-sound confirmation in Brave and Chrome.
   - [ ] **T8–T10 (Time & lifecycle):** Physical macOS lock/unlock, sleep `< 90 s` and `> 90 s`, browser quit/crash/restore, worker termination, stale wrong-period alarm recovery, closing an extension-created `#settings` tab after worker restart, closing a tab in a newly removed window after worker restart, and VM clock jump/rollback checks.
   - [ ] **T11 (Performance & power):** 3 matched quiet and busy hours (fresh and `365 × 250` profiles) with inspector detached, measuring real worker/renderer CPU seconds, battery/energy impact, peak/settled RSS, queue latency p50/p95/p99, and physical IDB writes (required before ever reconsidering P3-A).
   - [ ] **T12–T13 (Durability & privacy):** Force worker kill mid-commit, in-place unpacked reload at same path, storage pressure/quota, offline netlog confirming zero extension-origin HTTP(S)/DNS traffic, and unchanged permission warnings.

## 14 · Final engineering hardening pass (19 December 2026)

The owner authorized this final private-build pass after the P0–P2 audit. The current implementation supersedes the earlier P1-F clock heuristic in §10 and §13. The checkpoint remains 60 seconds and the maximum accepted observation gap remains 90 seconds. The extension keeps schema 5, feature version 4, worker protocol 6, reporting-zone and domain grouping rules, the existing permission model and the two independent retention limits. The clock-error wording now covers forward changes as well as rollback.

### Resolved findings

| Finding | Implemented behavior and regression evidence |
| --- | --- |
| P2-A recovery-only maintenance | A full sealed read records whether a recovery attachment exists. Same-date reads may still skip decrypting that attachment, while alarm decisions retain its known presence. Committed date deletion, expiry and Reset update the cache. The isolated paused, recovery-only fixture failed with the old predicate and now keeps the daily maintenance alarm through same-day Pause/refresh, removes the attachment at expiry and clears the alarm when nothing remains. |
| Focus-only expiry | A separate reproduction showed that expiring a Focus receipt in encrypted control with no day record to remove could leave it stored. Maintenance now records this mutation and commits it even when the IndexedDB deletion list is empty. Both maintenance and read regressions pass. |
| Concurrent Chromium initialization | Concurrent self-tab and removed-window close queries await the same initialization Promise. Window-removal events arriving while storage is loading are applied to the restored cache before callers proceed. The previous boolean race lost the regular-window close in the reproduction. Reset clears the ID caches and the temporary clock marker. |
| Clock safety | A common validated clock path precedes retention, including maintenance, direct reports/commands and quota recovery. Check for regressions below either sealed watermark and wall/monotonic divergence beyond 2 s. A warm discrepancy suspends dated views, new credit and automatic erasure. The known forward-jump timestamp survives recycling within the browser session and the live worker requires 60 s of consistent progression to accept a new anchor. Cold startup confirms the wall clock again, with a bounded 250 ms separation if the reporting date may have advanced from the sealed watermark. Check again after sampling and inside the revision-checked transaction before applying time-dependent state and deletion. |
| Recoverable rollback | Retain the independent permit and accepted totals, clear the unverified cursor and temporary visit choices, flag interrupted Focus attribution, and cancel live effects. A corrected/caught-up clock gets a fresh eligible observation. A previously closed permit, explicit Pause or Reset remains stopped. No time is invented for the held interval. Tests cover short rollback, sustained forward jump, sub-hour midnight jump, cold maintenance, direct sites/export/read, a jump during sampling or commit, worker recycling and clock failure during quota recovery. |
| Bounded retry coverage | All five direct command reconciliation paths now call the existing bounded StaleRevision/QuotaExceededError recovery. Retention inside quota recovery uses the same clock gate and the actual confirmed instant. Fault-injected pre-Focus and post-Resume reconciliations recover with the permit intact, and a quota-retried independent open is counted once. Persistent storage failures still fail closed. |
| Queued source navigation | The first packaged Chrome control runs exposed a stale Mindful helper even while that helper remained active. In the synthetic reproduction a source URL/loading event overtook an activation sample before a binding existed, then retired the just-shown binding. Relevant invalidating updates now advance the observation sequence synchronously, and binding effects require the current sequence. The next verified sample creates the valid binding. Proven unrelated background updates still bypass reconciliation. |
| Regression gaps | [Repository tests](tracker/tests/repository.test.ts) exercise the authenticated non-null 8-key legacy cursor, preserve its 10 s total and invalidate the legacy tail and duplicate keys. [P0 tests](tracker/tests/p0.test.ts) exercise finish, cancel, Focus pause, tracking Pause and exclusion with pending bindings, plus overtaken navigation. [Browser tests](tracker/tests/browser.test.ts) drive the real registered tab-update/activation/removal/replacement, focus and idle listeners, validate wrong-window rejection, and exercise session marker cleanup. [P1 tests](tracker/tests/p1.test.ts) cover actual three-read failure shutdown and recovery, tab-switch/Pause/lock/midnight cancellation and late sound confirmation, clock entry paths and a correct-clock retry. [P2 tests](tracker/tests/p2.test.ts) exercise the recovery alarm, Focus expiry, shared initialization, empty key deferral, quota, direct retry and blocked recovery. |

**Final evidence.** Strict typechecking and 195 tests across 17 files pass. The rebuilt worker SHA-256 is `7ede45247a98a79e43020f16608baf7b2c6c440753d9688ab5e914eabf983e41`. The manifest remains byte-identical with SHA-256 `795b68860e8088e9385d175594de3d02185b677a23e1f290c2ae2085f363e3a7`. The exact bundle produced T1 zero browsing queries while paused, T2 11 s accepted with valid post-deadline state and an open permit, T3 10 s retained without bridging lock, T4 65 s in one visit, T5 10 s each for A and B after an unexplained switch, and T8 226,500 ms with first-quarter coverage false. All 15 existing packaged-browser verification scripts passed on the final artifact, including full Brave smoke with natural worker suspension. The smoke audit was updated to validate the approved bounded session ID caches. The reminder script now validates the restored duration against the accepted whole-minute total, and the actual alarm rerun observed 2m after dismissal and viewing. See the [dated final verification record](tracker/VERIFICATION.md) for the complete results, package hashes and temporary-profile scope.

### Remaining limitations

- **Offline time verification.** The device supplies civil time. A live monotonic reference detects large discrepancies, but it may advance differently during sleep. A recycled worker cannot recover an independent elapsed-time history. The session marker carries a bounded waiting policy through recycling using wall progression. It disappears on browser restart. Cold confirmation reduces transient spikes without proving that a stable date is correct. A sustained wrong clock, a small step within tolerance, a jump after a browser restart or a date already accepted by an older build can still be indistinguishable from legitimate elapsed time. A stored future watermark requires catch-up before dated work resumes. Date-based retention remains enforced as soon as validation succeeds. Once records have been erased, local verification cannot reconstruct them.
- **Foreground and audio uncertainty.** A backlog of lock/unlock events can discard the unverified tail. Missing blur, activation, replacement, mute or idle events can delay re-anchoring or allow matching endpoints to credit a short unobserved interval (up to 90 s). A verified background-tab filter can delay discovery of a missed ownership change until the next ordinary sample. Audible foreground estimates may undercount muted media and overcount unattended sound. These are browser-observation limits. No backfill or broader browsing access is justified.
- **Scheduling and device resources.** Alarm batching, worker termination, sleeping devices, App Nap and battery saver may cause missed observations. Qualification timers can disappear with the worker. True disk/quota exhaustion within retention or a failed authentication remains a fail-closed interruption with explicit recovery. The second helper commit and lock invalidation prepass remain guarded fail-closed operations; replaying a partially successful helper presentation is unsafe. Recovery attachment corruption can be detected at the next full check rather than on every steady checkpoint. A Gentle alert is a once-per-rule decision even if the delivery API fails.
- **Existing constraints.** The bounded browser-session ID caches, ICANN grouping, fixed reporting zone, native-share availability, local favicon behavior and timer wall-clock semantics retain their approved limits. Old comparison semantics remain comparable with each other; cross-semantics or mixed-period comparisons remain suppressed. No performance or accuracy claim beyond the measured synthetic and short browser runs is warranted.

### Final real-world testing checklist

Run in disposable profiles using fictional or deliberately timed test activity. Start with headed Brave on macOS and repeat on Chrome stable and Chrome 120 compatibility where available. Keep worker inspection detached except when explicitly collecting a sanitized diagnostic.

| Gate | Manual exercise and pass criteria |
| --- | --- |
| T1–T3 · Stop and Focus bindings | [ ] Leave a paused Focus/break running through completion; zero browsing-dependent queries or auto-popup, completion still available. Trigger Mindful, Strict and both Focus policies during rapid redirects, lock and helper activation. Finish, cancel, pause, exclude and let the deadline expire with a helper active. Reject stale answers and retain committed totals. Verify only the deliberate matching Return to focus action can close a blocked site. Pause/Reset during a queued observation must win. |
| T4–T6 · Foreground and UI | [ ] Switch tabs/windows/apps, macOS Spaces, fullscreen, split view, minimized and popup states. Try SPA navigation, slow redirects and background reload bursts. Check site grouping and attribution, no website time on browser UI/extension surfaces, verified cumulative badge and popup recovery with badge on/off. Compare a 30-minute timestamped steady active-input trace with the existing ≤2% absolute-error gate; separately record losses on rapid transitions. |
| T7 · Idle sound | [ ] Exercise 1/3/5/10-minute idle choices with foreground unmuted and muted playback, brief chirps, background audio, PiP, tab switches, lock and midnight. Measure actual delay to the five-second qualification and verify no audio backfill or credit while locked. |
| T8–T10 · Clock and lifecycle | [ ] Physically lock/unlock and sleep for less than 90 seconds and more than 90 seconds, including identical pre/post-wake foreground tabs. Repeat with natural worker suspension, browser quit/crash/restore and a new browser nonce. In a VM or isolated test clock, exercise small rollback, forward step across midnight, transient future date on cold wake, sustained jump, correction before transaction, and Pause/Reset during the hold. Verify accepted records survive rejected dates, the old cursor is discarded, deliberate stops stay stopped, and genuine confirmed expiry removes only expired data. Close a self-opened settings tab and a regular tab in a recently closed window after worker restart. |
| T11 · Power, latency and gap rate | [ ] Run three matched quiet and busy hours with normal and 365-day/250-site synthetic histories. Measure actual worker/renderer CPU, energy, peak/settled RSS, queue latency p50/p95/p99, physical IDB writes, and frequency of checkpoints exceeding 90 s. Record dropped intervals and comparison eligibility. Retain 60 s/90 s settings pending measured evidence and separate approval. |
| T12 · Durability and upgrade | [ ] Reload in place from older active, paused and disabled private builds at the same directory and profile. Check preserved sealed history, preferences, Focus state, recovery attachment, legacy cursor migration, old-worker handling and explicit Resume when the permit is closed. Interrupt transactions and exercise real storage pressure/corruption with sanitized data. Verify 7/30/90/365 detailed dates, 400-day opt-in summary expiry, recovery-only and Focus-only maintenance, date deletion, archive erasure and Reset after reopen. |
| T13 · Privacy and sharing | [ ] Confirm the five required permissions, Gentle-only optional grant, incognito denial, offline cold/warm favicons and netlogs with zero extension-origin HTTP(S)/DNS requests. Check Numbers only defaults, deliberate Highlights/Individual choices, hidden-name image invariance, all templates/ratios and native chooser cancellation. Verify generic reminder and completion copy, deliberate sharing only and no persistence of reveal choices. |

These gates remain open for physical-device validation. Phase 5, ordinary-profile installation and distribution require separate authorization.
