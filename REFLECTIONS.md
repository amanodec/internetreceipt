# InternetReceipt · Reflections Proposal

**Status:** Implemented in private tracker `0.6.0` (control `schema: 6`, feature version `4`, `REPORT_PROTOCOL: 7`, `DB_VERSION = 1`).  
**Baseline inspected:** Private tracker `0.6.0` post-hardening (control `schema: 5`, feature version `4`, `REPORT_PROTOCOL: 6`, `DB_VERSION = 1`).  
**Constraint:** Preserve all tracking-engine hardening (`P0`–`P2` and final hardening pass), permissions, privacy boundaries, and minimalist receipt craft.

---

## 1. Product rationale

InternetReceipt currently answers *what* happened in the browser: estimated browsing time, grouped sites, visit counts, hourly patterns, Focus elapsed vs. browsing time, and hypothetical time valuation. It deliberately avoids moralizing or inferring intent.

**Reflections** adds a quiet, user-authored layer for *why* the time looked the way it did and *what* came out of it, turning a passive log into a personal keepsake without turning InternetReceipt into a journaling app, task manager, productivity scorecard, or separate Focus history dashboard.

### Feature scope and boundaries

| Feature | Fit with InternetReceipt | Boundaries | Status |
| --- | --- | --- | --- |
| **1. Daily Reflection** | **High.** The private daily receipt is already a personal artifact (`Paper` in [personal-ui.tsx](tracker/src/personal-ui.tsx)). A short annotation at the bottom of a day's slip explains spikes (*"sick day, watched lectures"*), records milestones (*"shipped 0.6.0"*), or sets a gentle note for tomorrow. | Strictly one optional, plain-text annotation per reporting date inside the private daily receipt (`kind === 'day'`). Weekly Receipts remain aggregate-only. | **Approved as proposed** |
| **2. Focus Intention & Reflection** | **High.** Focus Sessions ([focus.ts](tracker/src/focus.ts), [focus-ui.tsx](tracker/src/focus-ui.tsx)) bracket a bounded block of time and culminate in a `FocusSlipCard`. Asking *"What are you focusing on?"* before Start and *"What did you accomplish?"* on the slip closes the loop cleanly. Explicitly saved reflections attach durably to the corresponding private daily receipt so they survive dismissing or replacing the Focus slip. | Both fields remain optional, single-click skippable, omitted from intervention screens, excluded from popup payloads, and decoupled from timer/blocking logic. No separate Focus history dashboard. | **Approved with durable daily-receipt attachment** |
| **3. Website Notes** | **Scoped.** Users already configure per-site rules in [site-controls.tsx](tracker/src/site-controls.tsx) (`SiteControls` / `SiteDirectory`). A one-line private memo (*"Mainly used for educational content"*) explains why a site has (or deliberately does not have) a budget or timer. | Confined to `SiteControls` and `Settings → Website controls` (`SiteDirectory`). Savable independently of budgets/timers. Deleted on site exclusion with clear disclosure. Never shown in `popup.html` or `options.html#intervention`. | **Approved as proposed (lower-priority rollout phase R3)** |

**What we deliberately reject:**
- Rich text, Markdown, tags, folders, search, pinned notes, mood emojis, streaks, or a dedicated "Journal / Notes / Focus History" top-level tab.
- Any automated sentiment analysis, keyword-based site categorization, or personality/humor inference from user-written text.
- Any user-authored text in public exports (`Numbers only`, `Personality only`, `Hypothetical value`), `DailySummary` archives, Weekly Receipts, `popup.html` payloads, or `options.html#intervention` payloads.

---

## 2. Proposed user journeys

### 2.1 Daily Reflection

1. **Creating on Today's receipt:** User opens `Receipt` (via popup **View receipt** or full-page navigation). At the bottom of the paper slip (above `"Thanks for browsing."`), a quiet underlined action **Add a reflection** sits unobtrusively. Clicking it opens a compact plain-text input inline on the paper slip with **Save** and **Cancel**. Leaving it empty and clicking **Cancel** (or **Save** when blank) keeps the slip unadorned.
2. **Reflecting on a previous day:** User steps through history with `PeriodNav` (`< [date] >` or date picker) on `Receipt` (`Day` mode) for any date within the active `retention` window (`7` / `30` / `90` / `365` days). Including dates with zero recorded browsing (e.g., an offline day or a `recovery`-only date), the receipt displays the same quiet **Add a reflection** slot.
3. **Editing and deleting:** On a day with a saved reflection, the text renders directly on the receipt with subtle **Edit** and **Delete** text buttons (clearing text in Edit and saving deletes it cleanly).
4. **Daily reminder integration (zero extra interruptions):**
   - The existing `receipt-reminder` alarm ([reminder.ts](tracker/src/reminder.ts)) and toolbar popup (`"Your daily receipt is ready."`) remain **unchanged**: no extra alarm, no system notification, no reflection textarea inside the transient 376 px popup.
   - When the user clicks **View receipt** from the reminder popup (opening `options.html#reminder`), the private receipt opens for the reminded date and gently surfaces the inline reflection prompt (`"Take a moment to note why today went the way it did (optional)"`) if no reflection exists yet.

### 2.2 Focus Intention and Reflection

1. **Pre-start (optional intention):** On `FocusPage` ([focus-ui.tsx](tracker/src/focus-ui.tsx)), directly above **Start Focus**, a single-line optional input labeled **"What are you focusing on?"** (placeholder e.g. *"Optional: e.g., Finish draft or review PRs"*). Pressing **Start Focus** with the field blank works immediately with zero friction.
2. **During active or paused Focus:** `FocusPage` displays the intention quietly beneath the phase header (if provided). If the user pauses (`focusPause`), restarts the browser, or pauses global tracking (`status === 'paused'`), the intention remains preserved in encrypted storage.
   - **Intervention screen (`options.html#intervention`, [intervention.tsx](tracker/src/intervention.tsx)):** Intention is **omitted** from both the UI and the `Slip` IPC payload so a blocked-tab replacement never exposes private goals on a shared screen or to an unauthorized surface.
   - **Toolbar popup (`popup.html`):** Intention and accomplishment text are **excluded** from `popup.html` IPC payloads entirely (not merely hidden in React).
