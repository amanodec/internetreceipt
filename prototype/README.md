# InternetReceipt · Phase 1B fictional demo

This is a separate, runnable visual prototype for the owner to review. All site names, time, counts, dates and character evidence are fictional examples from the approved design. No real browsing tracking.

## Try the demo

The built extension is in `prototype/dist/`. It works offline and requires no permissions.

1. Open Brave and visit `brave://extensions`, or open Chrome and visit `chrome://extensions`.
2. Enable **Developer mode**, choose **Load unpacked**, and select the **prototype/dist** folder.
3. Pin **InternetReceipt · Fictional demo** from the browser's Extensions menu, then click its lime receipt mark. The toolbar opens the fictional daily popup.
4. Open **View receipt** for the full private sample. The receipt and personality options open the share editor. Use Overview or Weekly Wrapped to review the other surfaces.
5. To see the welcome page, click the wordmark or open the extension's Options from the extension management page.

Use a separate browser profile if you prefer to keep the demo out of your everyday environment. To remove it, select Remove in the browser's Extensions page. Saved samples remain in your download folder. The recorded automated review was performed in Chrome for Testing. The private tracker’s [Brave results](../tracker/VERIFICATION.md) are separate from this demo.

## Build and check locally

From the repository root:

```sh
cd prototype
npm run typecheck
npm test
npm run build
```

The toolchain was assembled from already-installed local packages because registry access was blocked in this session. The local dependencies are present for the commands above. On another machine, use `npm ci` to provision the pinned dependencies when registry access is available. This isolated demo uses React, strict TypeScript and esbuild with a minimal MV3 manifest. The separate [private tracker](../tracker/README.md) now uses WXT. Keep both planned [expansion priorities](../ROADMAP.md#expansion-delivery) in that tracker. This demo remains an independent fictional reference.

The bundled Geist font files and notices are local. The eight stamp illustrations are extracted from the approved fictional character sheet, with paper, reverse and green variants. The currently earned example in both fixtures is The Tab Collector. The other character artwork is available as local assets for future review. The popup uses monograms.

## Review

- [Welcome](review/01-welcome.png), [popup](review/02-popup.png), [overview](review/03-overview.png), [private receipt](review/04-private-receipt.png)
- [Numbers only](review/05-numbers-only.png), [approved Highlights](review/06-highlights.png), [mobile editor](review/07-mobile-editor.png), [mobile overview](review/07-mobile-overview.png)
- Weekly Wrapped [1](review/08-weekly-1.png), [2](review/08-weekly-2.png), [3](review/08-weekly-3.png), [4](review/08-weekly-4.png)
- [Dark overview](review/09-dark-overview.png), [light theme dropdown](review/10-theme-light.png), [dark theme dropdown](review/10-theme-dark.png)
- The review folder contains fictional PNGs across all three styles and aspect ratios, including Numbers only, approved Highlights, personality-only and [weekly receipts with both optional copy lines](review/print-weekly-copy-original-portrait.png). [Dense square](review/print-weekly-copy-dense-square.png) and [dense portrait](review/print-weekly-copy-dense-portrait.png) examples show the maximum approved row count.

The review script uses the locally available Python Playwright and Chrome for Testing, launches a disposable browser profile, loads the unpacked demo and sets the browser context offline. It saves only fictional screenshots and prints to the review folder. Run `python3 prototype/scripts/review.py` from the repository root when those tools are available.

## Verification on 17 December 2026

- Strict TypeScript, six projection and print-layout tests and the production build passed.
- Chrome for Testing 149.0.7827.55 loaded the unpacked demo in a disposable offline profile. Its popup document fit 376 × 547 CSS pixels.
- The automated review exercised explicit Highlights approval, individual website selection, linked joke removal, selection caps, keyboard radio navigation, theme, all four weekly scenes, 360 px reflow and 38 PNG downloads with correct raster sizes, footer pixel spacing, native dropdown focus and chevron alignment. No remote page requests or page errors were observed.
- The packaged manifest had no permission grants, background entrypoint or host patterns. The bundled code scan found no browsing API calls, network clients or browser persistence calls.

## Scope

The date control switches between two fixed sample periods. Theme and voice choices are temporary in the open full-page tab. There are no onboarding consent, tracking, retention, site exclusion or deletion controls because there is no activity to collect or persist. Site humor is optional and separate from the general observation. Public previews begin with zero names. Site choices and joke approval clear on leaving the editor or changing its content mode. The saved file uses the same rendered blob as its preview. The personality-only print has a fixed illustration, title, caption, wordmark and fictional sample label.

The manifest contains no permission grants, host permissions, background worker, content scripts, remote assets or browsing adapters. The packaged UI uses only fixed fixtures, local assets and ephemeral document state. The demo has no service or persistence layer. The actual toolbar click in a regular Chrome profile, screen-reader evaluation and platform release matrix await the owner's review and the appropriate future phase.
