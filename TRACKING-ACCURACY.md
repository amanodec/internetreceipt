# InternetReceipt · Tracking Accuracy Investigation & Correction

> **Scope & Status:** Engineering report covering the YouTube & general-browsing discrepancy investigation, architectural evaluation, implemented fixes in [`tracker/`](tracker/README.md), and before-and-after verification against an independent monotonic stopwatch (`time.monotonic()`) and Web Activity Time Tracker 2.5.0 (`~/Desktop/2.5.0_0`).

---

## 1. Confirmed Root Causes

Real-world browser tests in Brave (`--load-extension`) and deterministic replays against [`Coordinator`](tracker/src/coordinator.ts), [`observe`](tracker/src/core.ts), and [`Chromium.sample`](tracker/src/browser.ts) established six interacting accounting failures, disproportionately triggered on YouTube due to frequent `tabs.onUpdated` SPA bursts, `audible` hysteresis transitions, and idle-video consumption:

1. **Aggressive sequence invalidation (`raced = true`) discarding entire prior intervals (`coordinator.ts`, `entrypoints/background.ts`):**
   - `tabs.onUpdated` passes `invalidTab = id` whenever `change.url` or `change.status === 'loading'`. `Coordinator.event` incremented `this.sequence++` synchronously, and `capture()` incremented `this.sequence++` / `this.breakSeq++`.
   - Any signal already inside async `repo.read()` / `port.sample()` (`~10–30 ms` in Brave) failed `signal.sequence !== this.sequence`, became `raced = true`, and emitted `{ candidate: null, idle: 'locked', hint: { kind: 'uncertain' } }` to `observe()`. That discarded the entire `[cursor.end, signal.at)` interval (up to `60 s` since the last checkpoint), marked the day `partial: true`, reset `cursor = null`, and split site visits.
   - Real Brave `tabs.onUpdated` emits `3–4` events within `~20 ms` on every YouTube SPA navigation and Shorts swipe (`status: 'loading'` → `status: 'complete'` → `status: 'loading', url: ...` → `status: 'complete'`). Similarly, `Cmd+T` emits `tabs.onCreated` (`refresh` + `life: open`) → `tabs.onActivated` (`+1 ms`) → `tabs.onUpdated` (`+15 ms`), destroying up to 100% of the preceding YouTube checkpoint window (`38.01 s → 0.0 s` / `42.05 s → 7.03 s`).
2. **Foreground cache (`this.verified`) cleared synchronously on benign `tab` updates (`coordinator.ts`):**
   - Clearing `this.verified = null` synchronously when the active tab emitted `{ audible }` or `{ status: 'complete' }` disabled `isUnrelatedTab` filtering for background tabs (`tab 99`). Any background tab reload arriving within the `~15 ms` sample window incremented `this.sequence++` and discarded the foreground YouTube interval (`33.63 s → 5.03 s`, `14.96%`).
   - Additionally, `background.ts` discarded the `tab` parameter of `chrome.tabs.onUpdated(id, change, tab)` instead of using `tab.active === false` when no intervention helpers are pending.
3. **5-second non-backfilled audio qualification & timer cancellation (`core.ts`, `coordinator.ts`):**
   - While `idle === 'idle'`, every audio pause, buffering dip, or autoplay gap reset `soundSince` and discarded `[soundSince, soundSince + 5000)` permanently even after sustained unmuted playback was verified.
   - `Coordinator.event` also synchronously called `cancelSoundConfirm()` whenever any `tab` update arrived on `soundConfirmTab`, turning a `5 s` delay into up to a `~60 s` gap (or complete loss if SW suspended before the next checkpoint).