3. **Natural completion (toolbar popup):** When a Focus session ends naturally, the existing `focus-nudge` card in `popup.html` offers **Start break** / **View Focus receipt** / **Dismiss** (unchanged compactness, zero user-authored text). Clicking **View Focus receipt** opens `options.html#focus` directly to `FocusSlipCard`.
4. **Saving a Focus reflection durably to the Private Daily Receipt:**
   - On `FocusSlipCard` (after natural completion, **Finish now**, intervention **End session**, or `delayed: true` recovery), the card displays the original `intention` (if set) above the elapsed/browsing summary, and an inline prompt **"What did you accomplish?"** below the stats.
   - When the user explicitly clicks **Save** on `FocusSlipCard` (`focusReflect`), the accomplishment text, along with the session's `intention` (if set) and compact timing metadata (`id`, `finishedAt`, `mode`, `plannedMs`, `elapsedMs`), is written atomically to **both** the live `FocusSlip` and the corresponding private daily receipt's encrypted reflection record (`DailyReflectionRecord.focus` for `dateAt(slip.finishedAt, state.zone)`).
   - **Survival across Dismiss & subsequent sessions:** Clicking **Dismiss** (`focusDismiss`), starting/finishing a break (`focusBreak` / `focusCancel` during `break`), or completing a subsequent Focus session clears or replaces only the ephemeral `FocusSlipCard`. The explicitly saved Focus reflection (both its `intention` and `reflection`) **remains attached to its private daily receipt** (`Paper` in `options.html#receipt`).
   - **Unreflected sessions:** If the user leaves **"What did you accomplish?"** blank and clicks **Dismiss** (or starts another session), nothing is written to the daily receipt, keeping unannotated timers lightweight and clutter-free.
   - **Viewing, editing, and deleting on the Private Daily Receipt:** On `Paper` (`kind === 'day'`), any saved Focus reflections for that date render in a compact **FOCUS REFLECTIONS** section above `"Thanks for browsing."`, with inline **Edit** and **Delete** controls (which also keep `FocusSlip.reflection` in sync if that slip is still displayed on `FocusPage`).
5. **Cancelled Focus session:** Confirming **Cancel session** during `phase === 'focus'` discards the active session and its unsaved `intention`, consistent with [PRIORITY-2.md](PRIORITY-2.md).

### 2.3 Website Notes (Lower Priority, R3)

1. **Creating / viewing / editing:** User opens `SiteControls` ([site-controls.tsx](tracker/src/site-controls.tsx)) by clicking any website name in `Overview`, clicking a row in `Settings → Website controls`, or adding a hostname via `Add a website` in `SiteDirectory`.
2. Inside the `SiteControls` `<dialog>`, below the existing budget (`Daily time budget`) and visit timer (`Ask when I visit`) controls, an optional single-line field **Private note** lets the user attach, edit, or clear a memo for that canonical grouped key.
3. **Saving independently of rules:** A user can save a Website Note **without** enabling a daily budget or visit timer (`minutes === 0 && !ask`). Sites that have a note (with or without a rule) appear in `Settings → Website controls` (`SiteDirectory`) with a quiet truncated preview under the domain name so they remain discoverable and editable.
4. **Zero unnecessary interruption:** Saving only a note dispatches `siteNoteSet` without invoking `rule`, so active browsing measurement and open timers/grants are never interrupted.
5. **Exclusion cleanup:** Excluding a website (`exclude`) atomically deletes its Website Note, disclosed clearly in the `"Exclude this website?"` confirmation dialog.
6. **Passive visibility:** `Overview` (`Sites` table) may show a subtle accessible marker/aria hint on existing site rows that have a note without expanding row height. `popup.html` and `options.html#intervention` never receive or display Website Notes.

---

## 3. UI placement and visual concepts

All new UI elements strictly follow [DESIGN.md](DESIGN.md): `--canvas` (`#F7F5ED` / `#171717`), warm paper `.paper` (`#fdfbf3` / `#171717`), Geist Sans for UI prompts/controls, Geist Mono for receipt lines, `1px dashed` dividers, `44px` minimum interactive heights where appropriate, `dir="auto"` for user-entered text, and zero rich-text toolbars.

### 3.1 Private Daily Receipt (`Paper` in `options.html#receipt`)

Placed inside `.paper`, separated by `.dashed` rules above `"Thanks for browsing."`. **Week** receipts (`kind === 'week'`) and **Weekly Wrapped** remain strictly aggregate-only.

**Empty state (no daily or focus reflections saved):**
```text
  ...........................................
  EST. TIME                            3h 58m
  47 TABS OPENED                      6 SITES
  ...
  [ Character / Observation ]
  ...........................................
  + Add a reflection
  ...........................................
            Thanks for browsing.
        Complete coverage · In progress
```

**Populated state (Daily Reflection + attached Focus Reflection on the daily receipt):**
```text
  ...........................................
  REFLECTION                  [Edit] [Delete]
  Watched lecture recordings and finished
  the architecture write-up.

  FOCUS REFLECTIONS
  25m focus · 14:30           [Edit] [Delete]
  Goal: Finish proposal without checking feeds
  Drafted sections 1–7 and verified schema.
  ...........................................
            Thanks for browsing.
        Complete coverage · In progress
```

**Editing state (inline inside `.paper`, no modal):**
```text
  ...........................................
  REFLECTION
  +-----------------------------------------+
  | Watched lecture recordings and finished |
  | the architecture write-up.              |
  +-----------------------------------------+
  84 / 500                    [Cancel] [Save]
  ...........................................
            Thanks for browsing.
```

### 3.2 Focus Page & Focus Receipt (`options.html#focus`)

**Pre-start (`FocusPage` setup card):**
```text
  Start a Focus session
  [Session length: 25/5 | 50/10 | Custom | Until I finish]
  [Website policy: Timer only | Block | Allowlist]

  What are you focusing on? (optional)
  +-----------------------------------------------+
  | e.g., Finish proposal without checking feeds  |
  +-----------------------------------------------+
  0 / 140

  [ Start Focus ]
```

**Active session (`FocusPage`):**
```text
  [Deep Diver]  FOCUSING
                24:12
                25 min planned · 5 min break next
                Timer only
                Focusing on: "Finish proposal without checking feeds"
  [ Read current time ]  [ Pause ]  [ Finish now ]
```

**Completed Focus Receipt (`FocusSlipCard`):**
```text
              InternetReceipt
  [FOCUS RECEIPT]                25 min planned
  .............................................
               [Deep Diver art]
             Back at the surface.
  INTENTION
  Finish proposal without checking feeds
  .............................................
  Elapsed focus session                 25 min
  Estimated browsing during session      4 min
  .............................................
  ACCOMPLISHMENT (OPTIONAL)
  +-------------------------------------------+
  | Drafted sections 1–7 and verified schema. |
  +-------------------------------------------+
  43 / 400                             [ Save ]
  .............................................
  [ Start 5 min break ]             [ Dismiss ]
         View daily receipt (2026-12-19)
```
*(Once saved, the accomplishment collapses to plain text with `Edit` / `Delete` and a quiet status `"Saved to daily receipt (2026-12-19)."`)*

### 3.3 Website Notes (`SiteControls` dialog & `SiteDirectory`)

Inside `SiteControls` ([site-controls.tsx](tracker/src/site-controls.tsx)), below `Ask when I visit` and above the scope disclosures:

