# Google sign-in and hosting

- **Type:** Decision.
- **Area:** Access and hosting.
- **Related tasks:** [KZ-E17-T01](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E17-google-sign-in-and-hosting/T01-decide-sign-in-and-hosting.md), [KZ-E17-T02](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E17-google-sign-in-and-hosting/T02-connect-kaizen-domain.md), [KZ-E17-T03](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E17-google-sign-in-and-hosting/T03-add-google-sign-in.md), [KZ-E17-T04](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E17-google-sign-in-and-hosting/T04-link-workspaces-to-accounts.md), [KZ-E17-T05](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E17-google-sign-in-and-hosting/T05-require-session-for-workspace-data.md), [KZ-E15-T01](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E15-accounts-and-csharp-api/T01-define-csharp-api-architecture.md).
- **Date:** 2026-12-13.
- **Status:** Approved by the owner on 2026-12-14. Partly replaced on 2026-12-26.

> Update of 2026-12-26 (KZ-E15-T01): [C# API and authentication](CSHARP-API-AND-AUTHENTICATION.md) replaces the sign-in library, the Google-only rule, the tables, the owner binding, and the separate API hosts. Its [replacement table](CSHARP-API-AND-AUTHENTICATION.md#replacements-and-references) lists what stays, section by section.

## Context

Kaizen has no accounts. Every read and write uses the fixed workspace of [Public mode with a single workspace](PUBLIC-SINGLE-WORKSPACE-MODE.md). The owner decided on 2026-12-10 ([KZ-E17](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E17-google-sign-in-and-hosting/README.md)):

- Google is the only sign-in method, and any Google account may sign up.
- Sign-in runs in the Next.js app now and does not wait for the C# API of KZ-E15.
- Vercel hosts Kaizen for now. A VPS or AWS may replace it later, so the app must not depend on features that only Vercel offers.

The C# API will later own accounts and sign-in (KZ-E15), and the rest of the backend after it (KZ-E16). By then Kaizen will have real users. Their accounts must survive that move. Their sessions need not: signing in with Google again costs one click.

Sources:

- [Database and ORM](DATABASE-AND-ORM.md): Prisma, Neon, and connection limits.
- [Branches and environments](BRANCHING-AND-ENVIRONMENTS.md): local, stable preview, and production.
- [Privacy and operations](PRIVACY-AND-OPERATIONS.md): cookie rules, secrets, logs, no third-party SDK, and the gate before public sign-up.
- `fradelli/playbook: docs/decisions/frontend-deployment-target.md`: the Fradelli cookie and origin rules already used by Suna.
- `fradelli/nestjs-suna-api: src/modules/auth/`: the Google token checks and the account model to mirror.

`docs/decisions/CSHARP-API-AND-AUTHENTICATION.md`, which the task lists as an input, does not exist. KZ-E15-T01 would have written it and has not run. This decision is therefore the first sign-in decision of Kaizen, and KZ-E15-T01 starts from it.

## Decision

### 1. Library

Kaizen uses [`openid-client`](https://github.com/panva/openid-client) (v6) for the Google OpenID Connect flow, plus a small session module of its own over Prisma.

| Option | Assessment | Result |
| --- | --- | --- |
| `openid-client` + own sessions | Certified OpenID Connect relying party (Basic profile). Handles discovery, PKCE, `state`, `nonce`, the code exchange, and ID token validation. Kaizen owns the tables and the session code. | **Chosen** |
| Better Auth | Complete framework with a Google provider, Prisma adapter, database sessions, and rate limiting. Table and column names can be remapped. Per its database documentation, the session table keeps the session token itself, which is also the cookie value, so a database leak yields usable sessions. Its `user`, `session`, `account`, and `verification` model would have to be reproduced or migrated by the C# API. Vercel acquired it in July 2026. | Rejected: more surface than one Google sign-in needs, and a data model owned by the library |
| Auth.js v5 | Since September 2025, maintained by the Better Auth team for security and urgent fixes only. The project points new work to Better Auth. v5 is still in beta. | Rejected |

Reasons for the choice:

- The schema stays Kaizen's own, in the conventions the C# API can map without translation.
- The protocol work, which is where security mistakes happen, stays in a certified library. Kaizen writes no cryptography: it uses `crypto.randomBytes` and SHA-256 from Node.js.
- It mirrors the Suna model (account, external identity, hashed session token), so one design serves both products in C#.

The cost is that Kaizen owns about two route handlers and a session module, and their tests. KZ-E17-T03 carries those tests.

### 2. Google flow

- **Flow:** OpenID Connect authorization code flow with PKCE, `state`, and `nonce`, entirely on the server.
  - `GET /auth/google` starts it.
  - `GET /auth/google/callback` finishes it.
  - The sign-in button is a link to the start route, not a form.
- **Scopes:** `openid email`. Kaizen needs no name or photo from Google.
- **Checks on the ID token:** issuer, audience (the Kaizen client ID), expiry, and `nonce`. `openid-client` performs them.
- **Account rules:**
  - `email_verified` must be `true`, otherwise there is no session.
  - The account is found by the Google subject (`sub`), never by email alone. The email is stored and updated as contact data, not as identity.
- **Return path:** the return path after sign-in accepts internal application paths only.

The Google Identity Services button, which Suna uses, was rejected for Kaizen. It loads a Google script and iframes, so the Content Security Policy would have to allow `https://accounts.google.com/gsi/` in `script-src`, `frame-src`, `connect-src`, and `style-src`. That contradicts the rule against third-party SDKs in [Privacy and operations](PRIVACY-AND-OPERATIONS.md#segurança-de-aplicação). The redirect flow leaves the current CSP unchanged.

### 3. Sessions

- **Where sessions live:** in PostgreSQL, table `auth_session`.
- **Token:** a random token of 32 bytes, encoded as base64url, is the cookie value. The table stores only its SHA-256 hash, as 64 hexadecimal characters, so a database copy opens no session.
- **Inactivity expiry:** 30 days. Each authenticated request extends it, writing at most once every 24 hours.
- **Absolute expiry:** 90 days after sign-in, within the 90-day maximum of [Privacy and operations](PRIVACY-AND-OPERATIONS.md#cookie). After it, the person signs in again.
- **Sign-out:** a Server Action, with the existing origin check. It sets `revoked_at`, deletes the cookie, and redirects. A revoked or expired session reads and changes nothing.
- **Session data:** no IP address and no user agent. Kaizen lists no devices in this epic.
- **Cleanup:** the sign-in path deletes rows that expired or were revoked more than 30 days earlier. No scheduled job is required.
- **No JWT:** with one server, an opaque session checked in the database is simpler and revocable at once. JWT enters only with the C# API, if KZ-E15-T01 chooses it.
- **Where the check happens:**
  - The real check runs in the data access layer. A workspace resolver reads the session, then the membership, then the workspace. Use cases keep receiving a workspace context, as today.
  - `proxy.ts` (the Next.js 16 name for middleware) may only redirect visitors without a cookie. It authorizes nothing.

### 4. Cookies

| Cookie | Local | Stable preview and production |
| --- | --- | --- |
| Session | `kaizen_session` | `__Host-kaizen_session` |
| Sign-in transaction (`state`, PKCE verifier, `nonce`, return path) | `kaizen_oauth` | `__Host-kaizen_oauth` |

- **Both cookies:** `HttpOnly`, `SameSite=Lax`, `Path=/`, and no `Domain` attribute (host-only).
- **`Secure`:** on in stable preview and production. Off locally, where the app runs on `http://localhost`.
- **Expiry:** the transaction cookie lives 10 minutes and is deleted at the callback. The session cookie's `Max-Age` ends at the absolute expiry.
- **`SameSite=Lax` and the callback:** the browser still sends the transaction cookie on the top-level `GET` that returns from Google.
- **Browser storage:** no session data in `localStorage` or in cookies readable by JavaScript.

### 5. Tables

Table names follow the current Kaizen conventions: singular `snake_case`, UUID keys, and `timestamptz`. KZ-E17-T03 and KZ-E17-T04 define the columns and the migrations within this shape:

| Table | Holds | Key rules |
| --- | --- | --- |
| `account` | The person: email, timestamps, status | — |
| `account_identity` | The Google subject of an account | Unique `(provider, subject)` and unique `(account_id, provider)` |
| `auth_session` | Hashed session token and expiry | Unique `token_hash` |
| `workspace_membership` | Which account owns which workspace | `role` is `owner`; one membership per account in this epic |
| `auth_rate_limit` | Sign-in and sign-up limits not tied to a workspace | Windows that expire |

No column belongs to a library. The existing `pairing_rate_limit` stays tied to a workspace and is not reused.

### 6. The owner's account

- `OWNER_GOOGLE_SUBJECT` holds the owner's Google subject. It is a secret by correlation: it is set per environment on the server and is never committed.
- On the first sign-in whose subject matches, one transaction:
  - creates the account and the identity;
  - creates the `owner` membership on the existing workspace that `PERSONAL_WORKSPACE_ID` names.
- That step is idempotent and runs only while that workspace has no membership.
- Every other new account receives a new empty workspace in the same transaction.
- After KZ-E17-T05, `PERSONAL_WORKSPACE_ID` stops resolving requests. KZ-E17-T04 decides when it is removed.

### 7. Limits for open sign-up

- **Google requirement:** each account needs a Google account with a verified email.
- **Limits:** kept in `auth_rate_limit`, in PostgreSQL rather than in a Vercel firewall, so they survive a move to a VPS.
  - 20 sign-in starts per client IP address per 15 minutes.
  - 3 new accounts per client IP address per 24 hours.
  - 100 new accounts per 24 hours across Kaizen.
  - These are starting values, set by configuration.
- **IP addresses:** an IP enters a bucket key only as HMAC-SHA-256 with the server secret `RATE_LIMIT_KEY`. It is never stored in clear and never logged.
- **Switch:** `SIGN_UP_ENABLED` turns the creation of new accounts on or off. The owner's account and existing accounts always sign in.
- **Gate:** [Privacy and operations](PRIVACY-AND-OPERATIONS.md#evolução-para-contas) allows public sign-up only after a privacy policy, account deletion, data export, and abuse limits exist. This decision keeps that gate. Production runs with `SIGN_UP_ENABLED=false` until the other three exist. Preview may enable it with synthetic accounts.

### 8. Hosting constraints

Kaizen uses no Vercel-only feature today:

- no `vercel.json` and no `@vercel/*` package;
- no Edge runtime;
- no Vercel deploy workflow in `.github/workflows/`.

The Next.js features it uses run the same way outside Vercel:

| Feature | On Vercel | On a VPS or AWS |
| --- | --- | --- |
| Next.js server | Vercel Functions | `output: "standalone"` in a Node.js container behind a reverse proxy (Caddy) |
| `next/image` | Vercel image optimization | Next.js built-in optimization with `sharp`, on the same server |
| `revalidatePath` | Vercel data cache | Works on a single instance. Several instances need a shared cache handler; avoid them until then |
| `proxy.ts` | Runs on Vercel | Runs in the Node.js server |
| Custom domains and TLS | Vercel | Caddy with automatic TLS |
| Environment variables per tier | Vercel environments | One environment file per tier, outside Git |
| Logs | Vercel runtime logs | Docker logs with rotation |
| Per-pull-request previews | Generated URLs | No equivalent. Google sign-in does not work on generated URLs anyway (below) |

Rules from now on:

- No `@vercel/*` package, Vercel KV, Blob, Cron, Analytics, or firewall rule carries product or security logic.
- Rate limits, sessions, and scheduled cleanup live in the app and PostgreSQL.
- Generated Vercel URLs are not Google origins or redirect URIs. Google sign-in is tested locally, in the stable preview, and in production. A generated preview still renders, but its sign-in fails by design.

### 9. Domain layout

| Tier | App | Google redirect URI | Reserved for the C# API |
| --- | --- | --- | --- |
| Local | `http://localhost:3000` | `http://localhost:3000/auth/google/callback` | `http://localhost:5000` |
| Stable preview | `https://preview.<kaizen-domain>` | `https://preview.<kaizen-domain>/auth/google/callback` | `https://api.preview.<kaizen-domain>` |
| Production | `https://<kaizen-domain>` | `https://<kaizen-domain>/auth/google/callback` | `https://api.<kaizen-domain>` |

- **`<kaizen-domain>`:** the domain the owner buys (external condition of KZ-E17-T02). On 2026-12-14 no domain was bought yet, so this layout fixes the addresses relative to it. KZ-E17-T02 records the purchased name here.
- **`www.<kaizen-domain>`:** redirects to the apex.
- **Registrar:** Registro.br if the domain is `.com.br`. DNS stays at the registrar, so a move from Vercel to a VPS changes records, not the registrar.
- **Same registrable domain for app and API:** cookies stay `SameSite=Lax` when the C# API arrives, as in the Fradelli frontend deployment decision.

### 10. Preparation for the C# API

What this decision keeps ready for KZ-E15 and KZ-E16, without building any of it now:

- **Accounts survive:** `account`, `account_identity`, and `workspace_membership` are ordinary tables in the Kaizen conventions. The C# API maps them with EF Core over the existing schema.
- **Sessions may survive:** the session token is opaque and only its SHA-256 hash is stored. The C# API can accept existing sessions by reading the same table, or the owner can choose one forced sign-in at the switch. KZ-E15-T01 decides.
- **Google identity is stable:** accounts are keyed by the Google subject. A new OAuth client, or a callback on the API host, does not change who the person is.
- **Boundaries hold:** use cases receive a workspace context and know nothing of cookies or Google. The resolver is the only part that changes when the session moves to the API.

## Consequences

- KZ-E17-T03 adds `openid-client` and the session module, the account, identity, and session tables, the two routes, and sign-out. Its tests cover:
  - a missing, expired, revoked, or altered session;
  - an unverified Google email;
  - a wrong `state` or `nonce`;
  - an external return path.
- **New server variables:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `OWNER_GOOGLE_SUBJECT`, `RATE_LIMIT_KEY`, and `SIGN_UP_ENABLED`. Each is set per environment and none uses the `NEXT_PUBLIC_` prefix. `APP_ORIGIN` builds the redirect URI.
- **Retired variables:** `SESSION_SECRET` and `OWNER_EDIT_TOKEN_HASH` from [Privacy and operations](PRIVACY-AND-OPERATIONS.md#variáveis-e-segredos) belonged to device pairing. They are not introduced.
- **Unchanged:** the Content Security Policy in `next.config.ts`.
- **Gap for the owner:** no roadmap task covers the privacy policy, account deletion, or data export. Until they exist, public sign-up stays off in production (section 7).
- **Gap for the owner:** [KZ-E15](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E15-accounts-and-csharp-api/README.md) still describes invitations, magic link, and public sign-up as out of scope. That contradicts the owner's decisions of 2026-12-10, and KZ-E15-T01 has to revise it.

## Replacements and references

This decision replaces:

- in [Privacy and operations](PRIVACY-AND-OPERATIONS.md):
  - device pairing (`Pareamento do dispositivo`);
  - its session cookie (`Cookie`);
  - the generated `*.vercel.app` production URL without a domain (`Provedores escolhidos`);
  - the pairing variables;
- [Public mode with a single workspace](PUBLIC-SINGLE-WORKSPACE-MODE.md), once KZ-E17-T05 requires a session for workspace data.

Both documents carry a note that points here. Their original text is kept.

External references, checked on 2026-12-13:

- [`openid-client`](https://github.com/panva/openid-client): v6 API and OpenID certification.
- [Better Auth database concepts](https://better-auth.com/docs/concepts/database): session table and field mapping.
- [Auth.js is now part of Better Auth](https://better-auth.com/blog/authjs-joins-better-auth).
- [Vercel acquires Better Auth](https://vercel.com/blog/vercel-acquires-better-auth).
- [Google Identity Services setup and CSP](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).
- [Next.js `proxy.ts`](https://nextjs.org/docs/app/api-reference/file-conventions/proxy).
