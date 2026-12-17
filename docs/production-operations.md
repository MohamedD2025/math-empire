# Math Empire — Production Operations

This document describes operational checks for the deployed Math Empire application. It is a runbook, not a claim that every external platform setting has already been enabled.

## Runtime and release architecture

- **Application:** TanStack Start, React, TypeScript, deployed on Vercel.
- **Identity and data:** Supabase Auth, Postgres, Storage, and Row Level Security (RLS).
- **AI:** server-side MODY integration. Keep provider keys and all privileged credentials on the server.
- **Source control:** GitHub. Pull requests and pushes run verification and security workflows.
- **Production URL:** https://math-empire-two.vercel.app
- **Liveness endpoint:** \`GET /api/health\`. It returns only \`{"status":"ok"}\` and disables caching.

The health endpoint is a **liveness** check only. It confirms the app handler responds; it does not certify Supabase, AI-provider, push-delivery, or storage availability.

## Required release checks

Before a release:

1. Review the commit and its changed files.
2. Require the verification workflow to pass: unit tests, the configured TypeScript lint scope, service-worker syntax check, and production build.
3. Review CodeQL results and dependency-review findings. Resolve high-severity dependency findings before release.
4. Confirm the Vercel deployment was built from the exact reviewed commit and reached **Ready**.
5. Smoke-test sign-in, a representative test, the daily challenge, the vault, MODY, profile, chat/community, certificates, and mobile navigation.
6. Confirm the production alias resolves to the intended deployment.

After a release:

1. Request \`GET /api/health\` and expect HTTP 200 with \`{"status":"ok"}\`.
2. Check Vercel runtime errors and GitHub Actions results for the release commit.
3. Confirm the release notification workflow completed successfully, when push notifications are configured.
4. Recheck the key user journeys and report any regression immediately.

## Environment and secret handling

Use \`.env.example\` as the source of truth for the baseline Supabase variable names. Additional server-side integrations may require provider-specific variables documented next to their implementation.

- Browser-visible values must be limited to explicitly publishable configuration such as the Supabase URL and publishable key.
- Keep \`SUPABASE_SERVICE_ROLE_KEY\`, teacher authorization secrets, AI provider keys, and VAPID private keys server-only.
- Set the same intended environment values independently for Vercel Production, Preview, and Development.
- Never paste secret values into issues, logs, screenshots, source files, or chat messages.
- Rotate a credential if it is exposed; do not merely delete it from the latest commit.

## Data protection

- Preserve user-scoped RLS policies and owner checks for storage objects.
- Never move service-role access into browser code.
- Do not change database migrations or RLS policies as part of routine frontend performance work.
- Confirm Supabase backups and point-in-time recovery settings in the Supabase dashboard. Perform and record a restore test before relying on a recovery target; this repository cannot prove that backups are enabled.
- Establish retention periods for chat attachments, uploaded questions, user records, feedback, and operational logs with the service owner.

## Incident response

### Application errors or elevated 5xx responses

1. Identify the affected deployment and the first failing timestamp.
2. Inspect Vercel runtime logs and the matching GitHub Actions run.
3. Check whether the issue is isolated to a route, a provider, or the whole application.
4. For a bad release, roll back to the last known-good **Ready** production deployment in Vercel.
5. Verify the production alias, liveness endpoint, authentication, and critical user journeys after rollback.
6. Record the cause, impact window, mitigation, and follow-up work.

### Credential exposure

1. Revoke or rotate the exposed credential at its provider.
2. Update the corresponding Vercel environment variable in the correct environments.
3. Redeploy the application.
4. Review access logs and repository history; removing a value from the current file is not sufficient.

### Data integrity issue

1. Stop further destructive changes.
2. Preserve relevant logs and timestamps.
3. Identify the affected records and scope before attempting repair.
4. Use the approved Supabase recovery process; do not improvise direct production SQL changes.

## Operational controls to finish in provider dashboards

These controls require repository-owner or project-admin access and cannot be safely enabled by a source-code commit alone:

- Protect the production release branch: require pull requests, passing verification/security checks, and block force pushes/deletions.
- Enable GitHub private vulnerability reporting and review repository security alerts.
- Configure Vercel Web Analytics or an approved privacy-conscious analytics provider.
- Configure an external uptime monitor for \`/api/health\` and alert on repeated failures, not a single transient timeout.
- Review Vercel deployment access, team membership, and production environment-variable permissions.
- Verify Supabase backup/PITR settings, retention, and a successful restore exercise.
- Define an agreed service owner, on-call contact, recovery objectives, and load-test limits before running production-scale traffic tests.

## Known boundaries

A green build is not proof of real-device performance, database backup recoverability, full browser compatibility, or capacity under peak traffic. Run representative mobile tests and controlled load tests in a staging environment before making availability or scale commitments.