```text
  Site controls · youtube.com
  [x] Daily time budget ...
  [ ] Ask when I visit

  Private note (optional)
  +-------------------------------------------+
  | Mainly used for educational content.      |
  +-------------------------------------------+
  38 / 240 · Stays in this profile only.

  [ Save ]                       [ Remove rule ]
```

In `Settings → Website controls` (`SiteDirectory`), a row with a note (with or without a budget/timer) renders:
```text
  youtube.com                               Edit
  1h daily budget · Mindful · "Mainly used for..."

  arxiv.org                                 Edit
  Note · "Preprints for literature review"
```

---

## 4. Detailed feature specifications

### 4.1 Daily Reflection

| Property | Specification |
| --- | --- |
| **Scope** | One reflection per reporting date (`YYYY-MM-DD`) in `State.zone`. Available on `Receipt` (`kind === 'day'`) only; Weekly Receipts remain aggregate-only. |
| **Allowed dates** | Any date `d` where `addDates(today, 1 - state.retention) <= d <= today`, regardless of whether `state.refs[d]` has recorded browsing intervals (covers `recovery`-only dates, `focusDates`, and quiet/offline days within history). |
| **Format & limit** | Plain text, normalized (`\r\n` → `\n`, trimmed leading/trailing whitespace, consecutive blank lines collapsed to at most one blank line), max **500 characters** (UTF-16 `.length` checked consistently across UI, `protocol.ts`, and `repository.ts`). Reject ASCII control chars (`0x00–0x1F`, `0x7F`) other than `\n`. |
| **Create / Edit / Delete** | Saving empty/whitespace-only text removes the Daily Reflection text (keeping any attached Focus reflections on that date intact; if none remain, deletes the IDB record). Explicit **Save** + `Cmd/Ctrl+Enter`; **Cancel** / `Escape` restores prior saved state. Inline **Delete** removes immediately. |
| **Reminder synergy** | No new alarm, permission, or popup card. When `options.html#reminder` opens a reminded receipt with no reflection yet, the inline prompt invites *"Take a moment to note why today went the way it did (optional)"*. |
| **Stale-worker (`updatePending`)** | Read-only display of already-loaded data if compatible, with edit/save/delete disabled until extension reload completes. |

### 4.2 Focus Intention & Reflection

| Property | Specification |
| --- | --- |
| **Intention ("What are you focusing on?")** | Optional single-line plain text on `FocusPage` pre-start form. `\r`/`\n`/`\t` collapsed to single spaces, trimmed, reject control chars, max **140 characters**. Blank = `null`. Sent in `focusStart`. |
| **Accomplishment ("What did you accomplish?")** | Optional plain text on `FocusSlipCard` (normalized like Daily Reflection, max **400 characters**). Blank = `null`. |
| **Durable daily-receipt attachment** | Explicitly saving a non-empty accomplishment via `focusReflect` (`slipId`, `text`) sets `focus.slip.reflection = text` **and** atomically upserts `{ id: slip.id, finishedAt: slip.finishedAt, mode: slip.mode, plannedMs: slip.plannedMs, elapsedMs: slip.elapsedMs, intention: slip.intention, reflection: text }` into `DailyReflectionRecord.focus` for `targetDate = dateAt(slip.finishedAt, state.zone)` (sorted by `finishedAt`). |
| **Per-day cap** | Max **20** saved `FocusReflectionEntry` items per reporting date (`DailyReflectionRecord.focus.length <= 20`). Updating an existing `id` is always allowed even at 20; adding a 21st distinct `id` fails cleanly with `{ ok: false, error: 'limit' }` and preserves the draft. |
| **Editing / deleting after dismissal** | From `Paper` (`kind === 'day'`), users can edit or delete any attached `FocusReflectionEntry` via `focusReflectionSet` (`date`, `id`, `text`). Clearing `text` or clicking **Delete** removes the entry from `DailyReflectionRecord.focus` (and clears `focus.slip.reflection` if `state.focus.slip?.id === id`). Editing an `id` that was concurrently deleted returns `{ ok: false, error: 'stale' }` and preserves the user's draft. |
| **State transitions** | - **Active / Paused / Interrupted / Restarted:** `intention` persists in `FocusSession` (`State.focus.session`).<br>- **Completed (on-time, `delayed: true`, `Finish now`, Intervention `End session`):** `finalizeFocus` copies `session.intention` to `FocusSlip.intention` (`reflection: null`).<br>- **Cancelled (`Cancel session` during `focus`):** Discards `session` and unsaved `intention`.<br>- **Break started / cancelled:** `startBreak` and `cancelFocus` during `break` preserve `focus.slip`.<br>- **Tracking paused during Focus:** `stopAttributionOnTrackingPause` drops policy/attribution and switches to `timer`, preserving `session.intention`.<br>- **Dismissed / Replaced:** `focusDismiss` or a new session clears/replaces `focus.slip`, while any explicitly saved entry in `DailyReflectionRecord.focus` **persists** on its private daily receipt. |
| **Surface isolation** | Intention and accomplishment text are **omitted** from `options.html#intervention` (`Slip`), **stripped** from `popup.html` `Report` payloads, and **excluded** from `export`, `DailySummary`, and Weekly Receipts. |

### 4.3 Website Notes (Lower Priority, R3)

| Property | Specification |
| --- | --- |
| **Identity & cap** | Keyed strictly by canonical grouped site key (`exclusionKey(key) === key`, `site(k)`), matching `features.rules` and `exclusions`. Max **500** stored notes. |
| **Format & limit** | Single-line plain text (`\r`/`\n`/`\t` normalized to spaces, trimmed, control chars rejected), max **240 characters**. Blank removes the note for that key. |
| **Rule independence** | Savable and editable when `minutes === 0 && !ask`. `SiteDirectory` (`sites` command) lists the sorted union of `features.rules` keys and `siteNotes.notes` keys. Note-only edits send `siteNoteSet` only (never `rule`), so browsing measurement and active timers are untouched. |
| **Accounting & rule isolation** | Does not modify `Rule`, `Day.notes` (Priority 1 budget annotations), `Day.sites`, `personality()`, `observation()`, `siteObservation()`, or `compare()`. |
| **Lifecycle on history changes** | - **History expiry / `delete` date:** Notes **persist** (like site rules).<br>- **Exclude site (`exclude`):** Note for that grouped key is **deleted** atomically alongside its rule and Focus list entry, with explicit disclosure in `"Exclude this website?"` and `Settings → Website controls → Excluded websites`.<br>- **Reset (`reset`):** Erased completely with the database. |

---

## 5. Data model and migration strategy

### 5.1 Design principle: keep the hot path lean and preserve `Day`