4. **Idle-transition continuity rejections in `verifiedInterval` (`core.ts`):**
   - `active → idle`: `verifiedInterval` rejected `old.mode === 'active'` → `o.idle === 'idle'` unless `o.hint.kind === 'idle'`. When a checkpoint `refresh` or tab event sampled `'idle'` milliseconds before `chrome.idle.onStateChanged('idle')`, the entire `[120 s, 180.5 s)` active window was dropped.
   - `audio → active`: `verifiedInterval` rejected `old.mode === 'audio'` → `o.idle === 'active'` when a viewer returned and clicked a silent next video (`hint: { kind: 'tab', nav: true }`) before `idle.onStateChanged('active')`, dropping the preceding `[70 s, 125 s)` audio interval.
5. **Double-read instability on transient audio flips (`browser.ts`):**
   - `Chromium.sample()` compared `JSON.stringify(candidate) !== JSON.stringify(second)`, which includes `sound`. If `tab.audible` flipped mid-`sample()` while `windowId`, `idle`, `tab.id`, and `site` stayed identical, `sample()` threw `UnstableObservation`, discarding the preceding interval.
6. **Display formatting vs. millisecond storage (`print.ts`):**
   - Receipts floor site durations to whole minutes (`Math.floor(ms / 60000)`), explaining up to `59 s` of visual difference against WATT’s `m s` display (e.g., on low-churn active sites like ChatGPT `41m 21s vs 40m`), distinct from the true interval-loss defects on YouTube and tab-heavy sessions.

---

## 2. Architectural Evaluation

Three architectures were evaluated strictly on accuracy, overcount protection, privacy/permissions, and Chromium MV3 resource use without copying competitor code:

| Criterion | Approach 1: Patch Pure Event-Driven | Approach 2: 1s Periodic Polling (WATT-style) | Approach 3: Hybrid Event-Driven + Verification (Selected) |
|---|---|---|---|
| **Timing resolution & switch fidelity** | Exact millisecond timestamps on transitions, but brittle when bursts or state transitions desync | Quantized `+1 s` ticks; misattributes sub-second switches (`1.1–1.9 s`) and quantizes intervals (`45.1 s → 50 s`) | Exact millisecond timestamps (`[old.end, at)` splits) plus coalesced/settled verification across bursts |
| **MV3 worker lifecycle & wakeups** | Suspends cleanly after `~30 s` idle; `60 s` `chrome.alarms` wakeups | `setInterval(1000)` calls `windows.getLastFocused` + `idle.queryState` `3,600x/hr`, preventing SW suspension | Suspends cleanly after `~30 s` idle; `~60–85` samples/hr (`~97.6%` fewer polls than `1 s` polling) |
| **Storage writes & encryption** | AES-GCM encrypted IndexedDB commits on transitions & `60 s` checkpoints | Unencrypted whole-list flush (`saveTabs`) every few seconds; high write amplification | AES-GCM encrypted IndexedDB commits with unchanged-day/recovery skipping (`154.3 KB` over `1 h`) |
| **Overcount & mute safeguards** | Strong clock/lock/mute guards | Overcounts during muted idle decay (`+3 s` observed in Brave because `mutedInfo` is ignored) | Preserves mute (`audible && !muted`), lock, `MAX_GAP = 90 s`, `< 5 s` chirp filter, and `partial`/`coverage` flags |
| **Resilience to Chrome races & SW sleep** | Poor when sequence bumps treat overtaken signals as `uncertain` | Naturally immune to `onUpdated` bursts, at the cost of continuous CPU/IPC wakeups | Separates UI overtaking (`latest`) from accounting validity, handles SW-suspended audio confirmation, and keeps bounded `200 ms` settle only on real uncertainty |

**Decision:** **Approach 3 (Hybrid Event-Driven Accounting + Bounded/Periodic Verification)** is selected. Keeping the `60 s` `chrome.alarms` checkpoint and `90 s` `MAX_GAP` was validated experimentally: once event overtaking, background filtering, `verifiedInterval`, and audio qualification are fixed, `60 s` checkpoints with exact event boundaries achieve `~99.5–100%` accuracy without permanently keeping the service worker alive or inflating disk/crypto churn.

---

