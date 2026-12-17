# InternetReceipt · Instructions for contributors and coding agents

## Current authorization

The user explicitly authorized **Phases 2, 3 and 4** on 17 December 2026, prioritizing Brave on macOS, faithful reuse of the fictional demo interface, components and original character artwork, approved privacy and reliability requirements, and economical Codex usage. Do not use subagents. Implement the private tracker, personal and sharing experience in [tracker/](tracker/README.md) and validate in disposable profiles. Keep the fictional [Phase 1B prototype](prototype/README.md) separate. The user previously authorized local cached favicons, hourly bar explanations, pointer and scrolling fixes, and an earned character in the Numbers only print. Phase 4 authorizes the complete share editor, disclosure choices, personality-only images, three styles and sizes, support-checked native file sharing and Save PNG. No external communication, study, installation in the user's ordinary profile or release without authorization. Phase 5 and public release require separate authorization.

## Read first

- [SPEC.md](SPEC.md) defines the promise, feature scope, metrics, eligibility for copy and outcomes.
- [DESIGN.md](DESIGN.md) defines visual tokens, layouts, interactions, accessibility and receipt fit.
- [ARCHITECTURE.md](ARCHITECTURE.md) defines accounting, persistence, security boundaries and test traces.
- [PRIVACY.md](PRIVACY.md) defines consent, controls, disclosure and store requirements.
- [ROADMAP.md](ROADMAP.md) defines priorities, gates and real Chrome tests.

Follow the latest user directions. Keep these documents aligned when an approved behavior changes. Resolve ambiguities conservatively, record assumptions and flag material changes to permissions, data use, measurement or sharing before expanding scope.

## Product and craft

- Build a premium consumer brand around “Your internet, itemized.” One purpose, quick daily value, full private receipts and deliberate local sharing. Free, offline, no account, telemetry, notifications, external services, monetization or unrelated tools. Adoption, retention and organic distribution are hypotheses.
- Follow [DESIGN.md](DESIGN.md). Protect the original eight illustrated personalities, small toolbar mark, strong type, precise spacing, local Geist faces, light/dark/system modes, responsive layouts, reduced motion and keyboard access. No generic dashboard. Weekly Wrapped is four manual scenes in public V1.
- Label sample experiences and files as fictional. Never blend demo fixtures into real views. Private humor may use only reviewed exact site keys, permitted tone, existing aggregate evidence and an independent opt-out. No sensitive inference. Character rules and copy stay local.
- Default receipt exports to Numbers only. Confirm the explicit Highlights list or individual choices and separately approve a related joke. Invalidate linked copy on hiding. Label hidden totals, preview final pixels and never remember reveals. Personality only permits a fixed illustration, title, caption and wordmark. No dates or figures. Original, Midnight and Terminal each support 9:16, 4:5 and 1:1. Never auto-share. Phase 4 includes a support-checked browser/OS native PNG share chooser on a deliberate user action, and the dependable Save PNG fallback. Only pass the reviewed public PNG after a fresh generation check, with the destination selected by the person. No hosted links, social service API, clipboard write, new permission or automatic posting.

## Engineering invariants

- Target desktop Chromium MV3 using stable compatible versions, locked dependencies and strict TypeScript. Brave on macOS is the owner's first private-build validation browser. Keep Chrome Web Store compatibility and verify Chrome separately for release. Keep browser adapters, pure logic, persistence, projections and UI separate. Avoid dependencies without a specific benefit. Inspect generated production assets.
- Tracker permissions are tabs, idle, storage, alarms and the approved local favicon permission. Incognito not_allowed. Display cached site icons in private popup and overview, with monograms for missing or unavailable icons. The [network and permission checks](PRIVACY.md#favicon-release-gate) apply to any expanded icon handling. Never load remote icons. No host access, history, scripting, content scripts, external requests or remote code.
- Default off. Require affirmative consent. Fail closed on uncertainty. Process the selected committed URL transiently and retain only an eligible grouped key. No sensitive logs, route parameters, analytics, raw Chrome event queues, screenshots of real activity or user data in tests, commits and issue reports.
- Register worker listeners synchronously. Serialize observations and commands. Count one eligible foreground interval with a 3-minute default idle setting (1/3/5/10), foreground sustained unmuted sound on by default and hard stops on lock, blur and uncertain gaps. No audio capture. Use a session-bound cursor, 60-second checkpoints and 90-second maximum gap. Validate in real Chrome. Explain muted undercount and unattended overcount. Never claim to measure attention. Count observed regular tab creations and closures independently of time, including blank and background tabs, without URL inspection.
- Retain detailed days for 90 days by default in public V1, with 7, 30 and explicitly chosen 365 alternatives. Separate 400-day domain-free daily summaries require opt-in and begin the next reporting day. Erase both on date deletion and reset. No backfill. Keep only covered, comparable time windows.
- Encrypt sensitive records with reviewed platform primitives. Commit aggregates and checkpoint atomically. Fence pause, deletion, exclusion and reset against late work. Version schemas and test migrations, interruption and recovery. No destructive fallback, plaintext fallback or silent failures.
- Avoid invasive diagnostics. Use synthetic clock, browser and storage adapters. Check the official docs linked in the plans when API, policy or version details matter. Separate verified platform behavior from product assumptions.

## Before marking a change complete

1. Write the relevant acceptance examples first, especially [tracking traces](ARCHITECTURE.md#acceptance-traces-to-write-first). Reproduce each bug before fixing it when feasible.
2. Use actual project scripts once they exist. Run strict typechecking, relevant unit/integration tests and the production build. Avoid claiming commands exist or tests passed without evidence.
3. For UI changes review real extension surfaces at representative sizes and states. For export changes inspect all three aspect ratios, all templates and hidden-name cases. For lifecycle changes test packaged Chrome without a worker inspector keeping it active.
4. Audit the manifest, data paths, no-network behavior and deletion impacts. Update affected documentation and policy wording in the same change. Keep changes focused and preserve unrelated user work.
5. Report what changed, verification performed, anything untested and remaining risks. Never imply release approval, legal certification or measurement accuracy without evidence.