In [coordinator.ts](tracker/src/coordinator.ts) and [repository.ts](tracker/src/repository.ts), `State` (`'control'` in IndexedDB) is decrypted on worker wake and re-encrypted + committed on every 60s checkpoint and tab observation.
- **Do NOT** store reflection prose or website note prose inside `State` (`control`).
- **Do NOT** store reflections inside `Day` (`core.ts` / `validDay()`): modifying `Day` risks regressions in `validDay()`, `loadedDays` dirty-checking, `summarize()`, and `foldPeriod().recordedDates` on zero-browsing dates.
- **Do** store the unified per-date reflection record out-of-line in `'sealed'` under `state.reflectionRefs[date]` (UUID), holding **both** the day's optional Daily Reflection and its bounded array of explicitly saved Focus reflections. That reuses one lookup, one AES-GCM cipher operation, and one `prune()`/`delete` path for both features with **zero** extra IDB object stores and **zero** separate Focus history index.
- **Do** store active/ephemeral `FocusSession.intention` and `FocusSlip.intention` / `FocusSlip.reflection` inside `State.focus` (tiny bounded strings tied to the ephemeral session/slip lifecycle), stripping them before returning `Report` to `popup.html`.

### 5.2 Proposed schema additions (`schema: 6`, `REPORT_PROTOCOL: 7`)

#### A. Sealed `State` (`control` record, `schema: 6`)

```ts
// Additions to State in core.ts:
export type State = Preferences & {
  schema: 6; // bumped from 5
  // ...existing fields unchanged...
  reflectionRefs: Record<string, string>; // date ('YYYY-MM-DD') -> random UUID key in IDB 'sealed' store (max 365)
  hasSiteNotes: boolean;                  // true iff 'siteNotes' record exists with >= 1 note
};
```

#### B. Unified Daily & Focus Reflection record (per-date sealed IDB entry)

Stored in existing `'sealed'` object store under key `state.reflectionRefs[date]` (UUID), encrypted with the existing non-extractable AES-GCM `CryptoKey`, fresh 96-bit IV, AAD `'InternetReceipt:1:reflection:' + id`.

```ts
export type FocusReflectionEntry = {
  id: string;               // FocusSlip.id (UUID); enables idempotent upsert, edit, and delete
  finishedAt: number;       // epoch ms when session finished
  mode: 'timed' | 'open';
  plannedMs: number;        // 0 for open-ended
  elapsedMs: number;        // recorded elapsed focus ms
  intention: string | null; // 1..140 chars or null
  reflection: string;       // 1..400 chars, normalized plain text
};

export type DailyReflectionRecord = {
  version: 1;
  date: string;                 // 'YYYY-MM-DD', matches key in state.reflectionRefs
  text: string | null;          // 1..500 chars or null
  focus: FocusReflectionEntry[]; // 0..20 entries ordered by finishedAt; invariant: text !== null || focus.length > 0
};
```

*Storage-bound analysis:* At most 365 `DailyReflectionRecord` keys (bounded by `state.retention`), each bounded to `<= 1` 500-char daily note + `<= 20` Focus entries (`<= ~13 KB` plaintext worst case per day). When `text === null && focus.length === 0`, the record is deleted from IDB and removed from `state.reflectionRefs`.

#### C. Focus additions (`focus.ts`)

```ts
// Inside FocusSession:
intention: string | null; // 1..140 chars or null

// Inside FocusSlip:
intention: string | null;  // 1..140 chars or null
reflection: string | null; // 1..400 chars or null
```

#### D. Website Notes record (single sealed IDB entry `'siteNotes'`)

Stored in existing `'sealed'` object store under fixed slot key `'siteNotes'` (present iff `state.hasSiteNotes === true`), AAD `'InternetReceipt:1:siteNotes'`.

```ts
export type SiteNotesRecord = {
  version: 1;
  notes: Record<string, string>; // canonical site key -> 1..240 chars, max 500 keys; non-empty invariant
};
```

> **Note on Priority 1 `Day.notes` collision:** [core.ts](tracker/src/core.ts) and [policy.ts](tracker/src/policy.ts) already use `Day.notes?: Record<string, Note>` for budget/visit annotations. Keeping the new structures named `reflectionRefs` / `DailyReflectionRecord` / `FocusReflectionEntry` and `siteNotes` / `SiteNotesRecord` eliminates ambiguity.

### 5.3 Protocol extensions & payload redaction (`protocol.ts`, `REPORT_PROTOCOL = 7`)

- **New Commands** (accepted **only** from allowed `options.html` non-intervention routes in [background.ts](tracker/entrypoints/background.ts); rejected from `popup.html` and `options.html#intervention`):
  - `{ kind: 'reflectionSet'; date: string; text: string }`: validates `date` within `[addDates(today, 1 - retention), today]`; empty `text` sets `record.text = null` (deleting the IDB record if `record.focus.length === 0`).
  - `{ kind: 'focusReflect'; slipId: string; text: string }`: requires `state.focus.slip?.id === slipId` (else `'stale'`); upserts or removes the `FocusReflectionEntry` in `DailyReflectionRecord` for `dateAt(slip.finishedAt, state.zone)` and updates `state.focus.slip.reflection` in one atomic commit.
  - `{ kind: 'focusReflectionSet'; date: string; id: string; text: string }`: edits or deletes an existing `FocusReflectionEntry` by `(date, id)` directly from `Paper`. Empty `text` deletes the entry (syncing `state.focus.slip.reflection = null` if `slip.id === id`); non-empty `text` updates it iff `id` currently exists in `DailyReflectionRecord.focus` (else `'stale'`).
  - `{ kind: 'siteNoteSet'; key: string; text: string }`: validates canonical `key`, rejects excluded keys (`'invalid'`), enforces 500-note cap (`'limit'`); empty `text` deletes key (and deletes `'siteNotes'` if empty).
- **Updated Command:**
  - `{ kind: 'focusStart'; ...; intention?: string }`: optional `intention` (defaults to `null`).
- **Response error additions:**
  - Extend `Response` error union with `'quota' | 'limit'` so persistent `QuotaExceededError` or 500-note / 20-per-day caps return structured, non-fatal mutation errors without triggering `Coordinator.fault()`.
- **Updated Projections & Trusted Scope Redaction (`Coordinator.report(..., scope)`):**
  - `background.ts` determines `scope: 'options' | 'popup'` strictly from `sender.url` (never from message body). `Coordinator.report(requested, week, scope)` defaults `scope` to `'popup'` unless explicitly `'options'`.
  - `Report` gains:
    - `reflection: string | null` (`DailyReflectionRecord.text` for requested `date` when `!week && scope === 'options'`, otherwise `null`)
    - `focusReflections: FocusReflectionEntry[]` (`DailyReflectionRecord.focus` for requested `date` when `!week && scope === 'options'`, otherwise `[]`)
    - `reflectionDates: string[]` (sorted keys of `state.reflectionRefs` when `scope === 'options'`, otherwise `[]`; merged into `deletable` in `Settings → Data & privacy`)
  - When `scope !== 'options'`:
    - `Coordinator.report()` **skips reading/decrypting** `DailyReflectionRecord` completely.
    - `focus.session.intention`, `focus.slip.intention`, and `focus.slip.reflection` are explicitly stripped to `null` in the returned `Report` payload.
  - `Slip` (`slip` command for `options.html#intervention`) remains unchanged: **zero** `intention`, `reflection`, or `note` fields exist on `Slip`.
  - `Directory.sites[i]` (`sites` command, restricted to `options.html`) gains `note: string | null`.
