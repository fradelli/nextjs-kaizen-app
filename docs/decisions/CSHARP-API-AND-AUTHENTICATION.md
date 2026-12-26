# C# API and authentication

- **Type:** Decision.
- **Area:** Access and backend architecture.
- **Related tasks:** [KZ-E15-T01](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E15-accounts-and-csharp-api/T01-define-csharp-api-architecture.md), [KZ-E15-T02](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E15-accounts-and-csharp-api/T02-create-csharp-api-repository.md), [KZ-E15-T03](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E15-accounts-and-csharp-api/T03-implement-accounts-and-sessions.md), [KZ-E16-T01](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E16-backend-migration/T01-plan-migration-by-area.md), [KZ-E17-T03](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E17-google-sign-in-and-hosting/T03-add-google-sign-in.md), [KZ-E17-T04](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E17-google-sign-in-and-hosting/T04-link-workspaces-to-accounts.md).
- **Date:** 2026-12-26.
- **Status:** Proposed. The items under "Approved by the owner" are approved; the owner approves the rest by merging the pull request that adds this document.

How the Kaizen web app uses its C# API for authentication, and how the product modules move into that API later. For anyone who builds a KZ-E15, KZ-E16, or KZ-E17 task.

## Context

Kaizen has no accounts. Every read and write uses the workspace that `src/lib/security/workspace.ts` resolves from `PERSONAL_WORKSPACE_ID`.

### Approved by the owner

- 2026-12-25: sign-in runs in the C# API from the first release, and Next.js consumes it. The product modules stay in Next.js until KZ-E16.
- 2026-12-25: people sign in with Google, a magic link, or email and password. Signup is open after email verification, and only after the owner authorizes its activation.
- 2026-12-25: the technology and the four layers of the Suna C# API are the baseline.
- 2026-12-26: the session is one opaque token in a cookie, which the API checks on each request. It keeps the Kaizen limits of 30 days idle and 90 days in total. This differs from the Suna access and refresh tokens.
- 2026-12-26: the API uses the same PostgreSQL database as Next.js, with its own schema and role.

### Proposed here

- Accept with this document: the password hasher and policy, the common-password list, the linking rules, the request limits, the owner procedure, and the names and routes below.
- Still open: whether each environment's database is on Neon or on the VPS. The owner decides before KZ-E15-T08 for the preview and before KZ-E08-T06 for production.

## Architecture

The repository is `fradelli/dotnet-kaizen-api`. It holds one deployable API, a modular monolith on .NET 10 LTS with ASP.NET Core controllers, EF Core 10, and Npgsql.

| Project | Holds | May reference |
| --- | --- | --- |
| `Kaizen.Api` | Controllers, request and response types, HTTP errors, OpenAPI, and composition | The three below |
| `Kaizen.Infrastructure` | EF Core, email, the Google adapter, and the password hasher | `Kaizen.Application`, `Kaizen.Domain` |
| `Kaizen.Application` | Use cases, their results, and the ports they need | `Kaizen.Domain` |
| `Kaizen.Domain` | Entities and rules without input or output | Nothing |

- An architecture test checks the references. `Kaizen.Application` and `Kaizen.Domain` do not reference ASP.NET Core, EF Core, or Npgsql.
- Each project has one folder per module. `Auth` is the first module. A module calls another through a use case, never through its tables.
- A controller calls the use case directly. There is no mediator, generic repository, automatic mapping, or backend for frontend.
- Errors are Problem Details with `code` and `requestId`.
- `openapi/kaizen-api.json` is generated from the code. CI fails when it is out of date, and the web app generates its client from it.
- Tests use xUnit, `WebApplicationFactory`, and Testcontainers with PostgreSQL 18, the version Kaizen already uses.

## Data ownership

Each table has one writer and one migration tool.

| Data | Schema | Writer | Migrations |
| --- | --- | --- | --- |
| Accounts, identities, credentials, sessions, challenges, and sign-in limits | `auth` | C# API | EF Core, history in `auth.__ef_migrations_history` |
| Workspaces, memberships, schedule, training, and nutrition | `public` | Next.js | Prisma, history in `public._prisma_migrations` |

