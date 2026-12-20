# UX Phase J (Weekly Wrapped) · Private review

All captures here use fictional synthetic browsing data in a disposable offline Brave profile. The private candidate is staged at `tracker/.output/ux-phase-j/chrome-mv3/` and mirrored into `tracker/.output/ux-phase-a/chrome-mv3/` for Reload in place.

## Review captures

- **Four editorial posters (1280x800):**
  - [01 · Your week online](scene-0-total.png) (lime stock, split hours/minutes total, continuous receipt thread, 7-day Mon-Sun rhythm strip, peak-day story)
  - [02 · Your regulars](scene-1-regulars.png) (warm paper sweep, oversized `01`, proportional share bars, verbatim `weeklyShift` callout)
  - [03 · The character](scene-2-collector.png) (Midnight stock, split headline, bespoke thread contact SVG + Two Inks detail, clean poster vs separated evidence band)
  - [04 · Keep the week](scene-3-keep.png) (neutral stock, perforated mini-receipt release, intentional receipt and share routes)
- **All 8 character thread contacts:** [Midnight poster sheet](characters-thread.png) (Collector, Surfer, Diver, Owl, Rabbit, Regular, Explorer, Minimalist)
- **Sparse & factual fallback states:** [Sparse Scene 1 (45 min, 3 active dates with gaps)](sparse-scene-0.png) · [Sparse Scene 3 ("A week in numbers.")](sparse-fallback.png)
- **Themes & responsive viewports:** [Dark theme Scene 3](dark-scene-2.png) · [360 px mobile Scene 1](mobile-360-scene-0.png)

## Design & engineering decisions

1. **One Line Through the Week (`weekly-scenes.tsx`, `personal.css`):** A single mounted `.weekly-scene` transitions cleanly across four bespoke stocks (`#ddf568` -> `#f7f5ed` -> `#171717` -> `#edebe2`) using GPU transforms, clipped planes, and SVG stroke tracing with zero per-frame React updates and zero added worker commands.
2. **Instant-contrast animated statistics (`splitPosterDuration`, `weeklyRhythm`):** Scene 1 sets the real final total immediately at full contrast (`18h` / `41m` or single-unit `45 min`) while drawing the continuous rule and stamping the 7-day Mon-Sun rhythm strip sequentially (honestly leaving dashed gaps for missing days and calling out the peak day).
3. **Bespoke thread contact for all 8 characters (`CharacterThread`):** Every earned character connects the continuous rule to its illustration with distinct geometric framing while keeping the Midnight art unwarped and coordinating cleanly with the one-shot Two Inks accent (`present('weekly', earned.id)`).
4. **Seamless route continuity (`ui.tsx`, `share.tsx`):** Opening `View receipt` from Scene 4 skips the second long paper-release entrance; `Make a shareable receipt` and `Share personality` pass `← Weekly Wrapped` back to the exact week and scene; `Escape` / `X` returns to `Overview` with the selected week preserved; pending week reads render a steady frame without flashing the ineligible message.

## Carried forward to Phase K

- Manual screen-reader pass, 200% browser zoom verification, tactile motion feel check, and Chrome release compatibility matrix remain carried forward into Phase K.

See [acceptance.md](acceptance.md), [results.json](results.json), [artifact-audit.json](artifact-audit.json), and [VERIFICATION.md](../../VERIFICATION.md#ux-phase-j-weekly-wrapped--20-december-2026).