- **Stale-worker adapter (`previousReminderResponse`):**
  - Update `previousReminderResponse()` in [protocol.ts](tracker/src/protocol.ts) to adapt `workerProtocol` `2..6` cleanly to `REPORT_PROTOCOL = 7` (`reflection: null`, `focusReflections: []`, `reflectionDates: []`, and `intention: null` / `reflection: null` on `focus` session/slip) for read-only display during in-place upgrades.

### 5.4 Migration strategy (`schema: 5 -> 6`)

In `Repository.read()` ([repository.ts](tracker/src/repository.ts)):
1. Keep sequential decoding for `schema: 1 → 2 → 3 → 4 → 5 → 6` (plus existing `priorFeatures`, `earlyReminder`, `earlyFocus` fixes).
2. For `schema === 5`:
   - Add `reflectionRefs: {}` and `hasSiteNotes: false`.
   - If `state.focus.session !== null`, set `intention: null`.
   - If `state.focus.slip !== null`, set `intention: null, reflection: null`.
   - Set `schema: 6`.
3. Validate with `validState(state)` (strict exact-key checks for `schema === 6`, `reflectionRefs`, `hasSiteNotes`, and updated `validFocus`).
4. **Preserve continuity & encrypted records:** Because `5 → 6` is an additive structural migration with no change to measurement semantics, commit atomically in `Repository.read()` without discarding `refs`, `summaryRefs`, `recovery`, `features`, `valuation`, `reminder`, `focus`, `consent`, or valid `cursor` (breaking `cursor` only if `legacyCursor` applies).
5. **No `DB_VERSION` bump required:** Keeping `DB_VERSION = 1` avoids `onupgradeneeded` / `versionchange` hazards across open extension views.

---

## 6. Privacy and retention policies

1. **Zero new permissions or external paths:** Reuses `tabs`, `idle`, `storage`, `alarms`, `favicon`, and optional `notifications` (Gentle alerts only). Zero network requests, content scripts, or remote dependencies.
2. **Encryption at rest:** All user-authored text is encrypted with the profile-local non-extractable AES-GCM-256 `CryptoKey` and distinct AAD tags (`InternetReceipt:1:reflection:<id>`, `InternetReceipt:1:siteNotes`, `InternetReceipt:1:control`). Same profile-access boundary applies.
3. **Zero leakage into unauthorized payloads, summaries, or public exports:**
   - **Popup & Intervention payloads:** Excluded at the source in `Coordinator` + `background.ts` (never transmitted to `popup.html` or `options.html#intervention`).
   - **Weekly Receipts & Weekly Wrapped:** Aggregate-only (`week === true` returns `reflection: null, focusReflections: []`).
   - **`DailySummary` (400-day archive):** Never contains any user-authored text.
   - **Public exports (`Numbers`, `PublicPrint`, `renderPrint()`, `ShareEditor`):** Strictly excluded; byte-identical PNG output regardless of saved reflections or notes.
4. **Zero leakage in logs, diagnostics, URLs, or transient surfaces:**
   - Never pass user text in error strings, `console.*`, `document.title`, URL hashes, or download filenames.
   - `chrome.storage.session` stores **zero** reflection or note text.
5. **Retention, deletion, exclusion, and reset:**
   - **Daily Reflections & attached Focus Reflections:** Bound strictly to `state.retention` (`7` / `30` / `90` / `365` days). `prune()` in `core.ts` deletes expired `reflectionRefs[date]` IDs alongside `refs[date]`, pushing them to `removed` for atomic IDB deletion. `delete(date)` removes `reflectionRefs[date]` atomically (and updates `"Delete this date?"` confirmation copy to mention saved Daily and Focus reflections for that date).
   - **Active/ephemeral `FocusSession` / `FocusSlip`:** Cleared as before by `deleteFocusDate`, `expireFocusDates`, `focusDismiss`, new slip completion, and `focusCancel` (during `focus`), without deleting already-saved `DailyReflectionRecord.focus` entries on `focusDismiss` or new slip completion.
   - **Website Notes:** Persist across normal date expiry and single-date deletion; deleted atomically on `exclude` (with explicit disclosure in `"Exclude this website?"` and `Settings → Website controls → Excluded websites`) and wiped on `reset`.
   - **Disclosure updates:** Update [PRIVACY.md](PRIVACY.md) and onboarding/Data & privacy disclosures when implemented.

---

## 7. Technical architecture & hardening preservation

### 7.1 Least-invasive module touchpoints

| Module | Change | Why minimal |
| --- | --- | --- |
| `src/core.ts` | Add `reflectionRefs`, `hasSiteNotes` to `State`; bump `schema: 6`; prune `reflectionRefs` in `prune()`. | Leaves `observe()`, `split()`, `compare()`, `Day`, and `validDay()` **100% untouched**. |
| `src/focus.ts` | Add `intention` to `FocusSession` / `FocusSlip`, `reflection` to `FocusSlip`; wire into `startFocus`, `finalizeFocus`. | Leaves `reconcileFocus()`, `creditFocusSlice()`, `countFocusOpen()`, `focusAllowsSite()`, and `focusBadgeView()` **100% untouched**. |
| `src/repository.ts` | Add `DailyReflectionRecord` & `SiteNotesRecord` validators/loaders/writers; `reflectionRefs`/`hasSiteNotes` in `validState()`; `schema 5 → 6` migration; empty-record deletion. | Reuses existing `seal()`, `unseal()`, `complete()`, `StaleRevision`, `createKey` deferral, and atomic `commit()`. |
| `src/protocol.ts` | Add `reflectionSet`, `focusReflect`, `focusReflectionSet`, `siteNoteSet`; optional `intention` on `focusStart`; `'quota' \| 'limit'` errors; `REPORT_PROTOCOL = 7`; update `previousReminderResponse()`. | Preserves strict command/response shape validation. |
| `src/coordinator.ts` | Handle new non-accounting commands with non-faulting quota/stale handling; `scope` redaction in `report()`; prune/delete `reflectionRefs` in `delete`; delete site note on `exclude`; `sites` union. | **Zero interference with accounting or recent hardening** (see 7.2). |
| `entrypoints/background.ts` | Allow new commands from `options.html` non-intervention routes only; pass trusted `scope: 'options' \| 'popup'` derived from `sender.url`. | Preserves least-authority sender checks and strips popup payloads at the boundary. |
| `src/personal-ui.tsx`, `src/focus-ui.tsx`, `src/site-controls.tsx`, `src/ui.tsx` | Inline Daily & Focus reflection editors on `Paper`; intention + accomplishment on `FocusPage` / `FocusSlipCard`; `Private note` in `SiteControls` + `SiteDirectory`; non-clobbering `invalidate` and draft preservation. | Zero new routes, zero new tabs, reuses existing CSS tokens. |

