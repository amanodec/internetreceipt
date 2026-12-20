# InternetReceipt

**Your internet, itemized.** A private, offline desktop Chromium extension. Open a receipt to see where your estimated browsing time went, meet an illustrated personality and decide what, if anything, to share.

## What exists

- [Private tracker](tracker/README.md) · 0.6.1, under controlled testing. Includes Priority 1 site rules and cumulative current-site toolbar badge plus Priority 2 Focus Sessions and Time Valuation. Real opt-in measurement, day and week views, personal receipts, Weekly Wrapped, local PNG editor, native share where supported, optional daily toolbar reminder. Start here for setup and scripts. Use disposable profiles and synthetic activity, Brave on macOS first.
- [UX E+F+G candidate](UX-POLISH.md#phase-efg-closeout--20-december-2026) · share proof, paper release and eight character accents. [Private review and fictional replay](tracker/review/ux-phase-efg/REVIEW.md). I–K await separate authorization.
- [UX D+H candidate](UX-POLISH.md#phase-dh-closeout--20-december-2026) · private controls and Focus completion implemented together for private review. Includes the B+C foundation; earlier candidates and immutable validation artifacts remain preserved.
- [UX B+C candidate](UX-POLISH.md#phase-bc-closeout--20-december-2026) · everyday reporting and calendar implemented together for private review. The 0.6.1 validation ZIP/unpacked build and original A/A.1 candidates remain preserved. Preserved as the reporting/calendar comparison.
- [Verification log](tracker/VERIFICATION.md) · dated evidence by build. Read the remaining gates as well as the latest entry. Short smoke runs do not establish long-run accuracy.
- [Fictional prototype](prototype/README.md) · separate permission-free design reference. Never import its example activity into the real product.

## Where decisions live

| Question | Authoritative document |
| --- | --- |
| What work is authorized? | [Contributor instructions](AGENTS.md) and the latest explicit owner request |
| What counts, what is earned and why does this product exist? | [Product specification](SPEC.md) |
| What should each expansion feature do? | [Priority 1](PRIORITY-1.md) and [Priority 2](PRIORITY-2.md), including worked acceptance cases |
| How should it look and behave with assistive technology? | [Design](DESIGN.md) |
| Which interaction and motion work is approved? | [UX roadmap](UX-POLISH.md) |
| How should it survive suspension, concurrency and migration? | [Architecture](ARCHITECTURE.md) |
| What may be processed, retained, disclosed or shared? | [Privacy](PRIVACY.md). The future review is separate from the baseline policy draft. |
| What comes first and what constitutes completion? | [Roadmap](ROADMAP.md#expansion-delivery) |

## Handoff

Private Overview includes exact durations; optional encrypted, site-free [tracking diagnostics](tracker/README.md#tracking-transparency-in-061) are available under Data & privacy. The owner authorized [Priority 1](PRIORITY-1.md) and subsequently [Priority 2](PRIORITY-2.md) for the private tracker. The code is in `0.6.1` (control schema 6, worker protocol 8), with compatible read-only receipt display during a stale-worker upgrade and safe paused recovery after an interrupted update. Daily reminders use the native toolbar popup and a persistent icon indicator without system notification permission. The owner removed Guess Your Receipt in 0.5.6, the Internet Inflation surface in 0.5.1 (its calculation remains covered by unit tests), and Internet Fingerprint at the owner’s request. The [verification log](tracker/VERIFICATION.md) distinguishes automated evidence from outstanding exit gates. Review changes to permissions, data use or product guarantees with the owner before expanding scope.

Keep the receipt useful with every new option off. Never require a website rule, timer, account or payment to see it. No ordinary-profile installation, external delivery, study or release is authorized here.
