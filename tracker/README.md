# InternetReceipt · Private tracker 0.6.1

Your internet, itemized.

## Live build and upload ZIP

The approved Phase K live build is `.output/chrome-mv3/`. Run `npm run build` in `tracker/` to rebuild it and replace the single canonical upload file, `.output/internetreceipt.zip`. Packaging requires Python 3 and verifies every ZIP entry against the build before replacing the previous ZIP. Upload `internetreceipt.zip` in the Chrome Web Store dashboard for this item and future updates. The manifest version must increase for subsequent store versions. Packaging does not submit or publish the extension.

Earlier phase candidates and `internetreceipt-private-0.6.1.zip` are preserved historical validation artifacts. The phase-specific build instructions below document earlier reviews, not the current upload path.

This separate MV3 extension records real activity after explicit opt-in. The fictional prototype is in [prototype/](../prototype/README.md). Phases 2, 3 and 4 were authorized on 17 December 2026. Brave on macOS is the first validation browser. The production personal experience reuses the visual prototype’s components and artwork with live private aggregates.

## Current scope and future work

Private build 0.6.1 includes the corrected tracking engine and implements both [Priority 1](../PRIORITY-1.md) controls and [Priority 2](../PRIORITY-2.md) features (Focus Sessions and Time Valuation) for controlled validation. The daily reminder uses the toolbar popup and icon dot. At the owner’s request, Guess Your Receipt was removed in 0.5.6 and Internet Fingerprint was removed in 0.6.0. The Internet Inflation surface and runtime history request were removed in 0.5.1. Its tested calculation remains in source. See the [repository map](../README.md), [feature contracts](../PRIORITY-2.md) and [exit gates](../ROADMAP.md#conversation-2--priority-2). Follow the [verification record](VERIFICATION.md) for actual checks and open gates.

## Build and review the UX E+F+G candidate

The owner authorized [UX E+F+G](../UX-POLISH.md#phase-efg-closeout--20-december-2026) for the share editor, receipt release and eight personality accents. The current candidate is `.output/ux-phase-efg/chrome-mv3/`, mirrored byte for byte into the existing `.output/ux-phase-a/chrome-mv3/` Reload path. Reload the existing extension at that path for review. The version remains 0.6.1 and the manifest/background worker match the validated tracking build. D+H remains at `.output/ux-phase-dh/chrome-mv3/`. The B+C comparison remains at `.output/ux-phase-bc/chrome-mv3/`, A.1 at `.output/ux-phase-a1/chrome-mv3/` and original Phase A at `.output/ux-phase-a-original/chrome-mv3/`. See [focused E+F+G evidence](VERIFICATION.md#ux-phases-efg--20-december-2026) and the [review guide](review/ux-phase-efg/REVIEW.md).

To reproduce the candidate from this directory, use Node 24 and the locked dependencies. Run typechecking here and stage the production build separately, since a direct `npm run build` writes to the preserved validation directory.

```sh
npm run typecheck
stage="$(mktemp -d "$PWD/.output/ux-phase-efg-stage.XXXXXX")"
cp -R src entrypoints public scripts package.json package-lock.json tsconfig.json wxt.config.ts "$stage/"
ln -s "$PWD/node_modules" "$stage/node_modules"
npm run build --prefix "$stage"
mkdir -p .output/ux-phase-efg/chrome-mv3
rsync -a --delete "$stage/.output/chrome-mv3/" .output/ux-phase-efg/chrome-mv3/
rsync -a --delete .output/ux-phase-efg/chrome-mv3/ .output/ux-phase-a/chrome-mv3/
```

The preserved 0.6.1 validation build is `.output/chrome-mv3/`. Update an existing unpacked installation using Reload in Brave’s Extensions page, keeping the same folder and browser profile. **Removing the extension can delete the encrypted receipt database and its key.** An uninstall and reinstall can start with an empty history. Only restore from a pre-removal profile backup if one exists. The normal browser history cannot recreate recorded durations. The distinct private ZIP is `.output/internetreceipt-private-0.6.1.zip`. Dependencies are locked in `package-lock.json`. The build uses WXT 0.21.5, TypeScript 5.9.3, React 19.2.8, tldts 7.6.9, Lucide React 1.33.0 and Vitest 4.1.0. It targets Chromium 120+, with compatibility beyond the tested browser still to be verified.

### Tracking transparency in 0.6.1

- **Overview** shows recorded site and time-table durations to seconds and stored milliseconds, with total, active-mode and sound-only details. Receipt artwork and public prints retain the existing concise duration format.
- **Settings → Data & privacy → Tracking diagnostics** starts off. Enable it to collect bounded, site-free aggregates from existing accounting decisions. Refresh, export JSON or clear the report explicitly. Disabling erases it. Reports include the build, current idle and sound settings, accepted and intentionally uncredited durations, unverified durations, and separate observation metrics. The latter can overlap interval totals. Delayed audio is counted only when its outcome settles; intervals without an anchor are unknown rather than reconstructed. Retained reports cover at most seven reporting dates including today, with cleanup at the existing tracking or maintenance pass. JSON files saved by the user are outside encrypted extension storage.
- The corrected engine retains the five-second sound qualification, 60-second checkpoints, 90-second maximum gap, regular-window eligibility and existing inactivity settings. Existing receipts are preserved; older records may span different engine builds. Report protocol 8 recognizes a valid version-7 report for read-only update recovery. The authenticated control schema remains 6 with an optional diagnostics field; use the current build for profiles with diagnostics enabled.


## Private validation

Keep this build in a separate Brave profile until the [Phase 2 exit checks](../ROADMAP.md#phase-2--first-working-tracker-in-a-private-build) are complete. The following are local inspection instructions.

1. Open a disposable Brave profile, then `brave://extensions`.
2. Enable Developer mode, choose **Load unpacked**, and select the absolute path to `.output/ux-phase-a/chrome-mv3/` for the E+F+G review, or use **Reload** if that path is already loaded, or `.output/chrome-mv3/` for the preserved tracking validation build.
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
- Optional receipt reminder in Settings → Receipts & reminders, initially off and defaulting to 22:00 in the fixed reporting time zone. When recorded time exists and tracking is on, it tries once to open the native popup during verified active browsing. A coral dot on the toolbar icon remains until the reminded date is viewed, superseded or cancelled. Pin the icon to see the fallback when the browser is in the background or popup opening is unavailable. The invitation is generic, with View receipt and an explicit Show today’s summary action. No system notification permission is needed. Pause, disable and reset cancel the alarm and nudge. For private testing in 0.5.12, save a different future time today to re-arm another reminder on the same date.
- Optional local Reflections (`schema: 6`, `REPORT_PROTOCOL: 7`): private plain-text Daily Reflections (max 500 chars) on daily receipts (including zero-browsing dates within `retention`), optional Focus intentions (max 140 chars) and durable Focus accomplishments (max 400 chars, up to 20/day attached to the target daily receipt across slip dismissal/replacement), and rule-independent Website Notes (max 240 chars, up to 500 keys) in Website controls. All user-authored text is encrypted in IndexedDB, omitted from `popup.html`, `options.html#intervention`, Weekly Receipts, 400-day summaries, and public PNG exports, and erased by date deletion (reflections), site exclusion (website notes), or reset (all). Verify packaged behavior with `python3 tracker/scripts/reflections-check.py`.
- Personality only prints the earned original illustration, fixed title, caption and wordmark. Choose Original, Midnight or Terminal and Story (1080 × 1920), Portrait (1080 × 1350) or Square (1080 × 1080). Preview the exact PNG and its text equivalent. Save PNG requests a local download; Share image appears when the browser supports sharing the prepared PNG File and opens the native chooser on a deliberate click. Both recheck the current generation. If the chooser is unavailable or fails, save the PNG and upload it manually in your chosen app. Saved or handed-off files remain outside extension control.

The production manifest requires tabs, idle, storage, alarms and favicon, with notifications as a separately requested optional permission, rejects incognito, and restricts extension-page connections, frames and objects. There is no network client, content script, history API, remote asset or analytics. The favicon permission is for the browser’s local cache only; the synthetic offline and network checks are documented in the verification report. The local key stays beside its data in the same profile, which limits protection against profile compromise.

Phase 4 implements the [approved sharing plan](../ROADMAP.md#phase-4--public-v1-sharing-quality). Run `python3 tracker/scripts/sharing-check.py` from the repository root after building to validate the packaged editor with encrypted synthetic records, and `python3 tracker/scripts/native-share-check.py` for the actual native file chooser capability and dismissal with a fictional PNG. Both use disposable offline profiles. The fictional prototype remains a separate permission-free build. Existing logical schemas 1–3 migrate to schema 4. Earlier reminder settings and activity remain intact. Feature version 4 adds a pending reminder date and resumable legacy-grant cleanup. Existing enabled reminders retain their time and last attempted reporting date. New site rules and Gentle alerts begin off, including when notifications were already granted. Observations and site humor begin off when migrating the oldest Phase 2 schema. New activation uses the approved defaults.

## Priority 1 controls

- From Overview, select a site name or **Manage sites**, which opens Settings → Website controls. All configured websites appear immediately, including those without recorded activity, with their enabled daily budget, mode and visit timer choice. Click a row to edit its rule. Enter a grouped hostname below the list to configure a new website. If a rule is already exhausted, confirm the effect before saving.
- Gentle shows a named popup notice only while its site is the currently verified foreground website. Its reached state remains in site controls and the private daily receipt. **Enable Gentle alerts** in Settings → Website controls is an optional, separate notification choice. Mindful lets you finish or add five recorded minutes. Strict interrupts foreground use for the remainder of the reporting date. These two modes select a private extension tab in the verified window and preserve the source tab. A successful continuation closes the resolved helper. Timing and return depend on browser events. The site can load and continue playing sound. On a delayed alarm, recorded time can exceed the limit.
- Intentional Visits offers 5, 15, 30 or custom minutes and an equally accessible skip. The Visit duration selector explains that the timer pauses when switching away. Start and Skip both close the verified helper on successful return. The timer consumes accepted site time and observes the five-minute quiet return window. Budget decisions take precedence. Private annotations distinguish allocated minutes from recorded use. Removing a rule keeps its historical annotations. Deleting today resets the rule's use while keeping its configuration.
- View receipt opens the private receipt directly from Overview, popup and receipt reminders. The former guessing preference is removed on upgrade without losing history, website controls or saved badge choices.
- The current-site badge is enabled automatically after Start tracking. Turn it off with **Show current website’s time on the toolbar icon** under Settings → Appearance & voice → Toolbar. The lime badge follows the current verified site, shows today’s cumulative estimate in seconds, minutes or hours (tenths from 1h to 9.9h, whole hours from 10h), and clears on pause or ineligible focus. It uses a read-only display preview and the normal checkpoints; updates can be delayed during worker or system suspension. Upgrades without a prior badge setting receive the default after existing tracking consent. Saved 0.5.3 choices are respected. No badge before tracking consent. After popup dismissal or an inconclusive focus transition, a bounded fresh foreground check restores the badge when eligible.
- Settings has five categories in a left sidebar with one right-hand panel. On narrower windows the category navigation reflows above the controls.

The P1 controls use the existing verified accounting reducer, encrypted repository and serialized coordinator. The guard and deadline adapter share the same pending decision and session state. The `site-check` alarm is a one-shot reconciliation hint. The browser may delay delivery. A guard that repeatedly fails exposes an unavailable state and a retry through saved site controls. Keep the experimental foreground semantics in mind until the full [exit matrix](../ROADMAP.md#conversation-1--priority-1) is complete.

Run the new packaged checks from the repository root, after building. They use synthetic records and disposable profiles.

```sh
python3 tracker/scripts/foreground-check.py
python3 tracker/scripts/control-check.py
python3 tracker/scripts/site-directory-check.py
python3 tracker/scripts/badge-check.py
python3 tracker/scripts/badge-popup-check.py
IR_DEADLINE=1 python3 tracker/scripts/control-check.py
python3 tracker/scripts/site-directory-check.py
python3 tracker/scripts/badge-check.py
python3 tracker/scripts/badge-popup-check.py
IR_BASELINE=/path/to/preserved/0.4.4/build python3 tracker/scripts/upgrade-check.py
```

The last command tests sealed reader compatibility by transferring a closed synthetic IndexedDB to an isolated profile at the same unpacked extension path. The original-profile update/restart matrix is a separate open gate.

## Verification status

Run `IR_HEADED=1 python3 tracker/scripts/reminder-check.py` from the repository root for actual foreground alarm and toolbar popup delivery. Use `IR_REMINDER_BACKGROUND=1` for the indicator-only fallback. `IR_BASELINE=<unpacked 0.5.6 package> python3 tracker/scripts/reminder-grant-check.py` exercises the earlier notification-granted upgrade and independent Gentle choice in disposable profiles. See the verification report for actual results and outstanding platform checks.

See [verification notes](VERIFICATION.md) for actual commands, observed behavior, and remaining gates. The private build is suitable for controlled synthetic review. Completion of the full Brave lifecycle, timing, accessibility and Priority 1 matrix is required before ordinary-profile use. Chrome stable and minimum-version compatibility and publication remain gated.

## Local catalogue and comparisons

The initial exact-key site humor catalogue is youtube.com, github.com, wikipedia.org, reddit.com, figma.com, spotify.com, google.com, notion.so, stackoverflow.com, apple.com, mozilla.org, archive.org, canva.com, adobe.com, npmjs.com and duolingo.com. Funny mode permits three local variants after an hour of recorded time. They refer to time, the receipt or the brand only. Excluded sites, unknown names, disabled site humor and other tones use aggregate copy. Copy and character evidence are derived on demand and never archived.

Daily and weekly personalities are awarded from accepted recorded aggregate statistics, including partial historical periods and days with no complete quarter. The approved time, site and visit thresholds and character rules still apply. Coverage and missing-time markers remain visible in private views and share controls, and the coverage requirement for fair comparisons is unchanged. The weekly tab-collector calculation uses openings on dates with positive browsing time. Weekly comparisons need complete compatible preceding dates and, for an in-progress week, the labeled common quarter-hour window of the current date.

## One-time private recovered receipt

The owner confirmed the recovered date is attached. In 0.5.11 the one-time import UI and command were removed. Settings → Data & privacy → Recovered receipt opens the saved attachment. The affected day's main private receipt shows the reconstructed estimate. Show recorded receipt opens the normal accepted-interval receipt. Foreground and other estimates can overlap. The attachment is encrypted, expires with detailed history, and is erased by deleting its date or resetting. It does not participate in recording, comparisons, site controls, personality eligibility, archive or sharing. The saved attachment is preserved on in-place update.
