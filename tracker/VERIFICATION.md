# Shareable receipt footer follow-up · 18 December 2026

Private build 0.4.4 implements the approved simplified receipt print. All daily and weekly receipt styles end with “Your internet, itemized.”. The public projection and PNG no longer contain coverage details or hidden-total footer notices. The estimate heading, period/“so far” marker and relevant pooled Other sites row remain. The private editor shows the exact visible-name count, hidden-total inclusion and incomplete-coverage warning near delivery, as well as coverage and cutoff beside the preview. Personality-only pixels retain the strict illustration, title, caption and wordmark.

Strict typecheck, all 56 tests and the production build passed. A regression test first reproduced the public coverage field, then verified the public projections are equal at fixed stats across complete and partial coverage. The packaged sharing check passed in disposable Brave for all 63 daily, weekly and personality-only combinations and the additional partial, long-name, font, disclosure and delivery cases. The printable text confirmed the brand footer in each receipt and no technical footer warnings. Complete and partial receipt PNGs were byte-identical at fixed approved inputs; the partial case retained its private editor warning. The approved PNG and actual download were byte-identical, with no extension-origin HTTP(S) events observed. [Synthetic simplified receipt](review/synthetic-brand-footer-receipt.png). No new permissions, state migration or tracking change. No ordinary-profile access or release.

---

# Highlights follow-up · 18 December 2026

Private build 0.4.3 proposes the top three recorded websites by estimated browsing time in Highlights, skipping excluded sites. The shortlist is derived from the selected daily or weekly period and does not require catalogue membership. Numbers only remains the default, and the exact names and any eligible site joke require explicit approval. The separate reviewed exact-key site humor catalogue is unchanged.

Strict typecheck, all 55 tests and the production build passed. The revised tests first reproduced the catalogue-filtered shortlist, then verified actual ranking, deterministic ties, exclusions, fewer than three names, all names hidden before approval, and the distinct site-joke gate. The packaged sharing matrix passed in disposable offline Brave, including the 63 standard combinations, the revised partial-period cases and a synthetic leading-three list entirely outside the site humor catalogue. Browser checks showed zero names before approval, exactly three after approval, none after Hide all, an adjusted list after exclusion and no unreviewed joke. PNG byte equality, stale preview safety and native mock paths passed. No extension-origin HTTP(S) events appeared. [Synthetic Highlights editor](review/synthetic-actual-highlights.png). No change to permissions or ordinary-profile data; Phase 5 and publication remain separately gated.

---

# Personality eligibility follow-up · 18 December 2026

Private build 0.4.2 implements the user's approved aggregate-only personality eligibility. A daily or weekly character can be earned from retained accepted statistics even with no complete comparison quarter or partial historical coverage. The existing minimum time, site and visit thresholds, weekly active-date minimum, character priority and eight patterns apply. Comparison coverage and receipt missing-time labels are retained. The UI uses friendly threshold messages and a gentle fallback when no character pattern matches. Existing retained records can yield a character immediately.

- Strict typechecking, all 54 tests across seven files and the production build passed. The revised tests first reproduced the previous suppression, then verified a synthetic Channel Surfer from accepted aggregate statistics with zero complete quarters on both current and historical daily and weekly periods, and confirmed a missing comparison window still suppresses the comparison. The worker export check recognizes an earned character on a partial date.
- `python3 tracker/scripts/sharing-check.py` passed in a disposable offline Brave profile with all 63 standard sharing combinations, plus a historical partial date with zero complete observation quarters, earned character in the actual receipt, an actual personality-only download, and an actual Square receipt with four approved names, included character and missing-time marker. Preview/download byte equality, stale preview invalidation, disclosure controls, name collision refusal and native mocked delivery tests passed. No extension-origin HTTP(S) events were observed.
- [Synthetic partial receipt](review/synthetic-personality-partial-receipt.png) and [character-only print](review/synthetic-personality-partial-print.png). Both use synthetic records. No real activity or ordinary profile was accessed. The production manifest remains on the existing five required permissions and optional notifications grant. Phase 5 and release remain separate.

