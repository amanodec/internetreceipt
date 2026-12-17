# InternetReceipt · Interaction and visual system

**Approved direction · Your internet, itemized.** A premium consumer keepsake with a quick daily answer. Give the wordmark, one confident number, original stamp and wry line room to breathe. The private object can feel personal. The shareable character should still feel desirable stripped of every number.

[Product behavior](SPEC.md) owns facts and eligibility. [Privacy](PRIVACY.md) owns consent. [Architecture](ARCHITECTURE.md) owns data boundaries. Phase 1 uses visibly fictional data throughout. The static concepts are visual references. The runnable [Phase 1B prototype](prototype/README.md) implements these surfaces for owner review with local fonts, interactions and PNG previews. The authorized [Phase 4 tracker](tracker/README.md) reuses the prototype’s local Geist faces, mark, day/week layout, private paper receipt, four-scene recap and eight original stamps with real private aggregates. The sharing editor reuses the prototype’s disclosure choices, original artwork and three print templates across all three sizes, with preview-first local delivery. Original Portrait Numbers only is the initial receipt. Broader Brave, Chrome and accessibility validation remain gates.

## Phase 1 visual review

These six static studies use fictional activity. Open the PNGs in order or review individual decisions here. They show composition, illustration and tone. The specifications below govern the eventual responsive UI, type sizes, ratios and data controls. The character catalogue is a design sheet, never a proposed extra screen.

| Study | What to review |
| --- | --- |
| [01 · Welcome and toolbar mark](design/phase-1/01-welcome.png) | Does the magpie print feel worth keeping even without numbers? |
| [02 · Popup and private receipt](design/phase-1/02-popup-and-private-receipt.png) | Can someone read the estimate and largest site at a glance? |
| [03 · Sharing after approval](design/phase-1/03-share-editor.png) | Is it obvious which names will print and where hidden time went? The initial state has zero names. |
| [04 · Three print directions](design/phase-1/04-receipt-styles.png) | Does the identity survive paper, dark and terminal treatments? |
| [05 · Eight personality studies](design/phase-1/05-personalities.png) | Which silhouettes and gestures communicate without supporting stats? |
| [06 · Weekly Wrapped](design/phase-1/06-weekly-wrapped.png) | Do the four scenes earn their place? |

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
- **Motion.** 120 ms for hover, 180 ms for switching periods, ease-out opacity. No rolling counters or auto-playing story. With reduced motion remove transitions and animated loaders. Never animate private rows into the safe preview.

## Interaction patterns

| Component | Requirements |
| --- | --- |
| Button | One primary per region, 44 px high, ink on lime. Hover strengthens border, press insets 1 px. Secondary outlined, tertiary underlined text. Destructive outlined warning ink then explicit confirmation. Icon-only 40 px hit area with accessible name. Pending retains width and prevents resubmission. |
| Navigation | Wordmark, Overview, Receipt, Settings. Plain links with aria-current and underline. Preserve period in local UI state. Day/week is a labeled radio group. Arrows have full date names. Disable future, expired and unavailable actions with a reason nearby. |
| Inputs | Native labeled checkbox, radio, select and text field with 44 px minimum height where appropriate. Select controls use a consistent 6 px radius, 14 px text and chevron insets, 18 px centered chevron, and a dedicated 42 px end padding. Preserve native menu and keyboard behavior. On focus, strengthen the select edge with a single 2 px inset ink outline, with the system highlight color in forced-colors mode. Exclusion accepts a hostname, no autocomplete or spellcheck. Show grouped result before Add. Errors below input linked by description. Never echo an invalid URL. |
| Sections | Header plus rule and space. Reserve a bordered surface for the receipt and temporary overlays. Key/value rows align on the last digit, labels wrap first. |
| Status | Icon and text together. “Tracking on” means enabled. Show an additional concise reason when the latest observation is idle, locked, excluded, missing verified focus, inconclusive, or waiting for an eligible website. Distinguish Off, Paused, Updating and Tracking interrupted. Show “Updated 14:37” on open reports. |
| Dialog | Native modal with heading, consequences, cancel and specific destructive action. Initial focus on Cancel. Escape dismisses, return focus to trigger, keep background inert. Do not hide confirmation inside a transient popup. |
| Help | Essential definitions visible inline. Optional tooltip on focus and hover, Escape dismisses, no interactive children. Use a disclosure button for longer explanations. |
| Feedback | Reserved-height quiet loading text, no placeholder figures. Announce user actions once via polite live region. Urgent failures use alert with Retry and recovery. Never announce ticking totals. |
| Focus | 3 px offset outline with 2 px contrasting gap, including charts and radio groups. Select controls use their own inset ink outline. Match visual and DOM order. Native arrow keys for radios, Enter/Space for actions. No keyboard traps. |