## 3. Exact Implementation Changes

1. **[`tracker/src/coordinator.ts`](tracker/src/coordinator.ts) · Decouple UI overtaking from accounting validity & isolate background updates:**
   - Distinguished `uncertainObs` (missing/invalid sample, `checking`, `hint.kind === 'uncertain'`, `end - at > 2000`, `end < at`) from overtaken sequence/break signals (`!latest`).
   - Non-break signals overtaken by a queued break (`!signalIsBreak && breakOvertaken`) skip sampling (`skippedBeforeSample`) cleanly, record any anonymous `life` count, and preserve `state.cursor` so the queued break closes `[old.end, break.at)` accurately.
   - Break signals overtaken by a subsequent break still break continuity cleanly at `signal.at` (preserving hard stops on lock, blur, and rapid switches without bridging).
   - Non-break sequence-overtaken clean signals (`seqOvertaken && !breakOvertaken`) attribute `observe(..., { end: signal.at })` so trailing queued events never become `obsolete`, while suppressing premature intervention `binding`, `notify`, badge updates, and `this.verified` locking until `latest === true`. If a pre-`nav` update saw an unexplained site shift while a queued `nav` update is already behind it, closure defers to the queued signal.
   - Preserved `this.verified` across `tab` updates on the active tab so concurrent background `tab(99)` updates remain filtered; accepted `backgroundTab` (`tab?.active === false`) fast-path filtering when safe with intervention helpers.
   - Stopped cancelling `soundConfirmTimer` on harmless same-tab updates; retained existing timer when targeting the same `(tab, soundSince + 5000)`.
   - Loaded `pendingAudioSince` date in `dates()` for cross-midnight audio confirmation commits.
2. **[`tracker/src/core.ts`](tracker/src/core.ts) · Transition continuity & sustained audio attribution with safeguards:**
   - Allowed `verifiedInterval` `active → idle` transition when matching/explained (while keeping `active → locked` strict on `hint.kind === 'idle'`).
   - Allowed `verifiedInterval` `audio → active` on same-tab `nav: true` (preserving strict `idle → idle` non-sound loss rejection per `P1-B`).
   - Replaced the permanently non-backfilled `5 s` penalty with **sustained `>= 5 s` audio confirmation using `pendingAudioSince`:** `< 5 s` chirps and pauses still yield `0 ms`, while once `o.end - old.soundSince >= 5000` is verified with continuous `sound: true` (`audible && !muted`, `state.audio`, `idle !== 'locked'`), the full uncredited `[pendingAudioSince, o.at)` audio interval is attributed cleanly, even if `soundConfirmTimer` missed firing due to service-worker suspension, and without double-counting prior active time on `active → idle → audio` transitions.
3. **[`tracker/src/repository.ts`](tracker/src/repository.ts) · Strict validation for `Cursor.pendingAudioSince`:**
   - Updated `validState` cursor schema check to validate optional `pendingAudioSince` (`mode === 'none' && soundSince !== null && coverageStart <= pendingAudioSince <= end`) while keeping full backward compatibility with persisted 0.6.0 cursors.
4. **[`tracker/src/browser.ts`](tracker/src/browser.ts) · Tolerate transient `sound`-only flips in double-read:**
   - `Chromium.sample()` now treats `sound`-only flips between the two reads as a consistent observation using the latest `sound` state instead of throwing `UnstableObservation`, while still rejecting window/focus/idle/tab/site changes.
5. **[`tracker/src/badge.ts`](tracker/src/badge.ts) · Keep live preview idle boundary strict:**
   - Added explicit `cursor.mode === 'active' && sample.idle !== 'active'` check in `badgeEstimate` so live toolbar previews trigger coordinator refresh when entering `idle`.
6. **[`tracker/entrypoints/background.ts`](tracker/entrypoints/background.ts) · Pass background tab state:**
   - Passes `backgroundTab = true` to `coordinator.event` when `chrome.tabs.onUpdated` provides `tab?.active === false`.
