# Phase J (Weekly Wrapped) · Acceptance cases · 20 December 2026

- **G14a · Four-scene manual story, eligibility, and route integration.**
  - An eligible week (completed Monday-Sunday period with at least 3 active dates) opens on Scene 1 (`01 / 04 · Your week online`), advances manually (`Next` / `ArrowRight`) through Scene 2 (`02 / 04 · Your regulars`), Scene 3 (`03 / 04 · The character` or factual fallback), and Scene 4 (`04 / 04 · Keep the week`), and reverses manually (`Back` / `ArrowLeft`) without autoplay.
  - Sparse eligible weeks (e.g., 3 active dates, 1-2 sites, under-1h total, no `weeklyShift`, or no earned character) render complete, balanced compositions without fabricated figures, empty podium slots, or missing-prize silhouettes.
  - Ineligible periods (ongoing or fewer than 3 active dates) show the calm fallback message, `View weekly receipt`, and an isolated `Preview sample week` option (`Fictional sample · Not your data`, zero storage/worker writes, and `Exit sample preview` returning cleanly without opening real share/receipt routes), while pending week reads hold a steady frame without flashing the ineligible notice.
  - Exiting (`X` or `Escape`) returns to `Overview` with the selected week retained.
  - `View receipt` from Scene 4 opens the private weekly receipt without triggering a second long paper-release animation.
  - `Make a shareable receipt` and `Share personality` open `ShareEditor` for the selected week with `← Weekly Wrapped` returning to the same week and scene, preserving all Numbers-only / Highlights / Personality-only safety rules.
- **G14b · Continuous thread motion, animated statistics, and accessibility.**
  - One semantic scene mounts at a time with zero per-frame React updates and zero added worker commands.
  - Scene 1 exposes one semantic final total readable immediately from frame 0 while displaying the 7-day Mon-Sun rhythm strip (retaining gaps for missing days) and peak-day summary derived strictly from accepted `period.buckets`.
  - Scene 2 displays up to three recorded sites with full `<bdi>` hostname wrapping, `weeklyShift` prose rendered verbatim when present, and equal editorial weight on the leading site when absent.
  - Scene 3 pairs the split poster headline (single unbroken accessible heading text) and Midnight illustration with bespoke character-specific thread contact geometry across all 8 characters, coordinating cleanly with the one-shot Two Inks detail on deliberate entry.
  - Scene 4 contracts the rule to the mini-receipt width with a tear-release border while keeping all figures, coverage, and action buttons legible immediately.
  - `Back` reverses rule direction without counting statistics down; rapid `Next` / `Back` / `Escape` settles immediately; `prefers-reduced-motion: reduce` and `forced-colors: active` display complete still posters with full contrast and zero overflow across 320-1280 px viewports.
- **Common (G1-G3, G8, G15).**
  - Zero remote requests, zero added permissions or worker commands, zero em dashes (`U+2014`), unchanged `0.6.1` validation baseline, and preserved A-I comparison artifacts.
