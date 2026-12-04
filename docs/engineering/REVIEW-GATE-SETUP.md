# Activate Unitall risk review gate

This repository uses a **conservative heuristic risk score**, not an automatic
semantic security review. The source of policy is
[REVIEW-RISK-POLICY.md](REVIEW-RISK-POLICY.md).

## Activate (repository administrator)

1. Review and merge PR #2 after evaluating the CI policy itself (minimum risk 76).
   GitHub only executes the trusted `pull_request_target` policy after the
   workflow and scripts land on the **default branch**. Until then this is code
   in a PR, not an active gate.
2. Install/connect an independently authenticated AI reviewer capable of reading
   the diff, tests, and business constraints. Configure repository Actions
   **variable** `UNITALL_AI_REVIEWER_LOGIN` to its exact GitHub login. This
   reviewer **must not be the author** of the PR. Do not put credentials into
   repository variables. Its own authentication and review workflow are separate
   integration work; a variable alone does not create an AI reviewer.
3. Under repository **Settings > Rules > Rulesets** (or Branch protection), for
   `main`, require pull requests and the check named
   `Unitall risk review gate / risk-gate`, plus Java/build/test/security checks
   when available. Prevent direct pushes and force pushes. The required status must be produced by the expected GitHub Actions integration (lock the expected source in branch rules).
4. Test with a **new** low-risk docs PR and a **new** high-risk billing/security
   PR; verify check output and approval for the exact HEAD SHA. Require a
   second verification after adding new commits.
5. Do not enable merge automation until the independent reviewer, required
   status checks, audit evidence, and CI permission controls are confirmed.

## Passing an approval

- If score **76..100**, the owner `mr-arashnm` reviews the PR and posts an
  authenticated comment consisting of exactly:
  `/unitall-approve <40-character-pr-head-sha>`
  (or approves the exact head commit from a different permitted account).
  GitHub does not allow the PR author to approve their own PR, hence the
  SHA-bound owner-comment alternative.
- If score **0..75**, the **separate AI reviewer identity** first performs
  independent review and posts exactly:
  `/unitall-ai-reviewed <40-character-pr-head-sha>`
  or an approval review bound to the same head commit. Its login must equal
  the configured `UNITALL_AI_REVIEWER_LOGIN` variable.
- Pushing a new commit changes the SHA and invalidates either attestation.
- Scoring uses both old and new paths for renames, treats changes to this
  policy or CI code as high risk, and blocks on missing/large GitHub responses.

Passing the risk gate is **necessary, not sufficient**: independent technical
review and required build, security, Oracle-specific, E2E, backup/restore and
release checks must remain separately enforced.

## Current limits

- This workflow publishes `unitall/risk-review` on the PR head SHA through the read-only policy runner with `statuses: write`; the status is **not active** before merging the workflow into main.
- This workflow does not create or run a Codex/AI reviewer.
- No GitHub ruleset, branch protection, reviewer identity or auto-merge is
  configured by adding these files. Configuration must be verified separately.
- The risk assessment is heuristic and can miss semantic changes; the separate
  reviewer must correct scores and evaluate linked/stacked PRs collectively.
- The policy does not automatically update the `Review Score` fields in Notion.
- Use the Notion sprint Go/No-Go review for real building data and payments.