### 7.2 Protecting the serialized coordinator, tracking accuracy & recent hardening

Every observation and UI command in [coordinator.ts](tracker/src/coordinator.ts) runs sequentially through `this.tail` (`this.queue(...)`). To guarantee zero overhead and zero regressions against the `P0`–`P2` and final hardening pass:

1. **Non-accounting command classification:**
   - `reflectionSet`, `focusReflect`, `focusReflectionSet`, and `siteNoteSet` **must NOT** be added to `accountingChanges`, `stops`, or `badgeCancel`.
   - They **must NOT** increment `this.fence`, `this.sequence`, `this.breakSeq`, or `this.targetEpoch`; **must NOT** alter `this.verified`, `this.settleTimer`, `this.soundConfirmTimer`, `this.badge`, `state.cursor`, `state.recent`, or `state.generation`; and **must NOT** call `stop()`, `clearVisits()`, `reconcileWithRetry()`, or `this.port.latch(false)`.
   - Leaving `state.generation` untouched avoids invalidating open `ShareEditor` previews or `Guard` helpers; `snapshot.revision` still increments on `commit()`, which already refreshes `SiteDirectory` (`useDirectory('', report.revision)`).
2. **Non-faulting error isolation (Point 6):**
   - Currently in `Coordinator.command()`, an unhandled `QuotaExceededError` or `StaleRevision` falls through to `this.handleFailure(error)` → `this.fault()` → `this.blocked = true` and `this.port.latch(false)`, stopping tracking!
   - For note-save commands (`reflectionSet`, `focusReflect`, `focusReflectionSet`, `siteNoteSet`):
     - On `StaleRevision`: return `{ ok: false, error: 'stale' }` (or re-read and retry cleanly when safe) **without** calling `fault()`.
     - On `QuotaExceededError`: run `repo.maintain(snap, today, now)` to prune only already-expired records (**without** calling `stop()` or touching `days`/`cursor`), commit once if `removed.length > 0 || snap.maintenanceChanged`, and retry the save once (subject to clock safety). If `QuotaExceededError` still occurs, return `{ ok: false, error: 'quota' }` **without** calling `fault()`, **without** setting `this.blocked = true`, and **without** closing `this.port.latch`.
     - On cap/validation/target mismatch (`'limit'`, `'invalid'`, `'stale'`): return the structured error without interrupting tracking.
     - Only `ClockRollback` invokes `holdClock()` via `handleFailure`, while still returning `{ ok: false, error: 'clock' }` so the UI preserves the user's draft.
3. **Hot-path overhead & hardening parity (Point 7):**
   - `observe()`, `reconcile()`, `maintenance()` (when no date expires), and `popup.html` `read` calls **never** open, read, or decrypt `DailyReflectionRecord` or `SiteNotesRecord`.
   - `createKey` deferral (`Repository.read(false, false)` on empty `'off'` profiles) remains untouched: `0` keys created and `0` writes on background reads.
   - `isPlainRefresh` and `isUnrelatedTab` pre-queue coalescing/skipping in `Coordinator.event()` remain untouched (`0` IDB reads/writes).
   - `state.reflectionRefs` and `state.hasSiteNotes` add negligible metadata to `control` (~30 bytes when unused; `<= 365` UUIDs max) so steady-state `1 × 1`, `1 × 250`, and `365 × 250` T11 operation counts and write amplification remain unchanged.
   - `report()` decrypts at most **one** `DailyReflectionRecord` only when `!week && scope === 'options' && state.reflectionRefs[date]`.
   - `sites` decrypts `'siteNotes'` only when `state.hasSiteNotes === true` inside `options.html`.
   - Typing stays strictly in local React state (never per-keystroke IPC), preventing `this.queue` congestion or exceeding the `2,000 ms` observation ceiling.
4. **Draft preservation & non-clobbering UI refreshes (Point 6):**
   - Currently in [ui.tsx](tracker/src/ui.tsx), `invalidate` events call `setReport(null)` and `manage(null)`, which briefly unmounts views and closes `SiteControls` every 60 seconds during active tracking!
   - **Fix required in `ui.tsx`:** Keep the previous `report` mounted while `load()` refreshes on `invalidate` (updating atomically on completion), and do **not** call `manage(null)` on `invalidate` unless `site` became excluded or `status === 'off'`.
   - Inline editors in `Paper`, `FocusPage`, `FocusSlipCard`, and `SiteControls` hold active draft state keyed by target (`date`, `slipId`, `(date, id)`, `siteKey`) and **never** overwrite or clear an active draft on background `invalidate` refreshes or failed saves, clearing only on explicit Save success, Cancel, or target deletion/exclusion/reset.
   - `SiteControls` awaits save completion before closing (`manage(null)`); if a note save fails, `SiteControls` remains open with the user's draft intact and displays an inline error. When only the Private note changed, `SiteControls` dispatches **only** `siteNoteSet` (never `rule`), ensuring zero tracking interruption.

---

## 8. Edge cases

1. **Popup blur / auto-dismissal during Focus completion:** Keeping `"What did you accomplish?"` on durable `FocusSlipCard` inside `options.html#focus` prevents silent loss if the popup closes.
2. **Focus reflection surviving `focusDismiss` and subsequent sessions:** Saving on `FocusSlipCard` writes atomically to `DailyReflectionRecord.focus` for `dateAt(slip.finishedAt, state.zone)`; dismissing or completing another session clears only `state.focus.slip` while keeping all saved entries on the daily receipt.
3. **Midnight-spanning Focus session & date deletion:** A Focus session spanning `2026-12-19 → 2026-12-20` finishes on `2026-12-20`, so its saved reflection attaches to `2026-12-20`'s `DailyReflectionRecord`. Deleting `2026-12-20` removes `reflectionRefs['2026-12-20']` (both Daily Reflection and attached Focus reflections) and `deleteFocusDate` clears any active/un-dismissed slip spanning that date. Deleting `2026-12-19` clears an un-dismissed slip if still present, without deleting an already-saved reflection attached to `2026-12-20`.
4. **Retention expiry during active multi-day Focus session:** When `expireFocusDates()` resets an open-ended session's stats at retention boundary while keeping the timer running in `timer` mode, `session.intention` is preserved (since it describes the still-running timer), while expired `reflectionRefs[date]` records are pruned atomically.
5. **Daily reflection on a zero-browsing or `recovery`-only date:** `Day` is `null` in `Report`, yet `DailyReflectionRecord` (Daily Reflection + any Focus reflections) loads and renders cleanly on `Paper`, and `reflectionDates` ensures the date appears in `Settings → Data & privacy → Delete a date`.
6. **Tracking paused (`status === 'paused'`) or `clockHeld`:** Users can read, create, edit, and delete Daily Reflections, Focus Intentions/Reflections, and Website Notes while paused. During `clockHeld`, `checkedNow` rejects mutations with `{ ok: false, error: 'clock' }` while the UI preserves the user's unsaved draft alongside the error notice.
7. **Simultaneous editing across two `options.html` tabs:**
   - Commands serialize through `Coordinator.queue`.
   - Tab A deletes a saved Focus reflection (`id`) or dismisses `FocusSlip` or excludes a site; Tab B holds an active draft and clicks Save:
     - `focusReflect` for dismissed/replaced `slipId` → `{ ok: false, error: 'stale' }`, draft preserved so user can copy or save to today's Daily Reflection.
     - `focusReflectionSet` editing a deleted `id` → `{ ok: false, error: 'stale' }`, draft preserved (does not silently resurrect deleted entry).
     - `siteNoteSet` for a newly excluded `key` → `{ ok: false, error: 'invalid' }`, draft preserved with notice; `SiteControls` closes only after user dismisses or when the user is not actively editing.
     - `reflectionSet` for a date just expired by `retention` shortening → `{ ok: false, error: 'invalid' }`, draft preserved with notice.
