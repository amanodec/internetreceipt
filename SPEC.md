# InternetReceipt · Product specification

**Approved direction · Desktop Chromium · English first.** Brave on macOS is the first private-build target, with Chrome compatibility retained for the public release. Phases 2, 3 and 4 private implementation are authorized as of 17 December 2026. The private personal and sharing experience are described in the [private build README](tracker/README.md). [Roadmap](ROADMAP.md) separates the visual prototype, a small working build and public V1.

**Your internet, itemized.** One click answers “Where did my browsing time go?” A private receipt turns the answer into something worth keeping. A friend can see the illustrated personality without seeing a single website, time or count. The usefulness of the daily answer, emotional appeal of the print and desire to share are hypotheses to validate separately.

## Product direction

Curiosity brings someone to the first receipt. A useful answer and the choice to act on it should bring them back. These are hypotheses to test. Preserve the daily question and the illustrated keepsake as the primary experience. Give someone a choice about their next visit, then itemize what actually happened. Use gentle language and avoid guilt, rankings, forced discipline or judgments about productive time. Keep all existing paths usable when every extra is off.

| Expansion scope | Relationship to the receipt |
| --- | --- |
| [Priority 1 · Core expansion](PRIORITY-1.md) | Time Budgets and Intentional Visits add private site annotations. Guess Your Receipt was removed in 0.5.6. Internet Inflation’s scenario calculation remains tested; its interface was removed in 0.5.1 at the owner’s request. |
| [Priority 2 · Extended experience](PRIORITY-2.md) | Focus Sessions reuse site interventions and end in a small private slip. Time Valuation optionally interprets the receipt at a user-chosen rate. Internet Fingerprint was removed at the owner’s request. |