- **Roles:** the API has a migration role that owns `auth`, and a runtime role that only reads and writes its rows. Neither has write access to `public`. The Prisma roles have no access to `auth`.
- **Order:** a deploy step applies the migrations before the new version starts. The API never applies them at startup. The two histories are independent, so neither application waits for the migration of the other.
- **Account ID:** the API creates each account with a UUID version 7 that never changes. Changing the email or the sign-in method keeps it.
- **Workspace link:** `public.workspace_membership.account_id` holds that ID, is unique, and has no foreign key to `auth`. The API never writes a workspace, and Next.js never writes an account, so no operation writes to both.
- **First access:** Next.js creates the workspace and its membership in one transaction, on the first request of an account that has none. The unique `account_id` makes concurrent requests and retries reach the same workspace. If it fails, the person has an account and no data access, and the next request tries again.
- **Backup:** one backup covers both schemas, so its role also reads `auth`. A backup is personal data.
- **Local reset:** a Prisma reset can remove `auth` from a local database. Run the API migration command after it.

### Auth tables

Names follow the Kaizen convention: singular, `snake_case`, UUID keys, and `timestamptz`.

| Table | Holds | Key rules |
| --- | --- | --- |
| `account` | Normalized verified email, status, and timestamps | Unique email |
| `account_identity` | The Google subject of an account | Unique `(provider, subject)` and `(account_id, provider)` |
| `password_credential` | Password hash and credential version | One per account |
| `auth_session` | Token hash, method, and expiry | Unique token hash |
| `auth_challenge` | Purpose, token hash, and expiry of an emailed link | Unique token hash |
| `auth_rate_limit` | Counters by operation | Windows that expire |

## Session

### Contract

| Item | Value |
| --- | --- |
| Token | 32 random bytes, in base64url. The database keeps only the SHA-256 hash |
| Cookie | `__Host-kaizen_session`: `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, and no `Domain`. Locally, `kaizen_session` without `Secure` |
| Idle limit | 30 days. A check extends it, writing at most once every 24 hours |
| Total limit | 90 days after sign-in. The cookie `Max-Age` matches it |
| Rotation | Each sign-in creates a new token. The token does not change during the session |
| Stored about the device | Nothing: no IP address and no user agent |

Only the API creates, reads, extends, and ends a session. There is no `/auth/refresh`, access token, or token readable by JavaScript.

### Why not the Suna tokens

| | Opaque session | Suna: 15-minute access token and rotating refresh cookie |
| --- | --- | --- |
| Server Components and Server Actions | Read the cookie of the request | Cannot see a token kept in browser memory |
| Renewal | None in the browser | A Server Component cannot write the replaced cookie |
| Two tabs at once | Nothing to coordinate | Needs a 30-second tolerance for the old token |
| Revocation | Immediate | Immediate, because Suna also reads the session on each request |
| Stolen token | Works until it expires or is revoked | Reuse of an old refresh token exposes the theft |

The last row is the cost. The cookie flags, the two limits, and "sign out everywhere" reduce it. The Suna pattern stays the reference for hashing, row locks, and revocation tests.

### Reading the session in Next.js

1. A `server-only` reader takes the session cookie of the request. Without it, the person is signed out and no call happens.
2. It calls `GET /auth/me` on the private network, sending only that cookie. The timeout is 2 seconds.
3. The resolver finds the membership by `account_id` and returns the workspace context. The use cases do not change.

Pages, Server Actions, and Route Handlers use this same reader. React `cache` limits a render to one call. No result is kept between requests, so a revoked session stops at the next one. An operation that was already authorized may finish.

`GET /auth/me` returns the account ID, the email, and the available sign-in methods. The browser may call it, and it never returns a token.

| Result | Page | Server Action | Route Handler |
| --- | --- | --- | --- |
| No session, or expired or revoked | Redirect to sign-in | Typed `signed_out` result; the form keeps what was typed | `401` |
| API unavailable or timeout | Error page with retry; the cookie stays | Typed `unavailable` result; the form keeps what was typed | `503` |
| Session without membership | Create the workspace, then continue | Create the workspace, then continue | Create the workspace, then continue |

An unavailable API never opens protected data. `proxy.ts` may redirect a visitor without a cookie, but it authorizes nothing.

### Request forgery

- Every operation that changes state is a `POST`, accepts only JSON, and requires an `Origin` equal to the configured application origin. A missing `Origin` is rejected.
- `SameSite=Lax` is a second barrier, not the only one.
- Server Actions keep their current origin check.
- CORS stays off, because the browser reaches the API through the application origin.

## Addresses and routing

The browser sees one origin per environment. This replaces the separate `api.` hosts, because a `__Host-` cookie belongs to one host.

| Environment | Origin | Google redirect URI |
| --- | --- | --- |
| Local | `http://localhost:3000` | `http://localhost:3000/auth/google/callback` |
| Preview | `https://preview.appkaizen.com.br` | `https://preview.appkaizen.com.br/auth/google/callback` |
| Production | `https://appkaizen.com.br` | `https://appkaizen.com.br/auth/google/callback` |

