# InternetReceipt · Interaction and motion design

**20 December 2026 · Revised after owner review · Design direction approved**

**Scope:** Owner-approved roadmap. Phases A-I and [Phase J](#phase-j-closeout--20-december-2026) are implemented for private review, with earlier A.1, B+C, D+H, E+F+G, and I candidates preserved for comparison. Private tracker **0.6.1** remains the immutable tracking validation baseline. [Phase K](#roadmap) (Integrated review) remains separately gated.

> **Your internet, itemized.** The first time you see a receipt, you should remember the way it came off the roll. The hundredth time, you should already be reading it.

## The decision

Give InternetReceipt one recognizable gesture. A fine rule gives way along a perforation, leaving the same cut edge you saw on the toolbar icon. A second ink lands on the illustration. In Weekly Wrapped the rule becomes the line that guides you through the story. Everywhere else it earns its place by helping you read, choose or check something.

**Weekly Wrapped gets the widest creative range.** A deliberately opened four-scene story can use large transitions, animated statistics and expressive type. A quick check of today's time should feel instantaneous. The receipt sits between those two experiences. Give it enough depth to see the paper come free while the first line remains readable.

### Decisions after review

- **Committed everyday work.** Controls, popup, navigation, chart inspection, sharing refinements, accessibility and the **keyboard-accessible custom calendar** are in scope.
- **Approved signatures.** The Last Tooth uses the 520 ms full paper release. Two Inks includes individual treatment for all eight characters. Back at the Surface is the Focus ending. Keep One Line Private is the optional pre-consent sample. A separate [five-stop tour](#after-consent) follows successful consent by invitation.
- **One creative decision remains.** For [One Line Through the Week](#8--weekly-wrapped), keep the approved story and review the scale of motion and statistical treatment. This review belongs to phase J.
- **Timing is flexible.** Use the scores below as starting points. Readability, responsiveness, accessible alternatives and privacy remain binding at every speed.

The table links each interaction to its design and identifies the relevant [phase](#roadmap). Both onboarding experiences are deliverables. People can skip either one.

| Decision · phase | Interaction | What should feel different |
|---|---|---|
| Approved · A | [1 · Controls and navigation](#1--controls-and-navigation) | You know what will happen before you click. Your target stays under your finger. |
| Approved · B | [2 · Popup reading guide](#2--popup-reading-guide) | A segment and its exact line item feel like two ends of one printed mark. |
| Committed · C | [3 · Date selection](#3--the-calendar-as-a-bookmark) | You can inspect a week without losing your current report. Pointer and keyboard calendar selection lead to the same report. |
| Approved · B | [4 · Charts and rows](#4--follow-a-day-into-its-hours) | Your eye can follow a weekday into its hours and a long hostname across to its time. |
| Approved · F | [5 · Receipt: The Last Tooth](#5--opening-a-private-receipt) | A curl travels down the sheet and settles while the figures stay sharp (full 520 ms paper release). |
| Approved · G | [6 · Personality: Two Inks](#6--discovering-a-personality) | A small detail in each original reveals which character you earned. |
| Approved · E | [7 · Sharing: The proof](#7--the-proof) | You can tell exactly what left the print, even on a slow render. |
| Approved direction · J | [8 · Wrapped: One Line Through the Week](#8--weekly-wrapped) | Four individually composed posters feel like a single manually directed film. |
| Approved · H | [9 · Focus: Back at the Surface](#9--completing-focus) | A quiet timer gives way to a satisfying end and a place to reflect. |
| Approved · I | [10 · Welcome: Keep One Line Private](#10--first-install) | Try a private sample before consent, then learn the five real destinations at your own pace. |

[Current experience](#current-experience) · [Screen audit](#screen-audit) · [Design system](#design-system) · [Everyday journeys](#everyday-journeys) · [Signature moments](#signature-moments) · [Writing and recovery](#quiet-moments-that-determine-trust) · [Engineering boundaries](#engineering-boundaries) · [Roadmap](#roadmap) · [Acceptance](#acceptance)

## Current experience

This section records the pre-Phase A source and visual asset review. The observations describe the earlier code and saved references. Motion quality, frame cost and user reactions remain design hypotheses. See the [Phase A closeout](#phase-a-closeout--20-december-2026) for implementation evidence.

**Keep what already works.** There is a clear hierarchy from one confident figure to an itemized slip. Geist Mono makes aligned quantities feel printed. The three-tooth toolbar mark, the two unequal strokes inside it and the cut paper in the receipt already belong to the same world. The character study shows why the personalities work even at a glance. The magpie holds a fan of tabs, the tortoise carries one. The joke is in the drawing.

**The biggest gaps are continuity and meaning.**

- The [popup](tracker/src/ui.tsx) already links its proportional strip to the contributor list. Daily columns already have an inspectable tooltip. Weekly columns use a browser title and can open a day. Three related ways to inspect time currently teach three slightly different habits.
- `App.changePeriod` clears the report. Both `PeriodNav` and the report live inside conditional rendering. A transition on the whole page would accentuate the disappearance of the very controls someone may press again.
- [app.css](tracker/src/app.css) and [personal.css](tracker/src/personal.css) load in that order in both documents. `Button`, `Action`, plain buttons, `.text-btn` and `.text-button` overlap. Some navigation styling targets anchors while the main navigation renders buttons. Several hover and press selectors also match disabled controls. Fix the underlying state distinctions first.
- The [private paper](tracker/src/personal-ui.tsx) has real typographic structure, two existing cut edges and separate reading and sharing surfaces. A page-wide dissolve would discard this useful distinction. The [share preview](tracker/src/share.tsx) already rejects stale pixels. That instant disappearance is a feature worth making legible.
- The four-panel study has a strong sequence of lime, paper, ink and neutral stock. The implemented `Weekly` already changes those grounds. The opportunity is to choreograph the cuts between them.
- The [Focus page](tracker/src/focus-ui.tsx) already has the line “Back at the surface.” The Diver makes a far better ending than a generic success check. A user returning hours later needs the facts immediately.

**Evidence hierarchy.** Use the [0.6.1 record](tracker/VERIFICATION.md#tracking-transparency--19-december-2026), [current tracker](tracker/README.md), [design contract](DESIGN.md), [product rules](SPEC.md), [privacy controls](PRIVACY.md) and [UI and export boundary](ARCHITECTURE.md#ui-and-export-boundary). The popup and share editor captures are earlier synthetic visual references. Their labels and available controls can differ from today's source. The earlier fictional calendar study shows the idea of a hover preview. Its generated data cannot establish what is available on a real reporting date.

## Screen audit

Each row pairs a surface with its intended treatment. The guided tour is new. **E** means essential for coherent, safe interaction, **D** desirable for identity or ease, **X** experimental and separately gated. An approved D is in scope. The phase letters in the roadmap are separate from these design priorities. **S** is a local style or copy change, **M** requires coordinated component state or artwork, **L** requires a new accessible control or multi-state choreography. Effort estimates describe implementation risk. The last column gives the proposed rendering cost or constraint.

| Surface and current entry | Proposed experience and reason | Priority · effort · cost control |
|---|---|---|
| Install, setup, Maybe later · `App`, `consent-welcome` | Leave the disclosure, reporting zone, exclusions, estimate controls, history and unchecked archive choice beside consent. The sample becomes an optional lesson. Declining leaves the quiet setup route available. | D · M · one local sample |
| After Start, first line, returning from Off | Confirm tracking, keep Pause visible and show “Visit a website, then open the toolbar icon.” Offer the optional tour and pin hint. Preserve the first real positive estimate below a minute. | E · S · static invitation |
| New guided tour and replay | Follow Overview → Website budgets → Focus → Receipt → Settings. A separate fictional teaching surface keeps real values and actions out of the rehearsal. | E · M · one local stop at a time |
| Native toolbar, popup open and dismissal | Leave the mark, reminder dot, duration and Focus badge logic alone. Render the 376 px popup at its final width without an entrance or exit. Make the wordmark's Overview destination clear on focus. | E · S · no toolbar work |
| Popup summary · `Summary` and `Sites` | Connect the patterned strip, matching marker and duration. Preserve Other sites, tab counts, saved figures while paused, local icon fallbacks and the single primary View receipt action. | D · S · one active line |
| Reminder, Gentle notice and Focus completion together | Keep the generic receipt invitation and compact Focus or break actions distinct. Preserve Show today's summary. Keep the scoped Gentle message inside its verified summary state. Prevent one status pushing the receipt action out of reach. | E · M · stable order, natural scroll |
| Header, page links and legacy receipt routes | Ink underline follows the selected destination. Preserve period and the existing Receipt parent state in Share. Legacy direct links still open private paper. Keep activity reasons, Pause and Resume outside animated regions. | E · M · one marker |
| Overview and Receipt · `PeriodNav` | Keep fast steppers. Use an anchored month picker with a Monday-first weekly selection and clear reporting-zone bounds. | E · L · keyboard-accessible custom grid |
| Daily Overview · `Overview` | Hold scale and values still. Put the hour and amount on one reading line. Keep the time table, exact total, active-mode and included sound-only breakdown discoverable. | E · M · one highlight |
| Weekly Overview, history and comparisons | Give weekday columns the same inspection language. On activation carry the date to the daily heading. Keep coverage, fair comparison window and missing reasons near the figures. | E · M · seven existing buckets |
| Sites, Show all, Manage sites | Tint across a row for reading. Underline only the actionable name. Keep Exclude visibly separate. Expanded rows appear together, without moving the header or obscuring exact durations. | E · S · no animation per site |
| Private day and week · `Paper`, `Itemization` | Let the sheet detach once. Keep all grouped sites, budget and visit details, totals, copy, character evidence, coverage and actions readable in their existing order. | D · L · bounded paper margins |
| Recovered attachment · `RecoveredPaper` | Keep the reconstruction stamp, overlap warning, foreground and timestamp estimates distinct. Switch between recovered and recorded directly, with no blending or public action on the recovered sheet. | E · S · instant replacement |
| Personality and unavailable state · `Art` | Give the earned stamp one restrained impression. Keep facts and eligibility copy available immediately. Sparse periods get an honest explanation without a locked collectible. | D · M · one illustration |
| Daily reflection, Focus intention and accomplishment | Place editing controls on the same typographic baseline as the saved entry. Reserve a status line. Return focus to the correct entry after save or cancel. No disappearing draft on a failed save. | E · M · one editor |
| Valuation · `ValuationPanel` | Open the optional calculation beneath its question. Align currency, rate example and line amounts. Keep rounding, coverage, hypothetical wording, clear action and inference warning visible where relevant. | E · S · static amounts |
| Share content, names and optional copy · `ShareEditor` | Distinguish a proposed name from an included name. Anchor the visible count beside delivery. Hiding a name removes its linked joke immediately. Keep the earned-character and observation choices independent. | E · M · no new projection |
| Style, ratio, zoom and delivery · `Choices`, `usePreview` | Indicate format on the miniature, keep a stable proof area and provide truthful generation, stale, retry, cancellation and download feedback. | E · M · one current bitmap |
| Weekly Wrapped · `Weekly` | Keep the four scenes, progress, manual controls, keyboard navigation, factual fallback, private mini receipt and intentional path to Share. Make each cut explain the next scene. | D · L · one mounted scene |
| Focus setup · `FocusPage` | Keep 25/5, 50/10, Custom and Until I finish. Reveal only applicable fields beside the selected preset. Preserve timer-only, block and allowlist choices, optional intention, list validation and paused restrictions. | E · M · one field group |
| Running, paused, open-ended, break and cancellation | Anchor the clock and action positions. Make timer Pause, global pause and lifted restrictions unambiguous. Read current time stays manual. Keep list reveal deliberate and discard confirmation explicit. | E · S · zero new ticks |
| Focus end, break end, latest slip · `FocusSlipCard` | Separate elapsed time from browsing. Let the Diver return once, then offer the existing accomplishment, break, daily receipt or dismiss actions as available. Delayed and early results stay matter-of-fact. | D · M · bounded art |
| Website controls · `SiteDirectory`, `SiteControls`, `Editor` | Retain configured rows, Add, grouping explanation and the existing dialog. Separate daily limit, Gentle/Mindful/Strict mode, visit prompt and private note. Put the consequence beside the exhausted-budget acknowledgement. | E · M · one dialog |
| Visit entry, expiry, Mindful and Strict · `Intervention` and `Visit` | Static decision slip. Keep remaining budget, Custom, Skip, Finish, renewal, grant and rule management available in the applicable state. Neutral exit gets equal clarity. A changed visit clears its old details immediately. | E · S · no entrance |
| Focus interruption | Keep Return to focus and confirmed End session distinct. Explain the tab consequence before the closing action. The helper character is a host. No earned stamp, countdown pressure or auto-dismiss animation. | E · S · static |
| Settings shell and Tracking · `SettingsLayout`, `EstimateSettings` | Keep the desktop category list anchored, compact navigation above the panel and only the selected panel mounted. Keep inactivity choices, sustained sound explanation and instructions together. | E · S · one active panel |
| Website controls settings | Keep exclusions separate from removing a rule. Show exactly what exclusion removes. Keep optional Gentle alert permission feedback next to its own action. | E · S · inline feedback |
| Appearance & voice · `FocusPreferences` | Preview the selected interface theme on commit. Keep Voice, site humor, toolbar duration, Focus badge and chime controls independent. Chime preview remains deliberate. | D · S · bounded colour changes |
| Receipts & reminders · `ReminderSettings` | Anchor the native time field to the zone. Separate an edited time from the saved schedule, including off, paused and unavailable states. Preserve re-arming behavior and the existing valuation link when enabled. | E · S · static saved time |
| Data & privacy · `DiagnosticsPanel` | Align exact values and reason groups, keep Build and current settings visible. Distinguish Refresh, Export JSON, Clear and disabling. Explain the unencrypted local export beside Export. | E · S · no automatic refresh |
| History, archive, deletion, reset · `Confirm` | Identify the selected date and data type including archive-only, Focus, reflection or diagnostics dates. Keep destructive consequences in the modal with Cancel focused. Retain recovery access and reload guidance. | E · M · immediate erasure |
| Loading, stopped, update pending, interrupted, unavailable | Hold the intended space with meaningful text. Distinguish missing evidence, a real zero, saved-before-pause data, a readable older report and a failed read. Never animate a success ahead of confirmation. | E · M · no skeleton loop |

## Design system

### Art direction

Imagine a receipt held still under a printer's cutter. You can read the whole line before it releases. That gives us three visual rules.

1. **Ink stays legible.** Geist Sans carries instructions and large editorial headings. Geist Mono carries dates, digits and the slip. Align the last digit, reserve width for units and let a label wrap first. Keep letter spacing fixed on numerical text. In Wrapped, let whole words and numerical groups move within a deliberately composed poster.
2. **Paper has an edge.** Use existing 1 px rules, 4 px spacing rhythm, 6 px control corners and 10 px dialog corners. Preserve the 14 × 8 px cut repeat in `.paper::before` and `::after`. Place depth at a free edge, a popover or the actual preview. The Overview stays flat. Avoid textures, decorative serial numbers, glass panels and extra cards.
3. **Lime marks a choice.** Keep the lime key `#DDF568` with ink `#171717`, warm canvas `#F7F5ED`, reverse them for dark surroundings and retain the private sheet's own `#FDFBF3` stock. Use the existing coral dot for attention, warning ink for consequences and blue focus ring for keyboard location. A chart highlight means “reading here.” It carries no judgment about time spent.

Retain the [light and dark role pairs](DESIGN.md#tokens), local fonts and fixed print palettes. In the dark interface the warm private sheet remains a real piece of paper. Darken its surroundings without flashing white. Wrapped's character scene uses the Original artwork on warm paper with lime accents in both interface themes.

### Motion vocabulary

These are defaults in milliseconds from an action or a confirmed result. Take a little longer when the viewer needs to distinguish tension, release and rest, or follow a story transition. Shorten a sequence if its final beat adds no meaning. Timing alone cannot pass or fail a signature review.

**Immediate at every speed:** accept input, act on a selection, show the current facts, report errors, remove withdrawn information and handle cancellation. Wrapped may animate a second visual treatment of a statistic while its actual value remains readable. Routine updates stay still.

| Role | Duration | Curve | Suitable use |
|---|---:|---|---|
| Press | 65–80 ms | `cubic-bezier(.2,0,.6,1)` | Inset a button face by 1 px. Outer hit area stays put. |
| Acknowledge | 100–120 ms | `cubic-bezier(.2,0,0,1)` | Border, underline, row tint and small icon movement |
| Change selection | 160–180 ms | `cubic-bezier(.22,.75,.25,1)` | Date marker, tab marker, single-line segmented control |
| Open | 140–180 ms | `cubic-bezier(.16,1,.3,1)` | Popover edge or dialog surface travelling at most 4 px |
| Release paper | 260–320 ms for the quiet cut, about 520 ms for the full release | `cubic-bezier(.18,.78,.24,1)` | Tension, release, one settling wave |
| Impression | 280–360 ms | Keyframes at 0%, 55%, 76%, 100% | Small overshoot on a graphic, at most one return |
| Story cut | 320–520 ms for a short cut, around 600–850 ms for a featured transition | `cubic-bezier(.65,0,.25,1)` for the moving rule, open curve for type | Manually advanced scenes only |
| Return or cancel | 0–100 ms | `cubic-bezier(.4,0,1,1)` | Remove a non-sensitive decorative state. Close functional layers immediately. |

**One focal point at a time.** On everyday screens, move one local element. In Wrapped, several layers can move together when they tell the same part of the story. A large headline can yield to an illustration as the rule passes between them. Keep controls steady and responsive. Each sequence can end on any frame without blocking the next action.

**Frequency.** Everyday feedback follows each deliberate action. Rich reveals play once on a qualifying entry to a surface. Repeat navigation in the same document gets a short acknowledgement or a cut. No “seen” history, lifetime unlock state or cross-window replay tracking. A new document has no reliable memory of an earlier performance. Keep ambiguous entries quiet. Never schedule a reveal to occur later when a background tab regains focus.

### Control behavior

| Control | Rest and hover | Press, completion and limits |
|---|---|---|
| View receipt, Make a shareable receipt | Keep the ink outline. Deepen lime to the existing `#D2EB58` and move the diagonal arrow 2 px along its shaft. | Inset the face 1 px. Dispatch immediately. No delayed navigation. |
| Share personality, Weekly Wrapped, ordinary secondary actions | Strengthen the inner line and add a paper tint. Move a directional arrow only if the action changes location. | Keep width and icon position through busy state. |
| Save PNG and Share image | Settle the download arrow 2 px toward its tray. Keep the native share symbol still and strengthen its outline. | Preserve the real click and current freshness check. Announce “Download requested” or the actual chooser outcome. |
| Today, Show all, Manage sites, wordmark | Bring the underline 2 px closer. Keep the wordmark still and give it a clear Overview label. | Preserve the invoking control and its place on expansion. |
| Chevrons, settings, close | Tint the hit area. Move directional chevrons by 1–2 px. Keep the gear and close icon upright. | Show a pressed surface. Never rotate the close target or move it away. |
| Segments, radio choices, checkboxes | Keep radio and segmented choice surfaces still. Use a visible selected mark and keyboard focus. Checkboxes use CTA lime and a dark tick with no hover/press effect on the input or label; preserve native semantics, focus and forced-colours fallback. | Change native state first and keep choice geometry fixed. Preserve clear disabled states. |
| Inputs, selects, text areas | Strengthen edge on hover. Use existing inset edge for native fields, visible labels and counters. | Preserve native date, time and select behavior, text selection, composition and undo. No animated placeholders. |
| Pause, Resume, Skip, grants, End session | Use a clear verb and restrained outline. Preserve neutral alternatives, especially Skip timer. | Confirm actual state before changing status. No pulse, urgency or attraction to a time grant. |
| Exclude, Delete, Reset, Discard | Warning ink plus the specific verb. A faint warning tint suffices. | Preserve the existing consequence and confirmation flow. No shake, bounce, disappearing text or success animation. |
| Pending, disabled, error | Keep labels, occupied space and a nearby reason. Disable pointer effects as well as activation, including descendants of disabled fieldsets. | Prevent duplicate submissions. Put recovery beside the failed operation and keep it keyboard reachable. |

## Everyday journeys

### 1 · Controls and navigation

**Essential · M.** The underline is the reader's place in the product. On one line it retracts at the previous destination and extends under the new one in 160 ms. On a wrapped header it appears directly under the destination. Content, `aria-current` and the page heading update together. Change only the rule. A whole-page slide is especially disorienting when going from a dense Overview to a narrow receipt.

Use a local pseudo-element on each actual navigation button. Apply the same principle to a short vertical ink mark in Settings. Keep the selected category through saves. A new category begins at its own heading, while a field update keeps scroll and focus. Never crossfade two mounted Settings panels. `DiagnosticsPanel` reads on mount and `SiteDirectory` has its own loading lifecycle.

For dialogs and the calendar, the anchored edge should appear attached to its trigger. Give the surface a 3 px settling motion over 150 ms. Retain native dialog focus containment, Cancel first for destructive actions, Escape and focus return. Pick a logical adjacent target if the opener has been deleted. A disclosure changes its chevron in 120 ms and lays out its content once. Avoid animating a growing list's height.

### 2 · Popup reading guide

**Approved · S.** Follow a stripe from the 10 px contributor band to the small vertical mark beside the site. As the reader enters either, bring that marker to full ink, tint the line across to its duration and soften the other segments just enough to preserve patterns. Keep the tooltip in one stable lane. Moving across segments replaces its text immediately. The shaded line resembles a ruler laid against the slip.

Reuse `Sites`' hovered and focused keys and the existing percentage calculation. Escape dismisses the detail. Keyboard focus remains visible if the pointer leaves. Tiny segments keep their true proportions. The readable label and figure in each row provide the alternative. No invented clickable row destination, extra favicon request, pointer-following animation or animated popup resize. Hide obsolete details as soon as a report changes.

**When two reminders coincide**, give the daily View receipt button the lime treatment. In the Focus block use a clearly outlined break or next-session action and label the secondary destination “View Focus receipt”. Today that link can also say “View receipt”. The extra word matters more than an entrance effect here. Preserve the existing actions, including Dismiss and Show today's summary. A compact popup can reveal more detail on request without concealing the tracking status.

### 3 · The calendar as a bookmark

**Committed · Essential · L.** Deliver a custom month grid in both Overview and Receipt. Keep Day / Week, previous, next, Today and the visible week range. The date label opens the grid. The owner removed the separate **Type date** option after B+C review on 20 December 2026. Keep date selection in the custom calendar.

**One calendar, pointer and keyboard.** The custom grid uses the reporting-zone dates, retention bounds and Monday conversion. Never move selection just because the panel gained focus. Keep the accessible grid, previous/next period controls and Today; there is no separate native date-entry panel.

```text
Fictional example · Week selected

 [ Day | Week ]    ‹  14–20 Dec 2026  ›   Today
                   ┌─────────────────────────────┐
                   │  ‹      December 2026    ›  │
                   │  Mo  Tu  We  Th  Fr  Sa  Su │
                   │       1   2   3   4   5   6 │
                   │   7   8   9  10  11  12  13 │
                   │ [14  15  16  17  18  19] 20 │
                   │  21  22  23  24  25  26  27 │
                   │  28  29  30  31             │
                   │ - - - - - - - - - - - - - - │
                   │  14–20 Dec · through 19 Dec │
                   └─────────────────────────────┘
```

In this example, today is Saturday 19 December in the reporting zone. The week includes Sunday in its label. Selection ink stops at Saturday. Future dates are muted and unavailable. Today gets a short underline, the current selection an ink edge plus lime, keyboard focus a separate ring. A week crossing a month stays one Monday–Sunday interval. Use continuous tint with open ends at clipped boundaries. Show the full range in the footer.

- **Explore.** Reserve six calendar rows to prevent month jumps. Moving a pointer or keyboard cursor changes only a 120 ms wash and one footer line. Use the already available `Report.today`, reporting zone, retention bounds and `dates`. The `dates` list can include a recovery attachment. It establishes neither browsing time nor complete coverage. Never substitute recovered estimates for recorded totals. Only show a duration for a matching date or period already available in the validated report. Otherwise use the date, range or a reason. Never infer zero or add missing days together as a full week.
- **Choose.** Previous and next month affect only local calendar state. The header remains fixed as the grid settles by 4 px over 160 ms. One committed date uses the existing `changePeriod` path. Week resolves to Monday. Today still opens the current day. Keep a day with no browsing selectable inside retention for a reflection. Archive-only dates cannot reopen expired site detail. No new history, note or diagnostics query.
- **Operate.** Enter or Space opens at the selection. Arrows move by day or week, Home and End move to week edges, Page Up and Page Down change month with day clamping. Enter commits, Escape cancels, outside dismissal leaves the report alone. Include previous and next month buttons and a visible close affordance. Use one keyboard entry point into the date grid, meaningful full date names and an announced month. A narrow viewport can use an in-flow panel or contained dialog with the same controls.
- **Read.** Keep the control frame outside the clearing report branch. While pending, hold only the requested period label and safe geometry. Clear old figures, details and interactive report actions. Put “Opening Friday, 18 December…” in the reserved status line if needed. The latest valid response wins. If rights, consent or availability change, remove the frame as required by the new state. Never show yesterday's figures under today's heading.

### 4 · Follow a day into its hours

**Essential · M.** The weekly chart becomes a precise date selector. Hover or focus on Thursday and its label gains an underline. A short line above the plot reads “Thu 17 Dec · 2h 04m” in a fictional example. Activate it and the same short underline appears beneath Thursday in the daily heading. The 24 columns are already at their final heights when available. This makes the unit change clear. A morph from seven columns into 24 would imply a false correspondence.

Use one shared, edge-clamped readout for weekly and daily buttons, including touch and keyboard equivalents. Keep time, missing, future and unavailable labels truthful. Preserve existing disabled periods and the exact accessible table. Give adjacent columns instant readout changes, a 100 ms background tint and no lagging cursor. Transfer focus to the daily heading on an intentional drill-down only. When the person switches back to Week from that day, restore the weekday marker without pulling focus away from the period control. No site highlighting from an hour. The recorded hourly distribution is pooled.

In Sites, align the name, exact time, share and visits on a quiet horizontal wash. Keep the site name and Exclude separate targets. New rows appear at their final positions and the disclosure stays reachable. At narrow widths put the grouped key above its figures, keeping the number and unit together. Keep the exact detail already available through `exactDuration`, including fractional seconds. Retain `duration` on the main estimate and printed slip.

### 7 · The proof

**Essential · M.** Borrow the four small corner marks a printer uses to check alignment. Place them on the neutral mat **outside** the bitmap. When a new style or ratio is selected the old image immediately disappears. The marks indicate the destination shape. Once the new bitmap is valid, the corners settle inward 2 px over 120 ms. The image itself appears fully formed. For a disclosure change or Hide all, cut directly without the effect. At small sizes use just the reserved mat and label.

The meaningful interaction is the reader's ability to verify a change. A proposal of three Highlights still means **0 websites visible** until inclusion. The private count and hidden-total notice stay next to delivery through changes in layout. Size miniatures show their real proportions. Square explains its four-name limit before a person changes anything. Retain the seven-name limit in Portrait and Story, individual selection, separate joke approval, character toggle, optional observation, Hide all, zoom and printable text.

| State | What the person sees | Invariant |
|---|---|---|
| Choice changed | Selected control, neutral mat and “Preparing preview…” | Retire old bitmap, text equivalent and delivery eligibility together. No ghost layer. |
| Ready | The exact print at the selected size, count, cutoff and applicable private warnings | Preserve the frozen preview, current validation and existing support check. |
| Stale or failed | Blank mat, reason and Refresh or Retry as applicable | Late completions cannot repopulate withdrawn pixels. Never fall back to private DOM. |
| Delivery | Same action footprint, then the real result | No animation before the existing native handoff. Cancel returns to the still-current proof. Save PNG remains available where valid. |

No animation inside the exported PNG, no preview of an unapproved disclosure on hover and no transition between the private receipt and public image. Preserve Original Portrait Numbers only for ordinary entry, the separate personality and hypothetical modes, and all three styles and proportions. The mat is disposable. The exact reviewed pixels are the deliverable.

## Signature moments

The five directions use a common test. Does the gesture explain what changed, grow from something already in the artwork and end in an excellent still composition? Can it fail quietly? Each section records its decision. The other treatments are retained for comparison. They do not add implementation scope or reopen approved choices.

### 5 · Opening a private receipt

**A · The Last Tooth · full paper release · Lead proposal for phase F · L**

The original 12–16 px cut makes an attractive edge, but on a full page the reader may miss the moment of release. Let the **silhouette of the whole visible slip** do the work. Imagine holding a receipt by one corner just after it tears. The free side lifts first, a shallow curl runs down the edges, then the sheet finds the desk. Leave one last tooth attached just long enough to see why the paper moves.

**Keep the ink planted.** From the first available frame the real article, date, Private label, totals, controls and selectable text sit at their final coordinates. The moving parts are blank stock in the margins, the serrated lip and the shadow cast onto the surface beneath. The user can read, scroll, select, edit or leave at any point. There is no blank introductory frame.

| Suggested beat | What the eye sees | How to suggest the physics |
|---|---|---|
| 0–100 ms · Tension | The warm slip is close to the roll. The top left starts to peel off while the last three teeth on the right hold. | Lift the left part of the cut line about 8 px, and separate the narrow contact shadow from the wider shadow beneath the free edge. Keep the pinned corner tight. |
| 100–220 ms · Release | The seam opens across the width. The last tooth gives way. The offcut draws back roughly 20–28 px into a clipped space behind the heading. | Accelerate briefly through separation. Move the paper's outer left contour 4–6 px away from its rest position. Offset its shadow 10–14 px. Let the right contour follow roughly 40 ms later. |
| 220–390 ms · Weight | A broad, shallow bow travels down both margins. It arrives a little later on the side that was held. A short slip's lower edge lifts with it. | Move a soft, tapered band of edge shading down the visible stock. For a visible bottom edge, lift the blank hem about 6 px, then carry it 1–2 px past rest. Keep the light source fixed. |
| 390–520 ms · Rest | The sheet makes contact from the centre outward. The shadow draws snug, leaving the original paper, ink and teeth. | Ease out with a single small correction. Fade the auxiliary shadows to zero and leave the existing border and shadow exactly aligned. No rubbery second bounce. |

**Construction.** Keep the reading column on solid stock. Give the two empty side margins temporary, opaque paper edges that meet the real sheet seamlessly. Use a short clipped top strip, two tapered side shapes and a bottom lip only where it is visible. For the moving bow, translate a small, pre-shaped highlight and matching shadow along each edge. Crossfade two fixed shadow shapes for depth. Avoid animating a blur radius, bending glyphs, copying the article to a canvas or stretching a screenshot. Use fixed gutters and inert, assistive-technology-hidden shapes. Start from the resting CSS design so losing an effect leaves a complete receipt.

**How it scales.** On a long receipt let the bow run out of the visible margins with no artificial bottom. Bound effects to the first visible sheet area. Never animate thousands of pixels of hidden rows. On a narrow layout reduce lateral travel before reducing the width of the text. In the dark theme use the warm edge against the dark canvas and lower the cast shadow contrast. Use a single geometry read at entry only if CSS alone cannot place the hem. Cancel to rest on scroll, resize, interaction, invalidation or a reduced-motion change. Never chase the viewport.

**Quiet comparison · M.** Keep the original top-only release as a control for a future fictional review. One short diagonal separation, a three-tooth catch, then contact in roughly 280 ms. Repeat opens can use it if the full release earns its first appearance. Reduced motion always starts on the finished sheet.

Trigger on a deliberate transition to the regular private receipt, including a direct View receipt entry where intent is known. A popup and a full tab have separate lifetimes. Start from the destination edge without a cross-window flight or new message. A date step, restored page, update warning, recovered sheet, print preview and focus refresh get a clean cut. Keep `receiptViewed` independent of the effect. If the character is already in view, let the edge own this entrance.

**B · A line becomes paper · Desirable · M.** The thin rule above the Overview total contracts to the width of a receipt, then resolves into its first dashed divider. This ties the summary to its itemization. Use a single inert line in the destination shell, moving from the prior rule's numeric bounds only when both positions are available in the same document. Settle over 220 ms, with a 60 ms change from solid to dashed. Never copy a figure or snapshot either page. A layout read and responsive alignment make this less reliable from a popup. The fallback is the finished divider.

**C · The folded corner · Experimental · L.** One small triangular fold lets go beside the top margin, briefly exposing the reverse of the stock. The physical idea is a receipt someone kept in their pocket. Use two pre-drawn local SVG facets and a short shadow inside a 28 px corner. Rotate and flatten over 320 ms with a single 30 ms catch. This needs careful optical tuning in both themes and can resemble an interactive page-turn affordance. Reject it if it competes with Private or suggests dragging. Static mode omits the fold.

**Approved for phase F.** The owner selected the full 520 ms paper release (comparing the full release against the 280 ms quiet cut in [the fictional study](tracker/review/ux-phase-efg/compare.html)). Keep the full release on deliberate entry to a regular private receipt, with the still cut for reduced motion, forced colours, print, reloads, date steps, recovered sheets and immediate exits from Weekly Wrapped. B and C remain reserve ideas.

### 6 · Discovering a personality

**A · Two Inks · approved for all eight · M**

The artwork feels collectible because the last mark is personal to that drawing. The original stamp lands once, almost imperceptibly out of register with a tiny lime detail. The detail finds its place. The final frame is always the original supplied illustration. The title, evidence and available actions are present throughout.

- **0–110 ms.** Reserve the exact art box. A small ink impression settles from 101.5% to 100% with a 1 px vertical correction. Keep the text perfectly still.
- **110–245 ms.** An accent mark offset by 2–3 px resolves toward a meaningful detail. Use one local overlay traced from the approved artwork, or a clipped accent from the same local raster if it stays sharp. No full-image colour splitting.
- **245–330 ms.** The extra mark disappears into the original. End on a clean unmodified PNG with one accessible description. If art arrives late, display the original directly.

| Original | The one detail to register |
|---|---|
| [Tab Collector](tracker/public/assets/collector-original.png) | The three corners of the magpie's fan line up like the receipt teeth. |
| [Night Owl](tracker/public/assets/owl-original.png) | A narrow lime edge meets the laptop lid. Keep the eyes still. |
| [Rabbit Holer](tracker/public/assets/rabbit-original.png) | The upper rail finds the window frame as if the rabbit just passed through. |
| [Regular](tracker/public/assets/regular-original.png) | A short crescent meets the rim of the cup on the sill. |
| [Deep Diver](tracker/public/assets/diver-original.png) | One floating window's title strip comes into register. |
| [Explorer](tracker/public/assets/explorer-original.png) | The lime needle point settles on the compass face. |
| [Channel Surfer](tracker/public/assets/surfer-original.png) | A narrow board edge meets the crest of the paper wave. |
| [Minimalist](tracker/public/assets/minimalist-original.png) | One tab descends a single pixel. Give this character the shortest ending. |

Begin with Collector and Minimalist to prove the range. Art direction must check Original and Midnight individually. Transparent ink silhouettes need their intended stock. Keep Terminal and every export untouched. If an overlay fails to align, show the original while correcting that character. The phase includes all eight individual treatments.

Use only the existing `personality(period)` result on a deliberate eligible view entry or Wrapped scene. If the art is below the fold, keep it static rather than starting a scroll observer. A passive revision, returning focus, hovering over art, opening the popup or saving a note does not trigger a reveal. A host Diver in Focus and a Rabbit on a visit question are never awards. There is no random draw, new threshold, collection database or promise of permanent ownership.

**B · Lift the stencil · Desirable · M.** A small paper mask with the cut edge travels diagonally off the illustration over 240 ms, exposing the full contour. The person sees a print being uncovered. Clip only the art box, keep a visible silhouette beneath it and use a single translated matte. This needs less bespoke work than eight accents. It also makes the characters behave alike. Static mode shows the original.

**C · The printer's proof · Experimental · L.** In the manually requested Wrapped personality scene, two small register crosses briefly bracket the character. A spare editorial line aligns under its name, then the crosses fall away, leaving a poster composed like the personality print. Sequence 90 ms marks, 180 ms impression, 100 ms release. Use local vector marks and one bounded transform. The collectible quality comes from a curated composition. It risks suggesting a separate printable version. Keep the public preview separate and reject the marks if people read them as crop instructions.

**Approved.** Deliver the individual detail in each drawing on both intended interface stocks. Collector and Minimalist calibrate the range. A generic impression alone does not complete this phase. B and C remain reference material.

### 8 · Weekly Wrapped

**A · One Line Through the Week · approved direction · L**

Give Wrapped the scale of a festival poster and the timing of a well-cut title sequence. This is the one place the graphic can fill the stage and type can become the illustration. The reader directs the cuts. Each scene must also be a finished, unhurried composition that can be left on screen indefinitely.

**The continuous thread.** One line begins under the total, becomes the baseline of the ranked list, rolls into a character's world and tears the final receipt free. Make its position at the end of a scene the starting position for the next. Leave Back, Next, exit, scene count and coverage in a steady frame. All example figures below are fictional.

#### 01 · Your week online

**A number big enough to build the page around.** Set the actual total almost edge to edge on lime. Put hours on one strong baseline and minutes on the next, aligned on the right like a receipt. Keep units attached to their numbers. On a wide stage, let “Your week” run across the top and “online.” arrive from the opposite margin. On a phone-sized stage the headline stacks above the figure. Always fit the longest value first. Small type carries the date, estimate label, supported comparison and coverage.

**Opening score, roughly 700 ms.** A short black stroke starts as one of the marks inside the toolbar slip and stretches across the poster. The two halves of the headline slide from behind it by about one line of type. The numerical groups meet on the stroke and lock into the final arrangement. A thin version of the same line remains ready for Next. The ordinary total and labels are readable immediately in a stable caption when the large figure moves. A one-unit total gets its own confident composition. Never pad a short duration with fictitious figures.

#### 02 · Your regulars

**A typographic cut through the total.** Carry the underline up through the stage like a sheet of warm paper covering the lime. Let the oversized “01” occupy the left third. Its lower edge resolves into the baseline under the leading grouped site. The next two rank marks follow like successive impressions. Names, durations and any supported shift occupy stable, high-contrast text on the new stock. Give unusually long names the full width. Show only the rows supported by the period.

**Transition, roughly 550–700 ms.** Travel across most of the stage with a single clipped background, well behind the fact column. Stagger the three rank marks by about 50 ms and settle the leading rule last. Use `weeklyShift`'s supported sentence as written. Its current result is text. Never extract numbers from prose, draw an assumed climb or infer a previous rank from today's order. With no supported shift, give the leading duration the same editorial weight. No podium colours or implied win.

#### 03 · The character

**Make the line enter the drawing.** The last baseline opens onto a warm paper field that can occupy the full stage. Split the title at a natural phrase boundary and let the silhouette occupy the space between lines. Reserve an unbroken accessible title. Use the Original art at a scale where its stipple stays intentional. The supporting action is drawn in the negative space around it.

- **The Tab Collector.** The rule splits into three short rails that fan out behind the beak. The magpie enters from the lower corner as one intact stamp. Align the rails to the lime fan with its individual Two Inks finish.
- **The Channel Surfer.** The line curls up like a strip of paper. Let a vector crest run below the board and carry the intact stamp briefly along its tangent. Flatten the crest into the caption rule.
- **The Deep Diver.** The line descends past the helmet while the figure rises into the composition. Nearby window outlines settle into register. Reserve the bubble-to-divider reward for actual Focus completion.
- **The other five.** Use the same rhythm with a distinct point of contact for each. Meet the Owl's lid, the Rabbit's window, the Regular's sill, the Explorer's compass and the Minimalist's single tab. Let the tortoise have an almost motionless entrance after a dramatic field change.

**Transition, roughly 750–900 ms if earned.** The field moves first. The title and stamp then converge from opposite edges. The ink detail resolves last as part of this sequence, without replaying a separate standalone reveal. Use local vector accents and transforms of intact art. Never warp limbs, infer a character or enlarge a low-resolution asset until its edges break. In the factual fallback, let the line open into a huge count of tabs with the recorded site and active-date facts. Keep the same visual importance. No silhouette of a missing prize.

**The poster at rest.** Compose the title, illustration and fixed caption inside a clean area. Keep evidence and Share personality clearly outside. A deliberate click opens the existing personality-only proof flow, with no instant export or copied private pixels. The current shareable deliverable stays a still, reviewed PNG.

#### 04 · Keep the week

**Go from the largest composition to the smallest object.** The full-width line contracts to the width of the mini receipt. On either side the ink field draws back to reveal neutral stock. A single tooth catches, gives way and the paper lands. This is a visual rhyme with the private receipt. The final poster should feel small enough to keep.

**Transition, roughly 500–650 ms.** Clip the moving background around a stable central article. The wordmark, Private marker, period, totals, coverage and actions are already real and legible. Apply the short paper release only to the border. Keep the existing full receipt, shareable receipt and eligible personality routes. If View receipt follows immediately, skip the second long entrance. A change to the public editor is always a clean cut.

#### Choosing how statistics move

Use scene one to compare three treatments against the same data and typography. The design question is whether motion makes the scale or composition of the week easier to grasp. There is no blanket ban on an animated total or a stage-sized move inside a deliberately opened Wrapped.

| Candidate | What moves and why | Cost and decision |
|---|---|---|
| **Set the type** · preferred | The actual hour and minute groups move one line in opposite directions into alignment. The viewer reads the units as two parts of a single total. | M · Two short transformed text groups. Works for sparse weeks, partial coverage and awkward values. The digits remain truthful on every frame. |
| **Build the week** · explore | Seven day-width marks enter in calendar order. As each settles, the large figure advances to that day's cumulative recorded subtotal. Show “Recorded through Wed” beside the current step and the final weekly total in a fixed caption. Use one deliberate opening sequence, then remove the temporary labels. | L · At most seven actual subtotals from the already loaded accepted buckets, summed before formatting. Use precomputed keyframes. Missing days retain a gap. Skip the accumulation if coverage is ambiguous, the values cannot reconcile, or the labels pass too quickly to understand. |
| **Roll the final figure** · explore | A short mechanical roll reveals the final digits like a printing cylinder. Show the final total in the stationary caption throughout. Try a single rotation of each changed place, resolving hours before minutes. | M · Clip small strips of type. No easing a duration through fabricated intermediate readings. Test for flicker, visual fatigue and confusion with live tracking. Cut it if it reads like a scoreboard. |

**How to decide.** In a future fictional comparison, show the still version and the candidate at normal speed, including a large total and an eligible week with only three active dates. Can the reader report the final total immediately, distinguish a subtotal from a change against last week and stop midway without losing context? Does the moving version teach something or give the typography a distinctive rhythm? Prefer the simplest version that passes. Inspect smoothness, transient layer area, memory and input response on the target browsers before selecting it. Reduced motion gets the complete final poster and no intermediate states. Expose one semantic final total. Hide decorative copies from assistive technology and never announce rolling digits.

**Implementation.** Keep one semantic scene in `Weekly`. Use an inert paper or ink plane, one continuous rule and a small group of title or illustration elements. Transform flat planes within the stage. Avoid two mounted scenes, full-document captures and per-frame React updates. Keep text on a known contrasting field at every point. When travelling backgrounds would cross readable content, cut the text field directly and continue the sweep around it. Back reverses the direction of the rule, without counting a statistic down. Fast Next, Back or Escape cancels to the requested scene immediately. Disable motion on visibility loss, compact layouts that cannot hold the composition or a mid-sequence preference change.

Keep all four scenes manually navigable by buttons and keyboard, with selected week, progress, coverage, exit and the existing thin-week path. Only completed Monday–Sunday periods with at least three positive browsing dates enter the story. No autoplay, new observation or automatic replay on a report update. This creative exception applies solely to a person's deliberate Wrapped navigation. Everyday charts, estimations, badges, timers, exports and routine data updates retain their quiet behavior.

**B · Seven cuts · Desirable · M.** Lead with seven short strips set to the seven existing daily amounts. The number above them is complete at first paint. A fine reading line crosses the labels once in 350 ms, stopping on no particular winner. Missing dates retain a dash, real zero stays on the baseline. In scene two the strips give way to the regulars. Scenes three and four use an illustrated paper poster and flat private receipt. Use seven native elements at final height, one moving rule and an accessible text equivalent. This tells a stronger time-distribution story at the cost of more density on small screens. Static mode retains the seven labels.

**C · The continuous roll · Experimental · L.** Compose the four scenes as adjacent sections of an imaginary endless receipt. Each Next pulls a 24 px unprinted margin up through a fixed aperture in 420 ms. A perforation passes the aperture, then the next poster settles in the same frame. Back reverses the pull. Use only one live scene and two short blank edges. No long canvas, simultaneous private panels or scroll takeover. Repeated travel risks fatigue and the aperture complicates zoom. Replace it with a hard cut on compact screens and with reduced motion.

**Decision for phase J.** Keep A and its four scenes. Review the large field changes and choose one statistical treatment. B and C are visual references only. The [current motion defaults](DESIGN.md#tokens) still govern the baseline. If approved for implementation, record the narrowly scoped Wrapped exception in the design contract alongside that work. The baseline and all other surfaces retain their existing rules on rolling counters.

### 9 · Completing Focus

**A · Back at the Surface · approved · M**

For 25 minutes almost nothing moves. At a witnessed finish, a thin waterline in the receipt's art box drops past the Deep Diver's helmet. Three air bubbles become three dashes of the receipt divider. End on the original Diver and the quiet question “What did you accomplish?” The reward is a moment to notice what happened.

1. At confirmation, render the slip, actual elapsed time, browsing evidence and available actions immediately. A clock reaching zero is insufficient.
2. From 0–180 ms move a single clipped rule downward by 12 px behind the stationary illustration. Keep it well clear of text.
3. From 110–330 ms three small outlined circles drift a few pixels toward the rule. Between 280–420 ms replace them with three short dashes exactly on the divider. One small decorative SVG suffices. Do not take focus from a current action or open an editor automatically.

Only a visible, focused Focus document already showing that running session can witness this event. Match the previously visible running session ID to the incoming timed slip and Focus completion. Require both to be timely, the session to have ended and the slip to be complete without an early finish. Consume this one opportunity in the mounted view even if it is skipped. If that distinction cannot be made confidently, show the finished composition immediately. Do not change chime claiming, acknowledged state, popup attempts or deadline behavior. A completion already present on load, while away, after sleep or on the compact popup is still. A manually finished open-ended session gets a shorter 150 ms divider acknowledgement. An early end, cancellation or break end gets plain factual feedback. Keep a separate route to the daily receipt.

**B · Clock to signature · Desirable · M.** The horizontal line under the running clock reappears beside “Elapsed focus session” on the slip. Contract the line over 180 ms, then settle a 2 px tick at the right margin over 80 ms. Reuse a decorative pseudo-element and tabular figures. Never fly the clock into the browsing amount. This visually teaches the elapsed-time distinction and is the best small-space fallback. A static underline works without motion.

**C · A finished pair · Experimental · M.** When an intention exists, a fine bracket links its label to the blank accomplishment field like the opening and closing marks of a thought. Draw the bracket downward in 260 ms, finishing in a short baseline beside the optional question. The writing is never animated. Use only an external margin stroke, avoid duplicating text and omit it for missing intentions or narrow layouts. This could feel more personal than celebration, but it may make writing feel mandatory. Keep the plain ending if that impression arises.

**Approved.** The waterline, three bubbles and divider form the Focus ending. Keep the running timer quiet. The alternatives remain references for constrained layouts, with a still Diver as the accessible default when motion is suppressed.

### 10 · First install

**Approved onboarding · Two independent invitations.** Keep the existing full setup and consent flow. The pre-consent sample explains privacy. The post-consent tour teaches where things live. Trying, skipping or completing either experience never changes the person's choice about the other.

#### Before consent

**A · Keep One Line Private · approved · M**

Let the person discover the difference between a private record and a public image before they ever record a second. The existing welcome sample hosts a short, optional rehearsal. A visible **Try the sample** starts it. The real disclosure and choices remain independent and available at every step.

| Manual step | Fictional scene | What the person learns |
|---|---|---|
| 1 · Open | A slip marked “Fictional sample · Tracking off” has 12 min on example.com and 8 min on example.org. Open sample receipt plays the short paper release. | One estimate, two lines, no historical import. |
| 2 · Discover | Meet the Tab Collector as the sample's **illustrated guide**. Its fan points to the two rows. “Your own character comes from recorded patterns.” | A guide can explain personalities without pretending this sparse sample earned one. |
| 3 · Hide | Show the fictional Numbers only proof, with 20 min and zero visible names. A deliberate “Include example.com” shows 12 min and Other sites 8 min. “Hide name” keeps the same 20 min and immediately removes the label. | A hidden name changes disclosure while the estimate stays intact. |
| Finish or Skip | Return focus to the sample trigger or setup heading. Present the same settings, Start tracking and Maybe later choices unchanged. | Finishing the sample grants nothing. |

Use a small isolated welcome component with literal reserved example names, locally drawn paper and bundled artwork. No real report, projected private data, favicon lookup, simulated browser grant, actual preview file or export action. Every sample state is explicitly fictional and non-exportable. Use 160 ms rule changes between steps and a direct cut on hiding. Include Back, Skip sample and Escape. Never cover the consent text. At narrow widths place the rehearsal inline immediately after its trigger. Preserve any unfinished setup choices when the tour ends. Starting tracking or declining disposes of the rehearsal. No tour-completion storage, revisit nag or added install handler.

**B · Learn the toolbar · Desirable · S.** A static drawing of the existing toolbar mark opens a clearly fictional popup miniature inside welcome. Point to the top contributor and show how the strip responds, then choose View sample receipt. Connect the band to its row in 120 ms and release the paper in 240 ms. End with a short pin hint. Use local buttons and the existing illustration. This teaches how to come back tomorrow with little new code. The mock must stay visually inside the sample and never imitate browser permission UI.

**C · The paper flipbook · Experimental · L.** The magpie holds three tabs labelled See, Pause and Share. Each tab exposes a different printed example on a small paper stack. Choosing Pause freezes an explicitly fictional example and explains saved-before-pause figures. Choosing Share opens a static example without names. A 300 ms masked edge suggests turning a page. Use three ordinary buttons and one replaceable panel. Provide all stops without a drag gesture. The editorial impact is high, but the sample Pause could be mistaken for real tracking. Require clear comprehension before advancing this direction.

**Approved.** Keep One Line Private accompanies setup. B and C remain alternative illustrations of the same pre-consent lesson. The toolbar pinning hint below is part of onboarding regardless of which sample steps someone takes.

#### After consent

**Guided tour · Committed feature, optional participation · M.** On a successful explicit Start tracking action, show the real confirmed status and existing first-line guidance immediately. In the same full-page document, offer **Take a quick tour** and **Skip tour** beneath the guidance. Leave the real Overview and Pause accessible. Never open the tour automatically. Offer it even if the person skipped the sample. A failed start, Maybe later, a reload, an update or Resume does not issue the invitation.

**The tour looks like a folded guide tucked into the receipt.** A slim five-part index sits above a small example drawn in the typography of that destination. Its heading names the place to find it in the real app. Each stop lets the person try one local interaction. All can be advanced without doing the exercise. Use a quiet 160 ms movement of the index mark. Keep the examples in an explicitly separate panel with **Fictional example · No changes to your data** visible on every stop. In particular, the pre-consent sample's “Tracking off” label must never appear as the real status after consent.

| Stop | Show and let the person try | What carries over to the real app |
|---|---|---|
| 1 of 5 · Overview | Select Day or Week on a miniature fictional chart. Read an hour using focus or hover. | The calendar changes the reporting period. Real data appears after eligible browsing. A missing period is never silently filled with the example. |
| 2 of 5 · Website budgets | Show the path **Settings → Website controls**. For fictional example.com, show 12 min used against a 20 min budget. Change the example to 30 min and watch the remaining label change from 8 to 18 min. | Explain Gentle, Mindful and Strict in plain language, and distinguish a daily budget from a visit timer. No rule, exclusion, permission or alert is created. |
| 3 of 5 · Focus | Choose a fictional 25/5 session or Until I finish. Compare Timer only with a website policy in a static illustration. | Explain that elapsed Focus time and estimated browsing are different. No session, timer, badge, chime or block starts. |
| 4 of 5 · Receipt | Open a sample slip and switch to its fictional Numbers only proof. Show that the website name vanishes and the total remains. | The actual full receipt is private. A real export still requires a separate review and deliberate action. Never acknowledge a real reminder or create a file. |
| 5 of 5 · Settings | Explore a miniature category list to locate Appearance & voice, Receipts & reminders and Data & privacy. Finish with the toolbar mark and pin hint. | Identify where to pause, manage local history and replay the tour. No settings write, diagnostics read, reminder or permission prompt. |

**Pinning hint.** “For quick access, open your browser’s Extensions menu and pin InternetReceipt to the toolbar.” Place it beside the real mark at the initial invitation and the last stop. Skipping the tour should still leave the hint available from the replay entry. No forced pin, browser overlay, inspection of pin state or additional permission.

**Skip, replay and exit.** Provide Back, Next, visible progress, Skip tour at every stop, Escape and Finish. Use native buttons, a labelled region and a single heading or step announcement per change. Restore focus to the launcher or the Overview heading on first use. Add a compact **Replay tour** action in **Settings → Appearance & voice**. Start replay at step one, keep the selected category, scroll position and current tracking state, then return focus to Replay tour. Paused users can replay without resuming. A person who starts using the real interface leaves the example behind. Keep Pause functional and dismiss the guide on reset, loss of consent or an incompatible state.

**Isolation.** Mount only an options-page guide with local presentation state. Keep the underlying destination intact. Never mount the five live pages behind it, drive real controls, write examples to a report, read profile content for a lesson, change routes, log progress, use a query parameter or persist a seen flag. Do not issue messages to advance or replay. The existing tracking state continues independently. The offer belongs to the successful start action in that document. Dismissing it removes it, with replay available on demand.

## Quiet moments that determine trust

These refinements belong to the everyday interaction work. They need no additional signature animation.

### Writing and saving

A reflection should feel like writing in the margin of your own receipt. Keep the original entry's left edge, type and line length when changing from text to editor. On edit, reveal the ruled baseline in 120 ms. Give focus to the field and preserve the caret and selection while typing. Keep counters stationary. On confirmed save, a small tick and “Saved” occupy the status line. Do not briefly print the draft twice or play a typewriter effect.

| Existing surface | Proposed behavior and acceptance detail |
|---|---|
| Daily reflection, up to 500 characters | Make Add reachable on a retained day with no browsing. Preserve multiline text, writing direction, Cancel, Escape and the existing Cmd/Ctrl + Enter save behavior. Respect composition. Date changes must never attach a draft to the newly selected day. |
| Focus intention, 140 characters, and accomplishment, 400 | Keep both optional. Preserve the intended text privately during the session. Edit the correct dated accomplishment even after a later session replaces the latest slip. Never auto-focus writing at completion. |
| Website note, 240 characters | Keep the note visually separate from rules. A small static indicator in Overview suffices. Do not expand note contents on hover. Removing the rule keeps the saved note. Excluding the site has a different consequence. |
| Site note and rule saved together | `Editor.submit` can save a note before a rule. If the first succeeds and the second fails, say “Note saved. The rule couldn't be saved.” Keep the dialog and pending rule available. Never show a combined success for a partial commit. |
| Private valuation | Example amounts respond to valid input immediately without count-ups. Show the code, re-entry requirement after currency changes, rounding explanation and disclaimer. Only indicate a committed preference once the authoritative result agrees. Turning off clears any pending proof. |

No autosave, new keyboard shortcut requirement, draft store, hidden text layer, tooltip copy or extra messages. Preserve [reflection exclusions](REFLECTIONS.md#6-privacy-and-retention-policies) in popup, interventions, weekly surfaces, exports and diagnostics.

### A quiet timer and a clear decision

**Essential · M.** On the [Focus setup screen](tracker/src/focus-ui.tsx), choosing Custom should feel like unfolding one extra line of the form. Reveal both labelled fields together in 140 ms with a short underline on the active preset. Use native radio selection, keep keyboard focus on the chosen option and let the next Tab reach the relevant field. Until I finish has no invented deadline. When a website policy changes, label the active list by its actual effect and retain the existing grouped-site validation. A paused tracker keeps the restricted choices unavailable with the reason nearby.

Once a session starts, align its clock to the setup heading's left edge. Use tabular digits, a fixed space for the phase and the existing elapsed or remaining reading. One 150 ms change of the phase rule marks a deliberate Start, Pause or Resume after success. No moving progress ring, breathing colon, second-by-second colour change or new interval. Put “Timer paused” by the clock and the explanation of lifted restrictions nearby. Global tracking pause remains a separate state. Keep the manual reading button, Finish, Cancel and the discard confirmation available. On a compact window, let secondary controls wrap beneath the clock.

### Decisions and recovery

- **Site control.** When someone changes a budget, update the textual used, left or over amount synchronously. The adjacent thin measure can change directly. It never sweeps from zero. Put the earlier applicable limit beside the visit choice. Keep an exhausted rule's acknowledgement tied to the current inputs. Keep Enable Gentle alerts a direct permission gesture. The daily reminder remains independent.
- **Interruption.** The selected page may change before a response. Preserve the existing hide-on-blur and invalidation paths with zero exit frames. Beside Return to focus, propose “Closes the blocked tab if it still matches.” Only that deliberate action may close that verified source tab. End session and Priority 1 choices retain their existing semantics. Preserve existing helper cleanup and neutral choices without a fake closing animation.
- **Theme.** On an explicit appearance choice, switch text and contrasting surfaces as a pair immediately. A 120 ms change to the outer canvas and hairlines is optional if every intermediate combination remains readable. Cut directly on startup, system changes, forced colours or uncertainty. Never transition every descendant. Keep native controls legible and the paper and reviewed image unchanged.
- **Loading.** Keep the top action region and reading geometry stable. Show “Updating…” in the existing status space. Reserve a modest line for slow operations without fabricated figures, shimmering blocks or a spinner. A pending command blocks only the existing conflicting actions. A successful pause must be confirmed before showing Paused.
- **Empty and missing.** Separate first line pending, recorded zero, no record, partial evidence, future, expired and totals-only. Use the existing reason, precise unit and useful next action. A zero can be printed when recorded. A missing result stays a dash. A readable older report keeps the update-in-place warning. A failed read clears sensitive figures with retry and the same-profile recovery advice. Never recommend uninstall as recovery.
- **Diagnostics.** Use the existing reason categories, per-day disclosure, exact durations, build label, paused status and retained-snapshot wording. Mark overlapping metrics as overlapping. Preserve the meaning of unknown time and the explanation that current settings may differ. Refresh gives static feedback, export reports a request, clear shows the empty state, disabling explains erasure. No animated health score, added refresh, telemetry or collection during pause.

## Engineering boundaries

### Keep the validation baseline intact

The [manifest source](tracker/wxt.config.ts) targets desktop Chromium 120 and the [verification record](tracker/VERIFICATION.md) identifies the private 0.6.1 artifact. Treat that artifact as immutable. Any future UI candidate must be independently identifiable and separately approved. Preserve the validation build and its evidence. The current E+F+G review candidate is `tracker/.output/ux-phase-efg/chrome-mv3/`, mirrored to the existing `tracker/.output/ux-phase-a/chrome-mv3/` Reload path. The earlier A.1 candidate is preserved at `tracker/.output/ux-phase-a1/chrome-mv3/`. The initial Phase A comparison candidate is preserved at `tracker/.output/ux-phase-a-original/chrome-mv3/`. These candidates use the validation baseline manifest and worker.

- **Accounting is out of scope.** Keep the corrected foreground and window rules, five-second sound qualification, 60-second checkpoints, 90-second gap and existing 1/3/5/10-minute inactivity choices. No motion-driven event, observation, read, alarm, worker wakeup, badge update, timer or poll. Preserve the existing one-second Focus display and deadline handling without subscribing anything else to it.
- **Data is out of scope.** No change to protocol 8, schema 6, retention, projections, eligibility, diagnostics or recovery. Diagnostics remain opt-in, encrypted, settled, site-free and bounded to seven reporting dates and 32 KiB. Keep existing local export, clear, disable, pause and date/reset erasure. No persistent motion preference, tour state, new site information, history lookup, audience analytics or records of reveals. Keep encryption, consent, erasure, generation fences, site exclusions and the existing optional archive unchanged.
- **Capabilities stay fixed.** No change to tabs, idle, storage, alarms and favicon or to optional notifications for Gentle alerts alone. Keep incognito denied, no host access, no remote code, no external requests. Use packaged Geist, PNGs and small inert local shapes. Keep the existing CSP. Never use the real favicon lookup for a fictional example.
- **Protect action paths.** Preserve `App.load` read tokens, mutation guards, `clearPreview`, invalidation, public projection, native user activation and existing export-generation checks. Keep `receiptViewed`, `focusViewed`, chime claiming, popup lifecycle port and reminder guards in their current paths. Never bind a business action, consent, confirmation or acknowledgement to a transition ending.

### Rendering strategy and cost

**Recommend no animation dependency.** CSS covers hover, focus, labels, selection and small keyframes. The native Web Animations API is useful for cancelling a short scripted sequence on an isolated decorative element. A tiny inline SVG can carry the Diver geometry. A fixed keyframe curve with one overshoot is sufficient for a spring-like impression. A runtime physics solver, canvas loop and general timeline library would introduce work into a small extension for effects that can be authored in a handful of states.

| Technique | Use here | Limit and fallback |
|---|---|---|
| CSS state selectors and transitions | Enabled controls, current view, theme surround and disclosure indicators | Explicit properties only. Avoid `transition: all`, moving hit targets and permanent `will-change`. No state change depends on CSS finishing. |
| Shared-element illusion | Match the endpoints of a line or marker in the same document | Reuse a decorative shape only. Avoid document snapshots, copied text, cloned DOM, page-wide View Transitions and cross-popup geometry. Fall back to the destination rule. |
| CSS masks, SVG clipping and vector dashes | Paper margins, stamp detail, three bubbles and Wrapped typography | Treat clips as potentially repainting. Bound their area. Keep large Wrapped sweeps inside the poster. No full-sheet filters, live blur, whole-document masks or per-pixel work. Fall back to plain edges and original art. |
| Cancellable keyframes | Wrapped cuts, corner motion, a single impression | One active sequence per surface. Cancel on competing input, unmount, clean-up, visibility loss or motion preference change. Remove temporary hints and leave the correct resting frame. |
| React state | User selection, confirmed state, existing error and busy paths | Keep animation handles local to the relevant leaf. No per-frame state writes, changing keys to force replay or dependency changes that rerun data effects. |

**Important integration details.** The [popup](tracker/entrypoints/popup/main.tsx) and [options](tracker/entrypoints/options/main.tsx) entrypoints both import `App` and the two stylesheets. Keep special effects scoped to the relevant element, with any significant scene-only resources packaged locally and isolated from popup startup. `App` creates callback props on render. `FocusPage`'s interval depends on `refresh`. Updating the root for each animation frame risks restarting existing work. `SiteDirectory`, `DiagnosticsPanel` and `ShareEditor` have read or render effects on mount. Never mount two versions to facilitate a transition. `Intervention` is its own root with immediate redaction on blur. Keep it independent.

**Dispatch order for future implementation**

1. Let the existing action execute immediately. Remove invalid data synchronously. Update the actual selection, heading, accessibility state and controls.
2. If the existing result is confirmed and this is a deliberate eligible interaction, decorate the destination. Treat the focused, witnessed Focus finish as the sole completion exception. A new revision, regular refresh, first paint, reminder, worker message or timer tick alone never starts a sequence.
3. On another command, remove the transient decoration and honor the new state immediately. Keep at most a document-local action flag or handle, with no sensitive strings in class names, animation names, titles, routes or logs. Never queue effects.
4. With motion unsupported, suppressed, interrupted or offscreen, render the finished composition directly. If an effect requires a new data path or a second worker call, remove it.

**Proposed performance gates, unmeasured.** Aim for feedback on the next rendered frame, no animation-created layout shift and no perceptible delay opening the popup. Use one bounded area for everyday motion and no per-site animation in long lists. Inside the selected Wrapped scene, coordinated layers, a stage-wide transition and up to seven factual daily beats may be appropriate. Prefer an early cut if cost or readability suffers. Keep the receipt's moving stock confined to visible margins. Retain one current public image. Use no continuously running animation, added interval or recurring animation frame. No new runtime dependencies or additional full-resolution artwork copies. In a future candidate, inspect bundle changes separately for popup and options. Investigate any new long task over 50 ms attributable to motion in a short UI trace. Reduce the effect before raising the budget. The targets still need validation.

### Accessibility and equivalent still designs

The reduced-motion experience is a complete edition. Honor `prefers-reduced-motion: reduce` in CSS and scripted effects, including a preference change mid-sequence. Cancel to the final state. Avoid smooth scrolling, flashes, repetitive oscillation and essential hover-only information.

| Moment | Reduced motion or limited rendering | Keyboard and assistive technology |
|---|---|---|
| Buttons and navigation | Instant border, underline, selected fill and status | Follow visual order. Preserve 3 px focus outline with contrasting gap and the native input edge. Ensure disabled reasons are reachable. |
| Calendar and charts | Static selected interval, cursor ring and readout. Pointer and keyboard selection remain available. | Full date and amount or reason. Keyboard date selection, inspection, Escape dismissal and an accessible exact table. Never announce each pointer crossing. |
| Paper and personality | Finished cut edge, original art and full text | Private label and evidence are real text. One meaningful alt per character. Art-only ornament is hidden from assistive technology. |
| Wrapped | Direct cuts, complete final statistic, finished artwork and persistent position. No intermediate values, field sweeps or sliding headlines. | Announce a short scene count and heading once. Preserve arrow controls, visible exit and Escape. Do not intercept keys in editors or native controls. |
| Focus | Static Diver, phase, elapsed and browsing values | Announce completion once. Live updates off on the timer. Keep requested reading available. No focus theft. |
| Welcome sample | Plain step changes and the same working sample | Back, Skip sample, Escape and free access to both consent choices. Never auto-focus Start tracking. |
| Guided tour | Static guide and fixed index with explicit step count | Skip the invitation or any stop, navigate by keyboard, finish or escape and replay from Settings. Return focus without losing the original context. |
| Sharing, editors and dialogs | Static proof frame, saved line or error | Return focus to the correct trigger. Keep the textual equivalent current. Use polite confirmation and actionable errors. No stale screen-reader content. |

Target the [existing accessibility standard](DESIGN.md#review-standard). Keep 44 px actions, 40 px icon targets and generous coarse-pointer spacing where possible. Use a text or table alternative for dense marks. Accommodate 320–360 px full pages, the 376 px popup, zoom to 200%, large type, long grouped keys and mixed-direction writing. At narrow widths replace trips across columns with a local underline. In forced colours preserve system focus, explicit borders, the current marker and text labels even when fills or masks disappear. Retain usable controls without shadows, colour or animation.

## Roadmap

**Approve a named phase or explicitly named bundle.** These letters refer only to UX work. They do not advance the product release phases. Design approval fixes the scope above. Phases A–I are implemented across their separately authorized candidates; J–K remain pending. A request such as **“Implement UX phase J only”** authorizes Weekly Wrapped transitions once its prerequisites are in place. It leaves all other phases unchanged.

**Recommended order:** A → B → C → D → E → F → G → H → I → J → K. The dependency column identifies where a phase can be brought forward. Complete the selected scope, review the named evidence and stop there. No new approval of the whole plan is needed. If a dependency is missing, identify the specific gap before expanding the scope.

All file names below are relative to `tracker/src/` unless prefixed by `tracker/`. New filenames are proposals. Acceptance IDs refer to the [criteria below](#acceptance). Apply G1–G3 and G15 to the affected portions of every phase. Use only proportionate, separately authorized verification and fictional examples. Actual Phase A runs are recorded in the [verification log](tracker/VERIFICATION.md#ux-phase-a-foundations--20-december-2026).

| Phase and dependency | Scope and likely files | What closes this phase |
|---|---|---|
| **A · Foundations** · A.1 implemented, owner re-review pending | Shared control states and motion defaults in `interaction.css`, `interaction.tsx` and both UI entry points. Consolidated state rules in `app.css` and `personal.css`, native modal focus handling, current view markers, themes and explicit pending states across existing UI surfaces. | [Phase A closeout](#phase-a-closeout--20-december-2026) and [A.1 refinement](#phase-a1-refinement--20-december-2026). Focused G1–G3 and G15 checks recorded. |
| **B · Everyday reporting** · A · implemented, private review pending | Popup reading guide, stable period controls, Day / Week, chart inspection, drill-down, rows and disclosure. `ui.tsx` (`App`, `Sites`, `Summary`), `personal-ui.tsx` (`PeriodNav`, `Overview`), local styles. | G5–G6. Keep Overview and Receipt period controls mounted through delayed Day/Week and date reads. Demonstrate a rapid period switch with no blank-page flash and a popup with both reminders. Keep the calendar and period controls available while a report is pending. |
| **C · Calendar** · B · implemented, private review pending | Deliver the keyboard-accessible custom picker on Overview and Receipt. `personal-ui.tsx`, `ui.tsx`, `personal.css`, proposed `period-picker.tsx`. | G4. Pointer and keyboard reach the same retained day and week. The owner removed separate native date entry after the initial B+C review. |
| **D · Private controls** · A · implemented, private review pending | Settings, dialogs, site rules, notes, daily and Focus writing, valuation, reminders, diagnostics presentation, recovery, slip states and static Focus setup. `ui.tsx`, `personal-ui.tsx`, `site-controls.tsx`, `focus-ui.tsx`, `valuation-ui.tsx`, `reminder-settings.tsx`, `diagnostics-ui.tsx`, `intervention.tsx`, local styles. | G7, G9 recovery cases and G10. Review a failed save, a paused state and a stale decision. Completion effects belong to H. |
| **E · Share proof** · A · implemented, private review pending | Disclosure, style and ratio feedback, blanking, recovery and delivery UI. `share.tsx`, `personal.css` and the share entry in `ui.tsx`. | G8 and G9 delivery cases. Remove a name mid-render and inspect the resulting reviewed image. No renderer, projection or delivery change. |
| **F · Receipt release** · A · full paper release approved | Full 520 ms paper release selected over the 280 ms quiet cut. `signatures.ts`, `signatures.css`, `ui.tsx`, `entrypoints/options/main.tsx`. | G11a. Full 520 ms release confirmed as the active treatment, with instant still fallback for reduced motion, forced colours and repeat/passive transitions. Art stays stationary here. |
| **G · Two Inks** · A · implemented, private review pending | Calibrate Collector and Minimalist, then deliver all eight individual accents. `personal-ui.tsx` (`Art`), `personal.css` and reviewed local accent shapes. | G11b. Review all eight in Original and Midnight. Calibration is an intermediate check. Preserve original exports. |
| **H · Focus completion** · D · implemented, private review pending | Deliver Back at the Surface and quiet early, delayed and break outcomes. `focus-ui.tsx` (`FocusPage`, `FocusSlipCard`), `personal.css`, local decorative SVG. | G12. Review one witnessed finish and a later return. The timer, chime, popup and accounting stay independent. |
| **I · Onboarding** · A, D · implemented, private review pending | Pre-consent sample, confirmed-start invitation, five-stop tour, pin hint and replay. `ui.tsx`, `personal-ui.tsx`, `personal.css`, `interaction.css`, `welcome-sample.tsx` and `guided-tour.tsx`. | G13a–G13b. Complete each experience with the other skipped, then replay while paused. Neither exercise can write real data. |
| **J · Weekly Wrapped** · E, F, G · implemented, private review pending | Set the four posters first. Direct the cuts, select a statistic treatment and integrate the existing share routes. `personal-ui.tsx` (`Weekly`), `personal.css`, `weekly-scenes.tsx`, `share.tsx`, and `ui.tsx`. Use existing `period.ts` outputs. | G14a-G14b and relevant G8 cases. Retain manual control, eligibility, factual sparse fallback, and safe proofs. |
| **K · Integrated review** · A–J | Review the accepted pieces together, especially replay, interruption and privacy boundaries. Reconcile approved wording in `DESIGN.md`. Record only actual evidence in `tracker/VERIFICATION.md`. Future focused examples belong in `tracker/tests/` or `tracker/scripts/` as appropriate. | Reconcile G1–G15 against prior evidence and remaining integration gaps. Report limitations and any deferred work. No new features, tracking experiments, installation in an ordinary profile or release. |

**Closeout for each row.** Record the phase ID, files actually changed, what the owner can see, evidence for the relevant gates, any unverified conditions and the next eligible phase. Keep the still treatment usable if an effect is declined. Reopen only the specific interaction that failed its gate. Changing a permission, data boundary, accounting path or an approved product behavior requires a separate decision outside this plan.

**No proposed changes** to `tracker/entrypoints/background.ts`, `tracker/wxt.config.ts`, `coordinator.ts`, `core.ts`, `repository.ts`, `protocol.ts`, `focus.ts`, measurement, storage, diagnostics aggregation, the print renderer, public model or delivery adapter. Keep `tracker/entrypoints/popup/main.tsx`'s lifecycle handling intact. A dependency on any of these for an effect is a reason to simplify it.

## Acceptance

These remain review criteria across the roadmap. The Phase A evidence covers affected G1–G3 and G15 cases. Use fictional examples and disposable profiles for separately authorized implementation and validation.

| Gate | Scenario and required observable result |
|---|---|
| G1 · Immediate interaction | Click an action, reverse direction halfway and press again. Only intended actions execute. Hover never shifts a target, a pending action never resubmits, and the latest valid selection wins with no queued animation. |
| G2 · Still and keyboard | Navigate all changed flows with keyboard only, then with a screen reader. Change reduced motion mid-effect. No gesture is required, focus remains visible, every ending is legible and there is one announcement per meaningful change. |
| G3 · Layout and themes | Check light, dark, system, forced colours, 200% zoom, 320/360 px reflow, actual popup width and a wide window. No clipped controls, horizontal page overflow, obscured focus, unintended scroll jumps, theme flash or changed print palette. |
| G4 · Calendar | On both Overview and Receipt, reach the same Day and Week through the custom grid using pointer or keyboard alone. Verify leap day, month and year crossings, partial weeks, reporting zone, retention bounds, focus return, Escape and Today. Hover, arrow exploration and month changes issue no reads. A changed date commits once. Retained empty dates remain available for reflection. No expired detail or future selection. |
| G5 · Reports | Step rapidly across dates, drill from Week to Day and inspect the first and last bars. In both Overview and Receipt, hold a report read after Day/Week or date selection. Keep the heading, period controls, actual report surface, focus and surrounding layout stable with explicit pending and error treatment. Blank-page flashing, control remounting and stale values under a newly selected date fail G5. Preserve latest-request fencing and immediate privacy withdrawal. Never pair old data with a new date. Verify zero, no record, missing coverage, repeated or skipped hour treatment, fair comparison text, exact decimals, long hostnames and a list with hundreds of rows. |
| G6 · Popup | Open Off, first-use, normal, paused, reminder, Gentle and simultaneous completion states. The displayed contributor matches its segment. The named notice disappears when no longer verified. Receipt, pause and applicable Focus actions stay reachable. Dismiss normally with existing badge behavior. |
| G7 · Editors and settings | Exercise an invalid entry, combined note success and rule failure, save, cancel, change of period, delete, exclusion and reset. Correct field, date and rule scope survive. Never show a false success. On reset or invalidation no private data survives in an outgoing view. |
| G8 · Share | Review Original, Midnight and Terminal in 9:16, 4:5 and 1:1. Include Numbers only, approved Highlights, individual names, joke withdrawal, Hide all, personality and valuation. Hide a name midway through rendering. No old image, equivalent text, delivery handle or private content survives. The valid reviewed bitmap alone is deliverable. |
| G9 · Failure and recovery | Simulate failed font or image generation, an expired proof, unsupported native share, chooser cancellation, unreadable data, update pending, paused recovery and recovered-versus-recorded viewing. The correct next action is visible. No automatic save, retry, sharing, resume or destructive fallback. |
| G10 · Private decisions | Verify visit entry and expiry, exhausted budgets, Strict, Mindful, Gentle, Focus block and stale helper states. No motion changes an allowance or closes a tab. Only a deliberate Return to focus can close the still-matching blocked source. Blur redacts immediately. |
| G11a · Paper | Compare a short and long receipt at normal speed and narrow width. A viewer can see the release and settling while reading the first line immediately. No moving figures, hidden labels, seam, accidental scroll or delayed action. Interrupt on first input and confirm a clean final sheet. Judge physicality and readability, with no fixed duration cutoff. |
| G11b · Stamps | Each of the eight has its own recognizable detail on both intended stocks. The resting frame matches the approved image. No replay on refresh, false award or commentary added with Voice Off. |
| G12 · Focus | Cover timed and open modes, break, pause, early finish, delayed finish, cancellation, blocked chime and repeated reports. At most one witnessed finish effect. Distinguish elapsed from browsing and zero from unavailable. No added tick, sound, acknowledgement or interruption. |
| G13a · Setup | Skip or complete the pre-consent sample, close the page, choose Maybe later, reopen, change settings and explicitly start. The sample stays labelled and consent independent. No tracking before Start. A failed start never offers the tour. No fictional line appears in a report. |
| G13b · Tour | After confirmed consent, accept or skip the invitation independently of the sample. Visit all five named stops, skip from each, escape, finish and replay from Settings while paused. Confirm the pin hint is discoverable after skipping, focus returns, tracking state stays unchanged and no real rule, session, reminder acknowledgement, preview, new worker call or stored progress results. |
| G14a · Story | Check eligible and sparse weeks, partial evidence, no shift and no character. Exactly four manual scenes when eligible. Advance, reverse, exit mid-cut, return to the selected week and open both share paths. No autoplay, private image carryover, obscured text or unusable controls. |
| G14b · Motion | Compare a still poster and candidate at normal speed, with large and small totals and incomplete data. Read the final figure immediately and verify any subtotal against available recorded days. Inspect contrast during sweeps, frame cost, input response, interruption, reduced motion and one semantic final value. Reject misleading, uncomfortable or costly motion, independent of duration. |
| G15 · Baseline | For identical synthetic UI actions compare existing command and lifecycle expectations. Motion adds zero background calls, observations, polls, permissions or external requests. Confirm diagnostic opt-in, pause, JSON warning, clearing and date erasure remain intact. No changes to the 0.6.1 validation artifact. |

## What to leave out

Keep continuous pulses, rising chart bars on refresh, mechanical counters on everyday screens, cascading site rows, gratuitous camera moves, simulated printer sounds, confetti, floating mascots, persistent streaks and automatic tours out of the experience. Inside a deliberately opened Wrapped, assess large cuts and animated statistics by the story they tell, legibility, comfort and responsiveness. No effect may obscure a private label, create a new inference or survive a privacy withdrawal.

**Next eligible work:** K (Integrated review) follows A-J once Phase J is approved. The owner selected the full 520 ms paper release for Phase F (from the [fictional study](tracker/review/ux-phase-efg/compare.html)), approved Phase I, and can review Phase J Weekly Wrapped in [the Phase J review guide](tracker/review/ux-phase-j/REVIEW.md).

## Phase A closeout · 20 December 2026

The candidate adds a single [interaction stylesheet](tracker/src/interaction.css) and [shared controls](tracker/src/interaction.tsx), imported by the popup and options documents. Press feedback stays within the button face. Directional icons travel at most 2 px. Keyboard focus, disabled and pending treatments are scoped to native controls, including disabled fieldsets. The native selection and existing request guards take effect immediately. Main navigation extends a local ink rule and Settings uses a short vertical mark with an immediate category selection. Dialogs settle 3 px on entry and restore native focus, using an adjacent control if the opener becomes disabled or is removed. Disclosures turn their small chevrons while content changes directly. Reduced motion removes transitions and movement, including when the preference changes during an effect.

The visual system retains warm canvas, lime, Geist, original fixed receipt stock, the toolbar mark and the eight illustrations. Dark theme changes apply directly to the resting controls. Pending actions preserve their labels and occupied space, use still state feedback and announce real work. Repeated popup opening and Gentle-alert preference gestures are fenced during their existing pending operations. The current worker and manifest are byte-identical to the validated 0.6.1 build, whose 44 ZIP entries still match its unpacked directory.

**Review evidence:** light Settings · dark Settings · pending Pause · Cancel-focused dialog · 360 px Focus · popup at rest, hover, press and dark · pending proof · interrupted recovery · forced colors. All activity in the screenshots is synthetic; the [focused check](tracker/scripts/ux-phase-a-check.py) uses an offline disposable Brave profile.

**Owner review still needed:** judge the tactile press and local marker cadence in the browser, keyboard travel and focus return, actual toolbar popup behavior, and the still treatment in light/dark/system and reduced motion. Screen-reader speech, physical pointer feel, native toolbar opening and the full integrated surface matrix remain manual reviews. Further UX implementation awaits owner approval.


## Phase A.1 refinement · 20 December 2026

The owner reviewed Phase A manually, with 61/62 checks passing. Scores were button feedback 9/10, animation smoothness 7/10, responsiveness 9/10, visual consistency 10/10 and premium feel 8/10. Approval remains pending.

| Observation | Diagnosis and disposition |
| --- | --- |
| Toolbar Pause and Resume jitter | Already present in 0.6.1. A success paragraph appeared before the authoritative read, then the paused-only summary line appeared or disappeared. Resume reused a multi-line first-use notice, and the toggle changed from 39.1 to 51.7 px. Phase A added an unrelated receipt-button busy style and a transient status label. A.1 puts confirmed status, timestamp and pending or paused explanation in the same compact status lane, reserves 64 px for both toggle labels, and keeps the receipt action in its original footprint with a quiet temporary disable. The existing command and subsequent authoritative read remain the confirmation path. The ordinary 376 px synthetic popup held its height at 398.7 px and the receipt button at y = 336.7 px throughout both actions. Genuine private-content changes such as withdrawing a Gentle site notice or cancelling a reminder still take effect immediately. |
| Receipt Day/Week flash | Reproduced in 0.6.1 and Phase A. `changePeriod` clears the report before its asynchronous read, conditionally unmounting the heading, period controls and paper. This is the known Phase B report-shell dependency. A delayed read still reproduces the flash in A.1. The explicit G5 gate above requires a stable report shell, pending/error presentation and safe current selection before B can close. |
| Focus clock discontinuity | The timer uses saved anchor, elapsed time and deadline against wall time. A synthetic 3.1 s gap in display callbacks reproduced 24:58 → 24:55 on return in both earlier builds, with unchanged authoritative session values. The previous effect depended on fresh report object identity and an inline refresh callback, restarting the display interval three times across the return/read. A.1 keeps one existing one-second display interval for the running phase, uses a stable refresh callback, and reconciles the display immediately on focus or visibility return with Date.now(). The same trace had zero interval restarts and an accurate 24:55 on return. The read-current-time action also uses the current wall clock. Missed visible ticks can still be reconciled as a genuine multi-second change. |
| Website controls and spacing | Phase A accidentally removed the site-add flex rules and rule-row details with the old hover declaration. Restored aligned input/CTA rows and distinct grouped hostname, summary and Edit treatment across Website controls, Exclusions, consent and Focus site selection. Stack when the form's actual container is narrow, with an 8 px gap. Tested horizontal rows at 1180, 760 and 420 px and stacked rows at 360 and 320 px. Constrained dialog margins to the intended confirmation group, separated heading and details, restored 36 px selectable radio rows and a responsive stable consequence-text slot for budget modes, spaced consent paragraphs and Focus fieldset legends, and kept successful Settings feedback in its title row. Compared onboarding, reporting, private receipt, share proof, Focus, all Settings categories and site controls with the original build. |
| Radio hover and layout stability | Removed radio-associated hover tint, animated decoration and custom press tint, preserving native choices, lime selection, keyboard focus and disabled state. Removed selected font-weight shifts in Settings and format tiles and width-changing forced-colors borders. Scoped existing pending borders to avoid adding thickness to borderless controls. The Settings title stayed at the same coordinates when the save result appeared. |

**Evidence:** original horizontal form, Phase A regression, A.1 restored form, restored configured row, 360 px, site dialog, radio keyboard focus, popup pending before and after, paused, resuming, Dark paused. [Focused verification](tracker/VERIFICATION.md#ux-phase-a1-refinement--20-december-2026).

Re-review only the affected controls and Focus clock on the actual toolbar and full-page screen. The preserved baseline and original Phase A candidate remain available. At that A.1 closeout, approval and Phase B's report-shell work were pending. The subsequent B+C authorization and closeout below supersede that implementation status.


## Phase B+C closeout · 20 December 2026

The owner authorized B+C as one implementation batch. The candidate is `tracker/.output/ux-phase-bc/chrome-mv3/`, also mirrored to the established `tracker/.output/ux-phase-a/chrome-mv3/` path for Reload in place. The initial A, A.1 and 0.6.1 validation artifacts remain preserved.

**B · Everyday reporting.** Overview and Receipt keep their headings and period controls mounted during date and Day/Week reads, including failed reads. The requested label updates immediately; old figures and report actions are withdrawn, a reserved status lane explains loading or recovery, and the existing request token rejects superseded responses. The subsequent flash refinement keeps the actual report surface mounted at its measured height and reserves the week-range line in both modes instead of swapping in a generic loading box. Routine refreshes of the same date preserve an unfinished reflection; privacy invalidations withdraw the old report immediately. Daily and weekly chart inspection share a fixed readout; deliberate Week-to-Day inspection focuses the daily heading and retains a weekday marker on returning to Week. Exact time tables and site details remain available. The popup reading guide uses a fixed lane, matching row/strip emphasis, retained keyboard focus and Escape dismissal. When daily and Focus reminders coincide, the daily receipt keeps the primary action and Focus actions use an outline with explicit “View Focus receipt” wording.

**C · Calendar.** Both surfaces use the same local six-row month grid. The owner subsequently removed the separate Type date alternative. Arrow, Home/End and Page Up/Down exploration is local; only a committed valid date enters the existing report path. Calendar selection enforces reporting-zone civil dates, retention, future-date limits and Monday conversion. The calendar includes month navigation, meaningful date names, roving keyboard focus, selected week tint, Today underline, an exploration footer, close, Escape and outside dismissal. No unavailable duration is inferred and retained empty days remain selectable.

Changed implementation files: `ui.tsx`, `personal-ui.tsx`, `personal.css`, new `period-picker.tsx`; focused tests in `tracker/tests/ux-reporting.test.tsx` and packaged checks in `tracker/scripts/ux-phase-bc-check.py`. See the [dated verification record](tracker/VERIFICATION.md#ux-phases-bc--20-december-2026) for actual checks and limitations. The background worker, manifest, timer/accounting sources and popup lifecycle remain unchanged. D–K are not implemented by this authorization.


## Phase D+H closeout · 20 December 2026

**Status: implemented for private review; owner approval pending.** The owner explicitly requested “implement D+H”. The candidate is `tracker/.output/ux-phase-dh/chrome-mv3/`, mirrored into the established `tracker/.output/ux-phase-a/chrome-mv3/` Reload folder. B+C, A.1, original A and immutable 0.6.1 validation artifacts remain preserved. E–G and I–K remain separately gated.

**D · Private controls.** Updated `personal-ui.tsx`, `interaction.tsx`, `focus-ui.tsx`, `site-controls.tsx`, `valuation-ui.tsx`, `reminder-settings.tsx`, `diagnostics-ui.tsx`, `intervention.tsx`, `ui.tsx` and `personal.css`. Private writing uses the saved baseline and reserved feedback, deliberate editor focus and matching focus return. Composition does not submit; date/slip changes fence late saves. Failed writes retain drafts, site-note/rule partial commits are explicit and a retry does not write the successful note again. Valuation closes only after the saved result agrees. Reminder drafts and saved schedules are distinct; diagnostic refresh/export/clear/disable feedback and the export warning remain local. Site-note removal semantics and Focus tab-closing consequences are visible. Existing settings categories, native dialogs, paused restrictions, exclusions, deletion and recovery paths are retained. Routine site-control refreshes preserve drafts.

**H · Back at the Surface.** Added `focus-completion.ts` as presentation-only witness logic. A recent running timed session, matching slip and matching Focus completion are all required, with the document visible and focused. A one-shot decorative SVG/CSS waterline and three bubbles settle into divider dashes beside the stationary original Diver. Confirmed facts/actions render immediately. An observed manual open finish gets a 150 ms divider acknowledgement. Initial, compact-popup, early, delayed, break and cancelled outcomes remain still. Input, blur, visibility loss, reduced motion and forced colours settle without replay. The existing clock tick, worker reads, chime claiming, acknowledgement, popup attempts and deadlines are unchanged.

**Evidence.** Acceptance examples were recorded before implementation. Strict typecheck and 48 focused tests in six files passed. The packaged offline disposable Brave check passed with fictional records and synthetic Focus presentation reports; it covers G7 writing/failure cases, the affected G9 recovery cases, paused setup, G12 witness/still/input/replay behavior, themes and 320–1180 px containment. B+C reproduced the missing partial-commit message. The repeated-report sequence remains `read`, `focusViewed`; no animation command was added. Isolated production build passed with existing bundle-size and Lucide warnings. Manifest/background bytes and all preserved artifacts were audited. See [review guide and captures](tracker/review/ux-phase-dh/REVIEW.md) and [dated verification](tracker/VERIFICATION.md#ux-phases-dh--20-december-2026).

**Still open.** Owner visual approval, a real foreground end-to-end timer/chime/popup run, manual screen-reader and 200% zoom checks, and Chrome release validation. G10’s broader intervention engine checks retain prior evidence; this bundle changes presentation only. No tracking experiment, new permission, ordinary-profile installation or release.


### D+H reflection editor refinement · 20 December 2026

The owner reported a cluttered reflection input. Reproduced the generic focused rectangle: the shared input focus rule overrode the intended paper treatment. The paper-specific textarea now takes precedence in every state, with subtle writing rules, a strong bottom focus line, readable placeholder contrast and an automatic-height writing area where supported. The daily prompt is shortened, optional status moves beside its associated label, and the action row pairs a quiet Cancel with a compact ink Save button. The same field treatment keeps private dated Focus and latest-slip writing consistent; save, cancel, limits, composition and failure behavior are unchanged. Forced colours retain an explicit outline. Updated D+H and its Reload mirror only. See [focused evidence](tracker/VERIFICATION.md#reflection-editor-refinement--20-december-2026) and receipt context.


### D+H radio accent refinement · 20 December 2026

At the owner’s request, native radios now use the same `--action` lime as the primary CTA. Native selection, keyboard navigation, disabled states and visible focus are retained, with platform Highlight in forced colours. Shared segmented faces are unchanged. Focused packaged Brave checks and strict typecheck/build passed; D+H and its Reload mirror were updated with all prior comparisons and validation artifacts preserved. See [evidence](tracker/VERIFICATION.md#radio-cta-accent--20-december-2026).


## Phase E+F+G closeout · 20 December 2026

The owner authorized E+F+G together. The current private candidate is `tracker/.output/ux-phase-efg/chrome-mv3/`, mirrored to `tracker/.output/ux-phase-a/chrome-mv3/` for Reload. D+H and earlier comparisons remain preserved.

- **E · The proof.** `share.tsx`, `ui.tsx` and `signatures.css` reserve the destination shape and keep marks outside the public pixels. Style and size align on a valid render. Changing disclosure clears the prior URL, text and delivery handle even when the new print also has zero names. Square explains its four-name limit before selection. Expiry and render failures leave an empty mat with manual recovery.
- **F · The Last Tooth.** `entrypoints/options/main.tsx`, `ui.tsx`, `signatures.ts` and `signatures.css` isolate the moving stock. The owner selected the 520 ms full paper release over the 280 ms quiet cut. The short diagonal cut shows the tear, while the travelling edge makes the weight visible on a long slip whose bottom never enters the window. The 520 ms release leaves the first line readable. A fresh focused `#receipt` navigation qualifies. Reload, reminder and legacy routes, repeats, period reads and recovered sheets stay quiet.
- **G · Two Inks.** The same options presentation code and `personal-ui.tsx` pair eight individually traced details with the existing earned result. Deliberate Overview entry and the manually opened third Wrapped scene each have one opportunity per document. The private sheet gives its entrance to the edge. Late, offscreen and passive results stay still. Reduced motion and forced colours use the complete resting edition.

See the [review guide](tracker/review/ux-phase-efg/REVIEW.md) and [dated verification](tracker/VERIFICATION.md#ux-phases-efg--20-december-2026) for evidence and remaining manual checks. The renderer, original PNGs, projections, delivery adapter, accounting, storage and worker are unchanged. I–K remain separately gated.

## Phase I closeout · 20 December 2026

The owner authorized Phase I (Onboarding). The private review candidate is `tracker/.output/ux-phase-i/chrome-mv3/`, mirrored to `tracker/.output/ux-phase-a/chrome-mv3/` for Reload. E+F+G, D+H, and earlier comparisons remain preserved.

- **First-install & consent (`ui.tsx`, `personal.css`, `welcome-sample.tsx`).** Rebuilt `Welcome` as a concise split composition that fits inside a 1280×800 laptop viewport without vertical scrolling (`scrollHeight <= 800`), pairing `"Your internet, itemized."`, a single-sentence value prop, a calm three-line plain-English privacy assurance, an illustrative itemized sample receipt (`WelcomeReceiptPreview`), `Start tracking`, `Try the sample`, and unobtrusive `How it works`, `Privacy & defaults`, and `Maybe later` controls. Full consent disclosures (including the `"Read your browsing history"` permission note) and adjustable defaults (`EstimateSettings`, `RetentionSelect`, unchecked 400-day `Keep my year in numbers`, and `ExclusionInput`) expand cleanly without blocking or altering choices.
- **Pre-consent sample (`welcome-sample.tsx`).** *Keep One Line Private* (`Try the sample`) runs a strictly fictional 3-step rehearsal (`Open` → `Discover` → `Hide`) inline without covering consent controls or issuing worker/favicon/storage calls. Step 3 toggles `Include example.com` / `Hide name` while keeping `20m` intact; `Escape` / `Skip sample` / `Finish sample` returns focus to the sample trigger without auto-focusing `Start tracking`.
- **Empty state, pinning hint & guided tour (`guided-tour.tsx`, `personal-ui.tsx`, `ui.tsx`, `interaction.css`).** Confirmed `Start tracking` transitions immediately into `Overview` with a non-fabricated `"Your first receipt is waiting for its first line."` card placed beneath the `0 min` total, a dismissible `PinningHint`, and an optional `TourInvite` (`Take a quick tour` / `Skip tour`). Failed starts never offer the tour. The 5-stop `GuidedTour` (`Overview`, `Website budgets`, `Focus`, `Receipt`, `Settings`) highlights the matching header destination, supports safe interactive previews and `Back`/`Next`/`Skip tour`/`Finish`/`Escape`, persists no seen flag, and replays from `Settings → Appearance & voice` even while paused.

See [REVIEW.md](tracker/review/ux-phase-i/REVIEW.md) and [VERIFICATION.md](tracker/VERIFICATION.md#ux-phase-i-onboarding--20-december-2026) for captures and open manual checks.

## Phase J closeout · 20 December 2026

The owner approved Phase I and authorized Phase J (Weekly Wrapped). The private review candidate is `tracker/.output/ux-phase-j/chrome-mv3/`, mirrored to `tracker/.output/ux-phase-a/chrome-mv3/` for Reload. Phase I, E+F+G, D+H, and earlier comparisons remain preserved.

- **One Line Through the Week (`weekly-scenes.tsx`, `personal.css`).** Built the four manually navigated editorial posters (`01 / 04 · Your week online`, `02 / 04 · Your regulars`, `03 / 04 · The character` / `A week in numbers`, `04 / 04 · Keep the week`) with a single mounted scene at a time, zero per-frame React updates, and zero added worker commands.
- **Animated statistics & truthful storytelling (`weekly-scenes.tsx`).** Scene 1 sets split hours/minutes (`18h` / `41m`) or single-unit durations onto the continuous rule while preserving one semantic final total at full contrast across every frame, paired with a staggered Mon-Sun rhythm strip (retaining dashed gaps on missing days) and peak-day summary from accepted `period.buckets`. Scene 2 leads with an oversized `01`, proportional share bars, full `<bdi>` hostname wrapping, and verbatim `weeklyShift` prose (or equal editorial weight on the leading site when absent).
- **Character thread contacts & Two Inks (`weekly-scenes.tsx`, `personal.css`, `signatures.ts`).** Scene 3 splits each earned title cleanly while preserving one unbroken heading string, adds bespoke local SVG thread contact geometry for all eight characters, coordinates the one-shot Two Inks accent on deliberate entry, and keeps private evidence and `Share personality` clearly outside the poster composition. Sparse weeks without an earned character render the `"A week in numbers."` factual ledger with zero missing-prize silhouette.
- **Mini-receipt tear & route integration (`personal-ui.tsx`, `share.tsx`, `ui.tsx`).** Scene 4 draws back warm paper side curtains to reveal the neutral desk stock while the rule contracts to `320px` and a perforated tooth edge releases the mini receipt. Clicking `View receipt` skips the second long Last Tooth entrance; `Make a shareable receipt` and `Share personality` return cleanly to the same week and scene via `← Weekly Wrapped`; `Escape` / `X` returns to `Overview` with the selected week retained; pending week reads hold a steady frame without flashing the ineligible notice.

See [REVIEW.md](tracker/review/ux-phase-j/REVIEW.md) and [VERIFICATION.md](tracker/VERIFICATION.md#ux-phase-j-weekly-wrapped--20-december-2026) for captures and carried-forward Phase K accessibility and Chrome checks.
