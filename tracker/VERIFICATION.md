# Weekly Wrapped light personality scene · 21 December 2026

The owner requested a warm-paper character scene in the extension and its store graphic. Scene 3 now uses the Original character art on fixed warm paper in both interface themes, with dark readable text, lime accents, matching paper transitions and a fixed light illustration stock in forced colours.

- Added Original artwork assertions for earned and fictional sample scenes. Reproduced the mismatch with the former Midnight art, then passed all four focused Weekly Wrapped tests, strict typecheck and production build.
- Verified the packaged scene with synthetic browsing in a disposable offline Brave profile: light and dark outer themes, 360 px reflow, reduced motion and forced colours. Captured the updated four-scene graphic and contact sheet as 24-bit RGB PNGs, with the store screenshot at 1280 × 800.
- Confirmed the manifest, background worker and 453 historical artifact files are byte-identical. Main build and established Reload mirror match; the 47-entry canonical upload ZIP passed integrity and byte comparison. No ordinary-profile installation or submission occurred.

---

# Config description rebuild · 21 December 2026

Rebuilt the approved live build after the owner's `wxt.config.ts` description update. `npm run typecheck` and `npm run build` passed, with the existing bundle-size and Lucide directive warnings. The generated manifest differs from the previous live manifest only in `description` (130 characters); version remains `0.6.1`. The background worker and all 453 historical artifact files remain byte-identical.

The canonical `.output/internetreceipt.zip` contains 47 files (1,304,921 bytes). ZIP integrity, exact entry names and every entry's bytes match `.output/chrome-mv3/`. The established `.output/ux-phase-a/chrome-mv3/` Reload mirror matches the live build byte for byte. No application behavior changed, so browser interaction checks and unit tests were not rerun. Existing Chrome, accessibility and submission prerequisites below remain open. No submission or publication occurred.

---

# UX phase K (Chrome Web Store compliance & closeout) · 21 December 2026

Following owner approval of Issues 1, 2, and 3, Issue 4 finalized Chrome Web Store submission documentation with zero application code changes or rebuilds:

