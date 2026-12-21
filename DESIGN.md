# InternetReceipt · Interaction and visual system

**Approved direction · Your internet, itemized.** A premium consumer keepsake with a quick daily answer. Give the wordmark, one confident number, original stamp and wry line room to breathe. The private object can feel personal. The shareable character should still feel desirable stripped of every number.

[Product behavior](SPEC.md) owns facts and eligibility. [Privacy](PRIVACY.md) owns consent. [Architecture](ARCHITECTURE.md) owns data boundaries. Phase 1 uses visibly fictional data throughout. The static concepts are visual references. The runnable [Phase 1B prototype](prototype/README.md) implements these surfaces for owner review with local fonts, interactions and PNG previews. The authorized [Phase 4 tracker](tracker/README.md) reuses the prototype’s local Geist faces, mark, day/week layout, private paper receipt, four-scene recap and eight original stamps with real private aggregates. The sharing editor reuses the prototype’s disclosure choices, original artwork and three print templates across all three sizes, with preview-first local delivery. Original Portrait Numbers only is the initial receipt. Broader Brave, Chrome and accessibility validation remain gates.

The [expansion surfaces](#expansion-surfaces) cover Priority 1 in the private tracker and the future Priority 2 proposal. Earlier sections retain the baseline navigation, two existing print modes and design references.

## Phase 1 visual review

These six static studies use fictional activity. Open the PNGs in order or review individual decisions here. They show composition, illustration and tone. The specifications below govern the eventual responsive UI, type sizes, ratios and data controls. The character catalogue is a design sheet, never a proposed extra screen.

| Study | What to review |
| --- | --- |
| 01 · Welcome and toolbar mark | Does the magpie print feel worth keeping even without numbers? |
| 02 · Popup and private receipt | Can someone read the estimate and largest site at a glance? |
| 03 · Sharing after approval | Is it obvious which names will print and where hidden time went? The initial state has zero names. |
| 04 · Three print directions | Does the identity survive paper, dark and terminal treatments? |
| 05 · Eight personality studies | Which silhouettes and gestures communicate without supporting stats? |
| 06 · Weekly Wrapped | Do the four scenes earn their place? |

[Image generation prompts](design/phase-1/prompts.txt) document the studies. The standalone receipt and storyboard panels omit some navigation and disclosure controls for composition. Preserve the requirements below for actual use. Do not ship these bitmaps as the interface.

## Visual identity

One warm sheet, precise dark type, a narrow perforation and a lime **View receipt** key. Set InternetReceipt tightly as a single mixed-case wordmark. The toolbar mark is a lime slip with a bold ink contour, two unequal printed strokes and a distinctive three-tooth cut edge. Test at 16, 32, 48 and 128 px against light and dark Chrome. No tiny lettering. Carry the edge through receipts and character art. No fake serials, QR codes, barcodes, gradients or paper photographs.

### Character direction

Commission eight original editorial stamps with rhythmic black outlines, broad ink shapes, expressive eyes, sparse stipple and one accent offset like a two-ink print. Keep clear silhouettes at 48 px and enough craft for full-height sharing. Prefer a clever gesture over a decorative badge. Verify monochrome and reversed versions, avoid borrowed characters. Use the fixed names and motifs in [the personality catalogue](SPEC.md#local-voice-and-the-eight-personalities).

The lead character is **The Tab Collector**, a jaunty magpie gripping a fan of browser tabs. Its fixed caption reads “Just one more for the collection.” The Night Owl peers over a glowing lid. The Rabbit Holer dives ears-first into an open window. The Regular is a windowsill pigeon, The Deep Diver a helmeted explorer, The Explorer a walking compass, The Channel Surfer rides a paper curl and The Minimalist is a tortoise with one tab. Each gets one public-safe fixed caption, short alt text and separate private evidence. Never bake a statistic or site reference into art or captions. Award the character from the recorded aggregate thresholds, including partial coverage. If a character has not emerged, describe the simple browsing thresholds or say “Your browsing style is still taking shape.” Keep technical observation-window messages in comparison explanations.

The personality-only print places the stamp at the center with title, fixed caption and small wordmark. Repeat the visual language of the receipt without empty statistic rows. This should feel complete at 360 px wide.

### Tokens

All values are proposed sRGB hex. Use roles, including in charts. System is the initial theme. Follow prefers-color-scheme live until explicitly overridden. Apply the selection to all extension documents without changing receipt style. Resolve loading against system background and never flash stored personal text.

| Role | Light | Dark | Use |
| --- | --- | --- | --- |
| canvas | #F7F5ED | #171717 | Page, popup |
| surface | #FFFFFF | #232321 | Dialog, editor controls |
| ink | #171717 | #F7F5ED | Data, titles, icons |
| secondary | #625F57 | #B9B7AE | Captions, inactive navigation |
| control edge | #817E74 | #898880 | Required borders and chart outlines |
| hairline | #DAD7CC | #42423C | Decorative rules only |
| action / on-action | #DDF568 / #171717 | #DDF568 / #171717 | Primary action, outlined in ink on light |
| warning ink | #913D2B | #FF9C85 | Errors, deletion, paused status with label |
| accent | #E97860 | #E97860 | Nonessential fill with dark ink and outline |
| active ink | #325739 | #DDF568 | Tracking label and icon |
| focus | #204CB3 | #93B5FF | Offset ring on canvas or surface |

Reference contrast on canvas is 16.42:1 for ink, 5.84:1 light and 8.92:1 dark for secondary, 3.72:1 light and 5.03:1 dark for control edges. Ink on lime is 14.80:1. The original #92918B belongs only in decoration. Validate hover, disabled, selected, forced-colors and adjacent fills separately. No color-only meaning.

- **Type.** Bundle Geist Sans 400/500/600 and Geist Mono 400/500/600 locally, with system fallbacks for UI and tabular lining figures. Sans for instructions and navigation, Mono for quantities, times, labels and all receipt copy. Popup number 44/48 px 600, page number 64/68, page heading 28/34 600, section 18/24 600, body 15/22, controls 14/20 500, captions 13/18, small overlines 12/16 500 with 0.06 em tracking. Use rem equivalents. Enabled controls use the pointer cursor. Short pages fill the viewport without artificial scrolling; taller content scrolls naturally. No uppercase paragraphs. Keep units near numbers and use accessible spoken equivalents.
- **Space.** Base 4 px. Use 4, 8, 12, 16, 20, 24, 32, 48 and 64. Popup inset 20, page gutters 24–64, text measure ≤65 characters. Borders 1 px, rules 1 px dashed with 4 px gaps. Corners 6 px controls and 10 px dialogs. Flat page, no stacks of cards. One subtle shadow under a floating dialog or paper preview only.
- **Motion.** Phase A uses the approved [interaction vocabulary](UX-POLISH.md#motion-vocabulary) in shared CSS. Inset press 75 ms, acknowledgement 120 ms, local navigation rule 160 ms, dialog settling 150 ms across 3 px. Directional icons travel at most 2 px. Actual selection, facts, pending and error states take effect immediately. Reduced motion removes transitions and directional travel. Receipt and story signatures retain their separately approved phase gates.

## Interaction patterns

| Component | Requirements |
| --- | --- |
| Button | One primary per region, 44 px high, ink on lime. Hover strengthens border, press insets 1 px. Secondary outlined, tertiary underlined text. Destructive outlined warning ink then explicit confirmation. Icon-only 40 px hit area with accessible name. Pending retains the label and width, shows a still inset rule, exposes aria-busy on disabled controls, and prevents resubmission. Announce existing in-flight work independently of the disabled control. |
| Navigation | Wordmark, Overview, Receipt, Settings. Native navigation buttons with aria-current and a local ink underline. Settings uses a short vertical mark. Preserve period in local UI state. Day/week is a labeled radio group. Arrows have full date names. Disable future, expired and unavailable actions with a reason nearby. |
| Inputs | Native labeled checkbox, radio, select and text field with 44 px minimum height where appropriate. Select controls use a consistent 6 px radius, 14 px text and chevron insets, 18 px centered chevron, and a dedicated 42 px end padding. Preserve native menu and keyboard behavior. On focus, strengthen the select edge with a single 2 px inset ink outline, with the system highlight color in forced-colors mode. Exclusion accepts a hostname, no autocomplete or spellcheck. Show grouped result before Add. Errors below input linked by description. Never echo an invalid URL. |
| Sections | Header plus rule and space. Reserve a bordered surface for the receipt and temporary overlays. Key/value rows align on the last digit, labels wrap first. |
| Status | Icon and text together. “Tracking on” means enabled. On full private pages, show an additional concise reason when the latest observation is idle, locked, excluded, missing verified focus, inconclusive, or waiting for an eligible website. Keep the toolbar popup limited to enabled, Off, Paused, Updating and Tracking interrupted, with actionable error feedback. Show “Updated 14:37” on open reports. |
| Dialog | Native modal with heading, consequences, cancel and specific destructive action. Initial focus on Cancel. Escape dismisses and returns focus to the trigger. When the trigger is disabled or removed, focus an adjacent usable control. Native modality keeps the background inert. Do not hide confirmation inside a transient popup. |
| Help | Essential definitions visible inline. Optional tooltip on focus and hover, Escape dismisses, no interactive children. Use a disclosure button for longer explanations. |
| Feedback | Reserved-height quiet loading text, no placeholder figures. Announce user actions once via polite live region. Urgent failures use alert with Retry and recovery. Never announce ticking totals. |
| Focus | 3 px offset outline with 2 px contrasting gap, including charts and radio groups. Select controls use their own inset ink outline. Clipped segmented and navigation groups use visible inset rings. Match visual and DOM order. Native arrow keys for radios, Enter/Space for actions. No keyboard traps. |

The Phase A/A.1 foundation is shared by both extension documents through [interaction.css](tracker/src/interaction.css) and [interaction.tsx](tracker/src/interaction.tsx). Reuse the Button pending prop for boxed actions, native disabled states for form controls, PendingStatus for an existing asynchronous action, and useModalDialog for native dialogs. Apply hover and pressed effects only when activation is available. Radio choices use their native or segmented selection and visible focus without decorative hover or press effects. Native radio accents use the primary CTA token (`--action`); forced colours use the platform Highlight colour. Checkbox faces use the CTA lime (`--action`) with a dark tick, native input semantics and no hover/press decoration on the input or label. Preserve keyboard focus and disabled state; forced colours use the platform checkbox. Use the same font weight and border width across selected states. Keep control geometry fixed and avoid persistent motion state. See the [A.1 refinement](UX-POLISH.md#phase-a1-refinement--20-december-2026) for evidence and review boundaries. Website-entry and exclusion forms use an 8 px gap and align the field and CTA horizontally when the panel permits. Settings results share the title row, and dialog spacing belongs to intentional sibling groups. Reserve the wrapped budget-mode consequence text slot so changing the radio leaves surrounding controls stationary.

## Surfaces and hierarchy

The toolbar contributor rows carry slim markers matching their proportional strip segments. Hovering either surface highlights the corresponding row and segment, with a reserved readout lane showing the grouped site, estimated duration and share. Keyboard selection persists when the pointer leaves; Escape clears the guide. The same information is available through focusable segments; the colors and hatched remainder match the receipt palette.

Overview and Receipt keep the period frame and actual report surface mounted while reports load or fail. Reserve the week-range line in both modes and hold the measured surface height during loading; do not replace the paper or overview with a generic box. Only the requested label and safe geometry remain until a matching response arrives; old figures and report actions disappear immediately. Both screens share the keyboard-accessible custom six-row calendar. The owner removed the separate Type date option after B+C review. Calendar exploration makes no report requests. Calendar selection uses reporting-zone civil dates, retention limits, future-date limits and Monday week conversion. See [B+C](UX-POLISH.md#phase-bc-closeout--20-december-2026).

The authorized [D+H candidate](UX-POLISH.md#phase-dh-closeout--20-december-2026) gives private writing a shared text baseline and reserved status line. Reflection and accomplishment fields use subtle paper rules and a clear underline focus state, with the platform focus outline restored in forced colours. Keep prompts short, counters aligned and Save as a compact ink button; avoid the generic input focus rectangle over the receipt. Deliberate editing focuses the field; save/cancel returns to the matching entry, failed writes preserve drafts, composition does not trigger save shortcuts and dated responses cannot update another date. Site-note/rule partial commits are explicit, valuation closes only on confirmed success, and reminder drafts remain distinct from saved schedules. Native dialogs keep Cancel focused; Focus interruption explains the still-matching blocked-tab consequence beside Return to focus. Routine site-control refreshes preserve the draft; exclusion, consent-off and failed report recovery keep their existing authoritative withdrawal paths.

Focus keeps its existing display tick and all deadline, chime, popup and acknowledgement logic. Back at the Surface uses a local decorative waterline and three bubbles settling into divider dashes around the stationary original Diver. Only the mounted, continuously visible/focused Focus document may animate a recent matching confirmed timed finish once. An observed open finish receives a 150 ms divider acknowledgement. Initial, early, delayed, break and compact-popup results remain still. Input, blur, hiding, reduced motion and forced colours settle immediately; none adds a worker request or takes focus into the optional accomplishment field.


[E+F+G](UX-POLISH.md#phase-efg-closeout--20-december-2026) adds one release on deliberate entry to a regular private receipt. Hold the last teeth at the right while the left peels, then settle the margins. The warm sheet, values, labels and actions stay in place. An earned character on a deliberate Overview return or manual Wrapped character scene can receive one small, aligned lime impression. The reader always ends on the supplied PNG. Keep hidden, offscreen and passive updates still. Reduced motion and forced colours start at rest.

### Welcome

Use a calm split composition on wide screens. Set “Your internet, itemized.” beside a tilted fictional sample and a large character illustration. Stack at compact widths with copy first. Keep the [short disclosure](PRIVACY.md) adjacent to consent. Show time settings, private site humor, reporting zone, 90-day detail choice, exclusions and unchecked **Keep my year in numbers** with 400-day explanation. Offer **Start tracking** and **Maybe later** without a preselected answer. On success explain the first real line and offer a pin guide and Pause. In the visual prototype use **Try the sample**, **Maybe later** and an unmistakable “Fictional demo · No tracking” label. Never simulate obtaining Chrome permission.

### Popup

Reference 376 × approximately 510 CSS px. Target ≤560 px at default scale with the longest allowed observation. Flexible height and scrolling for enlarged text or constrained space. Keep pause and receipt reachable without pointer precision. Use the Chrome popup as the canvas, no outer frame.

Opening the popup with tracking enabled and an unconfirmed focus check shows “Tracking on”, the recorded totals and the update time. The same compact status applies to ordinary idle, lock, exclusion and other temporary observation states. Paused tracking shows “Paused” with Resume. The popup status and timestamp share a stable two-line region with “Recorded before pause”, “Pausing…” or “Resuming…” as applicable. Keep the same toggle width and receipt position through command and read confirmation. An interrupted report shows “Tracking interrupted” and actionable recovery feedback.

~~~text
  InternetReceipt              Overview    ⚙

  Fictional demo · No tracking
  ...........................................
  TODAY · ESTIMATED BROWSING TIME
  3h 58m
  12 min more than yesterday through 16:30

  ▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰
  Y   youtube.com                    1h 24m
  G   github.com                        52m
  R   reddit.com                        38m
      Other sites                    1h 04m
  ...........................................
  47 tabs opened                   6 sites

  The Tab Collector
  Your tab bar has switched to fine print.

  [              View receipt             ↗ ]
~~~

Use Lucide icons in native controls. The strip is one 10 px band proportioned by unrounded time. Use solid ink, outlined lime, diagonal terracotta and hatched remainder with matching row keys. Provide text rows for every segment, no hover requirement. No pie, rank trophy or good/bad arrows. Keep row order descending by time then ASCII key. Long keys use middle ellipsis here with an accessible full name on demand. If voice is off collapse the gap. Settings and Overview open the relevant local route. The receipt opens in a full tab. Use a small original character beside the single line. The real build replaces the demo header with status and Pause/Resume. The wordmark opens Overview, the gear opens Settings, and View receipt is the sole primary action. Weekly Wrapped remains accessible in Overview. Display a named Gentle budget notice only on its currently verified website. No additional card stack or footer links. The native toolbar badge, enabled by default after tracking consent with an off switch, uses the original lime background and ink text for the verified current website’s estimated cumulative time today. Use floored whole seconds and minutes, then tenths of an hour such as `1.1h` up to `9.9h`. Whole hours fit at ten hours and above. Omit a zero fractional part. Keep the wordmark and original icon. The action tooltip describes the estimate without a website name. The switch lives in Appearance & voice (Toolbar). The badge holds steady without jittering or blanking during our own native toolbar popover’s focus transition while crediting no unverified browsing time, and resumes live updates cleanly once the website is verified again after dismissal.

**State copy.** Before activation offer “Set up InternetReceipt”. With tracking enabled and no credits yet, show “Your first line will appear after you browse a website.” While paused, keep saved figures labeled “Recorded before pause” and show Resume. Explain the tab count with “Includes background and blank tabs. Restores can count.” When coverage is uncertain, replace the delta with “Some time is missing” and an explanation link. On unreadable storage, hide the figures and offer Retry and recovery settings. Never imply that a failed stop succeeded.

### Overview and history

Max width 1080 px. At ≥900 px use an eight-column reading area for total, distribution and sites, plus four columns for the single observation, character and receipt action. The date navigator above both controls the entire view. Daily and weekly chart columns share a fixed readout for the hour/date and recorded estimate on hover, focus and click. A deliberate weekly drill-down focuses the daily heading; returning to Week restores the weekday marker. At smaller widths place the receipt action after the total, then plot, insights and sites in reading order. At ≤480 px wrap navigation and use two-line site rows. Avoid persistent sidebars.

- **Day** uses 24 bars on a zero baseline with a labeled scale, and ticks at 00, 06, 12 and 18. **Week** uses seven labeled columns. Distinguish unavailable from empty and future with dashes and text. Mark repeated or skipped DST hours. Show the exact same data in an expandable table. Weekday buttons open that date with keyboard focus moved to its heading.
- **Sites** uses site, time, share and visits. Show five then Show all. Wrap long names safely in isolated left-to-right text. Offer future exclusion with a grouping notice. Use verified Chrome-local cached favicons in the popup and overview after [verification](PRIVACY.md#favicon-release-gate), with colored monograms for unavailable icons. Never include icons in the public print.
- **History** shows retained dates, coverage and cutoff. Distinguish “Totals only” from missing data. Expired detail cannot be reprinted. Shortened comparisons show the exact matched window.
- **Settings** uses a desktop two-column layout, with a left category navigation and one right panel at a time. Categories are Tracking, Website controls, Appearance & voice, Receipts & reminders, and Data & privacy. At narrow widths the category buttons reflow above the panel. Preserve category selection when changes save. Offer 1/3/5/10-minute idle choices, default 3, foreground sound on, an explanation of audio-only time and limitations, site humor on with a separate tone selector, theme, exclusions, detail retention, separate optional archive and deletion. Include Receipt reminder with a native time input defaulting to 22:00 in the fixed reporting zone, an explicit enable/disable action, Save time, and clear enabled, paused or unavailable feedback. The daily toolbar reminder needs no system notification permission. Add a small coral dot (#E97860) with an ink outline to the upper-right of the existing receipt mark. The duration badge retains its independent tab-specific display. The native popup can open once during verified active browsing and shows a compact invitation with the same coral dot, “Your daily receipt is ready.”, View receipt and Show today’s summary. Keep private figures and names behind deliberate actions. Dismissing the popup leaves the icon dot until the receipt is viewed. Include pinning and fallback behavior in Settings. Show which dates each action removes. Confirmation for reset and shortening retention stays in a durable full page.

### Full private receipt

Open a single centered slip with **Private** clearly outside the cut edge. Put **Make a shareable receipt** and **Share personality** beside the sheet on wide screens and below the heading on compact screens. Every recorded site appears in descending order, no private row cap. Allow the slip to scroll naturally. Include one dry observation, a featured character, its evidence and the reporting period. No immediate save of this surface. A short footer such as “Thanks for browsing.” may rotate locally.

### Share editor

Controls at left (320 px), actual bitmap centered on quiet ground at right, max width 1040 px. At narrow widths place preview first, then choices and save. Offer zoom and an accessible equivalent with exactly the printable content. Show “Preview only” and cutoff outside the art.

Four registration marks belong to the surrounding mat. Settle them inward on a valid style or size change. Cut immediately on disclosure changes and omit the marks on small screens. Retire the old image, URL, equivalent and delivery eligibility together. Keep a reason and manual recovery beside an empty proof on failure.

1. **Receipt** opens on Numbers only. **Personality only** switches to a strict title, artwork, fixed caption and wordmark preview. Remove date, evidence, metrics and site controls. Clear selections on mode change. Show the title’s potential to suggest a habit.
2. **Highlights** proposes up to three leading recorded website names by browsing time, skipping excluded sites. Require “Include these 3 sites” or equivalent before revealing any. **Choose websites** uses individual checkboxes and Hide all. Never silently preapprove a name. Keep private controls outside the print. No general Select all.
3. Offer Original / Midnight / Terminal and Story / Portrait / Square. Provide receipt toggles for eligible observations and character. Global Off takes priority over observation toggles. A site joke needs separate approval for the exact visible line. Clear it when its site is removed. Block a format switch that would silently discard selections. Changing period, leaving or invalidating the editor clears all reveals.
4. Announce visible name count, pooled hidden activity and any incomplete coverage in the private editor near the delivery controls. Show “Save PNG with 3 websites” and “Share image with 3 websites” when applicable. Require a current successful render. Clear stale pixels immediately. Provide retry on font or encoding failure. Success reads “Download requested”. No automatic publication. Every fictional preview and sample file must carry a deliberate demo label outside personal fields.
5. Make social sharing feel like the final step of creating a print. Present the format choices visually with aspect-ratio miniatures and concise labels for Story/status, Portrait/feed and Square/posts or messages. Keep the reviewed image central and the visible-name count next to the delivery actions. Show Share image prominently only when native PNG file sharing is available and verified. Keep Save PNG available in all cases; when native sharing is unavailable, make Save PNG primary and explain how the saved image can be uploaded to a chosen social app. The operating-system chooser supplies available destinations, so the extension does not present fake platform-specific posting buttons. Cancellation keeps the editor and its valid preview open. Use “Share chooser opened” or “Image handed to share target” where supported by the observed result; never claim that a social post was published. Test both wide and narrow editor layouts, phone-size print legibility and actual target crops with fictional prints only.

### Weekly Wrapped

Four scenes in order with numbered progress, Back, Next, exit and keyboard navigation. Let each scene have one idea and a large focal point. Open with the week total and fair change, follow with regulars and a supported shift, give the Original illustration center stage on warm paper with lime accents and private evidence in both interface themes, then show the private weekly receipt and both share actions. Use a factual fallback for sparse evidence. No automatic progression. Retain the selected week when exiting. Replace motion with immediate cuts for reduced motion.

## Print specification

| | Original | Midnight | Terminal |
| --- | --- | --- | --- |
| Stock / type | #F7F5ED / #171717 | #171717 / #F7F5ED | #0E1B14 / #AEF6B8 |
| Accent | Thin ink stamp with lime fill | Lime total rule | #82BD93 separators |
| Details | Cut edge, dashed leaders | Reverse type, paired fine rules | Square edge, ASCII dividers, bracketed labels |

Original Portrait is the initial receipt. Offer Story prominently for mobile sharing. Keep text legible across all styles with no simulated damage, flicker or scanlines. Check Story, Portrait and Square in every template.

**Master canvas** is opaque sRGB 1080 × 1350 (4:5) or 1080 × 1080 (1:1). Use 72 px safe insets, 936 px usable width. Budget square height as 120 header, 168 hero, 288 item block, 112 counts, 144 character/line and 104 footer. Portrait adds 162 to items and 108 to breathing room. Center the wordmark and date, set the estimate in 104 px Mono with a 32 px label. Use 36 px line items at 48 px leading, 32 px supporting copy at 42 px and ≥30 px footer. Align times to the right. A sample content order follows.

Story uses 1080 × 1920 (9:16). Keep critical text inside a provisional central zone from y=250 to 1600 with ≥72 px side insets. Test against actual mobile interface overlays before release. Recompose with a larger stamp and generous vertical pacing. Never stretch a shorter print.

**Fictional reference set.** Thursday 17 December 2026, 3h 58m, 47 tabs, 6 sites. Private rows are youtube.com 1h 24m, github.com 52m, reddit.com 38m, wikipedia.org 23m, figma.com 21m and spotify.com 20m. The first three approved Highlights leave Other sites at 1h 04m. Show the hidden-total explanation in the private editor. The public receipt ends with “Your internet, itemized.” The character is The Tab Collector. Use a full date with “so far” where applicable. Never substitute these sample numbers for real activity.

For the separate fictional week 7–13 December, use 18h 42m, 242 opens across seven active dates, 32 sites and The Tab Collector. A matched prior total of 19h 20m supports “38 min less”. A private example shift is “Wikipedia climbed from ninth to third.” Keep the detailed evidence in the private scenes.

**Fit contract.** At most four named rows square, seven portrait or Story, plus one pooled remainder when needed. No names chosen uses the aggregate-only composition with visits and longest stretch instead of rows of black bars. Optional supporting block holds a character title and up to two lines of observation or evidence. Use at least 42 px baseline spacing for observations and a dedicated footer with a separator and “Your internet, itemized.” on real receipt exports. Keep technical privacy and coverage notes in the private editor; fictional demo files retain their sample label. Reserve the footer before sizing the artwork. Compact the vertical header spacing in Square to accommodate the maximum row and copy count. Keep full evidence in the private UI. Measure every string in the actual loaded face. For long keys use unambiguous middle ellipsis preserving the suffix and distinguishable beginning. If two chosen names become indistinguishable, block export and ask for one fewer. Never shrink below the type floor. Use compact dates and units, wrap at word boundaries, prefer a shorter reviewed observation, then omit optional copy with visible notice. Never crop a number, ongoing-period marker or Other sites row. Draw no hidden layers. Receipt filename uses product, date and period only. Use a generic undated filename for Personality only.

## Review standard

Target [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/) for extension surfaces. Test keyboard only, screen reader, dark/light/system, increased contrast, reduced motion, 200% zoom, narrow reflow, maximum counts, very long keys, no rows and permission errors. Review all nine template and format combinations for both sharing modes at full size and 360 px wide. A person should be able to identify the character or, on receipts, the period, estimate, visible names and any Other sites row without reading the controls. The person generating the receipt sees the private inclusion and coverage notes before delivery. Require private review on real Chrome before any release claim.

## Expansion surfaces

**Private 0.5.8.** The grouped site name opens a native dialog. Website controls lists all saved rules inline, with their budget and visit settings and a single Edit action per row. A hostname field sits below the list. The popup and Overview each open the receipt directly with View receipt. Guess Your Receipt and At this pace were removed at the owner’s request. An unearned Rabbit on a decision slip is decorative. Priority 2 surfaces are proposals. Apply the existing tokens, typography, stamp variants, contrast, input, feedback and motion rules above. [Priority 1](PRIORITY-1.md) and [Priority 2](PRIORITY-2.md) own transitions and calculations. A person who never enables these options should recognize the same small popup, receipt and Overview. Keep one dominant number and action per moment.

### Navigation and disclosure

| Surface | Priority 1 | Priority 2 addition |
| --- | --- | --- |
| Toolbar | Preserve the receipt action, Pause and compact tracking status. Show a quiet reached-budget status with its website name only for the currently verified website. Preserve the earned observation. No new card stack. | A compact Focus shortcut beside Overview becomes time remaining or elapsed during a session (or `Focus done` / `Break done` with a coral dot when unacknowledged). On natural Focus or break completion, show a compact Deep Diver completion card in the popup with direct actions (Start break / View receipt / Dismiss, or Start another Focus on break end), coexisting with any daily receipt nudge. Keep the primary receipt action visible. |
| Full document | Keep Overview, Receipt and Settings. Open site controls from a row, with a secondary Manage sites link by the list that opens Website controls in Settings. Keep the total free of projections. | Add Focus as one sibling destination, using the fixed local Focus route. Session status returns to that same view. |
| Private receipt | Open the receipt directly beside the page controls column so the paper receipt stands unobstructed. Nest annotations under site durations. Preserve period navigation (`Day`/`Week`, `< [date] >`, `Today`), coverage and every ordinary line. | Link the latest applicable Focus Receipt and collapsed/active valuation panel in the controls column beside the receipt. |
| Settings | Show the five category destinations in a sticky left sidebar and their selected controls in a viewport-contained scrollable right pane on desktop. Show the configured website rows before the add-website field. Reuse one site editor wherever opened. | Keep sound and badge choices in Appearance & voice and collapsed under Focus. Provide a direct route back to clear valuation. Do not add preset, payment or analytics panels. |
| Share editor | Open the receipt or personality preview from an explicit share action. | Reuse the same editor for valuation with distinct field sets. No new selections in Numbers only. |

Keep period, scroll position and return focus when closing an inline panel. Route only with allowlisted constant view names. Never encode a site, date selection, deadline or monetary value in a URL or title. Keep Weekly Wrapped at four manual scenes.

### Priority 1 details

- **Site controls.** One accessible row action named for the site. Open a labeled panel or dialog in the full document. Show the grouped key, short scope explanation, current usage and a single thin measure with adjacent “42m of 1h · 18m left” text. Clamp fill to 100%, express overage in words. No red failure score. Separate budget mode radios from Ask when I visit. Show the earlier applicable limit, effect of saving, status if paused and the in-product alternative when OS permission is unavailable. Use Save and Cancel.
- **Intervention.** A centered private slip, about 420 px maximum width, with the original Rabbit or Minimalist as host, one matter-of-fact heading, site, time, next reset or choice, and one light line such as “A good place for a bookmark.” Keep actionable facts when voice is Off. Artwork here is decorative. Never imply a personality was earned. Avoid guilt, urgency or disabled-looking skip controls. Follow the [priority table](PRIORITY-1.md#one-interruption-per-decision). Use ordinary page navigation, never trap the person in a modal or lock browser shortcuts.
- **Intentions.** Label the wrapping radio group Visit duration and explain what time counts. Custom reveals a labeled numeric field. Make Skip timer immediately available. Continuing returns to the original tab and closes the resolved helper after verifying it. At expiry show intended and recorded duration separately. On a stale tab or already-resolved choice replace private text with “This visit has changed” and a safe Overview link. Never auto-submit on timeout, blur or Escape.
- **Itemization.** Keep the original large site amount at right. Below it use smaller Mono lines aligned with the label, for example “Budget 1h · 2m over”, “Extra time granted 5m · used 2m” or “Visit extended once · 5m added”. Label annotation rows as included or allocated so readers cannot mistake them for new charges. A merged intervention has one source label. Treat every numeric example here as fictional.
- **Inflation.** Lead with the recorded daily average and sample size. Below a dashed rule use conditional language before month and year quantities. Keep units attached, with dates used, missing coverage and methodology available via an accessible disclosure. Never style a projection as an actual historical total.

### Priority 2 details

- **Focus.** A compact single column (or two-column desktop view placing the Focus receipt beside the controls when present) with the Deep Diver, large tabular timer, phase, next break and controls. Segmented presets, custom fields and segmented policy choices precede Start; badge, completion-popup opt-out and chime preferences collapse beneath. Reveal lists only on request. Show elapsed for untimed sessions, distinguish paused timer from paused recording in text and explain delayed completion if applicable. Keep Finish reachable while paused. Use the same intervention slip with a Focus heading. A miniature receipt separates elapsed and recorded figures with an ink rule. Offer Start break only after the receipt is ready, and show a ready callout on Focus after a break completes.
- **Valuation.** Lead with “Hypothetical value” and repeat the disclaimer beside the total. Show currency code and rate on the private slip. Place Turn off next to Edit. Align decimals and allow code and amount to wrap together on a dedicated line. Never style the amount as a debt, loss or amount due.

### Accessible interaction and new prints

Use native controls and a non-pointer alternative for every gesture. Announce phase, completion, validation and permission changes once. Use a timer with live updates off and provide a requested current-time reading. Never require hearing a chime or seeing a badge to act. No response deadline. On a new guard page focus the heading and keep neutral exit first in reading order. Do not autofocus an allowance. Preserve Escape for dismissible controls. Testing must include rapid re-entry without focus theft, VoiceOver, keyboard-only use, 200% zoom, forced colors, reduced motion, light/dark/system, 320–360 px reflow and the actual toolbar.

Reuse all three styles, three ratios, font floor, margins, Story safe region and exact bitmap review. Use [strict public field lists](PRIVACY.md#future-public-images). Reserve space for mandatory labels and the valuation disclaimer before laying out artwork. Block export with a clear reason if required text cannot fit. Never crop, silently omit disclosures or print private hints. Preserve the accessible text equivalent, loading, font failure, stale, cancel and retry behavior. Test synthetic largest values and generic filenames.

**Private recovery attachment.** For the affected date, the primary private receipt uses the paper receipt styling and a Recovered estimate stamp. Itemization lists grouped websites, history visits, foreground duration and other estimates separately. Show the two duration totals and an overlap explanation. Offer Show recorded receipt and Delete this date alongside the recovered view. Existing attachments remain accessible under Data & privacy. The temporary file selector was removed in 0.5.11.

**Private reminder testing (0.5.12).** The reminder settings explain that selecting and saving a different future time today permits another attempt. The generic invitation and coral indicator remain the same.