## Surfaces and hierarchy

The toolbar contributor rows carry slim markers matching their proportional strip segments. Hovering either surface highlights the corresponding row and segment, with a tooltip showing the grouped site, estimated duration and share. The same information is available through focusable segments; the colors and hatched remainder match the receipt palette.

### Welcome

Use a calm split composition on wide screens. Set “Your internet, itemized.” beside a tilted fictional sample and a large character illustration. Stack at compact widths with copy first. Keep the [short disclosure](PRIVACY.md) adjacent to consent. Show time settings, private site humor, reporting zone, 90-day detail choice, exclusions and unchecked **Keep my year in numbers** with 400-day explanation. Offer **Start tracking** and **Maybe later** without a preselected answer. On success explain the first real line and offer a pin guide and Pause. In the visual prototype use **Try the sample**, **Maybe later** and an unmistakable “Fictional demo · No tracking” label. Never simulate obtaining Chrome permission.

### Popup

Reference 376 × approximately 510 CSS px. Target ≤560 px at default scale with the longest allowed observation. Flexible height and scrolling for enlarged text or constrained space. Keep pause and receipt reachable without pointer precision. Use the Chrome popup as the canvas, no outer frame.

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

Use Lucide icons in native controls. The strip is one 10 px band proportioned by unrounded time. Use solid ink, outlined lime, diagonal terracotta and hatched remainder with matching row keys. Provide text rows for every segment, no hover requirement. No pie, rank trophy or good/bad arrows. Keep row order descending by time then ASCII key. Long keys use middle ellipsis here with an accessible full name on demand. If voice is off collapse the gap. Settings and Overview open the relevant local route. The receipt opens in a full tab. Use a small original character beside the single line. The real build replaces the demo header with status and Pause/Resume. When an eligible week closes, offer “Your week is ready” here until opened or dismissed. No additional card stack.

**State copy.** Before activation offer “Set up InternetReceipt”. With tracking enabled and no credits yet, show “Your first line will appear after you browse a website.” While paused, keep saved figures labeled “Recorded before pause” and show Resume. Explain the tab count with “Includes background and blank tabs. Restores can count.” When coverage is uncertain, replace the delta with “Some time is missing” and an explanation link. On unreadable storage, hide the figures and offer Retry and recovery settings. Never imply that a failed stop succeeded.

### Overview and history

Max width 1080 px. At ≥900 px use an eight-column reading area for total, distribution and sites, plus four columns for the single observation, character and receipt action. The date navigator above both controls the entire view. Daily chart columns expose a floating hour range and recorded estimate on hover, focus and click. At smaller widths place the receipt action after the total, then plot, insights and sites in reading order. At ≤480 px wrap navigation and use two-line site rows. Avoid persistent sidebars.