7. **[`tracker/tests/accuracy.test.ts`](tracker/tests/accuracy.test.ts) & [`tracker/tests/p1.test.ts`](tracker/tests/p1.test.ts):**
   - Added 12 deterministic acceptance & negative-safeguard tests (`accuracy.test.ts`) covering all 6 diagnostic replays (`Diag 1–Diag 6`), SPA timer persistence, `activate+loading` overlap, `Cmd+T → Cmd+W`, `sound`-only double-read stability, `active → idle → audio` zero-double-count, and `< 5 s` chirp / missed-lock / `> 90 s` sleep rejections.
   - Updated `p1.test.ts` `P1-B` and `P1-D` expectations (`115 s → 120 s` audio / `130 s → 135 s` total after eliminating the fixed `5 s` deductible on confirmed sustained audio while preserving `< 5 s` mute rejection and transition-evidence checks).

---

## 4. Before-and-After Accuracy Measurements

All browser trials used Brave (`--headless=new` with `--load-extension`, `--autoplay-policy=no-user-gesture-required`) in disposable temporary profiles, measuring ground truth via Python `time.monotonic()` alongside Web Activity Time Tracker `2.5.0`.

### A. Deterministic Diagnostic Replays (`tracker/tests/accuracy.test.ts`)

| Replay | Pre-Fix IR (`ms`) | Post-Fix IR (`ms`) | Expected (`ms`) | Outcome |
|---|---:|---:|---:|---|
| **Diag 1:** `50 s` YouTube + `20 ms` Brave SPA burst (`25 ms` sample lag) | `0` (in-flight `raced`) | `>= 50,000` (`1` visit) | `50,000` | **Fixed** |
| **Diag 2:** `35 s` YouTube + `Cmd+T` (`open` + `activate` + `loading`) | `0` (in-flight `raced`) | `35,000` (`1` visit, `1` open) | `35,000` | **Fixed** |
| **Diag 3:** `180.5 s` `active → idle` discovered by checkpoint `refresh` | `120,000` (`-60.5 s`) | `180,500` | `180,500` | **Fixed** |
| **Diag 4:** `audio → active` on silent click (`tab nav:true`) before `idle` event | `70,000` (`-55 s`) | `125,000` (`115 s` audio) | `125,000` | **Fixed** |
| **Diag 5:** Idle silence + restart at `42 s` without confirm timer until `100 s` | `40,000` (`-58 s`) | `98,000` (`88 s` audio) | `98,000` | **Fixed** |
| **Diag 6:** YouTube `audible` toggle + background `tab(99)` `5 ms` later | `0` (`-50 s`) | `>= 50,000` (`1` visit) | `50,000` | **Fixed** |

### B. Controlled Live Brave Comparison Matrix (`verify_matrix.py` & `verify_precise.py`)

> **Measurement Note:** Initial `verify_matrix.py` stopped its stopwatch before `ctx.new_page() + goto("about:blank")` took `~1.5 s` to switch away; `verify_precise.py` pre-created the park tab so the stopwatch captured true foreground exit to `< 10 ms`. Both datasets are shown verbatim.