---

# Receipt reminder follow-up · 17 December 2026

Private build 0.4.1 adds the authorized opt-in daily receipt reminder. The default clock time is 22:00 in the fixed reporting time zone. Settings allows the user to change the time independently, enable notifications, and disable them. Existing personality eligibility remains unchanged.

- Strict TypeScript and the production WXT build passed. All 53 tests across seven files passed, including encrypted schema 1/2 migration to schema 3, reporting-zone scheduling, fractional offsets, DST gaps and repeats, default-off behavior, permission gating, duplicate/stale alarms, missing activity, pause/resume, revoked permission, deletion during preparation, and reset. The manifest retains the five existing required permissions and declares `notifications` only in `optional_permissions`.
- `python3 tracker/scripts/reminder-check.py` passed in a disposable offline Brave profile. The real Settings control initially showed 22:00, accepted a different time while the reminder was off, fit 360 px, and kept the alarm absent after a simulated declined permission and an actual refused worker enable command without permission. The fresh optional permission prompt did not complete in headless Brave. No extension-origin HTTP(S) requests were observed.
- `python3 tracker/scripts/reminder-grant-check.py` granted notifications in a test-only disposable install and upgraded the same test profile to the unmodified production manifest with optional permission. Brave retained that previously granted permission. The Settings enable action scheduled a real one-shot alarm. Pause cleared it, resume repaired it. With encrypted synthetic activity and an adjusted upcoming clock minute, the actual alarm created the generic notification (the notification API returned its fixed ID) and scheduled the next date. Disable cleared the alarm and removed the optional permission. OS-level banner appearance, fresh headed permission-prompt approval and actual native notification click remain to be verified. The click-to-receipt route is covered by the synthetic adapter test. No real browsing, ordinary-profile installation, or public release occurred.
- The final 0.4.1 `IR_QUICK=1 node tracker/scripts/brave-smoke.mjs` regression passed in a fresh Brave profile. It covered consent, positive synthetic foreground time, the actual 376 × 504 px toolbar, daily/weekly receipt downloads, all four recap scenes, encrypted storage canaries, archive controls, pause, date deletion, normal and damaged-key reset, and zero HTTP(S) netlog events attributed to the extension. An earlier run passed app assertions but the netlog had not finished flushing; the harness now polls for the complete log after browser close.
- [Synthetic Settings reminder](review/synthetic-reminder-settings.png). This capture uses a changed time of 21:45 in Asia/Calcutta. The initial value is 22:00. The real alarm trace uses only a disposable test profile; it does not change the system clock.

The reminder does not wake a closed browser or a sleeping device. Delayed alarms more than 15 minutes late are skipped. A day without recorded time has no reminder, and tracking paused or reset prevents delivery. Notification display remains under browser and operating-system control. Phase 5 and broader release testing remain separately gated.

---

# Phase 4 verification · 17 December 2026

Private build 0.4.0 implements the authorized sharing experience with frozen real-data snapshots and the approved prototype layout, eight original local illustrations in all three color variants, three social-ready formats and explicit disclosure controls. All browser validation used disposable profiles and synthetic records or a visibly fictional native capability test file. The Phase 1B prototype remains isolated.

## Build and automated checks

| Check | Observed result |
| --- | --- |
| `npm run typecheck` | Pass, strict TypeScript |
| `npm test` | 48 passing tests across 6 files |
| `npm run build` | Pass, WXT MV3 0.4.0 package, approximately 1.78 MB unpacked and 1.22 MB compressed |
| Manifest | `tabs`, `idle`, `storage`, `alarms`, `favicon`; incognito denied; no host access, downloads/clipboard grants, content scripts, external messaging, or remote code/assets |
| Public projection | Numbers only, explicit reviewed Highlights, individual choices, linked joke removal, global Off and exact-key matching, raw hidden-time reconciliation, selection caps, personality-only strict two-field model and no unearned character |
| Delivery | Exact PNG File payload, cancellation without download, unsupported/expired activation, stale generation, failed native chooser, and an export check fenced against a queued deletion |