- The VPS proxy sends `/auth/*`, `/health/live`, and `/health/ready` to the API, and everything else to Next.js. These paths work before Next.js is deployed.
- Next.js has no route under `/auth`. Its screens use `/sign-in`. Locally, a development rewrite sends `/auth/*` to the API.
- Next.js reaches the API by its private address. The API publishes no port outside the proxy.
- The proxy overwrites `X-Forwarded-For`, `X-Forwarded-Host`, and `X-Forwarded-Proto`. The API trusts them only from the proxy. If Cloudflare proxies the traffic, KZ-E17-T02 configures its address ranges as trusted; otherwise every person shares one address in the limits.

## Accounts and sign-in methods

### Common rules

- **Email:** remove outer spaces, convert the domain to its ASCII form, and use lowercase. Dots and `+` suffixes stay, because their meaning depends on the provider.
- **Verified first:** no account exists before proof of the mailbox. A request for a link creates only a challenge.
- **One email, one account:** the unique email decides concurrent signups. The request that loses reads the account again and applies the rules for an existing account.
- **Neutral answers:** a request for a link always answers `202`, before it looks for the account. A failed password sign-in has one answer for every cause.
- **Blocked account:** it opens no session, and its open sessions end.
- **Changing the account email** is not part of the first release.

### Emailed links

Each challenge has one purpose: `sign_in`, `google_signup`, `google_link`, `password_setup`, or `password_reset`. An endpoint rejects a token of another purpose.

- A link lasts 15 minutes and works once. A new link of the same purpose cancels the previous one.
- The token goes in the URL fragment, which the browser does not send to a server. The page removes it from the address bar and sends it with `POST` after a click. Opening the link consumes nothing.
- The link always uses the configured origin, never the `Host` of the request.

### Google

The API runs the authorization code flow with the ASP.NET Core OpenID Connect handler, with PKCE, `state`, and `nonce`. The scopes are `openid email`. The callback uses `response_mode=query` and `SameSite=Lax` cookies, because the handler defaults (`form_post` and `SameSite=None`) do not match this contract. The keys that protect `state` persist across restarts.

The API checks the signature, issuer, audience, expiry, and nonce. It then decides:

| Google subject | Email | Result |
| --- | --- | --- |
| Known | Any | Sign in to its account. A different Google email changes nothing in the account |
| New | Not verified by Google | Refuse |
| New | No account, and Google is authoritative for the address | Create the account |
| New | No account, and Google is not authoritative | Send a `google_signup` link, then create the account |
| New | Belongs to an account without a Google identity | Send a `google_link` link to the account, then attach the identity |
| New | Belongs to an account with another Google identity | Refuse with `external_identity_conflict` |

Google is authoritative for an address that ends in `@gmail.com`, or when `email_verified` is true and the `hd` claim is present. The email match alone never attaches an identity.

### Magic link

Consuming the link proves the mailbox. It signs in to the account of that email, or creates one when signup is on.

### Password

