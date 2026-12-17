# InternetReceipt · Phase 4 private tracker

Your internet, itemized.

This separate MV3 extension records real activity after explicit opt-in. The fictional prototype is in [prototype/](../prototype/README.md). Phases 2, 3 and 4 were authorized on 17 December 2026. Brave on macOS is the first validation browser. The production personal experience reuses the visual prototype’s components and artwork with live private aggregates.

## Build locally

From this directory, using Node 24 and a compatible npm version:

```sh
npm ci
npm run typecheck
npm test
npm run build
```

The unpacked build is `.output/chrome-mv3/`. Dependencies are locked in `package-lock.json`. The build uses WXT 0.21.5, TypeScript 5.9.3, React 19.2.8, tldts 7.6.9, Lucide React 1.33.0 and Vitest 4.1.0. It targets Chromium 120+, with compatibility beyond the tested browser still to be verified.

## Private validation

Keep this build in a separate Brave profile until the [Phase 2 exit checks](../ROADMAP.md#phase-2--first-working-tracker-in-a-private-build) are complete. The following are local inspection instructions.

1. Open a disposable Brave profile, then `brave://extensions`.
2. Enable Developer mode, choose **Load unpacked**, and select the absolute path to `.output/chrome-mv3/` in this directory.
3. Review the permission warning and onboarding. **Maybe later** leaves tracking off. Choose **Start tracking** deliberately to begin.
4. Visit a synthetic public-suffix web page in the test profile, then open the toolbar icon. The popup shows the daily estimate and leading sites. Open Overview for day/week navigation and hourly distribution. Open the private receipt for every recorded site, then Make a shareable receipt or Share personality when earned. Review the image, approve any selected website names and related joke, choose a style and size, then use Save PNG or the supported native Share image chooser. Completed weeks with at least three active dates offer a four-scene recap.
5. Exercise pause/resume, exclusions, both retention controls, delete date and **Erase everything and stop**. Confirm **Off** after reopening. Remove the unpacked extension from the test profile when finished.

The automated headless Brave check uses a temporary profile and a loopback HTTP server with synthetic example.com activity. It never attaches a debugger to the extension worker. Historical recap tests seed only encrypted synthetic records in the disposable paused profile. It is reproducible from the repository root with `node tracker/scripts/brave-smoke.mjs` after building. It may need permission to launch Brave and bind a local port. The script cleans up its temporary profile and writes only synthetic review captures to the temporary directory (or the directory set via `IR_REVIEW_DIR`).

## What this build includes

- Default-off local consent with idle choices (1, 3, 5 and 10 minutes), foreground unmuted sound enabled by default, a fixed reporting zone, and optional grouped exclusions.
- A 60-second checkpoint alarm while enabled and 90-second maximum accepted time gap. The foreground browser estimate has no attention measurement. Quiet reading, muted playback and unattended media can affect accuracy. Restores can count as tab creations.
- Per-date grouped sites, time, visits, pooled quarter-hour buckets, coverage, independent tab opens/closes, longest stretch and audio-only time. The private popup and overview show browser-cached website icons with monogram fallbacks. Daily chart bars show the hour range and recorded duration on hover or focus. Comparable complete quarter-hour windows are shown when available.
- AES-GCM encrypted control and daily records in IndexedDB, a non-extractable profile-local key, atomic revision checks, a volatile session marker and a durable stop latch. Detail expires after 90 reporting dates including today by default (7, 30 and 365 alternatives). Separately opt in to 400-day daily summaries without domain names beginning the next reporting date. Pause, exclusion, retention, date deletion and reset fence pending work.
- Day/week overview, date navigation, pooled hourly/day plots with text tables, private receipt, all eight characters, four voice modes, independent site humor, light/dark/system appearance and four manually navigated Weekly Wrapped scenes.
- Daily and weekly sharing begins with Original Portrait Numbers only. Review Highlights (up to three highest-time recorded sites, skipping excluded sites) before approval, or choose individual websites. Hide all and mode changes clear names and related joke approval. An earned character can be included or removed. Aggregate observations and a currently selected reviewed site joke require separate choices. The private share editor explains hidden totals and partial coverage. The public print includes Other sites where relevant and finishes with “Your internet, itemized.”
- Optional receipt reminder in Settings, initially off and defaulting to 22:00 in the fixed reporting time zone. Enable to grant notifications, edit the time, or disable. A silent generic reminder checks recorded activity locally while tracking is on. Click it to open the private receipt. Pause, disable and reset cancel the alarm.
- Personality only prints the earned original illustration, fixed title, caption and wordmark. Choose Original, Midnight or Terminal and Story (1080 × 1920), Portrait (1080 × 1350) or Square (1080 × 1080). Preview the exact PNG and its text equivalent. Save PNG requests a local download; Share image appears when the browser supports sharing the prepared PNG File and opens the native chooser on a deliberate click. Both recheck the current generation. If the chooser is unavailable or fails, save the PNG and upload it manually in your chosen app. Saved or handed-off files remain outside extension control.

The production manifest requires tabs, idle, storage, alarms and favicon, with notifications as a separately requested optional permission, rejects incognito, and restricts extension-page connections, frames and objects. There is no network client, content script, history API, remote asset or analytics. The favicon permission is for the browser’s local cache only; the synthetic offline and network checks are documented in the verification report. The local key stays beside its data in the same profile, which limits protection against profile compromise.

Phase 4 implements the [approved sharing plan](../ROADMAP.md#phase-4--public-v1-sharing-quality). Run `python3 tracker/scripts/sharing-check.py` from the repository root after building to validate the packaged editor with encrypted synthetic records, and `python3 tracker/scripts/native-share-check.py` for the actual native file chooser capability and dismissal with a fictional PNG. Both use disposable offline profiles. The fictional prototype remains a separate permission-free build. Existing Phase 2 and Phase 3/4 control records migrate in place. The reminder remains off on migration. Observations and site humor begin off on migration so those features can be selected after disclosure. New activation uses the approved defaults.

## Verification status

The 0.4.1 reminder tests run with `python3 tracker/scripts/reminder-check.py` and `python3 tracker/scripts/reminder-grant-check.py` from the repository root. The latter uses a disposable permission-granted upgrade fixture and actual local alarm delivery. See the verification report for the observed fresh prompt limitation.

See [verification notes](VERIFICATION.md) for actual commands, observed behavior, and remaining gates. The private build is suitable for controlled synthetic review. Completion of the full Brave lifecycle, timing, private-window and network matrix is required before ordinary-profile use; Chrome compatibility and publication remain separately gated.

## Local catalogue and comparisons

The initial exact-key site humor catalogue is youtube.com, github.com, wikipedia.org, reddit.com, figma.com, spotify.com, google.com, notion.so, stackoverflow.com, apple.com, mozilla.org, archive.org, canva.com, adobe.com, npmjs.com and duolingo.com. Funny mode permits three local variants after an hour of recorded time. They refer to time, the receipt or the brand only. Excluded sites, unknown names, disabled site humor and other tones use aggregate copy. Copy and character evidence are derived on demand and never archived.

Daily and weekly personalities are awarded from accepted recorded aggregate statistics, including partial historical periods and days with no complete quarter. The approved time, site and visit thresholds and character rules still apply. Coverage and missing-time markers remain visible in private views and share controls, and the coverage requirement for fair comparisons is unchanged. The weekly tab-collector calculation uses openings on dates with positive browsing time. Weekly comparisons need complete compatible preceding dates and, for an in-progress week, the labeled common quarter-hour window of the current date.