8. **`QuotaExceededError` during note save:** `Coordinator` prunes expired records once (without `stop()`), retries once, and if still full returns `{ ok: false, error: 'quota' }` without faulting tracking or clearing the UI draft.
9. **20-per-day Focus reflection cap & 500-site note cap:** Enforced in both `Coordinator` and `repository.ts` validators; exceeding either returns `{ ok: false, error: 'limit' }` cleanly with the draft preserved.
10. **Hostile / malformed input & Bidi:** Rejects oversized strings, NUL/ASCII control chars (except `\n` in multi-line reflections), non-plain objects (`Object.getPrototypeOf !== Object.prototype`), and prototype-polluting keys (`__proto__`, `constructor`, `prototype`). CSS uses `dir="auto"` and `overflow-wrap: anywhere` inside `.paper` and `SiteControls`.
11. **Stale-worker upgrade (`updatePending === true`):** Editing controls are disabled; `previousReminderResponse()` adapts protocol `2..6` reports for read-only display without dropping existing receipts.

---

## 9. Acceptance criteria and test plan

Following [AGENTS.md](AGENTS.md) and [ARCHITECTURE.md](ARCHITECTURE.md), write pure/integration unit tests first, then verify all engineering hardening and real browser checks in a disposable Brave profile.

### 9.1 Unit & integration tests (Vitest + `fake-indexeddb`)

1. **`repository.test.ts` · Schema, encryption, caps, and migration:**
   - Encrypt/decrypt `DailyReflectionRecord` (`text`, `focus[]`) and `SiteNotesRecord` (`'siteNotes'`) with AAD binding; assert **zero plaintext canary strings** (daily reflection, intention, accomplishment, website note) appear in raw IDB `getAll()` dumps.
   - Enforce empty-record deletion (`text === null && focus.length === 0` removes `reflectionRefs[date]` and IDB key; empty `SiteNotesRecord` deletes `'siteNotes'` and sets `hasSiteNotes: false`).
   - Reject corrupted AAD, prototype-polluting keys, control chars, oversized text (`>500`, `>140`, `>400`, `>240`), `>20` Focus entries on one date, `>500` site notes, and invalid dates.
   - Migrate sealed `schema: 5` fixtures (`off`, `on`, `paused`, with active `FocusSession`, `FocusSlip`, `Day`, `recovery`, `reminder`, active `cursor`) to `schema: 6` cleanly without discarding history, consent, or `recovery`.
   - Verify `createKey` deferral: empty `'off'` `Repository.read(false, false)` creates `0` CryptoKeys and performs `0` writes.
2. **`focus.test.ts` · Focus lifecycle & durable receipt attachment:**
   - `startFocus` with/without `intention`; whitespace normalizes to `null`; `pauseFocus` → `resumeFocus` → `reconcileFocus` (on-time and `delayed`) / `finishFocus` preserves `intention`.
   - `focusReflect` saves accomplishment to both `FocusSlip.reflection` and `DailyReflectionRecord.focus` for `dateAt(finishedAt, zone)`.
   - **Durability across dismissal & replacement:** Dismiss (`focusDismiss`) and start/complete a second Focus session; verify the first session's `intention` and `reflection` remain intact on the daily receipt (`DailyReflectionRecord.focus`), and saving a second session appends cleanly without overwriting the first.
   - Edit and delete saved `FocusReflectionEntry` directly via `focusReflectionSet` (both while `FocusSlip` is live, verifying sync, and after `focusDismiss`); verify `cancelFocus` during `focus` discards unsaved `intention`.
   - `deleteFocusDate`, `delete(date)`, and `expireFocusDates` / `prune()` clear affected entries cleanly.
3. **`protocol.test.ts` & `background` sender/payload tests · Boundary enforcement (Points 4 & 5):**
   - `validCommand` rejects `reflectionSet` / `focusReflect` / `focusReflectionSet` / `siteNoteSet` / `sites` when sent from `popup.html` or `options.html#intervention`.
   - `Coordinator.report(..., 'popup')` (and `pause`/`resume`/`focusBreak`/`focusAcknowledge` from `popup.html`) returns `reflection: null`, `focusReflections: []`, `reflectionDates: []`, `focus.session.intention: null`, `focus.slip.intention: null`, `focus.slip.reflection: null`, verified by canary string absence across `JSON.stringify(response)`.
   - `Coordinator.command('slip')` (`options.html#intervention`) returns **zero** `intention`, `reflection`, or `note` fields.
   - `previousReminderResponse()` adapts protocol `2..6` reports cleanly to `REPORT_PROTOCOL = 7`.
4. **`sharing.test.ts` · Export & Weekly isolation (Point 4):**
   - `export` (`Numbers`), `DailySummary` (`summary.ts`), `project()`, `renderPrint()`, and Weekly `Report` (`week: true`) contain zero user-authored text and remain byte-identical with or without saved Daily Reflections, Focus Intentions/Accomplishments, and Website Notes.