- **Setup:** always through a `password_setup` link, for a new or an existing account. A session alone does not add a password.
- **Policy:** 15 to 128 characters, any character, with no composition rule and no periodic change. OWASP and NIST treat a password shorter than 15 characters as weak without a second factor.
- **Blocklist:** a list of common passwords, versioned with the API. No external service receives any part of a password.
- **Hasher:** `PasswordHasher` of ASP.NET Core Identity, which uses PBKDF2 with HMAC-SHA-512, set to at least 220,000 iterations. Its default of 100,000 is below the OWASP value. KZ-E15-T10 measures it on the VPS and may raise it, keeping a verification under one second.
- **Rehash:** a successful sign-in updates an old hash only if the credential version did not change meanwhile.
- **Missing credential:** the API verifies a fixed hash, so the time of the answer does not reveal the account.
- **Change:** needs the current password. It ends every session and opens a new one for the current device.
- **Reset:** a `password_reset` link, bound to the credential version. It ends every session and opens none, so the person signs in again.
- **Notice:** an email reports a setup, change, or reset.

OWASP prefers Argon2id. .NET 10 has no built-in version, so it would add a third-party cryptography package. The stored format carries the algorithm version, which allows a later change at sign-in.

### Limits

The counters live in PostgreSQL. An IP address or an email enters a counter only as an HMAC with a server secret, and neither is logged. These are starting values, set by configuration.

| Operation | Per address | Per email |
| --- | --- | --- |
| Request any link | 5 in 15 minutes | 3 in 15 minutes |
| Consume any link | 10 in 15 minutes | — |
| Start Google sign-in | 20 in 15 minutes | — |
| Password sign-in | 10 in 15 minutes | 10 in 15 minutes |
| Create an account, by any method | 3 in 24 hours | — |

Kaizen creates at most 100 accounts in 24 hours. The password limits do not block Google or the magic link, so nobody can lock another person out by guessing. `GET /auth/me` has no limit per address, because Next.js calls it for everyone.

## Switches and release gates

| Switch | Default | Effect when off |
| --- | --- | --- |
| `Auth__SignUpEnabled` | Off | No method creates an account. Existing accounts sign in |
| `Auth__PasswordEnabled` | Off | No password is set, changed, or used. Google and the magic link work |

The API checks the signup switch when it sends a link and again when it creates the account. With signup off, the public answer stays neutral.

Production signup stays off until all of these have evidence, and the owner authorizes it (KZ-E15-T14):

- a published privacy policy;
- account deletion and data export, in both schemas;
- the limits above, tested in preview;
- Google and email credentials of production, with the sender DNS verified;
- a restored backup that includes `auth`.

## The owner's account

The current data has no account, so its owner is set explicitly and never by email match in Next.js.

1. An operator command of the API asks for the owner's email and creates a grant that lasts one hour. It refuses if an owner already exists. It never prints the email.
2. The first Google sign-in with that email consumes the grant and creates the account, even with signup off. When Google is not authoritative for the address, the `google_signup` link comes first.
3. The command shows the account ID.
4. An operator command of Next.js links that ID to the workspace in `PERSONAL_WORKSPACE_ID`. It can run again, and refuses if the workspace has another account. No record or workspace ID changes.

This replaces `OWNER_GOOGLE_SUBJECT`, so nobody has to find the Google subject beforehand. Until step 4 finishes, the owner's account must not open the web app, or it would receive a new empty workspace. KZ-E17-T04 enforces this order.

### Existing accounts

Read on 2026-12-26, on `developer` at `6d60d8e`:

- `prisma/models/` has no account, identity, credential, or authentication session. `TrainingSession*` models are workouts.
- `src/app/` has no sign-in route.
- GitHub lists no deployment of the repository.

No database was opened. Before the first cutover, KZ-E17-T04 confirms with a read-only query that the target database has no account table and exactly one workspace. If it finds accounts, it stops, and their IDs are kept.

## Deployment

1. The owner confirms where the database of the environment is.
2. KZ-E15-T08 (preview) or KZ-E08-T06 (production) creates the database, the `auth` schema, and the API roles, then hands the connection to the web task.
3. The same task applies the EF Core migrations, deploys the API, and tests it directly through the proxy: the Google callback, email delivery, the cookie, and revocation.
4. KZ-E08-T01 (preview) or KZ-E08-T03 (production) applies the Prisma migrations, deploys Next.js, and tests the browser journeys.

If the owner later prefers separate databases, only the connections change, because no foreign key or transaction crosses the schemas.

