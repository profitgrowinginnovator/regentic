# Independent Regentic PR 14 browser and CLI review

The accepted source at 0c82c1b503beb46176900a732e9d5598d6f783f1 and [GitHub merge](https://github.com/profitgrowinginnovator/regentic/pull/14) a6a5a94795e7d4997134aee85088e35e99b8589e share tree 1167b7cb0e6c4dd216b1baec8d87d2334a3a7dc5. The clean source archive reproduced byte for byte. Cargo installed v0.1.2 in a new private prefix. This check covers the frozen source, with no claim about a separately built v0.1.3 package.

| Case | Result | Observation |
| --- | --- | --- |
| R1-A02 | PASS locally | Two independent synthetic invoice projects used separate Chrome profiles. Owners could not approve their own policies. Custom IDs, CLI upload, UI assessment and decision, CLI report, UI JSON, stored history and restart matched. |
| R1-A05 | PASS locally | Reassignment was denied without mutation. Previous approval became stale. Raising £2,140 to £2,200 moved only the £2,175 amount from Fail to Pass. Consent stayed Pass and the note stayed Fail. Replay reproduced the first report byte for byte. Both projects rejected separate evidence and finding changes on disposable copies. Text and JSON omitted the private strings. |
| R1-A07 | BLOCKED overall | Native install, restart, restore, 14 Rust tests and the functional suite passed. Both 390 and 1440 pixel runs reproduced all seven legacy results. Native shell issue below. Full mandatory R1 coverage and owner review remain outside this subset. |

The live browser comparison function correctly joined both real project histories across all six finding permutations and both case orders. These checks used reordered presentation data in memory. Each project screen presents one invoice.

**Security harness finding.** On this Mac, running sh forgegentic.verify/security.sh exited 1 with an unexpected unauthorised result at the first blocked assessment. The shell retains an environment assignment applied to a function after that function returns. A minimal role-variable test reproduced this distinction in [shell.log](shell.log). The script assigns unrelated credentials in its negative loop and assumes the owner context returns. Under Bash the same suite passed without edits, including HTTP, regulation, repository and invoice permissions checks. Restore owner credentials explicitly before the blocked checks or isolate temporary assignments in subshells.

The [assessment](assessment.json) records UTC times and selected log lines. Automation took 87 seconds from source preparation through the browser suite, including concurrent tasks. Human walkthrough time was not measured. No UX or owner decision, approval, publication or promotion took place.

The [report hashes and redacted findings](receipt.json), [first run](report-1.json), [replay](replay.json), [second run](report-2.json), [comparison](comparison.txt) and [permutations](permutations.json) exclude stored credentials, invitations, original evidence text and rationale. Keep browser profiles, videos and full logs local.
