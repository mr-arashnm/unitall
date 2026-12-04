# Unitall change-risk review policy

Policy source: https://app.notion.com/p/42c464816a0181d8929fccf4a055286c

For each proposed PR, calculate a **final Review Score** 0..100 from the
actual diff and execution evidence. This is **change risk**, not task priority,
progress or quality. A provisional task estimate does not authorize merge.

| Dimension | Points |
| --- | ---: |
| Financial, authorization, privacy, regulatory impact | 0..30 |
| Architecture / public contract impact | 0..25 |
| Blast radius / rollback difficulty | 0..20 |
| Uncertainty, missing or weak testing | 0..15 |
| Deployment / secrets / operational impact | 0..10 |

**Human review:** final score **>75** (76..100).
**Independent AI code review:** score 0..75, with required tests passing.
An independently reviewing agent must confirm both the score and evidence.

Use a **minimum final score 76** for changes to effective authentication,
authorization, monetary ledger or balance behavior, destructive/data-modifying
database migrations, CI secrets/permissions, or production/data-release
controls. Documentation or tests in these areas do not automatically inherit
this floor unless they alter sensitive behavior.

No merge, at any score, while mandatory tests fail, evidence is missing,
relevant Oracle validation is unrun, or review has unresolved blocking issues.
Score bundles of interdependent PRs at the change-set level, not as artificial
small slices to evade review. A new diff requires score re-evaluation.

The project owner resolves material product and architecture decisions
regardless of numeric score. Staging/production Go-No-Go is a separate gate.
Do not auto-merge without actual configured permissions, CI checks and
branch-protection controls.

## PR handoff template

```text
Task / PR / commit:
Financial-security risk /30:
Architecture-contract risk /25:
Blast radius-rollback /20:
Uncertainty-test evidence /15:
Deployment impact /10:
Raw total /100:
Critical change minimum applied?:
Final score /100:
Route: Human (>75) | AI (<=75):
Independent review: reviewer, findings, result
Actual test commands / outcomes:
Unmet gates:
Release decision:
```