Priority 1 is implemented for private validation in 0.5.8, with the owner-requested removal of guessing and the Inflation surface. Priority 2 remains a proposal. The owner also authorized a current-site cumulative toolbar duration enabled by default after tracking consent, with an off switch, based on the same browsing estimate. The rest of this document defines the baseline. See the [roadmap](ROADMAP.md#expansion-delivery) for open gates and the [verification log](tracker/VERIFICATION.md) for evidence.

### Measurement vocabulary across both priorities

| Term | Meaning |
| --- | --- |
| Estimated browsing time | Sum of accepted foreground intervals in the period. The ordinary receipt remains authoritative. |
| Recorded site time | The subset assigned to one grouped key. All keys sum to browsing time. Site budgets and intention timers consume this quantity only. |
| Allowance | A user choice measured in minutes. Report grants and actual use separately. Never enter an allowance in the time total. |
| Elapsed session time | Running wall time chosen for Focus, independent of tab, device activity and recording. Recorded session browsing is the intersection with accepted intervals. |
| Interpretations | Projections are conditional arithmetic and money is hypothetical. Neither changes time, coverage, visits, comparisons or earned personalities. |

## Product boundaries

- Baseline and private testing remain free, offline, one profile on one device. No account, backend, AI service, ads, tracking scripts, product telemetry, sync, external assets, content scripts, history import or incognito. The optional daily receipt reminder appears in the toolbar. Gentle website alerts independently offer optional system notifications. No blocking, streaks, rewards for volume or social graph. Never infer human attention, intent, identity or productivity.
- One toolbar popup and one extension-owned page with welcome, overview, private receipt, sharing, Weekly Wrapped and settings. Keep the controls quiet and make original illustrated characters central to the brand. See [design](DESIGN.md).
- [Architecture](ARCHITECTURE.md) defines estimates and storage. [Privacy](PRIVACY.md) defines consent and disclosure. The approved defaults are measurement hypotheses pending real Brave and Chrome tests. No adoption, compliance or accuracy claims follow from this plan.

## First run to first return

1. Before installation, explain the permission warning and the single purpose in the store listing. On first install open one welcome page. Its state is also reachable from the popup if dismissed. Updates never reopen it for marketing.
2. Show the fictional sample, the [short disclosure](PRIVACY.md), reporting zone, exclusions and history options. Offer an unchecked “Keep my year in numbers” choice. **Start tracking** requires an affirmative action. **Maybe later** or closing leaves it off. Starting on this extension page records no browsing.
3. Explain “Visit a website, then open the toolbar icon to see your first line.” A first positive interval produces a real result, even under one minute. No arbitrary unlocks or history import.
4. On return, show the latest estimate, contributors and one observation. Offer a fair comparison when possible. On the first voluntary visit after Monday, offer the previous week's recap inline when eligible.
5. **View receipt** opens the full private version. **Make a shareable receipt** and **Share personality** lead to separate safe previews. Only a deliberate save or Share image action uses the reviewed PNG. Save PNG downloads the file locally. Share image opens the verified browser/OS file-sharing chooser where available, with the destination and final sharing chosen by the user. If unavailable, provide Save PNG and concise manual-sharing guidance. No automatic saving, clipboard writes, publication, referral identifiers, hosted share links or transfer service.

## What counts

| User-facing metric | Operational meaning |
| --- | --- |
| Estimated browsing time | Accepted intervals in one focused regular web tab while the device reports active within 3 minutes, or while qualifying foreground audio continues. Idle choices are 1, 3, 5 and 10 minutes. Foreground audio is on by default and can be disabled. No background credit or double counting. |
| Site | Registrable domain under an ICANN suffix. Group all subdomains, including hosted tenants, to reduce identifying detail. Show exactly what an exclusion covers. Skip IPs, local-only names, unrecognized suffixes and internal schemes. Public domains can still identify people. |
| Sites visited | Distinct sites with positive accepted time. Union across days. Zero-duration switches add nothing. |
| Visits | Daily entries into a qualifying site with positive time. A reload, same-site tab switch or hour boundary within the day adds none. Return from another site, a break or a new reporting day starts another. Sum daily visits for weeks. Label as “Site visits” with definition, never page views. |
| Tabs opened / closed | Observed creation and removal events in eligible normal windows while enabled. Include blank and background tabs, even if never viewed. Exclude identifiable extension-created tabs, replacements and moves. Restores or automation may count. No URL needed. Opens and closes are independent, even across activation dates. Exclusions do not suppress these pooled counts. |
| Longest stretch | Longest continuous accepted run across eligible sites, broken by missing evidence, idle without qualifying sound, blur, exclusion, pause or day boundary. Weekly value is the longest daily stretch. |
| Hourly / daily / weekly | Site-independent clock totals, reporting dates, and Monday–Sunday weeks. Use the device zone captured at activation, shown in settings. Travel does not move old activity. Reset to change the reporting zone in V1. |

Totals use raw milliseconds. Round down once for display, use “<1 min” for positive sub-minute time. Item lines can differ from the displayed total through rounding. A blank date means no record, never proof of zero use.

**Limits.** Browser-reported sound is a clue, never proof anyone is listening. Quiet reading, muted lessons, silent parts of calls and picture-in-picture can be missed. Autoplay or walking away can inflate time. Lock, focus loss and unverified gaps override audio. Explain these trade-offs near settings and totals. Report time credited solely because of audio as a subset in the private estimate explanation.

**Comparisons.** At 14:37 compare through 14:30 on both dates. If tracking started at 14:03 yesterday, compare 14:15–14:30 and print that window. Use the common continuous run of complete, comparable 15-minute buckets ending at the cutoff (requiring matching measurement rules and comparison semantics, plus cumulative unobserved sampling latency within the 15 s/quarter tolerance). Do not bridge gaps, mix different rules, compare offset-transition dates or silently extrapolate. If unavailable, explain why. Hero totals still cover all accepted time. For weeks require comparable complete preceding days and the matching current-day window. Compare finished weeks only with complete like periods. Display absolute differences without good/bad colors.

## Required surfaces

- **Popup** shows status and one-click pause/resume, today, matched delta, three leading sites and proportional strip including remainder, tabs opened, site count, optional observation, **View receipt**, overview and settings. No scroll in the reference layout. Off, waiting, paused and error states replace misleading numbers or actions. Temporary eligibility explanations appear on the full private pages, while the popup shows the tracking state and actionable errors.
- **Overview** defaults to today. Switch day/week, go back/forward, pick a retained date, return to today. Display total, comparison, one 24-hour or seven-day plot with textual equivalents and hour-range/duration tooltips, site list with time, share and visits, tab counts, longest stretch and optional character. Select a weekly column to inspect a date. Missing days are marked. Offer the receipt for the selected period and exclusions from site rows. Private site and time-table durations retain the stored second and millisecond precision, with exact active-mode and sound-only totals available in Overview. Receipt and public print typography retain compact minute labels.
- **History** uses one date navigator. Detailed history defaults to 90 reporting dates including today, with 7, 30 and explicit 365-day alternatives. Regenerate receipts from retained detail. Label missing, in-progress and partial coverage. Never reconstruct expired website rows from summaries.
- **Settings** includes stop/resume, estimate rules, zone, appearance, voice and site humor, exclusions, both retention choices, deletion by date, reset and optional receipt reminder. Show losses before shortening retention. **Keep my year in numbers** is separately opt-in, initially off. Retain domain-free daily totals for 400 reporting dates beginning the reporting day after opt-in, including today in the rolling window. Disabling deletes the summary archive after confirmation. No retroactive collection. No annual presentation in V1. Optional tracking diagnostics in Data & privacy use local encrypted, site-free daily aggregates for up to seven reporting dates, disabled by default, with explicit export and clear controls.
- **Private receipt** shows period, coverage, every recorded site and time, total, tabs, distinct sites, a permitted observation and any earned personality with evidence. Private views can show site names. Use local cached favicons in the popup and overview after the documented favicon gate passes, with monograms for unavailable icons. No direct print of private data through the share action.
- **Share editor** starts with Numbers only. An earned personality illustration, fixed title and caption may accompany the numbers, and can be removed before saving. Highlights proposes up to three recorded websites with the most browsing time, skipping excluded sites, for explicit group approval. Choose websites allows individual selections. Never silently select, persist or re-add names. Show selected names, pooled remainder, visible name count, “Totals include hidden sites” when applicable, incomplete coverage information and final preview in the private editor. Public receipts use the estimated browsing time label, period (including “so far” when ongoing), Other sites row when some names are visible, and the footer “Your internet, itemized.” Site-specific public copy requires a separate affirmative choice tied to a visible site. Clear related copy on removal. Original, Midnight and Terminal each support Story 9:16, Portrait 4:5 and Square 1:1. Export the reviewed bitmap only. Offer a social-ready format chooser and a distinct Share image action alongside Save PNG. Native share hands only the reviewed PNG to the device chooser when verified; manual upload of the saved PNG is the universal fallback.
- **Personality only** is a first-class alternative from the character or recap. Share the original illustration, name, fixed playful caption and wordmark only. No date, evidence, site, totals, usage-derived line or hidden payload. Explain that the title itself may suggest a habit. No fabricated character if ineligible.

## Local voice and the eight personalities

Use deterministic, versioned rules on recorded aggregates. The following initial cutoffs and tie order are testable design choices. Require ≥30 minutes, ≥3 distinct sites and ≥5 daily site visits summed over the period. Weeks also require three dates with positive time. Award personalities using accepted recorded aggregate statistics alone, including ongoing and partial historical periods. Keep coverage labels in the private receipt and editor and describe an ongoing pattern as “so far.” The complete-quarter coverage requirement belongs to fair comparisons. Apply the first match. When none fits, omit gracefully.

| Character | Evidence for private explanation | Original illustration |
| --- | --- | --- |
| The Night Owl | ≥40% of time between 22:00 and 05:00 in the reporting zone | Owl lit by a laptop |
| The Tab Collector | ≥30 opens per recorded active date on average | Magpie carrying a fan of browser tabs |
| The Rabbit Holer | One site ≥65% of time | Rabbit diving through a browser window |
| The Regular | ≥8 visits, one site ≥50% of visits | Pigeon back on its favorite windowsill |
| The Deep Diver | Longest daily stretch ≥45 minutes | Helmeted diver descending through windows |
| The Explorer | ≥10 sites and sites/visits ≥0.7 | Compass on walking boots |
| The Channel Surfer | ≥6 sites and ≥12 visits per recorded hour | Surfer riding a folded slip |
| The Minimalist | 3–4 sites and ≤6 visits per recorded hour | Tortoise carrying a single tab |

Keep names playful and period-specific. Never infer social activity, purchases, health, beliefs, relationships or content. Artwork, character aliases and eligibility are reviewable as one set. Provide a short evergreen caption and evidence separately. Never expose statistics as part of a personality-only caption.

**Voice.** Funny by default, Wholesome, Minimal or Off. Off removes observations everywhere. Private site humor defaults on with disclosure and an independent switch. Use a small bundled, editorially reviewed catalogue of mainstream exact canonical keys, starting with 12–20 at public launch. No lookup, classification, raw domain insertion or matching by substring. A familiar brand is never a privacy guarantee. Use only supported facts, such as “YouTube owes you a loyalty card” after ≥60 minutes on youtube.com. No claims about what was watched, bought, searched or typed. If disabled, unknown or unsuitable, fall back to aggregate copy.

Require ≥5 recorded minutes for observations. Prefer an eligible fact different from the preceding period where possible. Rotate at least three reviewed variants per supported fact and tone by date or week ordinal, with stable tie order and pluralization. For ≥12 opens, Funny might read “47 tabs. The tab bar has switched to fine print.” Wholesome might read “47 tabs and room for curiosity.” Minimal reads “47 tabs opened.” Avoid duplicating the evidence line. No additional behavior log. Sharing uses fresh approved inputs, never a copy of the private sentence.

## Weekly Wrapped

Use four manually navigable scenes for a completed Monday–Sunday period with at least three active dates. Show recorded coverage. (1) Week total and a valid change if available. (2) Regular sites and one supported shift. (3) Character and evidence, or a factual highlight if ineligible. (4) Private weekly receipt with intentional sharing options. Use retained detail only. Skip unsupported claims and use a normal weekly receipt when the story is too thin. No autoplay, recap notifications or separate archive of snapshots.

## Retention and discovery hypotheses

Daily comparison is a central return reason. The owner wants to understand where browsing time goes and check the day's receipt in the evening. The user authorized an opt-in daily receipt reminder with a default time of 22:00 in the fixed reporting zone. In Settings the person can enable the toolbar reminder, change the time, or disable it. At most once per reporting date with positive recorded browsing time while tracking is on, mark the toolbar icon with a coral dot. For the private 0.5.12 test build only, saving a different future time today re-arms the reminder for another attempt on the same reporting date. If an active regular website and foreground window can be verified and there is no pending site intervention, attempt to open the native toolbar popup once. Use the generic invitation “Your daily receipt is ready.” Website details require a deliberate Show today’s summary or View receipt action. The dot remains when the popup is dismissed, the browser is in the background or automatic opening fails, until the reminded date is viewed or superseded by the next eligible reminder. View receipt opens that private daily receipt. Pause, disable, a changed time, deletion of the reminded date, retention expiry and reset cancel the pending nudge. Resume restores an enabled choice. Missed or materially delayed reminders are skipped. The reminder uses no system notification permission.

Day 1 provides curiosity and a real first line. Day 2 offers yesterday and a comparable window. Day 7 or the first eligible Monday brings a story. Day 30 and 90 add context through existing history and comparison controls. The optional archive can support later annual trends, never exact annual sites or annual unique counts after detail expires.

Competing trackers and recap tools show feature overlap. Store counts establish neither active use nor demand for sharing browsing habits. Test whether people value the private answer, recognize the illustrated brand at phone size and choose to share a character or selected highlights despite desktop-to-phone friction. Use [voluntary validation and distribution gates](ROADMAP.md). No growth forecast, tracking links, forced posts or pressure to browse more.

**Private recovery exception (0.5.9).** The owner explicitly selected the recovered estimate as the main private receipt for one reporting date. A visibly labeled attachment presents Brave-reported foreground duration and the separate rough navigation-gap estimate at their original precision. They may overlap and cannot be summed reliably. The separately available recorded receipt continues to use accepted intervals. Recovered figures never affect measurement, budgets, comparisons, personalities, Weekly Wrapped, public sharing or archives.
