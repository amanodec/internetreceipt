# UX Phase I (Onboarding) · Private review

All captures here use fictional sample data in a disposable offline Brave profile. The private candidate is staged at `tracker/.output/ux-phase-i/chrome-mv3/` and mirrored into `tracker/.output/ux-phase-a/chrome-mv3/` for Reload in place.

## Review captures

- **First-install screen (laptop 1280×800, zero vertical scroll):** [Light mode](first-install-light.png) · [Dark mode](first-install-dark.png)
- **Optional pre-consent sample (*Keep One Line Private*):** [1 · Open](sample-open.png) · [2 · Discover](sample-discover.png) · [3 · Hide](sample-hide.png)
- **Post-consent first-use empty state, pinning tip & tour invite:** [Overview empty state](empty-state-overview.png) · [376 px popup empty state](popup-empty.png) · [360 px mobile overview](mobile-360.png)
- **Optional 5-stop guided tour:** [1 · Overview](tour-overview.png) · [2 · Website budgets](tour-budgets.png) · [5 · Settings & pin hint](tour-settings.png)

## Design decisions

1. **Five-second clarity without sacrificing disclosure (`Welcome`):** Replaced the pre-consent wall of five legal paragraphs and four stacked form controls with a crisp two-column split that fits inside a 1280×800 laptop viewport without scrolling (`scrollHeight <= 800`). The left column carries `"Your internet, itemized."`, a one-sentence value proposition, a calm three-line plain-English assurance (active-tab site grouping, local encryption, and active defaults), `Start tracking` as the single primary CTA, `Try the sample` as the secondary path, and unobtrusive `How it works`, `Privacy & defaults`, and `Maybe later` links. Full consent explanations (including the browser `"Read your browsing history"` note) and adjustable defaults (`EstimateSettings`, `RetentionSelect`, unchecked 400-day `Keep my year in numbers`, and `ExclusionInput`) remain one click away and persist across sample/deferral toggles.
2. **Illustrative receipt centerpiece (`WelcomeReceiptPreview`):** Upgraded the static pre-consent card from a bare illustration into an authentic itemized slip (`example.com`, `example.org`, `docs.example`, `48m`, `The Tab Collector`) so first-time visitors immediately understand what a receipt looks like.
3. **Consent-independent 3-step sample (`WelcomeSample`):** *Keep One Line Private* opens inline in the right stage without covering consent controls, executes zero worker commands, and lets users toggle `Include example.com` / `Hide name` in Step 3 while watching `20m` stay fixed.
4. **Welcoming, honest empty state (`Overview`, `Paper`, `Popup`):** Immediately after `Start tracking`, users land directly on the real `Overview` with a non-fabricated `"Your first receipt is waiting for its first line."` card placed right beneath the `0 min` total so it is visible above the fold alongside the dismissible toolbar pinning hint and non-blocking tour invitation.
5. **Contextual 5-stop tour (`GuidedTour`):** Highlights the matching destination (`Overview`, `Settings`, `Focus`, `Receipt`) in the header navigation with a subtle lime rule, provides concise two-sentence guidance with safe local micro-interactions, and can be skipped anytime or replayed from `Settings → Appearance & voice` even while paused.

## Manual review checklist

- [ ] Open `options.html` in a fresh disposable Brave profile at your normal laptop size: confirm the headline, privacy assurance, primary CTA, sample receipt, and links fit without scrolling.
- [ ] Open **How it works** and **Privacy & defaults**: verify all consent disclosures, reporting zone, 90-day retention, unchecked 400-day archive, and exclusions behave cleanly and persist if closed or deferred with **Maybe later**.
- [ ] Click **Try the sample**: step through **Open → Discover → Hide**, toggle **Include example.com** / **Hide name**, and press `Escape` to verify focus returns to **Try the sample** (never auto-focusing **Start tracking**).
- [ ] Click **Start tracking**: confirm immediate landing on **Overview**, visible empty-state guidance (`Your first receipt is waiting for its first line.`), dismissible toolbar pinning hint, and optional tour invitation.
- [ ] Step through **Take a quick tour** (`Overview` → `Website budgets` → `Focus` → `Receipt` → `Settings`): check header highlights, interactive demos, `Back`/`Next`/`Skip tour`/`Escape`, then **Pause**, open **Settings → Appearance & voice**, and verify **Replay tour** runs cleanly while paused.
- [ ] Check Dark mode, Reduced motion (`prefers-reduced-motion: reduce`), Forced colours, 200% browser zoom, and screen-reader announcements across all new flows.

See [acceptance.md](acceptance.md), [results.json](results.json), [artifact-audit.json](artifact-audit.json), and [VERIFICATION.md](../../VERIFICATION.md#ux-phase-i-onboarding--20-december-2026).
