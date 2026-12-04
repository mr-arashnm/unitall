# Unitall engineering context

Unitall is a **building-management platform**. Its domains are identity,
property, billing, facilities, operations and communications.

## Read before changing code

1. `docs/java-migration/PLAN.md` and the assigned Notion task.
2. `docs/java-migration/AUDIT.md` for source evidence and defects that must not
   be copied as compatibility requirements.
3. `docs/java-migration/ADR-001.md` and `HANDOFF.md`.
4. Instructions in any narrower directory, and the current user's directions.

The task tracker and private engineering hub are linked in the project conversation.

## Current target

- Java **25**; Hibernate ORM **8.0.0.CR2** (pre-release, not GA).
- Spring Boot composition/HTTP; native Hibernate `SessionFactory` initially.
- Oracle persistence. H2 is a test adapter environment, not Oracle proof.
- Modular monolith, feature-oriented packages, explicit transaction boundaries.
- New code lives in `backend-java/`; legacy `backend/` and `frontend/` are the
  migration reference until a documented route-by-route cutover.
- Do not silently downgrade Hibernate, use Spring Data JPA with an unverified
  override, or introduce a second complex/building hierarchy based on broken
  Django queries.

## Code and correctness

- Keep `unitall-core` free of Spring, Hibernate, Jakarta Persistence and JDBC.
- Domain snapshots and persistence entities are distinct. Prefer records and
  small cohesive interfaces at real boundaries; avoid generic CRUD services.
- Authorization must use the authenticated actor and the resource's actual
  building. Client-supplied identity headers are not credentials.
- Monetary values are exact integral Rial in the new Go-compatible contract.
  Check positivity and overflow; never infer the currency of imported Django
  balances. Calendar/currency provenance must be resolved during ETL.
- State mutation, financial audit/outbox and idempotency belong in the same
  transaction. External notifications/payment-provider calls do not belong
  inside that database transaction.
- Production schema changes are versioned migrations; Hibernate validates.
- Test the behavior being changed, especially tenant scope, rollback,
  concurrency and idempotence. Do not claim a test ran when it was skipped.

## Branch and multi-agent workflow

- One task, one branch: `codex/utl-NNN-short-name`; tests travel with the task.
- One worktree per concurrently active agent. Never change another agent's
  checkout, reset its work, or rebase a shared branch without coordination.
- Record base commit and file ownership before coding. Coordinate shared port
  signatures before dependent adapters. Use stacked branches when required.
- Root coordinator handles remote branches/PRs and integration. Contributors
  report their local commit, exact test command/result, known limits and next
  dependency. Current explicit user authorization always governs publication.
- `In review` means implementation is reviewable; `Done` requires the task's
  acceptance gates and the team's completion criterion. Planned is not built;
  built is not Oracle-tested; reviewed is not deployed.
- Leave a concrete handoff in Notion and repository docs. Never place secrets,
  personal data, local credentials, build output or downloaded JDKs in Git.
