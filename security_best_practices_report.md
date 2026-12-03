# Security Review Report

Date: 2026-10-02  
Scope: Next.js application, API routes, Supabase authorization/storage, Stripe webhook and billing boundaries, scheduled jobs, browser security policy, secrets handling, and dependencies.

## Executive summary

The application has strong baseline controls: server-side Supabase session validation, family-scoped queries and row-level security, signed kid sessions, Argon2 PIN hashing, distributed throttling for family-code/PIN attempts, constant-time cron authentication, and Stripe webhook signature verification.

This pass fixed the application-layer gaps that could be addressed without changing production infrastructure. Two database hardening items remain and require explicit approval before a migration is created/applied.

## Findings

### Critical — authenticated parents can write billing entitlement columns (open)

The family update RLS policy scopes updates to the caller's family but does not restrict which columns can be changed. Because Supabase's data API is reachable with an authenticated user's token, a parent could update `subscription_status` (and related Stripe identifiers/dates) directly and bypass the paid-subscription gate.

Required remediation:

1. Revoke direct authenticated updates to billing-managed family columns.
2. Replace the broad family update path with a narrow database function or column-level grants for parent-editable fields such as the family name/settings.
3. Keep Stripe subscription fields writable only through the service-role webhook/billing code.
4. Verify the live grants and attempt a direct authenticated REST update as a negative test.

Status: migration prepared and transaction-tested against production with a forced rollback. Production application deployment must precede the final migration commit because the protected functions are moving to service-role-only execution.

### High — elevated database functions are executable too broadly (open)

`public.recalculate_child_balance`, `public.update_child_streak`, and `public.award_xp` are declared `SECURITY DEFINER` in older migrations without explicit `search_path` settings or revocation of default `PUBLIC` execution. A caller with database API access may be able to invoke these elevated functions outside the intended parent-approval workflow and modify child balance/XP/streak data.

Required remediation:

1. Move the application calls to the service-role client after the parent/family authorization check.
2. Add a migration that pins each function's `search_path`, revokes execution from `PUBLIC`, `anon`, and `authenticated`, and grants execution only to `service_role` where needed.
3. Verify the live database's function grants after applying the migration.

Status: migration prepared and transaction-tested against production with a forced rollback. Live inspection confirmed `anon` and `authenticated` currently have execute access to all four elevated functions, including reward approval.

### High — photo evidence used public-style URLs for a private bucket (fixed in code)

The `chore-photos` bucket is defined as private, but the upload handler returned `getPublicUrl()` output. The new flow stores only the object path and serves the image through an authenticated, family-scoped endpoint. Existing stored public-style URLs are normalized to their object paths for backward compatibility.

Files: `src/app/api/chore-photo/route.ts`, `src/app/api/kid-upload-photo/route.ts`, `src/lib/chore-photos.ts`, `src/app/actions/completion-actions.ts`.

### Medium — upload validation trusted browser metadata (fixed)

Uploads now enforce the bucket's 5 MB limit, accept only JPEG/PNG/WebP, verify each file's binary signature, generate random server-side names, and preserve the validated content type. SVG and GIF are not accepted.

### Medium — cookie-authenticated API mutations lacked explicit CSRF checks (fixed)

Kid login, photo upload, and push-subscription mutation routes now require a matching `Origin`. Stripe webhooks remain protected by Stripe signature verification; scheduled endpoints remain protected by the cron secret.

### Medium — missing browser security policy (fixed)

All routes now emit a Content Security Policy plus clickjacking, MIME-sniffing, referrer, and browser-permission controls. The policy permits only the origins currently required by the application. Next.js requires inline bootstrap scripts in this deployment, so `script-src` currently includes `'unsafe-inline'`; a nonce-based CSP is a future defense-in-depth improvement.

### Low — kid login disclosed which credential component failed (fixed)

Family, profile, missing-PIN, and wrong-PIN failures now use one generic response, reducing credential enumeration while retaining the existing distributed rate limits.

### Low — push subscription input/error handling was permissive (fixed)

Push endpoints now reject malformed JSON, require HTTPS endpoints, cap input lengths, enforce same-origin requests, and avoid returning raw database errors.

## Controls verified

- Parent session checks use `supabase.auth.getUser()` server-side.
- Kid sessions are HMAC signed, expiration checked, `HttpOnly`, `Secure` in production, and `SameSite=Lax`.
- Parent and kid actions scope records by family and/or child.
- Stripe webhook payloads are verified using the raw request body and webhook secret.
- Cron endpoints fail closed and compare bearer secrets in constant time.
- Supabase tables have row-level security policies in the tracked migrations.
- Secret-bearing environment files and Vercel metadata are gitignored.
- No dangerous HTML/DOM execution sinks were found in application code.
- Both production and full dependency audits report zero known vulnerabilities.

## Verification evidence

- `npm run lint` — pass
- `npx tsc --noEmit` — pass
- `npm run build` — pass; all 24 static pages generated and all dynamic routes compiled
- `npm audit --omit=dev --audit-level=low` — 0 vulnerabilities
- `npm audit --audit-level=low` — 0 vulnerabilities
- `git diff --check` — pass
- Local production server — security headers present
- Direct POST without `Origin` to kid login, photo upload, and push subscription — each returned HTTP 403

## Deployment status and rollback

These changes are local and uncommitted. They have not been pushed or deployed. The rollback is to revert the security-specific files in the eventual commit; no production data or schema has been changed by this pass.

## Database architecture and RLS migration

<!-- DATABASE_ARCHITECTURE:START -->

- Tables changed: no columns or data; write grants are removed from `families` and `parent_profiles` for `anon`/`authenticated`.
- Functions changed: balance recalculation, streak updates, XP awards, and reward approval use fixed empty search paths, fully qualified objects, and service-role-only execution.
- Migration safety: transactional, no table rewrites, no index builds, no backfill, and contains post-change assertions.
- Rollout order: deploy the matching server-only application calls, apply migration, run negative privilege tests, then smoke-test settings/onboarding and approval flows.
- PostgreSQL version: production reports 17.6, so PostgreSQL 18-only features are intentionally not used.

<!-- DATABASE_ARCHITECTURE:END -->

<!-- RLS_IMPLEMENTATION:START -->

- Row policies remain the tenant-isolation layer for reads and ordinary family data.
- Table grants now become an additional deny layer for server-managed family membership and subscription fields.
- Service-role operations remain server-only and occur only after application authentication and family checks.
- Live negative checks will verify authenticated users cannot write either protected table or execute any privileged function.

<!-- RLS_IMPLEMENTATION:END -->