- **Issues 1-3 preserved in staged candidate (`tracker/.output/ux-phase-k3/chrome-mv3/`):** Plain-English onboarding disclosure above `Start tracking`, bundled offline `privacy.html` / `privacy.css` linked from onboarding and Settings (12/12 automated checks + owner review); voluntary controls, pre-start Focus completion popup disclosure, and CWS reviewer notes (11/11 manual checks + owner review); production name `InternetReceipt` and browser-neutral UI copy (5/5 manual checks + owner review, `manifest.json` unchanged except `name`, `background.js` SHA-256 unchanged from pre-Phase-K `0.6.1` baseline).
- **Issue 4 submission materials documented in [PRIVACY.md](../PRIVACY.md#chrome-web-store-submission-worksheet):** Added copy-paste-ready CWS Developer Dashboard declarations for Single Purpose, individual permissions (`tabs` including `activeTab` insufficiency, `idle`, `storage`, `alarms`, `favicon`, and optional `notifications`), remote code (`No`), Limited Use certifications, Privacy Practices questionnaire (`Web history` and `User activity` marked Yes because local-only storage counts as data handling under official CWS User Data policy; `"I do not collect any user data"` left unchecked), and CWS reviewer testing instructions, cross-checked against current `developer.chrome.com` policy documentation.
- **Live main build updated:** Built `tracker/.output/chrome-mv3/` and mirrored byte-for-byte into `tracker/.output/ux-phase-a/chrome-mv3/` (`diff -rq` matched `ux-phase-k3/chrome-mv3/` with zero differences, `background.js` SHA-256 `377d1c95b0e32ab7d0c9e5c4b07984ebeb9ebb5de636610aa9f791767453aa5e` unchanged vs `ux-phase-j`, `manifest.json` changed only `name` to `InternetReceipt`), while preserving `ux-phase-j`, `ux-phase-k1`..`k3`, earlier phase snapshots, and `internetreceipt-private-0.6.1.zip`.
- **Canonical upload ZIP (21 December 2026):** At the owner's request, `npm run build` now replaces `.output/internetreceipt.zip` after building production assets and notices. Packaging validates ZIP integrity, entry names and every entry's bytes against `.output/chrome-mv3/` before replacing the previous ZIP. This is the stable upload path for future live builds. The earlier phase-specific upload ZIP was removed; historical validation artifacts remain preserved.
- **External prerequisites before submission:** Live hosted static `https://...` privacy policy URL in the CWS Developer Dashboard, final CWS listing text/fictional screenshots, and real Google Chrome compatibility/screen-reader/200% zoom checks.

---

# UX phase J (Weekly Wrapped) · 20 December 2026

Private candidate for the owner-authorized Weekly Wrapped phase. [Acceptance cases](review/ux-phase-j/acceptance.md) were written before implementation. See the [review guide](review/ux-phase-j/REVIEW.md) and [roadmap closeout](../UX-POLISH.md#phase-j-closeout--20-december-2026).

- Strict `npm run typecheck` and **260/260 tests across 26 files** passed (including new `tests/ux-weekly-wrapped.test.tsx` covering `splitPosterDuration`, `weeklyRhythm`, `splitCharacterTitle`, steady pending frame, sparse factual fallback, manual 4-scene stepping, Two Inks one-shot hook, share-route return to Weekly, and skipping double paper release on immediate `View receipt`).
- Isolated production build passed (45 files, existing Vite chunk-size and Lucide directive warnings remain) and was staged at `.output/ux-phase-j/chrome-mv3/` plus mirrored identically into `.output/ux-phase-a/chrome-mv3/`.
- `python3 tracker/scripts/ux-phase-j-check.py` passed in disposable offline headless Brave with zero page errors and zero remote HTTP(S) requests ([results.json](review/ux-phase-j/results.json)):
  - **Four-scene manual story & route continuity.** Verified `01 / 04` (`Your week online.`, 7-day Mon-Sun rhythm strip, peak-day callout) -> `02 / 04` (`Your regulars.`, top 3 proportional bars, verbatim `weeklyShift`) -> `03 / 04` (`The Tab Collector`, Two Inks `.ink-detail` firing once without replay on `ArrowLeft` -> `ArrowRight`, Midnight art inside viewport) -> `04 / 04` (`Keep the week.`, mini receipt, `Make a shareable receipt` -> `← Weekly Wrapped` returning to Scene 4, and `View receipt` skipping a second `.release` animation). Zero worker commands issued while stepping through Wrapped.
  - **Sparse & ineligible sample preview.** Verified 3-active-date week (`45 min`, 4 dashed missing-day gaps, 2 sites in Regulars, `"A week in numbers."` factual ledger with zero silhouette), ineligible week (`< 3` active dates) launching the isolated `Preview sample week` (`Fictional sample · Not your data`, `18h 42m`, `The Tab Collector`, `Fictional sample` mini receipt, zero worker commands, and `Exit sample preview`), and `Escape` returning to `Overview` with the `Week` period preserved.
  - **All 8 character thread contacts & accessibility media.** Verified bespoke Scene 3 thread geometry across all 8 characters, dark outer theme, `1280` / `360` / `320 px` zero horizontal overflow, `prefers-reduced-motion: reduce` (zero running animations), and `forced-colors: active`.
- [Artifact audit](review/ux-phase-j/artifact-audit.json) confirms `background.js` and `manifest.json` match the immutable `0.6.1` baseline (`validationZipSha256`: `05aa025014d8daffd4e9b2952869b3e2001b4eb5b6c71f9c76a7d0ac449093a4`), `.output/ux-phase-a/chrome-mv3/` matches `.output/ux-phase-j/chrome-mv3/` across all 45 files, and all earlier preserved candidates remain unchanged.

Owner visual/tactile review, manual screen-reader and 200% browser zoom checks, and Chrome release compatibility verification carry forward into Phase K. No ordinary-profile installation, tracking benchmark rerun, or release occurred.

---

# UX phase I (Onboarding) · 20 December 2026

Private candidate for the owner-authorized Onboarding phase. [Acceptance cases](review/ux-phase-i/acceptance.md) were written before implementation. See the [review guide](review/ux-phase-i/REVIEW.md) and [roadmap closeout](../UX-POLISH.md#phase-i-closeout--20-december-2026).

- Strict `npm run typecheck` and **256/256 tests across 25 files** passed (including new `tests/ux-onboarding.test.tsx` covering G13a first-install disclosures/state preservation/isolated sample and G13b failed-start guard, empty state, pinning hint, 5-stop tour, and paused Settings replay).
- Isolated production build passed (45 files, existing Vite chunk-size and Lucide directive warnings remain) and was staged at `.output/ux-phase-i/chrome-mv3/` plus mirrored identically into `.output/ux-phase-a/chrome-mv3/`.
- `python3 tracker/scripts/ux-phase-i-check.py` passed in disposable offline headless Brave with zero page errors and zero remote HTTP(S) requests ([results.json](review/ux-phase-i/results.json)):
  - **First-install viewport & themes.** Verified `scrollHeight <= innerHeight` and `scrollWidth <= innerWidth` at `1280×800` in both light and dark modes with `How it works` and `Privacy & defaults` expandable disclosures preserving adjusted retention, unchecked archive toggle, and `Maybe later` deferral.
  - **Pre-consent sample (`Keep One Line Private`).** Verified `Open` → `Discover` → `Hide` (`Include example.com` / `Hide name`), `0` worker commands during all steps, and `Escape` returning focus to `[data-welcome-sample="trigger"]`.
  - **Post-consent empty state, pinning hint & 5-stop tour.** Verified `Start tracking` opens Overview with `Your first receipt is waiting for its first line.`, dismissible `PinningHint`, 5-stop `GuidedTour` (`0` worker commands, header `[data-tour-target="true"]` highlights, interactive Day/Week & 20m→30m budget & Hide name previews), `Settings → Appearance & voice` `Replay tour` while `Paused` with `Escape` focus return, `376 px` popup empty state, `760/360/320 px` reflow, reduced motion, and forced colours.
- [Artifact audit](review/ux-phase-i/artifact-audit.json) confirms `background.js` and `manifest.json` match the immutable `0.6.1` baseline (`validationZipSha256`: `05aa025014d8daffd4e9b2952869b3e2001b4eb5b6c71f9c76a7d0ac449093a4`), `.output/ux-phase-a/chrome-mv3/` matches `.output/ux-phase-i/chrome-mv3/` across all 45 files, and all earlier preserved candidates remain unchanged.

Owner visual/tactile review, manual screen-reader and 200% browser zoom checks, and Chrome release verification remain open. No ordinary-profile installation, tracking benchmark rerun, or release occurred.

---

# UX phases E+F+G · 20 December 2026

Private candidate for the owner’s combined request. [Acceptance cases](review/ux-phase-efg/acceptance.md) were written before implementation. See the [review guide](review/ux-phase-efg/REVIEW.md) and [roadmap closeout](../UX-POLISH.md#phase-efg-closeout--20-december-2026).

- Strict `npm run typecheck` and 32 tests passed in `sharing.test.ts`, `ux-reporting.test.tsx`, `phase3.test.ts` and `valuation.test.ts`. The isolated production build passed with existing large-chunk and Lucide directive warnings. Compared with D+H, the shared script grew 2,332 bytes. Popup entry size and shared stylesheet bytes were unchanged. Options added 2,801 script bytes and a separate 7,407-byte stylesheet.
- `python3 tracker/scripts/ux-phase-efg-check.py` passed in disposable offline headless Brave with fictional records, blocked favicon lookups and synthetic character reports. [Machine results](review/ux-phase-efg/results.json) show no page errors or remote requests observed on the tested extension page.
- **E.** Inspected nine receipt formats, the original proof, 320 px dark view and withdrawn state. Highlights proposed three with zero visible. Delayed encoding after joke approval, hid all and returned the old image last. Revocation, absent equivalent and unavailable delivery were checked before replacement. The local PNG download matched the current URL and blob length. Also checked name caps, character and observation switches, zoom, personality, valuation acknowledgement, simulated missing fonts and Retry, expiration and Refresh, simulated unsupported and cancelled native sharing, keyboard selection, forced colours and 320–1180 px containment.
- **F.** Compared the 520 ms full release with the 280 ms quiet cut in the [fictional replay](review/ux-phase-efg/compare.html) at 1140 and 740 px, short and long, light and dark. Automated normal-speed playback and inspected still frames. Corrected an early seam at the top edge. Packaged checks covered stationary text rectangles, no commands on ordinary entry, a fresh direct receipt, reload and focus, week entry, day selection, repeat navigation, interruption by Tab, scroll or reduced motion, and forced colours.
- **G.** Inspected all eight details on two stocks with Voice Off. Verified one accessible image, immediate interruption, below-fold stillness and manual Wrapped entry without replay. The initial arrow transition missed its accent because the listener captured an earlier scene. Corrected and reran that path.
- The [artifact audit](review/ux-phase-efg/artifact-audit.json) confirms the established Reload mirror matches E+F+G and the worker and manifest match validation. The validation ZIP, unpacked build, original A, A.1, B+C and D+H are unchanged. No changes to accounting, permissions, deletion, diagnostics, PNG renderer, public projection or delivery adapter.

Owner motion preference, manual screen reader and 200% browser zoom, actual OS chooser and Chrome release checks remain open. No external handoff, ordinary-profile installation or release.

---

# Radio CTA accent · 20 December 2026

The owner requested radio buttons in the primary CTA colour. Shared `interaction.css` now assigns native radio inputs `accent-color: var(--action)` and uses the platform Highlight accent in forced colours. Native appearance, selection, disabled states, segmented choices and focus remain intact.

Strict typecheck and isolated production build passed (existing bundle-size/Lucide warnings remain). A focused inline packaged check in disposable offline Brave verified exact computed accent/CTA colour equality in light/dark, native arrow-key selection and focus, disabled-option skipping, forced-colours native rendering and 320 px containment. Visually inspected the site-control radio group and CTA together. Results, light capture. No new unit tests for this CSS-only refinement.

Updated D+H and its identical Reload mirror only. Manifest/background match validation; original validation ZIP/unpacked files and B+C/A.1/original-A comparisons remain unchanged. [Artifact audit](review/ux-phase-dh/artifact-audit.json). Existing manual accessibility and release gates remain open.

---

# Reflection editor refinement · 20 December 2026

The owner reported the reflection editor as a cluttered input box. The packaged pre-fix capture reproduced a shared focus outline overriding the paper field (before). Updated only reflection markup and the private paper writing styles: ruled area, underline focus, concise prompt and associated optional label, automatic height where supported, aligned counter/actions and compact Save. Shared private Focus writing receives the same field treatment. No writing command or persistence changes.

- `npm run typecheck` passed. `npm test -- tests/ux-private-controls.test.tsx tests/reflections-ui.test.tsx` passed **9/9 tests in two files**.
- Isolated production build passed with the existing bundle-size and Lucide warnings.
- `scripts/ux-reflection-check.py` passed in disposable offline headless Brave. Reproduced the original outlined field, then checked focused field presentation, long/multiline text, saved feedback, focus return, Escape, reduced motion and forced colours. Inspected 1180/360/320 px receipt writing in light/dark with no horizontal overflow. Visually inspected the new desktop and narrow ruled-field captures. Results, receipt context, narrow editor.
- Updated `.output/ux-phase-dh/chrome-mv3/` and its identical `.output/ux-phase-a/chrome-mv3/` Reload mirror. Preserved original validation ZIP/unpacked files and B+C/A.1/original-A comparisons; manifest and worker still match the immutable validation build. [Artifact audit](review/ux-phase-dh/artifact-audit.json).

Manual screen-reader and 200% browser-zoom review remain open. Earlier D+H completion and Chrome release limitations remain open. No ordinary-profile installation or release.

---

# UX phases D+H · 20 December 2026

The owner authorized private controls and Focus completion together. [Review guide](review/ux-phase-dh/REVIEW.md), [acceptance examples](review/ux-phase-dh/acceptance.md), [roadmap closeout](../UX-POLISH.md#phase-dh-closeout--20-december-2026).

- `npm run typecheck` passed. `npm test -- tests/ux-private-controls.test.tsx tests/ux-focus-completion.test.ts tests/ux-reporting.test.tsx tests/reflections-ui.test.tsx tests/valuation.test.ts tests/focus.test.ts` passed **48/48 tests in six files**. Covered partial note/rule commit and retry, failed valuation save/disable, composition, failed drafts, date fencing, failed/stale Focus lists, witness matching/one-shot consumption and existing reporting/reflection/Focus/valuation behavior.
- A first regression run caught an introduced site-dialog unmount on ordinary invalidation; restored the existing draft-preserving behavior before the final passing run. Packaged checks also drove corrections to saved-feedback focus across a redacted read and global input interruption of the completion effect.
- Isolated production build passed with existing bundle-size and Lucide directive warnings. No direct build into the immutable validation path.
- `python3 tracker/scripts/ux-phase-dh-check.py` passed in disposable offline headless Brave using fictional records and presentation-only Focus reports. Actual packaged UI verified partial-save wording and recovery, failed valuation draft retention, deliberate writing focus, confirmed Saved feedback/focus return, reminder draft/saved time, diagnostic enable/refresh/clear/disable, paused restrictions and Focus fields. Verified a witnessed timed effect, still early/delayed/unavailable results, open divider acknowledgement, no automatic accomplishment focus, interruption by input, no replay, reduced-motion/forced-colour fallback, later return and 320/360/760/1180 px containment in light/dark. The repeated-report command sequence remained the existing `read`, `focusViewed`; the effect adds no worker calls. [Machine result](review/ux-phase-dh/results.json). Visually inspected witnessed completion, the 320 px dark still composition, partial-save dialog and failed valuation form.
- Running the same initial partial-save assertion against preserved B+C reproduced its missing explanation after the note had already committed (expected failure). No baseline artifact was edited.
- D+H is staged at `.output/ux-phase-dh/chrome-mv3/` and copied identically into `.output/ux-phase-a/chrome-mv3/`. Manifest and background remain byte-identical to 0.6.1; original validation ZIP/unpacked files and B+C/A.1/original-A comparisons remain unchanged. [Artifact audit](review/ux-phase-dh/artifact-audit.json).

No accounting, storage, data collection, diagnostic aggregation, badge, reminder re-arming, permissions, print renderer or public delivery changes. No ordinary-profile installation, worker inspector, comparative tracking rerun or release. Owner visual approval, a real end-to-end foreground timed finish/chime/popup, manual screen-reader/200% zoom and Chrome release checks remain open. G10’s broader intervention engine coverage retains its existing evidence. E–G and I–K remain separately gated.

---

# Checkbox and report-surface refinement · 20 December 2026

The owner requested CTA-coloured checkboxes without hover and reported a remaining Day/Week flash. Inspection found the earlier fix preserved the controls but still unmounted Overview/Paper and inserted a generic loading box. The week-range line also appeared only in Week, changing the heading height.

**Changes.** Shared checkbox faces now use `--action` lime with a dark tick and static border. Removed the label hover/press effects and checkbox press outline. The native checkbox input, label, checked/disabled semantics and focus ring remain; forced colours return to the platform checkbox. Overview and the actual paper article now remain mounted through delayed/error reads with old private values withdrawn. Pending surfaces hold their measured prior height, preserve the paper stock/cut edge and disable report interactions; the week-range line is reserved in both modes. Removed the generic placeholder and the Overview period key that forced remounts. Routine same-date reflection drafts, latest-read fencing, consent-off removal and the Type date removal remain intact.

**Focused evidence.**

- Revised acceptance checks first failed on three existing unmount paths before the fix. `npm run typecheck` passed. `npm test -- tests/ux-reporting.test.tsx tests/reflections-ui.test.tsx` passed **12/12 tests in 2 files**, including mounted surface identity, redacted pending/error content, superseded reads, invalidation, consent-off removal and reflection drafts.
- Isolated `npm run build` passed; existing bundle-size and Lucide warnings remain.
- Updated `scripts/ux-phase-bc-check.py` passed in disposable offline headless Brave. Verified identical input/label faces before/after hover for checked and unchecked boxes in light/dark; the checked fill matches its CTA accent token. Keyboard focus and native forced-colours appearance passed. Held Day/Week reads on both surfaces kept the same report/control DOM nodes and their heights within 1 px while excluding the previous fictional site name. Existing calendar, error/retry, 320–1180 px, dark/still/forced-colours, chart drill and popup readout checks also passed. A direct focus probe is used because the native browser tab-order setting did not return the checkbox via a Tab/Shift+Tab round trip.
- Visually inspected light checkbox, dark checkbox, pending paper and pending overview.

The final B+C candidate and established `.output/ux-phase-a/chrome-mv3/` Reload copy match in every file. Worker, manifest and original artwork/fonts remain byte-identical to validation. The A/A.1 comparison candidates, original 0.6.1 ZIP digest and every original unpacked validation file remain unchanged. No accounting, badge, storage, permissions or network change. Native toolbar/physical feel and the owner's exact visible timing remain manual review; screen-reader and Chrome release checks were not repeated.

---

# Calendar refinement · 20 December 2026

The owner requested removal of “Type date”. Removed the button, native date-entry panel, draft/error state and unused styles from Overview and Receipt. The custom calendar retains keyboard selection, bounds, month navigation, period steppers, Today, Escape, outside dismissal and focus return. Updated the current design/acceptance contract to supersede the earlier native-date alternative requirement; the original B+C evidence below describes the initial implementation before this refinement.

- `npm run typecheck` passed; `npm test -- tests/ux-reporting.test.tsx` passed **7/7** remaining focused tests. Removed the obsolete native-entry test.
- Isolated `npm run build` passed with the existing bundle-size/Lucide warnings. The revised `scripts/ux-phase-bc-check.py` passed in disposable offline Brave, verifying no Type date button or native date input on either surface, plus calendar keyboard/focus, report shells, 320–1180 px containment, themes/still/forced colours, chart drill and popup readout checks. The updated 320 px Receipt calendar capture was visually inspected.
- Updated `.output/ux-phase-bc/chrome-mv3/` and copied all files identically into the existing `.output/ux-phase-a/chrome-mv3/` Reload path. Manifest and background worker still match 0.6.1 byte for byte. The A/A.1 comparisons, original validation ZIP digest and every original unpacked validation file remain unchanged. No tracking, badge, storage, permissions or data-path changes. Existing manual accessibility and Chrome release checks remain open.

---

# UX phases B+C · 20 December 2026

The owner explicitly authorized Everyday reporting and Calendar together. Private candidate `.output/ux-phase-bc/chrome-mv3/`; the existing `.output/ux-phase-a/chrome-mv3/` Reload path receives the same files. A.1, original Phase A, and the immutable 0.6.1 validation build/ZIP remain preserved. Later phases are not authorized by this change.

**Implementation.** Changed `src/ui.tsx`, `src/personal-ui.tsx`, `src/personal.css` and added `src/period-picker.tsx`. Overview and Receipt keep their heading and period controls mounted across Day/Week, date and failed reads. A requested period replaces old figures with a reserved status/placeholder; existing request tokens fence stale results. Privacy invalidations withdraw the report immediately. Routine same-date focus refreshes preserve an unfinished reflection. Chart inspection uses a shared readout, focuses the daily heading on deliberate drill-down, and restores the weekday mark on returning to Week. Pointer and keyboard inspection follow the latest input and preserve keyboard selection when the pointer leaves. Popup contributors have a fixed readout lane; simultaneous reminder actions have distinct labels and emphasis.

The custom calendar and native Type date path share retention/future bounds and Monday conversion on both surfaces. Calendar month/day exploration stays local, includes six fixed rows, roving date focus, Arrow/Home/End/Page Up/Page Down navigation, week selection, Today indication, full date labels, footer, close, Escape and outside dismissal. Native editing uses Apply/Enter, Cancel, validation and opener focus return. No missing duration is inferred and retained empty dates remain selectable.

**Focused verification.**

- Acceptance examples were written first in `tests/ux-reporting.test.tsx`. The first run reproduced the unmounted report controls and absent calendar/native UI before implementation.
- `npm run typecheck` passed. `npm test -- tests/ux-reporting.test.tsx tests/reflections-ui.test.tsx tests/sharing.test.ts` passed **21/21 tests in 3 files**. Includes leap/non-leap month clamping, year crossing, invalid dates, native Apply/Cancel, calendar-local exploration and retained empty weeks, keyboard month/week navigation, held/superseded reads, error/Retry shell identity, same-date reflection draft preservation, immediate invalidation withdrawal and consent-off frame removal.
- `npm run build` passed in an isolated staging directory, preserving the original production output. Existing Vite chunk-size and Lucide directive warnings remain.
- `scripts/ux-phase-bc-check.py` passed against the final packaged B+C candidate in a disposable offline headless Brave profile with fictional encrypted records. It exercises mounted control identity through delayed Day/Week and error/Retry reads on both screens, no commands during calendar exploration, native Apply/Cancel, keyboard/Escape/focus return, 320/360/760/1180 px layouts, dark/system theme, reduced motion, forced colours, chart inspection/drill/focus return and weekday restoration. A presentation-only validated report fixture supplies simultaneous daily/Focus reminders and two contributor segments; primary/secondary emphasis, explicit Focus receipt wording, fixed readout geometry, pointer/keyboard handoff and Escape are inspected. No ordinary profile or worker inspector is used. The first browser launch was blocked by the sandbox; subsequent runs used the authorized disposable browser execution. Focused checks exposed and corrected Escape after a disabled month boundary, a 760 px receipt calendar overflow and stale pointer dominance after keyboard focus.

**Synthetic visual evidence.** Overview calendar, Overview pending, 320 px Overview, 320 px Receipt, dark/still calendar, Receipt pending, simultaneous popup reminders. The calendar and popup captures were visually inspected.

**Boundaries.** No edits to the background, coordinator, core, browser, badge, Focus accounting, repository, protocol or manifest sources. The final packaged manifest/background worker and all original artwork/fonts match the validation baseline byte for byte. All files match the Reload mirror. The original A/A.1 candidates were checked unchanged before and after copying. The 0.6.1 ZIP still matches every original unpacked file and its SHA-256 remains `05aa025014d8daffd4e9b2952869b3e2001b4eb5b6c71f9c76a7d0ac449093a4`. No tracking experiment, extended accuracy test, new permission/dependency, storage/schema change, network path, export renderer change, ordinary-profile installation or release.

**Remaining review.** Owner review of the actual native toolbar and physical interaction feel, screen-reader speech and 200% browser zoom remain manual checks. The packaged run uses one reporting zone and fictional empty/short records; the full timezone/DST, hundreds-of-rows, cross-browser and integrated UX matrices were not repeated. Chrome release compatibility and D–K retain their existing gates. The timer/badge rollback investigation remains unchanged; B+C does not change the counting engine.

---

# UX phase A.1 refinement · 20 December 2026

The owner reported 61/62 manual checks passed on Phase A and requested these corrections before approval. The [A.1 refinement record](../UX-POLISH.md#phase-a1-refinement--20-december-2026) describes the scope and explicit Phase B gate. The separately staged candidate is `.output/ux-phase-a1/chrome-mv3/`. At the owner’s subsequent request, all 44 files were copied and hash-verified at `.output/ux-phase-a/chrome-mv3/` for Reload in place. The initial Phase A build was preserved at `.output/ux-phase-a-original/chrome-mv3/`. The original 0.6.1 ZIP and unpacked build were verified unchanged after copying.

Focused verification used [ux-phase-a1-check.py](scripts/ux-phase-a1-check.py) in disposable offline Brave profiles against the preserved 0.6.1, initial UX Phase A and refined A.1 packages. The check held the actual mutation and its existing authoritative read separately, supplied synthetic sealed fixture data, and used an explicit focus event in the headless Focus test when needed. It suspended UI callbacks for 3.1 seconds to model missed display ticks. The worker's timer state was neither edited nor time-scaled. All captures contain synthetic activity.

| Check | Observed result |
| --- | --- |
| Strict TypeScript and production build | `npm run typecheck` and isolated staged `npm run build` passed. Established Vite chunk-size and Lucide directive warnings remain. |
| Affected UI tests | `npm test -- tests/reflections-ui.test.tsx` passed **5/5**. |
| Toolbar stability | In baseline and Phase A, ordinary popup height ranged from 395.7 to 462.8 CSS px during Pause/Resume; receipt action y ranged from 333.7 to 400.8 px. Pause/Resume widths changed from 39.1 to 51.7 px. In A.1, height held 398.7 px, receipt action y held 336.7 px, toggle width held 64 px through pending command, pending authoritative read, and confirmation of both actions. Duplicate click fences, interrupted command and Retry passed. Dark reduced-motion pause/resume retained the same footprints. |
| Receipt Day/Week | A deliberately held read unmounted both period controls and paper in the baseline, Phase A and A.1. The existing `changePeriod` path is the known Phase B dependency. Added a specific stable-shell and no-flash G5 requirement. |
| Focus clock | Original and Phase A display traces showed 24:58 → 24:55 on return, then 24:54; each reinstalled the display interval three times. A.1 showed the same accurate values with **zero interval restarts**, equivalent session id, phase, anchor, deadline, elapsed and paused status throughout. The explicit return reconciliation was within a second of wall-clock expectation, before releasing the held existing read. No additional polling, worker calls or timing methodology. |
| Website form, spacing and selection | Restored both aligned forms and Focus site add row, responsive horizontal at 1180/760/420 px, stacked at 360/320 px. Restored hostname/detail/Edit hierarchy. Site modal radio hover and Focus segmented hover were visually still; radio keyboard focus and fixed radio choice geometry in forced colors passed. The Settings heading stayed at the same coordinates on rule save. Site mode descriptions reserve the appropriate wrapped slot while keeping only the active explanation visible. |
| Visual audit | Compared onboarding, Overview, private receipt, Numbers only share editor, Focus configuration, site editor/decision choices, popup and all Settings categories. Reviewed spacing improvements to disclosure paragraphs, headings, grouped fields and dialog content; preserved fixed paper and local artwork. |

**Evidence:** baseline form, Phase A form regression, A.1 form, restored saved rule, compact layout, Focus add before and after, site dialog before and after, radio hover before and after, keyboard focus, pause await-read before and after, paused, resuming, dark paused, geometry.

**Artifact audit.** Original ZIP SHA-256 remains `05aa025014d8daffd4e9b2952869b3e2001b4eb5b6c71f9c76a7d0ac449093a4`. CRC and all 44 files match the original unpacked validation directory. The A.1 manifest and worker match both earlier builds byte for byte, and all 35 packaged artwork/font/license files are identical to the baseline. No worker, protocol, schema, retention, diagnostic, permission or network behavior changes. No ordinary profile installation, release, long tracking test or comparative accuracy run.

**Remaining review.** Native popup opening and physical interaction feel on the owner's Brave are manual re-review items. The Focus test used a controlled callback delay and synthetic window focus in headless mode; the exact device-specific observation is not a captured trace. Genuine elapsed time still reconciles on return. Real reminder or site-notice withdrawal can change content immediately for privacy and correctness. Approval of A.1 remains pending. No Phase B implementation was started.

---

# UX phase A foundations · 20 December 2026

The owner authorized the [foundations phase](../UX-POLISH.md#phase-a-closeout--20-december-2026) only. The separately staged private candidate is `.output/ux-phase-a/chrome-mv3/`. The existing 0.6.1 tracking validation record below continues to describe the original artifact.

| Focused check | Observed result |
| --- | --- |
| Strict TypeScript | `npm run typecheck` passed. |
| Affected existing unit/UI checks | `npm test -- tests/reflections-ui.test.tsx tests/sharing.test.ts` passed **13/13 tests in 2 files**. |
| Production build | `npm run build` passed in the isolated staging directory. Established Vite chunk-size and Lucide directive warnings remain. Candidate contains packaged assets and third-party notices. |
| G1 · interaction | [Packaged Phase A check](scripts/ux-phase-a-check.py) passed in a fresh offline Brave profile. Measured stable hit rectangles, lime hover and inset press, disabled next-period hover/press suppression with no extra commands, rapid main navigation reversal, immediate current markers, delayed theme save, and a single Pause mutation despite a second pointer click. An existing Numbers only PNG delivery was held to inspect native disabled fieldset and pending delivery controls, then completed locally. |
| G2 · keyboard and still states | Cancel receives initial native modal focus. Tab and Shift+Tab stay in the modal or browser chrome, Escape restores the original available opener, and disabled Configure returns to the adjacent hostname field. Native radio focus, disclosure toggling, live reduced-motion change and forced-colors native select focus passed. An injected failure of an existing preference command exposed the existing interrupted recovery state and Retry recovered the prior setting. |
| G3 · layout and themes | Light and dark resting/hover states, live system changes, 320 and 360 px Focus and Overview reflow, 376 px packaged popup-document width, private warm paper, 200% actual browser zoom on the receipt, wide Settings and forced colors checked. Visually inspected synthetic screenshots. |
| G15 · preserved behavior | Existing short `diagnostics-check.py` passed against the same staged candidate, exercising default off, opt-in, aggregate JSON export with reason groups and absent example.com key, 360 px reflow, clear, pause, disable and exact time disclosure. Worker, manifest and static artwork are preserved. No new background calls were added by motion. |

**Artifact audit.** The original ZIP CRC passed and every one of its 44 files still agrees byte for byte with `.output/chrome-mv3/`. SHA-256 of `.output/internetreceipt-private-0.6.1.zip` remains `05aa025014d8daffd4e9b2952869b3e2001b4eb5b6c71f9c76a7d0ac449093a4`. The candidate worker SHA-256 matches the original `377d1c95b0e32ab7d0c9e5c4b07984ebeb9ebb5de636610aa9f791767453aa5e`, and both manifests match `e46c363525deab1a47158ff1f8357c5372217764d91a1854c1c6704be1e54a03`. Five required permissions, optional notifications, incognito denial, CSP, protocol 8, schema 6 and all data paths remain intact. The initial sandbox browser launch failed; subsequent checks used explicitly isolated, offline temporary profiles. No ordinary profile or external share target was used. Prior tracking accuracy and long-running checks were not repeated.

**Synthetic review captures:** popup rest, hover, press, dark, Settings light, Settings dark, pending Pause, native modal, 360 px segmented and disabled states, forced colors, pending proof, interrupted recovery.

**Remaining review.** Physical interaction feel, native toolbar popup opening, screen-reader speech and the full cross-browser and integrated UX matrix remain for owner or later authorized review. No signature reveals, reporting redesign, calendar, share proof redesign or other subsequent UX phase was started. Await the owner's approval before proceeding to B.

---

# Tracking transparency · 19 December 2026

**Private build 0.6.1.** Implemented the owner-authorized distinct manifest/package version, exact private Overview durations, and optional encrypted tracking diagnostics. The opt-in diagnostic field lives in the authenticated schema-6 control record; the report protocol is 8. Diagnostic storage uses fixed reason codes, daily aggregates, up to seven reporting dates and a 32 KiB serialized budget. The existing observation path, eligibility, five-second sustained sound qualification, 60-second checkpoints, 90-second gap, inactivity options, receipt formatting and public print projection remain intact.

- `npm run typecheck` and `npm run build` passed. Existing Vite chunk-size and Lucide directive warnings remain.
- Focused Vitest regression run passed **168/168 tests across 14 files** (diagnostics, accuracy, core, browser, P0, P1, repository, reflections, Phase 3, reflections UI, sharing, reminder, coordinator and P2). The new [diagnostics tests](tests/diagnostics.test.ts) cover accounting parity, delayed retrospective audio and sample latency without double counting, separate excluded/unverified durations, mid-interval opt-in clipping, unchanged browser query counts, checkpoint delivery delay, pause, reset, date deletion, clear/disable, options-only reports, strict code validation, encrypted persistence, stale/cancelled commits, seven-date retention, maximum-size aggregate validation and exact display formatting.
- [Short disposable offline Brave UI check](scripts/diagnostics-check.py) passed against the final production build: default off, version label, opt-in, explicit JSON download with reason groups and no synthetic domain, mobile 360 px horizontal fit, clear, pause, disable and exact private detail access. The initial sandbox launch was blocked; the approved temporary-profile run used an asynchronous checkbox-state wait. No ordinary browser profile was used.
- The manifest differs from the earlier hardening artifact only by version. Five required permissions, optional notifications, incognito denial and `connect-src 'none'` are preserved. Verified ZIP CRC and every entry against the unpacked directory. `.output/internetreceipt-private-0.6.1.zip` contains 44 files, 1,276,184 bytes, SHA-256 `05aa025014d8daffd4e9b2952869b3e2001b4eb5b6c71f9c76a7d0ac449093a4`. Worker SHA-256 `377d1c95b0e32ab7d0c9e5c4b07984ebeb9ebb5de636610aa9f791767453aa5e`. Earlier 0.6.0 artifacts remain available.
- No extended competitor comparisons, long browser benchmarks, physical sleep/lock trials or full-day accuracy experiments were repeated. Full-day diagnostic coverage and resource use on hardware remain to be assessed on fresh usage. No ordinary-profile installation or release occurred.

---

# Reflections implementation · 19 December 2026

Implemented [REFLECTIONS.md](../REFLECTIONS.md) across Phases R1–R3 on private build `0.6.0` (control `schema: 6`, `REPORT_PROTOCOL: 7`, `DB_VERSION = 1`), preserving all `P0`–`P2` and final hardening invariants, manifest permissions (`tabs`, `idle`, `storage`, `alarms`, `favicon`, optional `notifications`), `incognito: not_allowed`, and `connect-src 'none'`.

- **Automated checks:** `npm run typecheck`, `npm test` (**207/207 tests across 19 files**, adding [reflections.test.ts](tests/reflections.test.ts) and [reflections-ui.test.tsx](tests/reflections-ui.test.tsx) plus updated `schema: 6` / `FocusSession` / `FocusSlip` migration and boundary fixtures), and `npm run build` all passed.
  - Verified encrypted out-of-line `DailyReflectionRecord` and `SiteNotesRecord` persistence with AAD binding, zero plaintext canaries in raw IndexedDB dumps, `schema: 5 -> 6` additive migrations (`off`, `on`, `paused`, preserving `cursor`, `recovery`, `reminder`, and `Focus`), `createKey` deferral, `previousReminderResponse()` adaptation for protocol `2..6`, popup/intervention/weekly/export/summary redaction, exact 60,000 ms tracking non-interference, T11 steady-state checkpoint operation parity (zero extra reads/decrypts/puts), non-faulting `StaleRevision` / `QuotaExceededError` handling, and React UI draft preservation across failed saves and background `invalidate` events.
- **Packaged disposable browser checks (after final build):**
  - `python3 tracker/scripts/site-directory-check.py`: passed in both Brave Browser and Google Chrome for Testing.
  - `python3 tracker/scripts/priority2-check.py`: passed in Brave Browser (`Priority 2 packaged check passed: ['internetreceipt-valuation.png']`).
  - `python3 tracker/scripts/reflections-check.py`: passed in Brave Browser (`Brave packaged Reflections verification passed!`) covering Daily Reflections on Today and a prior zero-browsing date, encrypted persistence across reload, Weekly aggregate-only isolation, Focus intention omission on `options.html#intervention` and `popup.html`, durable Focus reflection survival across `FocusSlipCard` dismissal and a second session, rule-independent Website Notes survival across date deletion and atomic removal on exclusion (with disclosure), `360px` mobile layout (`scrollWidth <= innerWidth`), and `Erase everything and stop`.
- **Untested / remaining gates:** `reminder-check.py` (which verifies the `#reminder` popup flow and inline reflection hint after a real alarm trigger), `control-check.py`, `badge-check.py`, `badge-popup-check.py`, `sharing-check.py`, and `brave-smoke.mjs` were not re-run in this pass; physical macOS sleep/lock, natural multi-minute service worker suspension, and Chrome 120 release verification remain open gates.

---

# Final engineering hardening pass · 19 December 2026

**Private build 0.6.0.** The follow-up audit was addressed in the scope of [IMPROVEMENTS.md §14](../IMPROVEMENTS.md#14--final-engineering-hardening-pass-19-december-2026). Reproduced the recovery-only alarm loss, the concurrent session load error, the Focus-only expiry omission and a queued source-navigation race observed in the packaged Mindful helper. These now pass targeted regression tests. Clock validation covers cold worker startup, forward discontinuity, rollback, held permit recovery, sample/transaction revalidation and clock-gated quota repair. A temporary site-free forward-clock timestamp in trusted session storage carries the confirmation wait through worker recycling. Explicit Pause/Reset and a closed permit remain effective. The clock warning copy covers forward changes as well as rollback.

- `npm run typecheck`, `npm test` (**195/195 tests across 17 files**) and `npm run build` passed. The WXT production build retained the existing chunk-size and Lucide directive warnings.
- Exact private artifact `.output/chrome-mv3/`. All 44 production-file hashes were recorded and rechecked after the browser runs. The sorted relative-path SHA-256 digest list (each line `<sha256>  <relative-path>\n`) has SHA-256 `51a489ba15b6be3cd8e16a001f1756e018c408e09bb560f39824857526b1eeb3`.
- `background.js` SHA-256 `7ede45247a98a79e43020f16608baf7b2c6c440753d9688ab5e914eabf983e41`. `manifest.json` SHA-256 `795b68860e8088e9385d175594de3d02185b677a23e1f290c2ae2085f363e3a7`, byte-identical to the prior build. Five required permissions (`tabs`, `idle`, `storage`, `alarms`, `favicon`), optional `notifications` for Gentle, `incognito: not_allowed`, `connect-src 'none'`, Chromium 120 minimum. No dependency, schema, protocol, checkpoint, maximum-gap or grouping change in this pass.
- Local ZIP `.output/internetreceipt-private-0.6.0-hardening.zip`, 44 files and 1,262,953 bytes, SHA-256 `2ad84f47483e75ac67d0498f6f3b15f0ab1cc9a190fc17d3914c15d88694292a`. ZIP CRC and all entry bytes matched the tested unpacked directory. The earlier 0.6.0 ZIP remains separately available.
- Replayed the prior fingerprint-guarded synthetic bundle harness against the new worker after identifying its matching compiled classes. T1 zero browsing queries while paused; T2 11,000 ms survived deadline and the permit stayed on; T3 10,000 ms survived the queued lock/unlock; T4 65,000 ms and one visit; T5 unexplained switch gave A=10,000 ms and B=10,000 ms; T8 226,500 ms with first-quarter coverage false.

### Packaged browser verification

Runs on the exact final artifact used new synthetic disposable Brave and/or Chrome for Testing profiles according to each existing script. The reported browser user-agent used Chromium 159. The default execution sandbox blocked the browser process at launch; the subsequent disposable runs used authorized browser execution. No ordinary profile was accessed or updated.

| Script | Final artifact result |
| --- | --- |
| `control-check.py` | Passed in both browsers including optional screenshot capture. Mindful grant and draft preservation, Strict re-entry and helper reuse, visit skip cleanup, contextual Gentle notice, receipt direct routes, Settings reflow, date deletion and cross-view invalidation. Earlier pre-final Chrome runs reached a stale Mindful helper; a diagnostic showed the active helper with no pending binding and the queued source-navigation trace reproduced the issue. The final source-invalidation regression and both packaged controls passed. |
| `priority2-check.py` | Passed in Brave including Focus policy, timer, break, paused tracking and valuation public-print checks. |
| `focus-completion-check.py` | Passed in Brave for Focus and break completion, popup/indicator, chime and sleep/restart/opt-out cases. |
| `foreground-check.py` | Passed in both browsers for synthetic draft retention, active tab verification, helper reuse and window race. |
| `badge-check.py` and `badge-popup-check.py` | Passed in both browsers. Preference preservation on restart, daily site switching, pause/resume, headless ambiguous focus clearing, 12 popup dismissals per browser plus six seconds-badge dismissals and site-switch/pause cases. |
| `reminder-check.py` | Passed in Brave on isolated rerun. The first final run timed out waiting for the exact literal 1m badge after a real alarm wait that may exceed one minute. Updated the script to require a correctly formatted cumulative minute badge consistent with freshly accepted time. The rerun observed 2m with two accepted whole minutes after dismissal and again after viewing. Generic automatic invitation, persisted indicator, deliberate receipt view, cancellation, unchanged source draft, one-shot advancement and zero extension-origin HTTP(S) events passed. |
| `sharing-check.py` | Passed in Brave. 27 day + 27 weekly + 9 personality-only PNG preview/download combinations, confirmed names/exclusions, hidden-name byte invariance, generation/stale cases, native mock and cancellation, 360 px layout. No extension-origin HTTP(S) events. |
| `native-share-check.py` | Passed headed Brave with a fictional PNG. File sharing supported; chooser was opened and dismissed, reporting `AbortError`, with no target selected. |
| `favicon-check.py` | Passed in isolated permission variants and the unmodified final package, including warm/alias/cold fallback/offline favicon, hourly tooltip and no extension-origin HTTP(S) events. The toolbar target was unavailable through Playwright in that run; the overview icon was verified. |
| `site-directory-check.py` | Passed in both browsers for saved rules, edit/add/remove, exclusion, direct route and narrow layout. |
| `upgrade-check.py` | Passed in both browsers, using unpacked 0.5.6 as the baseline. The final reader preserved the encrypted synthetic paused minute and the prior reader failed closed on the upgraded schema. |
| `reminder-grant-check.py` | Passed in Brave in two synthetic 0.5.6 prior-grant profiles. Preserved the saved minute and reminder preferences; removed unused notification grant and preserved the independently enabled Gentle grant. The harness prints its historical 0.5.7 migration label; the destination was the final `.output/chrome-mv3/` package. |
| `reminder-reload-check.py` | Passed in Brave with the 0.5.7 fixture ZIP, `IR_FRESH_WORKER=1 IR_LOST_PERMIT=1`. Current worker protocol, preserved encrypted minute and reminder preference, recovered to paused with closed permit, explicit Resume restored scheduling. The harness clears only the closed disposable profile's worker cache. |
| `brave-smoke.mjs` | Passed the full run without `IR_QUICK`. The first pre-final run revealed the stale exact-nonce-only session storage assertion; the corrected audit verifies the approved bounded integer ID arrays and rejects unauthorized keys or invalid values. Observed natural worker suspension, 36,308 ms elapsed / 36,229 ms added in the controlled foreground trace, 376 px actual popup, safe PNG, weekly scenes, prospective archive enable/erase, date deletion, reset to zero records, damaged-key reset and zero extension-origin HTTP(S) events. |

**Remaining real-world gates.** All results are synthetic, disposable-profile checks. Warm clock holds and cold confirmation cannot authenticate a consistently incorrect offline system date, and a future watermark from a previously accepted bad date requires catch-up. The 90 s conservative gap rule still allows short unobserved matching-endpoint sleep to be credited when contrary events are missing; event bursts can discard a valid but unverified tail. Alarm coalescing, device sleep, actual macOS Spaces/focus transitions, muted/background media, real disk pressure, ordinary in-place upgrades, energy/latency and Chrome 120 remain open. Follow the [final real-world testing checklist](../IMPROVEMENTS.md#final-real-world-testing-checklist). No Phase 5, public release, ordinary-profile installation or external sharing was performed.

---

# Tracking engine audit remediation (P0, P1, P2) · 19 December 2026

Following owner approval of the [IMPROVEMENTS.md](../IMPROVEMENTS.md) roadmap, implemented P0 (`P0-A`, `P0-B`, `P0-C`), P1 (`P1-A` through `P1-F`), and P2 (`P2-A`, `P2-B`, `P2-C`) in controlled phases, writing failing reproduction tests first for every confirmed defect before applying fixes. **`P3-A` (30 s checkpoint evaluation) was intentionally not implemented** pending separate approval; the 60 s checkpoint period and 90 s max gap remain intact. No new dependencies, manifest permissions (`tabs`, `idle`, `storage`, `alarms`, `favicon`, optional `notifications`), UI redesigns, or network paths (`connect-src 'none'`) were introduced.

- **Automated verification:** `npm run typecheck`, `npm test` (**156/156 tests across 17 files**, adding permanent regression suites [p0.test.ts](tests/p0.test.ts), [p1.test.ts](tests/p1.test.ts), and [p2.test.ts](tests/p2.test.ts)), and `npm run build` all passed after the final edit.
  - Built bundle provenance: `.output/chrome-mv3/background.js` SHA-256 `107206e17eded3ce1dcaa564668cc5bd39e3815135309a0906e8c081a316c2a6`, `.output/chrome-mv3/manifest.json` SHA-256 `795b68860e8088e9385d175594de3d02185b677a23e1f290c2ae2085f363e3a7`.
- **Production bundle counterexamples (`background.js` `107206e1…`):**
  - `T1` (paused Focus completion): `[]` (`0` browser/popup queries; `status: 'paused'`, `permit: false`).
  - `T2` (pending Focus binding at 60 s deadline): completed atomically at revision 8 (`[true, 'on', 8, undefined, 11000, 1, false]`), kept tracking permit `true`, continued tracking cleanly at revision 9.
  - `T3` (`lock` → `badgePreference` → `active`): `[true, 'on', 7, undefined, 10000, 1, false]` (`0` ms credited across lock).
  - `T4` (overlapping `tab(55)` background pair): `[true, 'on', 4, undefined, 65000, 1, false]` (`65,000` ms, `1` visit).
  - `T8` (`450 × 1.5 s` lagged `refresh` reads in Q0): `[true, 'on', 452, undefined, 226500, 1, false]` (`226,500` ms preserved, `coverage[0]: false`).
- **Before-and-after §8 / T11 operation counts & write amplification (`365 × 250` with `399` summaries, `fake-indexeddb` + Web Crypto):**
  - `1 steady refresh` (no recovery): `7 gets, 1 count, 3 puts (51,425 B), 2 dec, 2 enc` → `6 gets, 0 counts, 3 puts (51,488 B), 2 dec, 2 enc`.
  - `1 steady refresh` (**with recovery**): `8 gets, 1 count, 4 puts (51,610 B), 3 dec, 3 enc` → `6 gets, 0 counts, 3 puts (51,488 B), 2 dec, 2 enc`.
  - `24 sequential tab(99)` updates: `168 gets, 24 counts, 72 puts (1,234,216 B), 48 dec, 48 enc, 24 samples` → **`0` across all metrics**.
  - `50 simultaneous tab(99)` updates (with recovery): `350 gets, 50 counts, 200 puts (2,570,647 B), 150 dec, 150 enc, 50 samples` → **`0` across all metrics**.
  - `50 simultaneous plain refresh` calls (with recovery): coalesced to **`6 gets, 0 counts, 3 puts (51,489 B), 2 dec, 2 enc, 1 sample`**.
- **Real browser & macOS verification (still required before relying on launch readiness):** Disposable Brave on macOS and Chrome stable/120 checks for `T1`–`T13` in [IMPROVEMENTS.md §12–13](../IMPROVEMENTS.md#13-post-remediation-verification-19-december-2026) (multi-window/split-view, macOS lock/sleep, natural worker suspension, wrong-period alarm repair, 30-minute active trace `<= 2%` error, 3-hour quiet/busy power/CPU/RSS profiling, offline netlog).

---

# Internet Fingerprint removal · 19 December 2026

- Removed the Internet Fingerprint feature entirely at the owner’s request: deleted `tracker/src/fingerprint.ts` and `tracker/tests/fingerprint.test.ts`, removed the `'fingerprint'` print mode, canvas renderer, and `Make fingerprint` UI/eligibility actions from `projection.ts`, `print.ts`, `share.tsx`, and `ui.tsx`, updated `tracker/scripts/priority2-check.py`, and aligned the specifications, privacy documentation, roadmap, and contributor instructions (`AGENTS.md`, `README.md`, `SPEC.md`, `PRIORITY-2.md`, `DESIGN.md`, `ARCHITECTURE.md`, `PRIVACY.md`, `ROADMAP.md`, `tracker/README.md`).
- Verified `npm run typecheck`, `npm test` (142/142 tests across 14 files), `npm run build`, zero `fingerprint` strings in `tracker/.output/chrome-mv3/`, packaged offline disposable Brave verification (`python3 tracker/scripts/priority2-check.py`), and the 63-print sharing matrix (`python3 tracker/scripts/sharing-check.py`, including zero extension-origin HTTP(S) events in netlog).

---

# Priority 2 Focus & break completion UX · 19 December 2026

- Added natural Focus and break completion delivery (`focus.completion`, `focus.autoOpen`, `focusAcknowledge`, `focusViewed`, `focusChime`) without new permissions (`tabs`, `idle`, `storage`, `alarms`, `favicon`; optional `notifications` remains Gentle-only).
- On natural completion during verified active browsing (with no intervention or popup already open), `chrome.action.openPopup` opens once (default on, opt-out in Focus preferences) showing a compact Deep Diver completion card (**Start break** / **View receipt** / **Dismiss** for Focus; **Start another Focus** / **View receipt** / **Dismiss** for break).
- Added a persistent fallback coral dot on the toolbar icon via shared `syncToolbarIndicator` while preserving the per-tab current-site duration badge and coexisting cleanly with `reminderPending`. Sleep (>30s late), browser restart (`nonce` change), and `autoOpen: false` suppress auto-open and stale chimes while keeping the fallback dot and manual popup card available.
- Lifted `playChime()` coordination to `App` via atomic `focusChime` claim so completion sound works in any open extension tab or auto-opened popup without keeping `#focus` open; documented the MV3 limitation that sound cannot play if all extension views are closed and the popup does not open (no `offscreen` permission added).
- Fixed `ChromeBadge` per-tab override shadowing (`badge.ts`): clearing a site badge now passes `text: undefined` instead of `''` and sets badge colors globally so returning to a previously badged site tab without reloading displays the active global Focus/Break countdown badge and phase color immediately.
- Verified `npm run typecheck`, `npm test` (145/145 across 15 files, including 3 new completion/coexistence/sleep/restart/opt-out tests in `tests/focus.test.ts`, a per-tab override removal test in `tests/badge.test.ts`, and an in-place 4-key `schema: 5` `focus` migration test in `tests/repository.test.ts`), `npm run build`, and packaged offline browser checks (`focus-completion-check.py` in Brave, `badge-check.py` in both Brave Browser and Google Chrome for Testing, `priority2-check.py`, and `reminder-check.py`), plus visual inspection of light/dark Focus and Break completion popup captures.

---

# Priority 2 private implementation · 19 December 2026

**Build 0.6.0.** Following owner authorization on 19 December 2026, implemented [Priority 2](../PRIORITY-2.md) across Focus Sessions (with Focus Receipt, Break lifecycle, Focus badge handoff, `Block distractions` / `Allowlist only` precedence over site budgets/visits, Focus intervention slip, and local Web Audio completion chime), Internet Fingerprint (4-bin weekly quantization and deterministic local canvas renderer), and Time Valuation (`BigInt` minor-unit arithmetic across INR/USD/EUR/JPY/KWD, private itemized slip, and total-only public PNG export) on sealed control schema 5 and worker protocol 6. Preserved the 5 required manifest permissions (`tabs`, `idle`, `storage`, `alarms`, `favicon`), `notifications` optional permission, strict `connect-src 'none'` CSP, and zero-network operation.

- Strict typecheck (`npm run typecheck`), all 145 tests across 15 files (`npm test`), and production build (`npm run build`) passed. New test suites in `tests/focus.test.ts` (11 tests), `tests/fingerprint.test.ts` (3 tests), and `tests/valuation.test.ts` (5 tests) verify Focus accounting/intersections, straddling deadline slices, midnight sleep recovery, paused timer-only isolation, date/retention erasure, Focus precedence over Mindful/Strict/visit rules, distinct block counting, closing the verified blocked source tab on deliberate **Return to focus** (and keeping it open on **End session**), Fingerprint eligibility (`>= 30` min on any weekly receipt, including ongoing weeks marked “so far”), domain/date/block-permutation invariance and thresholds, and `BigInt` currency precision/rounding/JSON boundary isolation. Updated `tests/repository.test.ts` (18 tests) adds encrypted `v4` → `v5` upgrade verification across `off`, `on`, and `paused` states, updated `tests/guard.test.ts` (8 tests) verifies `ChromeGuard.dismiss()` tab/site/active/incognito/window/fence checks, and updated `tests/badge.test.ts` (23 tests) + `tests/coordinator.test.ts` (19 tests) verify smooth popup badge hold/recovery without jitter or clearing while crediting zero unverified focus time.
- Packaged disposable offline Brave verification (`IR_REVIEW_DIR=tracker/.output/review-0.6.0 python3 tracker/scripts/priority2-check.py`) passed: 25/5 Focus with `Block distractions`, `Show site list`, popup Focus shortcut, Focus slip (`Return to focus` closing the verified blocked `example.com` tab and navigating to `#focus`), `Finish now` Focus receipt (`Back at the surface.`), `Start 5 min break` + `Cancel break` preserving the Focus slip, global `Pause` + open-ended timer-only Focus (`Browsing unavailable`), all 9 Fingerprint style/ratio PNGs (`internetreceipt-fingerprint.png`, zero domain/date leakage in PNG bytes or text equivalent, plus ongoing week `Internet Fingerprint · so far` verified across all 3 aspect ratios), Time Valuation (`INR 500/hr` -> `INR 2,666.67` private slip, explicit-acknowledgement gate, all 9 valuation PNGs -> `internetreceipt-valuation.png`, and `Turn off valuation` from Settings), 360 px reflow, and zero extension-origin HTTP(S) netlog events. Site-wide layout refinement across all extension surfaces and viewports (`1280px`, `820px`, `390px`, `376px` popup) fixed `.aside-character` / observation spacing, restored `.page-shell` and `.popup` bottom padding, forced light-paper tokens inside `.paper` in dark mode, aligned all bordered `<input>` focus highlights with `.select-control` (`2px solid var(--ink)` inset), locked the desktop Settings shell to `100dvh` with `.settings-panel` `display: block` and `36px` bottom padding (`bottomPad: 36` verified at `1280×720` with zero clipped text), dedicated Column 1 on the Private receipt page exclusively to the receipt while moving the heading/period controls and Valuation panel into Column 2 (with single-line aligned `.valuation-line` rows), replaced the duplicate `PeriodNav` date text label with `< [input type=date] >` (plus `.week-range` only in Week view), placed Focus Receipt side-by-side on desktop beside compact segmented Focus controls with collapsible badge/chime preferences, and compacted Share Editor size tiles (plus `.mode-select` `nth-of-type(3)` 3-column alignment eliminating the empty gray 4th grid cell and dimmed text-only disabled state on `.segmented`).
- Site-wide layout & alignment pass also fixed `.sites-section > .text-btn` (removing the leaked top margin from `Manage sites` so `Sites`, `Manage sites`, and website/visit count sit on a shared baseline), unified `.date-stepper` into a 44 px bordered control (`< | date | >`), aligned `[ Day | Week ]` + `Today` on row 1 above the full-width `.date-stepper` and split `.private-meta` onto two lines in `.private-head` (and `<= 560 px` Overview), and matched `.popup-focus-link` (`40px`) to the popup toolbar action row. Toolbar badge popup smoothness fix (`badge.ts`, `coordinator.ts`, `background.ts`) tracks `popup-lifecycle` connect/disconnect, pauses badge ticking via `ToolbarBadge.hold()`, skips superseded queued clear paints, and holds across popup blur transitions (`blank_while_open=0` across 12 open/dismiss cycles in both headed Brave Browser and headed Google Chrome for Testing with focused test windows, down from 12/12 blanks in headed Brave).
- Packaged regression checks passed after the final `0.6.0` build: `npm run typecheck`, `npm test` (145/145), `npm run build`, and `priority2-check.py` (with visual inspection of the 3-mode Share Editor disabled state). Earlier checks on prior `0.6.0` builds also passed the ongoing-week Fingerprint 3-ratio check, `control-check.py`, `badge-popup-check.py`, `IR_QUICK=1 node tracker/scripts/brave-smoke.mjs`, `badge-check.py`, `site-directory-check.py`, `sharing-check.py`, and `upgrade-check.py`; unmodified `favicon-check.py` timed out on `.site-table` immediately after its direct IDB seed `focus` dispatch (`StaleRevision` on the in-memory coordinator snapshot until a subsequent read/reload), and passed when a subsequent `read` ran.
- Local package `tracker/.output/internetreceipt-private-0.6.0.zip` contains 44 files, 1,262,236 compressed bytes, SHA-256 `9df94a66c86d0039a2f3d0ad51824b1c7df838bfa2a54209cc83aadf6437fa2b`. Open verification gates remain: physical macOS sleep/lock and natural multi-minute service worker suspension with live Focus alarms/badges, headed multi-window Focus switching, real audio chime verification in headed Brave, and Chrome stable / minimum Chromium 120 release validation. No ordinary-profile installation or public distribution occurred.

---

# Decimal-hour badge and recovery importer removal · 19 December 2026

**Build 0.5.11.** The owner approved decimal hours on the cumulative current-site badge and confirmed the December 18 recovered receipt was saved and visible. The badge now floors tenths of an hour (six-minute steps) from one to ten hours, omits zero fractions and uses whole hours from ten hours. The same read-only verified preview schedules the new boundaries. Removed the temporary file picker and import command while retaining the authenticated recovery reader, date/retention erasure and private receipt. Protocol 4 adapts valid cached protocol-3 reports with their existing recovery for read-only display.

- Strict typecheck and 117 tests across 12 files passed. Six new boundary assertions failed against the old whole-hour implementation, then passed after the change. The synthetic timer verifies the `1.1h` to `1.2h` transition without recording a slice. The coordinator trace verifies a saved recovery and recorded time remain after the old command is removed and that date erasure still works.
- Disposable Brave upgrade from the actual 0.5.10 ZIP to 0.5.11 retained the synthetic recovered receipt and recorded total, removed the file picker, and observed the actual tab-scoped badge change from `1.1h` to `1.2h`. The closed disposable profile's worker cache was cleared for this test to ensure the current worker ran. The previous protocol reader passed the synthetic compatibility test. The user's ordinary profile was not modified.
- Production build, ZIP CRC and manifest comparison passed. Only version changed in the manifest, and generated JavaScript contained neither the removed import command nor file-picker label. 44 entries, 1,243,385 bytes, SHA-256 `bf6ce8e25a6b036eca7f682f58c08c9b97376e45330c28524bfe80b536ddc043`.

---

# Recovery file-picker focus race · 19 December 2026

**Build 0.5.10.** Reproduced the reported missing confirmation in disposable offline Brave using the 0.5.9 package. Dispatching a window focus event and delaying the read response while selecting the synthetic JSON left the file change silently ignored. The file picker now remains available during read-only refreshes, and file selection is independent of the read busy state. Mutation and stale-worker guards remain active.

- The exact fail-before trace passed against 0.5.10, including attach confirmation, previous reporting date, recorded/recovered receipt toggle, reload, date deletion and 360 px layout.
- Strict typecheck, all 108 tests and production build passed. ZIP CRC and manifest comparison with 0.5.9 passed. Only the version changed in the manifest. 44 entries, 1,243,976 bytes, SHA-256 `eed06d1375798361fc52961001e6d9fe69e92431e647425fe83c4e2c117d2274`. Owner-profile attachment awaits confirmation.

---

# Owner-only reconstructed receipt · 19 December 2026

**Build 0.5.9.** Added one explicitly selected, versioned local aggregate attachment, encrypted independently in the existing sealed store. The owner selected the recovered estimate as the primary receipt for 18 December. The import file preserves that reporting date even when attachment occurs after midnight. The recovered display uses separate foreground and rough estimate columns. Recorded durations and all derived features continue to use accepted intervals.

- Strict typecheck, 108 tests across 12 files and production build passed. The synthetic coordinator trace verified existing accepted time survived attachment, the record survived a new coordinator, duplicate attachment was rejected and explicit date deletion removed it.
- A packaged offline disposable Brave profile verified file selection, confirmation, the primary recovered receipt, switching to the recorded receipt, selecting the previous reporting date after reload, retention-independent date deletion and no horizontal overflow at 360 px. Reviewed synthetic dark desktop and narrow screenshots. The first launch inside the shell sandbox aborted; escalated disposable launch passed. No ordinary profile was accessed by these tests.
- ZIP CRC and manifest comparison with 0.5.8 passed. Manifest changes only the version. The ZIP contains 44 entries, 1,243,945 bytes, SHA-256 `58c1cfd6f25241596a120374fca1fa1d6ecb1545993d4a9b157253356446f10f`. The owner-selected aggregate file is outside the repository and package. Owner-profile attachment and temporary importer removal await owner confirmation.

---

# Reminder reload compatibility · 18 December 2026

**Build 0.5.8.** The owner reported Tracking interrupted after reloading 0.5.7. Reproduced an active synthetic 0.5.6 profile upgraded to the 0.5.7 package at the same path with its worker cache retained. The manifest reported 0.5.7, but the worker replied successfully using the older report without `reminderPending`. The new UI rejected it. This was a protocol mismatch rather than evidence of an invalid stored receipt. The current report now has a protocol marker. An otherwise valid earlier report is displayable in read-only form with an update-in-place message. Pause remains available, while settings mutations and receipt acknowledgement require the current protocol. A read that does not respond is bounded and surfaces a retry/reload message. The recovery UI warns that removing the extension can erase saved receipts.

- `IR_EXPECT_BUG=1 python3 tracker/scripts/reminder-reload-check.py` reproduced the interrupted UI with the 0.5.7 build. `IR_EXPECT_STALE=1 python3 tracker/scripts/reminder-reload-check.py` passed against 0.5.8 in a disposable Brave profile with the earlier worker cache intact. The synthetic minute remained available, the update warning appeared, and the private receipt was accessible with reminder settings unavailable during the mismatch. In a separate 0.5.7-to-0.5.8 synthetic upgrade with a closed tracking permit, `IR_BASELINE=tracker/.output/internetreceipt-private-0.5.7.zip IR_LOST_PERMIT=1 IR_FRESH_WORKER=1 python3 tracker/scripts/reminder-reload-check.py` passed using the current worker. The test discarded only that disposable profile's old worker cache, preserved its encrypted data, recovered to paused, retained the configured 21:45 reminder, and explicitly resumed. The normal-profile update lifecycle remains unverified.
- A production background-script filename change was explored to avoid the stale cache, but the cache-preserving synthetic restarts stalled even though the new worker target was listed. An actual reload on disposable headed Brave also returned `ERR_BLOCKED_BY_CLIENT`. The stable worker filename is retained. The compatible reader and UI prevent the observed false data-unavailable error without pretending the cached worker has updated. A fresh-profile Brave smoke run on the experimental filename build passed, and the filename experiment was removed from the final build.
- Tests for closed-permit recovery and authenticated early 0.5.7 feature version 4 without the later cleanup flag failed on the previous code and passed on the revision. The final strict typecheck, all 107 tests in 12 files, production build, and ZIP CRC passed. The early shape migration preserves the pending receipt date, settings and history. Reconciliation of a valid closed permit never resumes automatically. Unknown or damaged records still fail closed.
- The owner subsequently reported removing and reinstalling the extension, which can delete its origin data and local key. The ordinary-profile folder was not accessible to metadata inspection due to macOS permissions. No ordinary profile was edited, no backup data was accessed, and no recovery is claimed. Time Machine reported no configured destination or local snapshots. Documented the distinction between in-place reload and uninstall in the setup and recovery text. The user's regular browsing history must never be imported or used as estimated time.
- The local ZIP has 44 entries, 1,241,206 bytes, SHA-256 `28b35b5f06504d0000376b9f9660dc52904817899ad51de967ea7c085edaf5ce`. Manifest comparison with 0.5.7 shows only the version changed. No new permission or ordinary-profile installation, release or distribution.

---

# Toolbar receipt reminder · 18 December 2026

**Build 0.5.7.** The owner replaced the daily receipt's system notification with an optional native toolbar popup and coral dot. The existing 22:00 default, reporting zone, enabled choice and last attempted date remain. At the alarm, the worker commits one pending receipt date if browsing time exists, reconciles the icon and tries the popup once during verified active foreground browsing. Dismissal, worker recreation and midnight preserve the dot. Viewing the matching private receipt, changing the reminder time, disabling, pausing, retention removal, deletion or reset clears it. The invitation has generic text and two deliberate actions. The cumulative duration badge remains independent. Gentle alerts alone use the optional notification grant. Sealed feature version 4 preserves history and existing settings, adds the nullable pending date, and keeps a migration cleanup flag until the obsolete OS notice and unused optional grant are retired.

- The new permission-free enable acceptance test failed against 0.5.6. The final strict typecheck, all 105 tests across 12 files and production build passed. Tests cover once-per-date delivery, background and unavailable popup fallback, restart repair, date-specific acknowledgement, cancellation and delete races, independent permission choices and encrypted feature migration. The build retained the existing bundle and Lucide warnings.
- `IR_HEADED=1 IR_REVIEW_DIR=tracker/.output/review-0.5.7 python3 tracker/scripts/reminder-check.py` passed in disposable offline headed Brave on the toolbar implementation. The first run did not open the popup; the rerun explicitly selected the synthetic website immediately before the scheduled alarm and verified active idle state and one focused regular window. The real one-shot alarm opened the native popup without `notifications` permission. Dismissing it left the marker and restored the tab-specific duration. A manual reopen showed the generic invitation, View receipt opened the matching private receipt, the dot cleared, the source text draft survived, and the next alarm was scheduled. Pause/resume and disable also passed. Light, dark and Settings captures in `.output/review-0.5.7/` were visually reviewed. No extension-origin HTTP(S) events occurred.
- `IR_REMINDER_BACKGROUND=1 ... python3 tracker/scripts/reminder-check.py` passed in disposable offline headless Chrome for Testing, with the options page active and no eligible foreground website. It created the pending indicator without opening a popup, then manual popup opening and receipt viewing cleared it. No grant or extension-origin HTTP(S) events. The first fallback attempt reached the generic popup but the harness did not pump Playwright events while waiting for a new tab. The corrected run passed. Physical app switching, lock/sleep and a headed Chrome automatic-open trace remain separate gates.
- `IR_BASELINE=<unpacked 0.5.6> python3 tracker/scripts/reminder-grant-check.py` passed against the final package in two isolated Brave profiles with the prior notification grant. The old enabled reminder, 21:45 preference and synthetic history survived for both Gentle choice values. The unused grant was removed, and the Gentle grant remained until Gentle was disabled while the reminder alarm stayed active. Initial in-place unpacked restarts delivered the old cached worker response despite the new manifest. The successful harness discarded only the closed disposable profile's service-worker cache and retained its IndexedDB and permission preferences. The sealed cleanup flag was needed because the update event alone did not retire the grant. A normal-profile upgrade and physical OS app switching remain unverified.
- `control-check.py` passed against the toolbar refinement in disposable Brave and Chrome for Testing, including existing controls, current-site notices, settings categories, 360 px reflow, legacy receipt routes and deletion. The final migration-only change was tested by the full unit suite and grant upgrade check.
- `IR_QUICK=1 node tracker/scripts/brave-smoke.mjs` passed on the final package in disposable Brave. It verified consent, a 376 × 476 px ordinary toolbar popup, private PNG, four recap scenes, archive and normal and damaged-store reset. The storage allowlist remained the permit and session nonce in this badge-off trace. No extension-origin HTTP(S) events occurred. The quick run did not establish natural worker suspension.
- The local ZIP has 44 entries, 1,240,764 bytes, SHA-256 `0aa8c6fd94f48c6b4e44ee3e6c931c6fb7d9ab72a1cbd197040a3899d871a006`. ZIP CRC and manifest comparison with 0.5.6 passed. Only the version changed in the manifest, with four new local icon variants. No ordinary-profile installation or distribution occurred. Earlier lifecycle and release gates remain open.

---

# Guess Your Receipt removal · 18 December 2026

**Build 0.5.6.** The owner removed Guess Your Receipt because browsing totals are already visible in Overview and the popup. The guessing entry, automatic prompt and preference, frozen reveal, result PNG mode and runtime commands are gone. View receipt and reminder entry open the ordinary receipt directly. Legacy receipt URLs still open that receipt. Sealed feature version 3 drops the obsolete preference from feature versions 1 and 2, preserving badge choices, rules, reminders and history. Control schema 4 and measurement remain independent. The Internet Inflation calculation remains unit-tested.

- The two encrypted migration acceptance cases failed on 0.5.5 and passed on 0.5.6, preserving paused history, rules and reminders and applying the existing badge default for version 1 or retaining the chosen value for version 2. Strict typechecking, all 99 tests across 12 files, and the production build passed. Existing build warnings remain.
- `control-check.py` passed in disposable offline Brave and Chrome for Testing. Verified direct receipt access from Overview, the receipt and legacy routes, missing guessing controls, obsolete command rejection, absence of the report field, all five settings categories, cross-view deletion invalidation, contextual budget notice, site interventions and 360 px reflow. The first browser run exposed a test that navigated between fragments without restarting the document. The rerun reloads each route to exercise a new receipt entry. The receipt, reminder settings and narrow settings captures were visually reviewed in `.output/review-0.5.6/`.
- `upgrade-check.py` passed in both disposable browsers using the 0.5.5 ZIP as the baseline. The 0.5.6 reader retained the paused synthetic day and badge preference. The 0.5.5 reader failed closed after the migration.
- `sharing-check.py` passed in disposable offline Brave. All 63 remaining preview/download combinations passed (27 daily, 27 weekly and nine personality-only). Explicit Highlights approval, hidden-name invariance, partial coverage, stale previews, mocked native sharing and narrow layout passed. The netlog contained zero extension-origin HTTP(S) events. The sharing matrix and actual native chooser were not rerun in Chrome for Testing for this refinement.
- The local ZIP contains 40 files, 1,231,645 bytes, SHA-256 `357aa5008363f0311cc45a51157cd66835be02af10e0fdbf9f51e6d76050fac5`. ZIP CRC, manifest comparison with 0.5.5 (version only), and production asset checks for removed feature labels, command and filename passed. No ordinary-profile installation or release. Existing lifecycle and release gates remain open.

---

# Toolbar popup focus recovery · 18 December 2026

**Build 0.5.5.** Fixed the owner-reported missing badge after toolbar popup dismissal. The popup's close can occur without a tab activation or new window focus event. The badge controller formerly cleared its preview after an inconclusive sample and cancelled its only repaint timer. A fresh ordinary reconciliation could then be delayed until the existing minute checkpoint. A trusted popup lifecycle port signals dismissal, with a one-shot message fallback on pagehide if the worker disconnected. A lost or overtaken sample also requests recovery. The worker coalesces these signals into a verified sample after 120 ms and at most one 400 ms follow-up if focus is still inconclusive, with permission, consent, preference and fence checks. It never credits the uncertain gap or restores an unverified prior site's time. No schema, permission, recurring alarm or keepalive messages were added.

Before editing, the working files were archived at `/var/folders/wk/kvznr0j54x1bqrfcf4g7611r0000gn/T/ir-badge-focus-p4plc6i8/tree.tgz` (SHA-256 `6f578cbc94a043ef4e06efb6dde35cc1771d2a8986461d7a3222ac5a35d71549`). Existing work was preserved.

- Reproduced the actual bug on 0.5.4 in a disposable headed Brave profile. `badge-popup-check.py` found the badge still blank 1.8 seconds after the first dismissal. A new controller regression failed on the old build because a lost-focus tick did not request a refresh. The earlier headless Brave reproduction passed its 12 cycles; headed focus behavior differed.
- `npm run typecheck`, `npm test` (99 passed across 12 files) and `npm run build` passed. The new tests verify fresh recovery on a lost display tick, a popup close without an activation event, a retry through still-inconclusive focus, no credit in the intervening gap and cancellation on pause.
- `IR_HEADED=1 python3 tracker/scripts/badge-popup-check.py` passed in both disposable headed Brave and Chrome for Testing on the final 0.5.5 package. Twelve actual minute-badge popup open/dismiss cycles in each browser restored the badge with a measured maximum of 156 ms in Brave and 158 ms in Chrome. Six more seconds-badge cycles and a site switch passed, and a dismissal while paused kept the badge empty. In both headed browsers the badge cleared while the popup temporarily owned focus, then reappeared after the website was verified. An intermediate 0.5.5 headless run passed the same cycle matrix in both browsers before the disconnected-port fallback was added. No worker inspector was used.
- `badge-check.py` passed in both disposable headless browsers on the final package, including default-on consent, live seconds, cumulative return, same-key tab switches, pause/resume, restart persistence of both preference values and reset. An earlier rerun occurred after the host exceeded the three-minute idle threshold; the seconds display was no longer advancing. The successful rerun selected the existing ten-minute idle option in the disposable test profile when the host was active under that threshold. The product idle default was not changed.
- The final ZIP has 40 entries, 1,233,376 bytes, SHA-256 `860d465ce82a8d11a1b0a0b6d82d5c734028611af0508d87eb5e416298dac8e3`. ZIP CRC and manifest comparison with 0.5.4 passed; only version changed. No ordinary-profile installation or release. The earlier physical sleep/lock, long-lived popup worker suspension, headed multi-window focus and release gates remain open.

---

# Default-on toolbar badge · 18 December 2026

**Build 0.5.4.** The owner changed the cumulative toolbar badge default to on. Start tracking enables it after the existing consent. Onboarding explains its visibility and the off switch. Users upgrading from builds without a badge preference receive the default if tracking consent already exists. Saved feature version 2 choices are preserved (the old default-off and a deliberate off choice are indistinguishable). Pause, opt-out and reset continue to clear the display. No tracking starts before consent. There is no new schema, permission, measurement logic or external request.

Before editing, the working files were archived at `/var/folders/wk/kvznr0j54x1bqrfcf4g7611r0000gn/T/ir-badge-default-4rc2b5ju/tree.tgz` (SHA-256 `18b09257214543a56896f8b409766bc552f8f0661ea1d20b0979274f075dccf5`). Existing work was preserved.

- A new coordinator test failed on 0.5.3 because the badge was off after Start tracking, and passed after the change. It verifies first consent, opt-out, pause/resume, worker recreation, reset and reactivation. Existing encrypted migration tests now confirm that consented pre-badge states receive the default and unconsented states remain off.
- `npm run typecheck`, `npm test` (97 passed across 12 files) and `npm run build` passed. Existing build warnings remain.
- `badge-check.py` passed in disposable offline headless Brave and Chrome for Testing. Actual action badge appeared without a separate enable gesture after tracking consent. Live seconds, returning to a grouped site, same-key tab switches, pause, resume, clearing when headless focus was ambiguous and colors passed. Real browser restarts retained both enabled and disabled settings. Explicit re-enable and erase passed. Headed multi-window and physical lifecycle gates remain open.
- The package contains 40 files, 1,232,869 bytes, SHA-256 `8c55d3bc8a8f419d02d2b463c385fc3c456bd2d11f6dd9e0cd7d58072f22b5b0`. ZIP CRC and manifest comparison with 0.5.3 passed; only version changed. No ordinary-profile installation or release.

---

# Current-site cumulative toolbar badge · 18 December 2026

**Build 0.5.3.** The owner authorized the optional toolbar duration for today's cumulative estimate on the verified site. Settings → Appearance & voice → Toolbar enables it. The badge displays `0s`–`59s`, `1m`–`59m` and whole hours thereafter, with the existing lime and ink colors. It follows the grouped site across tabs and uses the same committed day total, including previous visits. A fresh foreground-verified tail preview updates the display without recording a slice, changing the stored cursor, issuing a site intervention or adopting a separate clock. Normal checkpoint wakes repair the display after worker suspension. A live midnight boundary clears the display and requests ordinary reconciliation. The badge is tab-specific and is cleared during ambiguous focus, pause, lock, exclusions, opt-out and reset. A single session-only tab ID permits safe removal of the previous badge and accessible action title after worker recreation. No site name or duration is stored there. Feature version 2 adds one sealed Boolean preference with explicit default-off migration from version 1; control schema 4, detailed records and measurement rules remain unchanged.

The working tree was archived before application edits at `/var/folders/wk/kvznr0j54x1bqrfcf4g7611r0000gn/T/ir-badge-lme_114r/tree.tgz` (SHA-256 `62083f5e8859bf273c429e7d0404e82c71f9881262761f06408a3b2aa0d09d94`). Existing work was preserved.

## Automated tests

- `npm run typecheck`, `npm test` (96 tests across 12 files) and `npm run build` passed. New badge cases cover display boundaries, equivalence with the reducer's verified tail, mismatched tabs, inactivity, audio, excessive gaps, clock rollback, date boundary, stale display tick after clear and action binding cleanup across worker recreation. The encrypted feature migration test preserves configured rules and preferences with the badge defaulted off. The initial badge suite was absent from the old build and failed before implementation.
- `badge-check.py` passed in disposable headless Brave and Chrome for Testing. The actual action API returned `0s` and then `2s` on a new site without a receipt-read command, `1m` on a site with a seeded minute, and `2s` when returning to the other site. A separate same-key tab displayed the cumulative value while earlier tabs' badges cleared. Verified lime and ink action colors, unsupported page, pause, resume, preference persistence and cumulative time after closing/relaunching the browser profile, disabling and erasing. Both headless browsers reported two simultaneously focused windows in the multiple-window case; the tracker correctly entered no-focus and cleared both badges. Physically switching uniquely focused windows remains a headed verification gate. Early harness attempts used asynchronous checkbox assertions and duplicate restored URLs; final tests used a fresh synthetic URL and waited for the preference to settle.
- `IR_QUICK=1 node tracker/scripts/brave-smoke.mjs` passed in disposable Brave with the badge off. Verified default-off consent, estimated site activity, private PNG, actual compact popup, four recap scenes, archive/reset, zero extension-origin HTTP(S) events and the original storage allowlist (`permit` in local, `nonce` in session only). No natural worker-suspension claim from the quick run. The native toolbar appearance was checked through action text/color API results; it was not visually inspected in a headed browser. The Settings panel was visually inspected using the packaged synthetic screenshot in `.output/review-0.5.3/`.
- `control-check.py` passed in both browsers with the badge disabled, including Mindful/Strict precedence, helper cleanup, contextual budget notice, the simplified receipt, guessing and all Settings categories. This confirms the shared continuity predicate and migrated feature state keep the prior control paths working in the packaged browser traces.

The package has 40 entries, 1,232,799 bytes, SHA-256 `6a473462064e493653e3bcb4408d42819e986b1b6f3e5a1f7a4a09c2c82a9a22`. ZIP CRC and manifest comparison passed; only the version changed in the manifest. No new permissions, dependencies, external requests, background hosting or recording alarm. The worker may suspend between longer display units, so the next actual checkpoint can repaint a delayed minute. Physical idle/lock/sleep, headed multi-window focus, minimum Chromium and the earlier release gates remain open. No ordinary-profile installation or public release.

---

# Inline website controls · 18 December 2026

**Build 0.5.2.** The owner requested immediate visibility of configured sites. Settings → Website controls now lists every configured rule with its daily budget/mode and visit timer setting, including rules without recorded history. Each row opens the existing editor directly. The add-website field below the list clears when submitted. Overview’s Manage sites and the existing `#sites` route open this same settings category. Exclusions and Gentle alerts remain in the category. The list and editor share the existing local directory request and authentication; no tracking or storage behavior changed.

The working files were archived before application edits at `/var/folders/wk/kvznr0j54x1bqrfcf4g7611r0000gn/T/ir-site-directory-_3szw0fr/tree.tgz` (SHA-256 `2429846a7220f671078fc806304d709980834eebefac73399fff602e88dde09d`). Existing work was preserved.

- Reproduced the missing inline controls by running `site-directory-check.py` against 0.5.1. It timed out waiting for the new inline empty state. Against 0.5.2 the packaged trace passed in disposable offline headless Brave and Chrome for Testing, including the empty state, three rules without browsing history (both controls, timer only and budget only), immediate listing on returning to the category, editing and removal, exclusion-driven removal, the `#sites` route, Overview shortcut and 360 px reflow. The Add website field clears on submission. Synthetic dark desktop, empty and narrow captures were visually reviewed and saved in `.output/review-0.5.2/`.
- `control-check.py` passed in both browsers, including the Overview site editor, Mindful grant, Strict precedence and repeated re-entries, helper closure on Skip, contextual toolbar, Guess and receipt itemization, Settings categories and theme changes. No deadline-alarm run or physical OS lifecycle test was performed for this UI refinement.
- `npm run typecheck`, `npm test` (84 across 11 files) and `npm run build` passed. The 0.5.2 package contains 40 files and 1,231,587 compressed bytes (SHA-256 `41a8ec674b487ad8f9838365f951e0d23e3ba8319016700695a720c10a2fd03e`). Verified ZIP CRC and manifest comparison with 0.5.1, with only the version changing. No new permissions, data fields, dependencies or network paths. No ordinary-profile installation or release. Earlier platform and release gates remain open.

---

# Priority 1 interface refinement · 18 December 2026

**Build 0.5.1.** Owner-requested follow-up to the private 0.5.0 build. The new visit slip calls the choice Visit duration and explains when the timer pauses. Skip and other successful continuation decisions return to the source tab and remove the resolved extension-owned helper after verifying the original document, window, inactive state and absence of pending navigation. The current verified site alone can show the named Gentle budget notice in the popup. The original receipt annotations remain. The popup has one primary View receipt action and no footer links. Overview retains the optional Guess first entry and Weekly Wrapped. The revealed receipt has no Guess first or At this pace action. The Inflation surface and its runtime command were removed by request; its calculation remains unit-tested. Settings has one active right-hand panel and five left-hand categories, including persistent selection through preference changes.

Before modifying this build, the existing tracked and non-ignored untracked working files were archived at `/var/folders/wk/kvznr0j54x1bqrfcf4g7611r0000gn/T/ir-refinement-n6hfpl7e/tree.tgz` (SHA-256 `fd658e886aa5ff2de55fab13424fd10b4b9c3aede14c5f54c3260816124e1204`). No original user work was discarded.

## Automated verification

- The new coordinator regression failed against the previous global budget-report contract and passed after switching to the verified foreground key. It checks switching from the budget site to another site, return, focus loss, pause and preservation of the recorded budget annotation.
- Added seven guard-adapter cases verifying that source activation precedes helper removal and the helper is left intact if it is active, navigated, navigating, moved, incognito, or bound to a different document. An outdated decision cannot activate the source.
- `npm run typecheck`, `npm test` (84 passed across 11 files) and `npm run build` passed. Existing bundle-size and Lucide module-directive warnings remain. The final package rebuild includes two copy-only updates to onboarding and the Gentle rule explanation after the browser traces. Production manifest differs from 0.5.0 only in version. The new package has 40 entries, 1,231,180 bytes, SHA-256 `65dd5e0dadc4f7834cdfee64e37a3046ceb29bdc2667bc795e09ae1277c745ab`. ZIP CRC, absence of the removed UI string, and unchanged permissions and connection restrictions were checked. No dependency, schema or measurement rule was changed.

## Packaged extension checks

- `control-check.py` passed in disposable headless Brave and Chrome for Testing on macOS with synthetic data. Mindful Add 5 minutes and visit Skip closed the helper, preserved the source text draft, kept helper opens and closes out of tab counts, and did not reprompt on reload. Strict precedence and 30 warm re-entries in each browser reused one helper (Brave median 129.5 ms, p95 149 ms, max 153 ms; Chrome median 127 ms, p95 160 ms, max 161 ms). The two-minute deadline alarm was not rerun in this refinement.
- The actual toolbar popup was inspected via its CDP page target, never a worker debugger. The named reached notice appeared on the budget site and disappeared on another verified site. No footer links or Guess first action appeared. Both browsers passed the simplified receipt, 320 px visit slip, invalid fractional duration, all five Settings categories in desktop columns, light/dark changes with the chosen category preserved, 360 px reflow, automatic guess offered once per document, and guess preview invalidation on deletion. Early test attempts exposed harness issues (Playwright did not list toolbar targets; a string-based wait was blocked by the production CSP). The final complete traces use the toolbar CDP target and CSP-compatible locator waits.
- `IR_QUICK=1 node tracker/scripts/brave-smoke.mjs` passed in Brave. Verified the actual 376 × 476 px popup with four rows, settings shortcut, four Weekly Wrapped scenes through Overview, Numbers only PNG download, prospective archive, normal and damaged-store reset, and zero extension-origin HTTP(S) events. The short run did not wait for natural worker suspension.
- `sharing-check.py` passed in disposable Brave, including 72 preview/download combinations (27 daily, 27 weekly, nine personality-only and nine Guess), the revised pre-receipt entry, explicit name approval, stale delivery, mocked native share, narrow layout and zero extension-origin HTTP(S) events.
- `reminder-check.py` passed in disposable Brave for the relocated reminder panel, default-off state, time preference, simulated denial, forged enable refusal, 360 px layout and zero extension-origin HTTP(S) events. The real fresh optional permission approval did not complete in headless mode. No alarm was created.

Synthetic screenshots were visually inspected for the intervention, budget and other-site toolbar, revealed receipt, all Settings categories, light theme and narrow reflow. Review images are in `.output/review-0.5.1/`. No ordinary profile was opened or modified and no external sharing occurred. Previously open Priority 1 and release gates remain open, including long-run timing, physical lock/sleep and restart/upgrade, accessibility and headed notification approval. See the 0.5.0 record below.

---

# Priority 1 private implementation · 18 December 2026

**Build 0.5.0.** All four feature paths have code and synthetic test coverage. The Priority 1 exit gate remains open. No ordinary-profile installation or external distribution was performed.

## Recovery checkpoint and baseline

Before application edits, the working tree had existing modified documentation and UI files plus three untracked root documents. All 228 tracked and untracked project files were archived and compared byte-for-byte at `/private/tmp/ir-checkpoint.NqqFlJ/tree.tgz`. The archive SHA-256 was `52d7561996311e3b166855795fd7db85be2fc07a68fb24cc66db9cf518345e9d`. The adjoining files contain the binary diff against HEAD, working-tree status and original 0.4.4 production package. No existing work was discarded. Baseline Node v24.19.0, strict typecheck, 56 tests, production build and quick Brave smoke passed.

## Automated checks

- `npm run typecheck`, `npm test` (76 passed across 10 files), and `npm run build` passed on 0.5.0. The test suite includes the worked overshoot and grant example, same-value edit, repeated notice prevention, simultaneous budget and intention resolution, quiet returns, skipped visits, lock and nonce transitions, stale document and duplicate response fencing, encrypted schema migration, independent notification consumers, civil-day bounds, guess projection allowlist, Inflation denominator and suppression.
- The accepted-slice parity replay compared base day records with rules off and on across repeated, out-of-order and long-gap observations. The load test committed 365 detailed dates of 250 synthetic groups each, 399 domain-free completed days and 500 configured rules, exercised 500 synthetic switches and checked scenario reads at 14 days. These were fake IndexedDB/reducer tests.
- The foreground feasibility probe initially ran against the 0.4.4 package in disposable headless Brave and Chrome. It verified preserved text drafts, reuse and rejecting a stale switch after a window change. The implemented worker's packaged tests then exposed a loading-event race that cancelled the newly created helper decision. The handler was corrected. Decision replies are bound to the browser's trusted document ID, and the sealed decoder accepts the observed 32–36 character browser ID format.

## Packaged browser checks

Environment was macOS 27.2.1 (26B131), arm64, Brave 159.1.101.63, and Chrome for Testing Chromium 159.0.8154.6. The worker inspector remained detached during the control and smoke traces.

| Test | Observed result |
| --- | --- |
| Packaged controls (`control-check.py`, Brave and Chrome for Testing) | Passed Mindful grant and intact draft, one counted source creation after the fixture's existing open count, Strict priority over visits, 30 repeated selections with a single helper, Skip across reload, invalid fractional custom minutes, 320 px slip and 360 px full page reflow. Verified the five-day 90 min average, 46 monthly hours, 23 annual days, site average 18 min, Guess reveal and annotation. A final rerun on both browsers also deleted a qualifying historical date from a second extension document, checked suppression of the projection, exercised the automatic Guess offer once per document and confirmed that deleting today detached an open Guess image and removed its Save action. |
| Actual deadline (`IR_DEADLINE=1`) | Passed both browsers. The two-minute Strict threshold resulted in 30,265 ms extra accepted time in Brave and 30,994 ms in Chrome. The delay reflects browser alarm scheduling and reconciliation. It is included in recorded time. |
| Re-entry latency, final deadline run (30 selections each) | Brave median 123.5 ms, p95 149 ms, max 151 ms. Chrome median 113.5 ms, p95 142 ms, max 142 ms. Start is explicit tab selection, end is visible active guard with actionable text. An earlier Brave run had a 1,864 ms maximum. These short warm headless traces do not measure threshold-to-detection latency or all desktop focus cases. |
| Quick baseline smoke | Passed in both browsers on 0.5.0. Consent, grouped site time, actual 376 × 498 px toolbar in the final Chrome run, all four recap scenes, receipt download, prospective archive, deletion, normal and damaged-store reset, and zero extension-origin HTTP(S) events. An earlier Chrome run failed waiting for the newly opened recap document. The test now tolerates the document loading before reading its body. |
| Sharing (`sharing-check.py`) | Brave and Chrome passed all 72 combinations, including the nine new Guess previews/downloads, byte identity, date/name exclusion, standard names-only approval rules, hidden names, fit, partial records, stale preview invalidation and mocked native delivery. No extension-origin HTTP(S) events in the netlogs. |
| Notification tests | Headless Brave verified default-off settings, the forged command refusal and simulated denial. The fresh real permission approval prompt did not complete in headless mode. In a previously granted synthetic profile, the independent Gentle opt-in created its generic notification ID. Disabling it cleared that ID and left the reminder and permission active. The actual reminder alarm delivered and scheduled the following day. Disabling the final consumer removed the grant. Unit tests cover both disable orders. |
| Favicon regression | Brave passed browser-cache, alias, monogram, hover, keyboard, permission removal and network checks. The prior harness used selectors and text removed during earlier sharing/personality work. Updated those tests to exercise the current surfaces. |
| Native share | Headed Brave reported PNG file support. A deliberately activated chooser for a fictional image returned AbortError after Escape. No share destination was selected. |
| Sealed package compatibility (`upgrade-check.py`) | Both browsers read a paused 0.4.4 synthetic encrypted database in 0.5.0, preserved the seeded minute, kept all new choices off and had no site wake alarm. The 0.4.4 reader refused the resulting schema 4 database. Direct unpacked reload of a changed package either retained a cached worker or returned ERR_BLOCKED_BY_CLIENT. The successful check transfers only the closed test profile's IndexedDB into a fresh disposable profile at the same extension path. In-place active-profile and actual update lifecycle checks remain open. |

Synthetic UI captures were inspected for Site controls, Mindful, the 320 px intention, Guess, At this pace, Original Square Guess PNG and actual compact toolbar. The budget dialog uses a scrolling body with a sticky heading and cancel link. The visit slip uses the original decorative Rabbit and the normal Geist fonts. The `IR_REVIEW_DIR` option in the control and sharing scripts can reproduce these captures.

## Package inspection and limits

The production manifest keeps exactly tabs, idle, storage, alarms and favicon as required permissions and notifications optional. Incognito is disallowed. The page CSP restricts origins and denies connections. ZIP inspection verified 40 entries, 1,232,762 compressed bytes compared with 1,217,605 baseline (about 1.25% growth), the unchanged local assets, no test canaries and no history, scripting or tab-removal calls. The generated preload compatibility shim retains the same local-module fetch path as the baseline. No network client or new dependency was introduced. The ZIP is at `tracker/.output/internetreceipt-private-0.5.0.zip`.

## Open Priority 1 and inherited release gates

- Actual headed foreground control across two regular windows, OS app switching, fullscreen, background navigation, real lock/unlock, idle audio, sleep/wake, browser close/restore and worker termination between helper creation/binding and activation. Tab operations cannot make focus checks atomic. Verify rare helper-open/close counting and cleanup across interrupted writes and discarded helper documents.
- Complete exact-boundary traces with real alarms for all new modes, including intention expiry/renewal and prolonged absence. The actual two-minute Strict test and short traces cover a subset. Longer 30-minute timing, quiet and busy hour wake/memory and browser-side maximum-retention performance checks remain.
- Actual headed optional-notification prompt approval/dismissal, OS suppression and click routing. Permission-consumer logic and previously granted delivery passed. No physical notification-banner observation is claimed.
- Screen reader, forced colors, all-theme keyboard traversal and 200% zoom checks across all new surfaces. The narrow headless layout checks and inspected images cover a subset of accessibility.
- In-place active and reminder-enabled browser upgrade, restore and platform-level storage quota/interruption failures. The sealed migration and refusal tests do cover safe reader behavior. Minimum Chromium 120, other OSes and full Chrome stable validation are still pending.

The feature paths are available for disposable private review. Priority 2 implementation, ordinary-profile use and Phase 5 remain separately gated.

---

# Compact popup status follow-up · 18 December 2026

The toolbar popup shows tracking state and update time, with actionable interruption and recovery feedback. Temporary observation explanations, including missing verified focus, appear on full private pages. The foreground eligibility and accounting paths are unchanged.

Strict typecheck, all 56 tests and the production build passed. Inspection of the packaged entrypoints confirmed that the popup suppresses the observation detail and the full page retains it. The manifest retains five required permissions, optional notifications, private-window denial and connection restrictions. Browser and visual validation were skipped at the owner's request.

---

# Shareable receipt footer follow-up · 18 December 2026

Private build 0.4.4 implements the approved simplified receipt print. All daily and weekly receipt styles end with “Your internet, itemized.”. The public projection and PNG no longer contain coverage details or hidden-total footer notices. The estimate heading, period/“so far” marker and relevant pooled Other sites row remain. The private editor shows the exact visible-name count, hidden-total inclusion and incomplete-coverage warning near delivery, as well as coverage and cutoff beside the preview. Personality-only pixels retain the strict illustration, title, caption and wordmark.

Strict typecheck, all 56 tests and the production build passed. A regression test first reproduced the public coverage field, then verified the public projections are equal at fixed stats across complete and partial coverage. The packaged sharing check passed in disposable Brave for all 63 daily, weekly and personality-only combinations and the additional partial, long-name, font, disclosure and delivery cases. The printable text confirmed the brand footer in each receipt and no technical footer warnings. Complete and partial receipt PNGs were byte-identical at fixed approved inputs; the partial case retained its private editor warning. The approved PNG and actual download were byte-identical, with no extension-origin HTTP(S) events observed. Synthetic simplified receipt. No new permissions, state migration or tracking change. No ordinary-profile access or release.

---

# Highlights follow-up · 18 December 2026

Private build 0.4.3 proposes the top three recorded websites by estimated browsing time in Highlights, skipping excluded sites. The shortlist is derived from the selected daily or weekly period and does not require catalogue membership. Numbers only remains the default, and the exact names and any eligible site joke require explicit approval. The separate reviewed exact-key site humor catalogue is unchanged.

Strict typecheck, all 55 tests and the production build passed. The revised tests first reproduced the catalogue-filtered shortlist, then verified actual ranking, deterministic ties, exclusions, fewer than three names, all names hidden before approval, and the distinct site-joke gate. The packaged sharing matrix passed in disposable offline Brave, including the 63 standard combinations, the revised partial-period cases and a synthetic leading-three list entirely outside the site humor catalogue. Browser checks showed zero names before approval, exactly three after approval, none after Hide all, an adjusted list after exclusion and no unreviewed joke. PNG byte equality, stale preview safety and native mock paths passed. No extension-origin HTTP(S) events appeared. Synthetic Highlights editor. No change to permissions or ordinary-profile data; Phase 5 and publication remain separately gated.

---

# Personality eligibility follow-up · 18 December 2026

Private build 0.4.2 implements the user's approved aggregate-only personality eligibility. A daily or weekly character can be earned from retained accepted statistics even with no complete comparison quarter or partial historical coverage. The existing minimum time, site and visit thresholds, weekly active-date minimum, character priority and eight patterns apply. Comparison coverage and receipt missing-time labels are retained. The UI uses friendly threshold messages and a gentle fallback when no character pattern matches. Existing retained records can yield a character immediately.

- Strict typechecking, all 54 tests across seven files and the production build passed. The revised tests first reproduced the previous suppression, then verified a synthetic Channel Surfer from accepted aggregate statistics with zero complete quarters on both current and historical daily and weekly periods, and confirmed a missing comparison window still suppresses the comparison. The worker export check recognizes an earned character on a partial date.
- `python3 tracker/scripts/sharing-check.py` passed in a disposable offline Brave profile with all 63 standard sharing combinations, plus a historical partial date with zero complete observation quarters, earned character in the actual receipt, an actual personality-only download, and an actual Square receipt with four approved names, included character and missing-time marker. Preview/download byte equality, stale preview invalidation, disclosure controls, name collision refusal and native mocked delivery tests passed. No extension-origin HTTP(S) events were observed.
- Synthetic partial receipt and character-only print. Both use synthetic records. No real activity or ordinary profile was accessed. The production manifest remains on the existing five required permissions and optional notifications grant. Phase 5 and release remain separate.

---

# Receipt reminder follow-up · 17 December 2026

Private build 0.4.1 adds the authorized opt-in daily receipt reminder. The default clock time is 22:00 in the fixed reporting time zone. Settings allows the user to change the time independently, enable notifications, and disable them. Existing personality eligibility remains unchanged.

- Strict TypeScript and the production WXT build passed. All 53 tests across seven files passed, including encrypted schema 1/2 migration to schema 3, reporting-zone scheduling, fractional offsets, DST gaps and repeats, default-off behavior, permission gating, duplicate/stale alarms, missing activity, pause/resume, revoked permission, deletion during preparation, and reset. The manifest retains the five existing required permissions and declares `notifications` only in `optional_permissions`.
- `python3 tracker/scripts/reminder-check.py` passed in a disposable offline Brave profile. The real Settings control initially showed 22:00, accepted a different time while the reminder was off, fit 360 px, and kept the alarm absent after a simulated declined permission and an actual refused worker enable command without permission. The fresh optional permission prompt did not complete in headless Brave. No extension-origin HTTP(S) requests were observed.
- `python3 tracker/scripts/reminder-grant-check.py` granted notifications in a test-only disposable install and upgraded the same test profile to the unmodified production manifest with optional permission. Brave retained that previously granted permission. The Settings enable action scheduled a real one-shot alarm. Pause cleared it, resume repaired it. With encrypted synthetic activity and an adjusted upcoming clock minute, the actual alarm created the generic notification (the notification API returned its fixed ID) and scheduled the next date. Disable cleared the alarm and removed the optional permission. OS-level banner appearance, fresh headed permission-prompt approval and actual native notification click remain to be verified. The click-to-receipt route is covered by the synthetic adapter test. No real browsing, ordinary-profile installation, or public release occurred.
- The final 0.4.1 `IR_QUICK=1 node tracker/scripts/brave-smoke.mjs` regression passed in a fresh Brave profile. It covered consent, positive synthetic foreground time, the actual 376 × 504 px toolbar, daily/weekly receipt downloads, all four recap scenes, encrypted storage canaries, archive controls, pause, date deletion, normal and damaged-key reset, and zero HTTP(S) netlog events attributed to the extension. An earlier run passed app assertions but the netlog had not finished flushing; the harness now polls for the complete log after browser close.
- Synthetic Settings reminder. This capture uses a changed time of 21:45 in Asia/Calcutta. The initial value is 22:00. The real alarm trace uses only a disposable test profile; it does not change the system clock.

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

Desktop editor, 360 px personality editor, Original Square with selected websites, Midnight Portrait with Highlights, Terminal Story personality. These files contain synthetic values only. All styles and sizes were checked through the matrix. Story text uses the provisional central safe zone. Actual social-app overlay/crop checks and screen reader/200% zoom review still need controlled evaluation.

## Remaining gates

The historical Phase 2 physical lock, media, sleep/wake, restart and focus matrix, expanded storage failure and broad browser-level network checks remain pending. Full public Chrome compatibility, minimum supported version, Windows/Linux coverage, accessibility and social target crop evaluation remain release gates. The private sharing build is available for controlled synthetic review. Phase 5, ordinary-profile installation, participant studies, and publication require separate authorization.

---

# Private build 0.3.1 · UI and local icons follow-up · 17 December 2026

The owner authorized five targeted improvements after Phase 3. The chart clarification requires only an hour-range and estimated-duration tooltip, so the tracking schema and collection stay the same. The existing encrypted detailed history and domain-free archive remain compatible.

- Daily bars have full-height hover and focus targets, floating hour ranges and durations, a keyboard-dismissable tooltip and the existing text table. No hourly site attribution was added.
- Enabled buttons, links, native selects, date controls, checkboxes, radio controls and disclosure summaries use a pointer cursor. Short surfaces fill the viewport with natural document overflow; longer pages still scroll.
- The existing Original Portrait Numbers only PNG can include its earned character, fixed title and caption. The checkbox can remove it before review/save. No website names or private evidence are in the projection. Illustrated synthetic preview.
- The supported favicon permission is added for the private popup and overview after verification. The endpoint is extension-local and the source is the browser's own cache. Use grouped HTTP(S) roots and conventional www roots only; compare the default icon against fixed reserved `.invalid` roots. Cold, unavailable or unreadable icons use the monogram. No icon enters a shareable image.

Strict TypeScript, 40 tests across five files, and the production WXT build passed. The generated manifest contains `tabs`, `idle`, `storage`, `alarms`, `favicon`, incognito denial, and the original restricted CSP. No hosts, content scripts, web-accessible favicon endpoint, history access or remote icon URLs were added.

`python3 tracker/scripts/favicon-check.py` exercises a disposable profile, packaged copies with and without the favicon grant, synthetic loopback HTTPS root and www site visits, local cached images, unknown/default icons, offline access, permission removal, and permission warning comparison using Chromium’s own warning API. Brave 159.1.101.63 and Chrome for Testing 159.0.8154.6 showed the same combined warning, “Read your browsing history,” with or without the new permission. In both browsers the cold and warm cache lookups, offline results and permission removal behaved as expected. Test captures contained no matching extension-origin HTTP(S) or icon-related DNS resolver events. The no-network evidence is limited to the isolated browser profiles and synthetic checks; the release browser matrix remains pending.

Both browsers passed the packaged UI checks for warm and www-root cached icons, cold monograms, hourly tooltip hover/focus and dismissal, enabled pointer cursors, illustrated preview and removal checkbox, short-page overflow and long-page scrolling. The final Brave run also downloaded the illustrated 1080 × 1350 PNG and verified identical decoded pixel hashes for the displayed preview and saved file. The actual toolbar target was unavailable through Playwright in the follow-up; the same SiteIcon component is used in the toolbar and verified overview, and the prior Phase 3 actual-toolbar measurements remain documented below. The UI check used authenticated synthetic records in a paused disposable profile. The prior tracking lifecycle gates remain applicable. A subsequent clarification adds the specific reason when no browsing personality is available, with the original character eligibility preserved. Strict typecheck, 41 tests, production build and the disposable Brave eligible/empty-period UI regression passed. The subsequent matching contributor markers and strip/row highlighting passed the packaged 376 px popup-document checks in Brave, including the pooled remainder, percentage tooltip and keyboard dismissal. Synthetic popup.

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

All captures use the disposable profile's test sites and synthetic aggregates. Toolbar dark, toolbar light, day overview, week overview, private receipt, 360 px receipt, Numbers only, Weekly Wrapped scene 1, scene 2, scene 3, scene 4.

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

- Popup
- Private daily receipt
- Numbers only preview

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

On 17 December the tracker adopted the Phase 1B SelectControl and its Lucide chevron and focus styles. Its inactivity selectors preserve the prototype's 176 px width. The reporting-date selector uses the available column width for longer labels. Strict typecheck, 21 tests and production build passed again. The quick packaged Brave test checked all three surfaces (welcome, receipt date and settings) for 44 px height, 6 px radius, 14/42 px insets, an 18 px chevron and a 2 px inset focus outline. The rest of the quick smoke test passed as well. Synthetic settings screenshot.

## Actual toolbar popup follow-up

The previous test opened popup.html as a tab at a forced 376 px width, masking an intrinsic sizing issue. Reproduced it with Brave's actual `chrome.action.openPopup()` in the isolated test profile: 216 CSS px wide with horizontal overflow. The popup document now declares its intended intrinsic width before React renders, and the live surface adopts the approved prototype's header, hero, compact tab counts, contributor strip and rows, and receipt action. It uses real grouped aggregates, including the existing partial-coverage and status indicators. The settings icon opens the fixed local settings route.

The packaged toolbar test now opens the actual action popup without overriding its viewport. With four synthetic loopback sites the measured width was 376 CSS px, height 499 px, scroll width 376 px and receipt button bottom 490 px. All four contributor rows and the entire receipt action were visible. The settings shortcut opened and rendered Settings. Both light and dark captures were inspected; the quick consent, export, storage and reset checks passed. The build and 21 tests passed.

- Corrected toolbar, dark
- Corrected toolbar, light

## Tracking status correction

The previous waiting flag conflated disabled interval eligibility with the enabled tracker. The report now exposes a volatile observation reason alongside the durable On/Paused/Off state. Eligible active and sound-only intervals, idle, lock, missing verified focus, excluded sites, unsupported sites and ambiguous observations are distinct. A report read can retry a transient focus/observation uncertainty once using a fresh anchor; the uncertain preceding interval stays discarded. The foreground filter and storage schema remain the same.

Six added code-only regression tests cover simulated browser observations, the enabled status after lost focus with existing site totals, explicit reasons, and one bounded recovery read without replaying the dropped interval. Strict typecheck, all 27 tests and the production build passed. No browser session or user profile was opened for this follow-up. The precise observation reason in the owner's Brave session and actual recovery behavior remain unverified.