The PNG renderer uses locally loaded Geist fonts and existing character artwork. The editor uses the same reviewed blob for both actions, with file modification time fixed to zero for native handoff. No reveals are persisted. Each action calls the existing worker export check and validates the current editor identity before delivery. The build reports the existing Vite large-chunk and Lucide directive warnings.

## Packaged sharing checks

`python3 tracker/scripts/sharing-check.py` passed with Brave 159.1.101.63 and Chrome for Testing 159.0.8154.6 on macOS 27.2.1 arm64. Each profile tested 27 daily and 27 weekly receipt combinations (three styles × three ratios × Numbers only, Highlights and Choose websites) and nine personality-only combinations. For each of the 63 actual downloads, the PNG dimensions, safe filename, allowed technical PNG chunks and byte identity against the preview were checked. The tests covered large counts, a long canonical name, cap enforcement, hidden-name collision refusal, exact-name and related joke removal, all sites shown, one hidden site, global Off, partial historical coverage and font failure with retry. Changing a hidden name at fixed selected inputs yielded the same PNG bytes. An earned character produced identical personality-only pixels from different dates and counts. The accessible text equivalent contains only the drawn content, including the approved illustration description.

The mock native chooser in the packaged document received exactly one PNG File with the same bytes and filename as the preview. Cancellation and rejection were exercised, repeated clicks were fenced, the unsupported-capability mock and rejected chooser both provided the actual Save PNG manual fallback, and deletion during both render and delivery preparation cleared old pixels and blocked stale handoff. The editor fit 1200 px and 360 px viewports. No page errors, remote page requests or HTTP(S) netlog events attributed to the extension were observed in these offline synthetic profiles.

The final 0.4.0 package also passed the existing quick Brave regression (`IR_QUICK=1 node tracker/scripts/brave-smoke.mjs`). Observed default-off consent, one positive synthetic foreground estimate, private-window denial, 376 × 504 px actual toolbar with the receipt action visible, day/week navigation, private date controls, daily and weekly Numbers only export, all four recap scenes, encrypted storage canaries, prospective archive and confirmed disable, pause, date deletion, reset and damaged-key recovery. The short trace added 1,019 ms over 1,021 ms and made no natural suspension claim. No matching HTTP(S) netlog events were found.

## Native chooser on macOS