- **Day** uses 24 bars on a zero baseline with a labeled scale, and ticks at 00, 06, 12 and 18. **Week** uses seven labeled columns. Distinguish unavailable from empty and future with dashes and text. Mark repeated or skipped DST hours. Show the exact same data in an expandable table. Weekday buttons open that date with keyboard focus moved to its heading.
- **Sites** uses site, time, share and visits. Show five then Show all. Wrap long names safely in isolated left-to-right text. Offer future exclusion with a grouping notice. Use verified Chrome-local cached favicons in the popup and overview after [verification](PRIVACY.md#favicon-release-gate), with colored monograms for unavailable icons. Never include icons in the public print.
- **History** shows retained dates, coverage and cutoff. Distinguish “Totals only” from missing data. Expired detail cannot be reprinted. Shortened comparisons show the exact matched window.
- **Settings** uses a 680 px reading column. Offer 1/3/5/10-minute idle choices, default 3, foreground sound on, an explanation of audio-only time and limitations, site humor on with a separate tone selector, theme, exclusions, detail retention, separate optional archive and deletion. Include Receipt reminder with a native time input defaulting to 22:00 in the fixed reporting zone, an explicit enable/disable action, Save time, and clear enabled, paused or unavailable feedback. The notification is silent and generic. Show which dates each action removes. Confirmation for reset and shortening retention stays in a durable full page.

### Full private receipt

Open a single centered slip with **Private** clearly outside the cut edge. Put **Make a shareable receipt** and **Share personality** beside the sheet on wide screens and below the heading on compact screens. Every recorded site appears in descending order, no private row cap. Allow the slip to scroll naturally. Include one dry observation, a featured character, its evidence and the reporting period. No immediate save of this surface. A short footer such as “Thanks for browsing.” may rotate locally.

### Share editor

Controls at left (320 px), actual bitmap centered on quiet ground at right, max width 1040 px. At narrow widths place preview first, then choices and save. Offer zoom and an accessible equivalent with exactly the printable content. Show “Preview only” and cutoff outside the art.

1. **Receipt** opens on Numbers only. **Personality only** switches to a strict title, artwork, fixed caption and wordmark preview. Remove date, evidence, metrics and site controls. Clear selections on mode change. Show the title’s potential to suggest a habit.
2. **Highlights** proposes up to three leading recorded website names by browsing time, skipping excluded sites. Require “Include these 3 sites” or equivalent before revealing any. **Choose websites** uses individual checkboxes and Hide all. Never silently preapprove a name. Keep private controls outside the print. No general Select all.
3. Offer Original / Midnight / Terminal and Story / Portrait / Square. Provide receipt toggles for eligible observations and character. Global Off takes priority over observation toggles. A site joke needs separate approval for the exact visible line. Clear it when its site is removed. Block a format switch that would silently discard selections. Changing period, leaving or invalidating the editor clears all reveals.
4. Announce visible name count, pooled hidden activity and any incomplete coverage in the private editor near the delivery controls. Show “Save PNG with 3 websites” and “Share image with 3 websites” when applicable. Require a current successful render. Clear stale pixels immediately. Provide retry on font or encoding failure. Success reads “Download requested”. No automatic publication. Every fictional preview and sample file must carry a deliberate demo label outside personal fields.
5. Make social sharing feel like the final step of creating a print. Present the format choices visually with aspect-ratio miniatures and concise labels for Story/status, Portrait/feed and Square/posts or messages. Keep the reviewed image central and the visible-name count next to the delivery actions. Show Share image prominently only when native PNG file sharing is available and verified. Keep Save PNG available in all cases; when native sharing is unavailable, make Save PNG primary and explain how the saved image can be uploaded to a chosen social app. The operating-system chooser supplies available destinations, so the extension does not present fake platform-specific posting buttons. Cancellation keeps the editor and its valid preview open. Use “Share chooser opened” or “Image handed to share target” where supported by the observed result; never claim that a social post was published. Test both wide and narrow editor layouts, phone-size print legibility and actual target crops with fictional prints only.

### Weekly Wrapped

Four scenes in order with numbered progress, Back, Next, exit and keyboard navigation. Let each scene have one idea and a large focal point. Open with the week total and fair change, follow with regulars and a supported shift, give the illustration center stage with private evidence, then show the private weekly receipt and both share actions. Use a factual fallback for sparse evidence. No automatic progression. Retain the selected week when exiting. Replace motion with immediate cuts for reduced motion.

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