5. **`coordinator.test.ts` · Non-interference, concurrency, deletion, retention, quota, and hardening (Points 3, 6, 7):**
   - **Tracking non-interference:** Active site `A` credited across `0..60s` while `reflectionSet`, `focusReflect`, `focusReflectionSet`, and `siteNoteSet` run mid-interval: assert **exact millisecond parity** with a control run (`A = 60_000 ms`), unchanged `cursor`, `verified` badge, `fence`, `sequence`, and `generation`, and `partial === false`.
   - **Website Notes independence & exclusion:** Save/edit/clear a note with `minutes === 0 && !ask`; verify `sites` union lists it; verify `siteNoteSet` does not call `stop()`; verify `exclude(key)` atomically deletes the note and updates `hasSiteNotes`.
   - **Simultaneous editing, stale data, deletion, and retention:**
     - Concurrent `reflectionSet` / `siteNoteSet` / `focusReflectionSet` through `Coordinator.queue` never corrupt `meta.revision` or drop commits.
     - Editing a dismissed `slipId` (`focusReflect`), a concurrently deleted Focus entry (`focusReflectionSet`), a newly excluded site (`siteNoteSet`), or an expired/deleted date (`reflectionSet`) returns `'stale'` or `'invalid'` without faulting tracking (`status === 'on'`, `permit === true`, `blocked === false`).
     - Shortening `retention` (`365 → 7`) while `on` or `paused` prunes expired `reflectionRefs` and deletes their IDB records (verified even on zero-browsing dates with reflections).
   - **Quota failures:**
     - `QuotaExceededError` with expired records present → bounded `maintain()` prunes expired data and retries save cleanly **without** calling `stop()` or resetting `cursor`.
     - Persistent `QuotaExceededError` after pruning → returns `{ ok: false, error: 'quota' }`, keeps `status === 'on'`, `permit === true`, `blocked === false`, `cursor` intact, and zero alarm/latch teardown.
   - **Hardening & overhead parity (Point 7):**
     - Run full `p0.test.ts`, `p1.test.ts`, `p2.test.ts` regression suites unchanged.
     - Measure T11 synthetic operation counts (`gets`, `puts`, `decrypts`, `encrypts`, `samples`, `bytes`) on `1 × 1`, `1 × 250`, and `365 × 250` fixtures: confirm `0` extra reads/decrypts/puts on steady-state checkpoints, `0` operations on `24 × tab(99)` and `50 × refresh` coalescing, and `0` regression in `365 × 250` steady refresh cost.
6. **UI draft-preservation tests (`ui.test.tsx`):**
   - Simulate failed saves (`quota`, `stale`, `clock`, `invalid`) in `Paper` (Daily & Focus reflections), `FocusPage` / `FocusSlipCard`, and `SiteControls`: assert the user's typed draft remains intact in the input/textarea and `SiteControls` stays open with the inline error message.
   - Simulate background `invalidate` events mid-typing across all editors: assert active drafts are preserved and `SiteControls` stays open unless the site was excluded or tracking reset.

### 9.2 Real browser validation (disposable Brave profile)

- **Build & static audit:** `npm run typecheck`, `npm test`, `npm run build`; verify `manifest.json` permissions remain identical (`tabs`, `idle`, `storage`, `alarms`, `favicon`, optional `notifications`) and zero network paths exist.
- **Functional & persistence check:**
  - Add/edit/delete Daily Reflection on today and a prior zero-browsing date; reload extension in-place and restart Brave; verify encrypted persistence.
  - Start Focus with intention; trigger blocked site (`options.html#intervention`) and confirm intention is absent; inspect popup and confirm intention/reflection absent; finish session, save accomplishment, dismiss `FocusSlipCard`, complete a second Focus session, and verify the first Focus intention + accomplishment remain on the private daily receipt; edit/delete from daily receipt; verify Weekly Receipt remains aggregate-only.
  - Add a Website Note without any budget or timer; verify it appears in `Settings → Website controls`, survives date deletion, is removed on **Exclude** (with clear disclosure), and is wiped on **Erase everything and stop**.
- **Accessibility & layout review:** Keyboard-only Tab/Shift+Tab/Escape/`Cmd+Enter` flow, VoiceOver labels, 200% zoom, 320–360 px mobile width, dark/light theme contrast, RTL & unbroken string wrapping, and typing uninterrupted across a 60s background checkpoint.

---

## 10. Prioritized implementation roadmap

| Phase | Scope | Exit gate |
| --- | --- | --- |
| **R1 · Storage, Security Boundaries & Hardening** | `core.ts` (`schema: 6`, `prune`), `focus.ts` (`intention`, `reflection`), `repository.ts` (`DailyReflectionRecord`, `SiteNotesRecord`, `schema 5→6`), `protocol.ts` (`REPORT_PROTOCOL = 7`, `'quota' \| 'limit'`), `background.ts` trusted `scope` enforcement, `coordinator.ts` non-faulting quota/stale handling & payload redaction, unit/parity tests. | All existing (`p0`/`p1`/`p2`+) and new Vitest suites pass; T11 overhead parity verified; zero plaintext in IDB, popup, intervention, or exports. |
| **R2 · Daily Reflection + Durable Focus Reflections** | `Paper` inline Daily & Focus reflection editors (`personal-ui.tsx`), `FocusPage` & `FocusSlipCard` inputs (`focus-ui.tsx`), reminder prompt refinement, non-clobbering `invalidate` & draft preservation (`ui.tsx`), delete-date disclosure update. | Typecheck, tests, build, and disposable Brave lifecycle/persistence/draft/accessibility verification pass. |
| **R3 · Website Notes (Lower Priority)** | `siteNoteSet` + `exclude` cleanup + `sites` union in `coordinator.ts`, `Private note` (rule-independent) in `SiteControls` & `SiteDirectory` (`site-controls.tsx`), exclusion disclosure update, draft-preserving `SiteControls` save flow in `ui.tsx`. | Tested across rule-free notes, note-only non-interruption, exclusion cleanup, 500-cap, quota/stale failure draft preservation, reset, and disposable Brave check. |

---

## 11. Resolved design decisions

All earlier open questions are now resolved by owner approval:

1. **Daily Reflection:** Approved as proposed (one optional plain-text reflection per day within retention on `Paper`, max 500 chars).
2. **Focus Reflections persistence:** Explicitly saved Focus reflections (including `intention` and `reflection`) attach durably to the corresponding private daily receipt (`DailyReflectionRecord.focus`) and survive `FocusSlipCard` dismissal or replacement by subsequent sessions. No separate Focus history dashboard or general-purpose journal is added.
3. **Website Notes:** Kept as proposed, including saving notes independently of website budgets/timers, with deletion on site exclusion and clear disclosure in the confirmation dialog.
4. **Intervention & Weekly isolation:** Focus intentions are omitted from intervention screens (`options.html#intervention`). Weekly Receipts (`kind === 'week'`) remain strictly aggregate-only.
5. **Public export exclusion:** All user-authored text (Daily Reflections, Focus Intentions, Focus Accomplishments, Website Notes) is strictly excluded from all public exports (`Numbers`, `Personality`, `Valuation`, `DailySummary`).
6. **Unauthorized payload stripping:** Sensitive text is excluded at the worker/protocol boundary from `popup.html` and `options.html#intervention` response payloads, not merely hidden in UI components.
7. **Draft safety, failure isolation, and hardening parity:** Failed note saves preserve user drafts and never interrupt browsing measurement; simultaneous editing, stale targets, deletion, retention, quota failures, and `P0`–`P2` / T11 engineering hardening parity are mandatory verification gates.