`python3 tracker/scripts/native-share-check.py` tested the actual `navigator.share` and `navigator.canShare` capability in headed disposable Brave and Chrome for Testing extension documents. Both supported a PNG File. Each was invoked with a deliberately fictional, labeled PNG, entered a pending chooser operation, and returned `AbortError` on dismissal. Brave needed a switch to a blank test tab and Escape on a repeat run. No destination was selected or image published. The actual target-specific transfer result remains untested by design. Native delivery is capability-checked per reviewed File on the current browser. Unsupported or failed native sharing leaves the user-directed Save PNG path and manual upload instructions available. The operation requires transient user activation after freshness validation. See the [Web Share API](https://www.w3.org/TR/web-share/) and [Navigator.share](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share).

## Synthetic visual review

[Desktop editor](review/synthetic-phase4-editor.png), [360 px personality editor](review/synthetic-phase4-personality-mobile.png), [Original Square with selected websites](review/synthetic-phase4-original-square.png), [Midnight Portrait with Highlights](review/synthetic-phase4-midnight-portrait.png), [Terminal Story personality](review/synthetic-phase4-terminal-personality-story.png). These files contain synthetic values only. All styles and sizes were checked through the matrix. Story text uses the provisional central safe zone. Actual social-app overlay/crop checks and screen reader/200% zoom review still need controlled evaluation.

## Remaining gates

The historical Phase 2 physical lock, media, sleep/wake, restart and focus matrix, expanded storage failure and broad browser-level network checks remain pending. Full public Chrome compatibility, minimum supported version, Windows/Linux coverage, accessibility and social target crop evaluation remain release gates. The private sharing build is available for controlled synthetic review. Phase 5, ordinary-profile installation, participant studies, and publication require separate authorization.

---

# Private build 0.3.1 · UI and local icons follow-up · 17 December 2026

The owner authorized five targeted improvements after Phase 3. The chart clarification requires only an hour-range and estimated-duration tooltip, so the tracking schema and collection stay the same. The existing encrypted detailed history and domain-free archive remain compatible.

- Daily bars have full-height hover and focus targets, floating hour ranges and durations, a keyboard-dismissable tooltip and the existing text table. No hourly site attribution was added.
- Enabled buttons, links, native selects, date controls, checkboxes, radio controls and disclosure summaries use a pointer cursor. Short surfaces fill the viewport with natural document overflow; longer pages still scroll.
- The existing Original Portrait Numbers only PNG can include its earned character, fixed title and caption. The checkbox can remove it before review/save. No website names or private evidence are in the projection. [Illustrated synthetic preview](review/synthetic-illustrated-preview.png).
- The supported favicon permission is added for the private popup and overview after verification. The endpoint is extension-local and the source is the browser's own cache. Use grouped HTTP(S) roots and conventional www roots only; compare the default icon against fixed reserved `.invalid` roots. Cold, unavailable or unreadable icons use the monogram. No icon enters a shareable image.

Strict TypeScript, 40 tests across five files, and the production WXT build passed. The generated manifest contains `tabs`, `idle`, `storage`, `alarms`, `favicon`, incognito denial, and the original restricted CSP. No hosts, content scripts, web-accessible favicon endpoint, history access or remote icon URLs were added.

`python3 tracker/scripts/favicon-check.py` exercises a disposable profile, packaged copies with and without the favicon grant, synthetic loopback HTTPS root and www site visits, local cached images, unknown/default icons, offline access, permission removal, and permission warning comparison using Chromium’s own warning API. Brave 159.1.101.63 and Chrome for Testing 159.0.8154.6 showed the same combined warning, “Read your browsing history,” with or without the new permission. In both browsers the cold and warm cache lookups, offline results and permission removal behaved as expected. Test captures contained no matching extension-origin HTTP(S) or icon-related DNS resolver events. The no-network evidence is limited to the isolated browser profiles and synthetic checks; the release browser matrix remains pending.

Both browsers passed the packaged UI checks for warm and www-root cached icons, cold monograms, hourly tooltip hover/focus and dismissal, enabled pointer cursors, illustrated preview and removal checkbox, short-page overflow and long-page scrolling. The final Brave run also downloaded the illustrated 1080 × 1350 PNG and verified identical decoded pixel hashes for the displayed preview and saved file. The actual toolbar target was unavailable through Playwright in the follow-up; the same SiteIcon component is used in the toolbar and verified overview, and the prior Phase 3 actual-toolbar measurements remain documented below. The UI check used authenticated synthetic records in a paused disposable profile. The prior tracking lifecycle gates remain applicable. A subsequent clarification adds the specific reason when no browsing personality is available, with the original character eligibility preserved. Strict typecheck, 41 tests, production build and the disposable Brave eligible/empty-period UI regression passed. The subsequent matching contributor markers and strip/row highlighting passed the packaged 376 px popup-document checks in Brave, including the pooled remainder, percentage tooltip and keyboard dismissal. [Synthetic popup](review/synthetic-matching-strip.png).

---

# Phase 3 verification · 17 December 2026

Private build 0.3.0 implements real-data personal views using the approved prototype’s local artwork, typography and surface layouts. The fictional demo and its fixtures remain separate. Validation used disposable profiles, loopback test websites and synthetic records only.

## Build and automated coverage

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass, strict TypeScript |
| `npm test` | 37 passing tests across 5 files |
| `npm run build` | Pass, WXT MV3 package, approximately 1.52 MB before compression |
| Manifest and bundled assets | Four approved permissions, incognito denied, local assets, no host grants, external messaging, content scripts, favicon grant or history access. No fictional activity fixtures bundled. |

Phase 3 tests cover unioned weekly sites, raw-time reconciliation, daily and weekly comparison windows, all eight character rules and tie priority, exact-site voice fallback and Off, encryption of prospective summaries, independent retention at exact 7/30/90/365 and 400-date boundaries, delete and disable/re-enable, migration of sealed schema 1 history and reset after key loss. The prior 27 tracking and storage tests remain green. Migration preserves tracking consent and status, breaks the old cursor and initializes observations and site humor off for existing profiles. At the time of that verification, ongoing character eligibility also required a confirmed complete quarter. Private build 0.4.2 supersedes that eligibility gate.

## Browser checks

Full and quick checks on Brave 159.1.101.63 and a quick compatibility check on Chrome for Testing 159.0.8154.6 used the scripted disposable browser profile. Brave's full trace observed natural worker suspension without attaching an inspector, then 36,066 accepted milliseconds over an elapsed 36,085 milliseconds in a single synthetic foreground interval. An earlier full attempt did not observe suspension and discarded part of the interval. This is limited timing evidence.

The full Brave run and an earlier successful Chrome for Testing run exercised affirmative consent, private-window denial, real grouped synthetic foreground activity, day/week navigation, 360 px receipt reflow, actual 376 px toolbar popup, light and dark system appearance, the local daily Numbers only 1080 × 1350 preview and download, encrypted raw storage audit, pause, four manually navigated recap scenes with synthetic encrypted historical aggregates, the weekly Numbers only preview, prospective archive enable and confirmed disable, date deletion, reset, and recovery reset after removing the key. No matching extension-origin HTTP(S) events appeared in the captured netlogs. The Vite module-preload compatibility helper references only local production chunks, and the extension CSP blocks connection requests.

The actual toolbar layout in the full Brave trace and final quick Brave trace was 376 × 500 CSS pixels, with four contributor rows and the entire receipt action visible. The final quick Brave trace also verified the eligible recap shortcut in the actual toolbar opening the dedicated recap page. Two subsequent Chrome for Testing reruns of the final package did not establish the first synthetic foreground interval, even after bounded explicit activation retries. The last observation was checking; the tracker credited no uncertain time. The earlier Chrome run passed the personal-view and archive checks, but full final-package Chrome foreground compatibility remains unresolved. The test profile was removed after each run. No ordinary-profile installation, network transmission, study or release occurred.

## Synthetic visual review

All captures use the disposable profile's test sites and synthetic aggregates. [Toolbar dark](review/synthetic-phase3-popup-dark.png), [toolbar light](review/synthetic-phase3-popup-light.png), [day overview](review/synthetic-phase3-overview.png), [week overview](review/synthetic-phase3-week.png), [private receipt](review/synthetic-phase3-receipt.png), [360 px receipt](review/synthetic-phase3-receipt-mobile.png), [Numbers only](review/synthetic-phase3-numbers-only.png), Weekly Wrapped [scene 1](review/synthetic-phase3-wrapped-1.png), [scene 2](review/synthetic-phase3-wrapped-2.png), [scene 3](review/synthetic-phase3-wrapped-3.png), [scene 4](review/synthetic-phase3-wrapped-4.png).

## Remaining gates

The Phase 2 physical lock, sleep/wake, application-switch, audio and restart matrix, expanded platform-level storage failures, broad network/DNS audit and screen-reader/zoom evaluation still need controlled verification. Chrome for Testing provides a compatibility sample, with the full release browser matrix pending. Phase 4 was still pending at the time of this historical verification. The Phase 4 results above supersede that status. No public release approval is implied.

---

# Phase 2 verification · 17 December 2026

The extension was built and checked locally on macOS 27.2.1 (arm64), Node 24.19.0, npm 12.2.2 and Brave 159.1.101.63. The isolated smoke profile used a loopback server and synthetic example.com activity. No ordinary browsing profile was opened or modified.

## Build and synthetic checks

Executed the project scripts in [tracker/](README.md).

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass, strict TypeScript including tests |
| `npm test` | 21 passing tests across 3 files |
| `npm run build` | Pass, WXT production MV3 package, approximately 980 KB before compression |

The acceptance traces were written and run before the engine existed. The final checks exercise ICANN site grouping and malformed URLs, reload/switch/blur/idle traces, same-session worker recreation and new nonces, 90-second gap cutoff, audio qualification/mute/lock, tab-event deduplication, calendar splitting including spring and fall DST, comparable quarters, retention, generated timing invariants, AES-GCM storage and stale revisions, canceled transactions, missing or corrupted key/data, unknown logical schema, explicit recovery, pause fencing during an asynchronous read, exclusion and date deletion invalidation, failed durable latch, simulated quota recovery and clock rollback.

## Packaged Brave checks

Observed in a temporary headless Brave profile from the actual onboarding and export controls. The service worker was never attached to a debugger.

| Check | Observed behavior |
| --- | --- |
| Before consent | Off with no day or site records. Welcome rendered. |
| Private windows | Manifest `incognito: not_allowed`; extension API reported private-window access false. |
| Affirmative activation | Start tracking switched to On. A loopback synthetic site yielded a positive estimate, one grouped domain and one observed tab opening. |
| Natural suspension | Worker absent after about 36 seconds. The next read woke it. Over one 36,093 ms observation period the stored estimate added 36,062 ms (31 ms below elapsed). This was one short headless trace. |
| Numbers only | Actual 1080 × 1350 preview. Printable view contained no synthetic site name. User-clicked local PNG save produced a 1080 × 1350 PNG. |
| Raw storage | Four IndexedDB records during the synthetic trace (key, revision metadata, sealed control and sealed day). No plaintext grouped domain, path or query canary detected. Key non-extractable. Chrome local storage contained only the permit latch; session storage only the nonce. |
| Pause and delete | Paused status persisted in read; open preview invalidated; the selected date disappeared after deletion. |
| Reset and damaged reset | Normal reset returned Off with no dates. Deliberately removing the disposable database's key made reads fail closed. Explicit reset returned Off. |
| Network sample | No HTTP(S) netlog event carrying the extension origin was found. Browser background traffic was constrained and external DNS resolution disabled in the synthetic profile. This is a limited netlog check. |

The build after that full run added clock-specific recovery feedback and a safer quota retry. Both paths have targeted synthetic tests. The final rebuilt package passed the quick smoke again (consent, private-window access false, positive synthetic estimate, 1080 × 1350 download, raw storage audit, pause, deletion, regular and damaged reset, and zero matching HTTP(S) netlog events). After reset the IndexedDB record count was zero and the permit latch was false. The quick variant waits one second and makes no suspension claim.

### Synthetic visual review captures

These are test-profile captures with fictional test domains and synthetic activity. They contain no ordinary user activity. The popup was rendered as a packaged extension page at 376 × 560, and the full pages at 1080 × 850. The system dark appearance was reviewed.

- [Popup](review/synthetic-brave-popup.png)
- [Private daily receipt](review/synthetic-brave-private-receipt.png)
- [Numbers only preview](review/synthetic-brave-numbers-only.png)

## Manifest and data path

The generated manifest declares exactly `tabs`, `idle`, `storage` and `alarms`, rejects incognito, and has a single background worker, popup and local options page. There are no host grants, content scripts, remote resources, external messaging, favicon grant or history access. Extension-page CSP blocks connections, frames, objects, forms and base URLs. Runtime code has no network client or production logs. The public numbers projection contains aggregate fields only; the filename uses the reporting date and product name. Runtime UI uses local font and icon assets, with bundled notices.

Both settings and daily records are authenticated and encrypted with unique AES-GCM IVs. Only the current site's committed address is transiently parsed by the Chrome adapter. The fixed reporting zone and exclusion keys reside inside sealed control. The database revision and changed records commit together. Reset uses the independent stop latch and database deletion, including when the key is missing.

## Remaining Phase 2 exit gates

The working build is ready for controlled synthetic review. The full [Phase 2 exit matrix](../ROADMAP.md#phase-2--first-working-tracker-in-a-private-build) still requires:

- A real foreground Brave window with the toolbar popup, two-window focus changes, background tabs, restored tabs and a browser restart. Full forced worker termination and alarm repair across restart need verification.
- Physical device lock, application switch, sleep and wake, input and media trials with the 3-minute default and sustained foreground sound. The short headless timer trace cannot establish long-run timing or attention accuracy. A lock or sleep test on the owner's active computer requires a separate suitable test environment.
- Expanded storage interruption tests for blocked upgrades, aborted reads and crypto failures, and platform-level quota. No schema migration is shipped beyond schema v1; newer or incompatible records fail closed.
- Detailed browser-level network and DNS checks across the full lifecycle, private-window behavior and actual permission warning review. The limited netlog and manifest checks do not prove all runtime behaviors.
- Real toolbar and accessible UI checks in light and dark themes, narrow reflow, increased zoom, keyboard and screen reader. The displayed bitmap and download were checked for this build's one format. Chrome release compatibility remains pending.

No Phase 3 features or public release were initiated.

## Dropdown consistency follow-up

On 17 December the tracker adopted the Phase 1B SelectControl and its Lucide chevron and focus styles. Its inactivity selectors preserve the prototype's 176 px width. The reporting-date selector uses the available column width for longer labels. Strict typecheck, 21 tests and production build passed again. The quick packaged Brave test checked all three surfaces (welcome, receipt date and settings) for 44 px height, 6 px radius, 14/42 px insets, an 18 px chevron and a 2 px inset focus outline. The rest of the quick smoke test passed as well. [Synthetic settings screenshot](review/synthetic-brave-settings-dropdown.png).

## Actual toolbar popup follow-up

The previous test opened popup.html as a tab at a forced 376 px width, masking an intrinsic sizing issue. Reproduced it with Brave's actual `chrome.action.openPopup()` in the isolated test profile: 216 CSS px wide with horizontal overflow. The popup document now declares its intended intrinsic width before React renders, and the live surface adopts the approved prototype's header, hero, compact tab counts, contributor strip and rows, and receipt action. It uses real grouped aggregates, including the existing partial-coverage and status indicators. The settings icon opens the fixed local settings route.

The packaged toolbar test now opens the actual action popup without overriding its viewport. With four synthetic loopback sites the measured width was 376 CSS px, height 499 px, scroll width 376 px and receipt button bottom 490 px. All four contributor rows and the entire receipt action were visible. The settings shortcut opened and rendered Settings. Both light and dark captures were inspected; the quick consent, export, storage and reset checks passed. The build and 21 tests passed.

- [Corrected toolbar, dark](review/synthetic-brave-popup.png)
- [Corrected toolbar, light](review/synthetic-brave-popup-light.png)

## Tracking status correction

The previous waiting flag conflated disabled interval eligibility with the enabled tracker. The report now exposes a volatile observation reason alongside the durable On/Paused/Off state. Eligible active and sound-only intervals, idle, lock, missing verified focus, excluded sites, unsupported sites and ambiguous observations are distinct. A report read can retry a transient focus/observation uncertainty once using a fresh anchor; the uncertain preceding interval stays discarded. The foreground filter and storage schema remain the same.

Six added code-only regression tests cover simulated browser observations, the enabled status after lost focus with existing site totals, explicit reasons, and one bounded recovery read without replaying the dropped interval. Strict typecheck, all 27 tests and the production build passed. No browser session or user profile was opened for this follow-up. The precise observation reason in the owner's Brave session and actual recovery behavior remain unverified.