| Scenario (Brave + Monotonic Stopwatch) | Stopwatch | Previous IR | Corrected IR | WATT 2.5.0 | Notes |
|---|---:|---:|---:|---:|---|
| **Tab open/close (`35 s + 2 s blank + 3 s` idle)** (`verify_matrix.py`) | `38.01 s` | `0.0 s` (`0.01%`) | `35.67 s` (`93.83%`) | `40 s` | Corrected IR saved full `35.67 s` pre-open; trailing `~3.5 s < 5 s` idle return withheld by `< 5 s` chirp guard |
| **Tab open/close (`35 s + 2 s blank + 7 s` >5s)** (`verify_precise.py`) | `42.05 s` | `7.03 s` (`16.71%`) | **`42.09 s` (`100.10%`)** | `42 s` | Full recovery across `Cmd+T` / `Cmd+W` once >`5 s` return confirmed |
| **In-page SPA navigation (5 switches)** (`verify_precise.py`) | `39.18 s` | `39.09 s` (`99.67%`) | **`39.05 s` (`99.69%`)** | `39 s` | Also `92.19% → 102.5%*` (`*+1.5 s` park overhead) in `verify_matrix.py` |
| **Background reloads (`10x`) + audio toggles** (`verify_matrix.py`) | `33.45–33.63 s` | `5.03 s` (`14.96%`) | **`31.17 s` (`93.19%`)** | `30–31 s` | `0.0 s` background leak; `~2.3 s` gap from `10x` toggle + trailing `< 5 s` interval |
| **Site switching (YT / ChatGPT / Chess, active)** (`verify_precise.py`) | `15.15 / 15.04 / 15.02 s` | `15.02 / 15.05 / 8.96 s` (idle hit) | **`15.04 / 15.00 / 15.00 s` (`99.62%` total)** | `15 / 15 / 1 s` | WATT hit its `30 s` idle cutoff during Chess; IR tracked all 3 sites within `< 0.7%` |
| **Fullscreen playback (`state: fullscreen`)** (`verify_matrix.py`) | `15.01 s` (`+~1.5 s` park) | `0.0 s` | **`16.60 s`** | `17 s` | Previous IR lost `100%`; corrected matches WATT & actual elapsed time |
| **Silence / buffering (`10 s play → 5 s pause → 12 s play`)** (`verify_precise.py`) | `27.09 s` | `14.24 s` | **`27.05 s`** | `24 s` | Passive `10 s + 4 s + 12 s` in `verify_matrix.py`: `25.76 s` IR vs `26 s` WATT (includes Brave's `2.3 s` `audible` decay) |
| **Muted playback while `idle`** (Overcount test, `verify_matrix.py`) | `15.01 s` (excluded) | `0.0 s` | **`0.0 s`** | `3 s` *(overcount)* | Corrected IR recorded `0.0 s`; WATT overcounted `+3 s` during mute decay |
| **Natural SW suspension (`36.13 s` in `brave-smoke.mjs`)** | `36.13 s` | `--` | **`36.11 s` (`99.95%`)** | `--` | Confirmed `suspended: true` via CDP `Target.getTargets` |
| **Live YouTube Shorts (`10` `ArrowDown` swipes)** (`verify_matrix.py`) | `35.17–35.26 s` | `23.34 s` (`66.37%`) | **`36.97 s` (`~100%`)** | `37 s` | Zero Shorts-navigation drops on real `https://www.youtube.com/shorts` |
| **20-minute uninterrupted unmuted YouTube (continuous stream, `verify_20min.py 1200`)** | `1200.16 s` | `--` | **`1199.82 s` (`99.972%`)** | `1200 s` (`99.987%`) | `ir_audio_s = 266.92 s`, `932.90 s` active, **`1` visit**, `0` audible/focus drops across `active → idle → active` (Note: an initial run against `watch?v=aqz-KE-bpKQ` ended at `634.6 s` with `currentTime: 0` and player stall, yielding `442.04 s` IR / `145 s` WATT; continuous unmuted audio stream isolated tracker accuracy over the full `20 m`) |

---

## 5. CPU, Memory, Storage & Energy Implications

Measured via 1-hour (`3,600,000 ms`) simulated benchmark (`bench_perf.test.ts` with 120 background tab updates and 12 SPA navigation bursts) and real Brave storage/network inspection (`brave-smoke.mjs`):

- **Accuracy:** `3,600,000 / 3,600,000 ms` (`100.000%`).
- **Chrome API polling reduction:** `85` `sample()` calls over 1 hour (`60` minute checkpoints + `24` SPA event samples + `1` read), compared to **`3,600` polling calls** (`-97.6%`) for a `1 s` `setInterval` design.
- **CPU & event loop overhead:** `44.57 ms` total worker JS/crypto execution over the simulated 1-hour trace.
- **Storage & encryption overhead:** `514` IDB `get` calls, `230` IDB `put` calls, `145` AES-GCM encrypts, `171` AES-GCM decrypts, and **`154,300` bytes (`~42.9 B/s`)** encrypted ciphertext written over 1 full hour.
- **Zero-network & permission invariants:** `brave-smoke.mjs` NetLog confirmed `0` HTTP(S) requests from extension origin; raw IndexedDB audit confirmed `4` sealed records and zero unencrypted usage data; zero manifest permissions or background keepalives added (`worker` suspends naturally after `~30 s` idle).

---

## 6. Verification & Regression Test Results

- **`npm run typecheck` (`wxt prepare && tsc --noEmit`):** Passed (`0` errors).
- **`npm test` (`vitest run`):** Passed **`20 / 20` test files, `221 / 221` tests** (including all P0/P1/P2/Focus/Valuation/Reflections/Sharing/Repository tests + 12 new `accuracy.test.ts` tests).
- **`npm run build` (`wxt build && node scripts/notices.mjs`):** Passed cleanly (`1.97 MB` production MV3 bundle).
- **Packaged real-browser checks (Brave Browser & Chrome for Testing):**
  - `node tracker/scripts/brave-smoke.mjs` (Brave): **Passed** (welcome, dropdowns, offline NetLog `0`, `36.13 s → 36.11 s` natural SW suspension, weekly/PNG exports, delete/reset).
  - `python3 tracker/scripts/foreground-check.py` (Brave + Chrome for Testing): **Passed**.
  - `python3 tracker/scripts/badge-check.py` (Brave + Chrome for Testing): **Passed**.
  - `python3 tracker/scripts/badge-popup-check.py` (Brave + Chrome for Testing): **Passed**.
  - `python3 tracker/scripts/control-check.py` (Brave + Chrome for Testing): **Passed**.
  - `python3 tracker/scripts/priority2-check.py` (Brave): **Passed**.
  - `python3 tracker/scripts/reminder-check.py` (Brave): **Passed**.
  - `python3 tracker/scripts/reflections-check.py` (Brave): **Passed** (note: first unattended run failed while macOS HID idle exceeded `180 s`; re-ran with active desktop HID and passed).

---

## 7. Remaining Limitations & Explicitly Unverified Conditions

- **Chromium `tab.audible` ~2.3 s decay lag:** Both InternetReceipt and WATT rely on Chrome's `tab.audible` flag, which lingers for `~2.3 s` after media pauses or stops before `tabs.onUpdated({ audible: false })` fires. When muted explicitly via `tab.mutedInfo.muted` or `<video>.muted = true`, InternetReceipt immediately cuts off audio attribution (unlike WATT), whereas pausing audio without muting retains `<= 2.3 s` per stop as an inherent Chromium media-detector latency.
- **`< 5 s` idle audio chirp filter:** Isolated unmuted sound lasting `< 5 s` while `idle === 'idle'` remains intentionally excluded so web/OS notification chimes do not extend idle tracking; very short (`< 5 s`) idle video peeks right before closing will not count in `idle` mode.
- **Receipt display minute truncation:** Receipt rows render floored whole minutes (`Math.floor(ms / 60000)` in `print.ts`), so exact sub-minute remainders (`0–59 s` per site) are stored internally in IndexedDB and counted in totals/ratios rather than shown with seconds in receipts.
- **Explicitly unverified hardware/OS conditions:** **Physical macOS screen lock/unlock (`CGSession` lock) and OS sleep/wake (`pmset sleepnow`)** could not be triggered safely inside an unprivileged sandbox without suspending the active session, so those paths are verified only via deterministic `Coordinator` / `core.observe` simulations (`idle: 'locked'`, `> 90 s` `MAX_GAP` rejections) rather than live hardware sleep/lock cycles.