**Rollback:** each application returns to its previous image, and its migrations stay compatible with that image. After KZ-E17-T05, a rollback of Next.js must keep the session check, or close the protected routes.

## Later modules

KZ-E16-T01 plans the move, starting with nutrition. This document fixes only what it depends on:

- the modules enter the same API and use the same account ID and session;
- a table changes writer once, after parity and authorization checks;
- until then, Next.js and Prisma stay its only writer;
- workspace and membership move only when a module needs it.

## Scenarios checked

| Scenario | Result |
| --- | --- |
| First signup with Google, magic link, or password | One verified account, one session contract, and one workspace on first access |
| Google, then magic link with the same email | The same account |
| Magic link, then Google with the same email | A `google_link` link to the mailbox, then the same account |
| Google account whose email belongs to an account with another subject | `external_identity_conflict`; nothing changes |
| Two signups with the same email at once | The unique email keeps one account; the other request follows the existing-account rules |
| Two first requests of a new account at once | The unique `account_id` keeps one workspace |
| Password reset with sessions open | Every session ends, and the next request of each device is refused |
| Password reset racing with a sign-in | Both lock the credential. A sign-in with the old version opens no session |
| Account A sends an ID of account B | The workspace comes from the session, and the queries filter by it |
| Owner link repeated, or for another account | Repeating changes nothing; another account is refused |
| API unavailable | Protected pages and writes stop, the cookie and the typed text stay |
| Session revoked during a request | That operation may finish; the next one is refused |

## Consequences

- Each protected request adds one call to the API, and the API becomes a dependency of every protected page. Both run on the same VPS.
- Kaizen and Suna share the stack and the layers, not the session code.
- The API adds the OpenID Connect handler and the Identity hasher, both from Microsoft.
- These playbook tasks still describe refresh tokens or signing keys and need a planning change: KZ-E15-T03, KZ-E15-T08, KZ-E15-T10, KZ-E15-T11, and KZ-E08-T06.

## Replacements and references

| Earlier decision | Now |
| --- | --- |
| [Google sign-in and hosting](GOOGLE-SIGN-IN-AND-HOSTING.md), section 1: `openid-client` and sessions in Next.js | Replaced: the API owns both |
| Section 2: Google flow | The server redirect, the scopes, and the subject as identity stay. The API runs it, and a new Google address may need an email proof |
| Section 3: sessions | The opaque token, the hash, and both limits stay. The API owns them |
| Section 4: cookies | The session cookie stays. The API defines the sign-in transaction cookie |
| Section 5: tables | Replaced by "Auth tables". The membership stays in Prisma |
| Section 6: owner | Replaced by "The owner's account" |
| Section 7: limits and gate | The gate stays. The limits now cover three methods |
| Section 9: `api.` hosts | Replaced by one origin per environment |
| [Database and ORM](DATABASE-AND-ORM.md): Prisma as the only ORM | Prisma keeps `public`; EF Core owns `auth` |
| [Privacy and operations](PRIVACY-AND-OPERATIONS.md): cookie limit, secrets, logs, and signup gate | Retained |
| [Public mode with a single workspace](PUBLIC-SINGLE-WORKSPACE-MODE.md) | Stays in force until KZ-E17-T05 |

References, checked on 2026-12-26:

- `fradelli/dotnet-suna-api: docs/architecture.md`, `docs/persistence.md`, and `docs/authentication.md`.
- `fradelli/playbook: docs/decisions/suna-csharp-api.md`.
- [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html): iteration count and algorithm choice.
- [OWASP Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html): password length and blocklist.
- [OWASP Forgot Password](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html): sign-in after a reset.
- [Google ID token verification](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token): when Google is authoritative.
- [`PasswordHasherOptions`](https://github.com/dotnet/aspnetcore/blob/release/10.0/src/Identity/Extensions.Core/src/PasswordHasherOptions.cs) and [`OpenIdConnectOptions`](https://github.com/dotnet/aspnetcore/blob/release/10.0/src/Security/Authentication/OpenIdConnect/src/OpenIdConnectOptions.cs): defaults in .NET 10.
- [Caddy `reverse_proxy`](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy): forwarded headers.
