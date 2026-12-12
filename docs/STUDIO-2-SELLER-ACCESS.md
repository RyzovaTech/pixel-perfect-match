# ST2.1 — Public landing and private seller access foundation

Public home: service information, no reseller link, no wholesale pricing, no public checkout.
Private /seller: handled directly by the server entry, not a client route or client bundle. Unknown nested seller paths fail closed. All private responses are no-store and noindex; the service worker bypasses seller paths.

## Configuration (not activated)
- STUDIO_SELLER_ENABLED=true only after founder-approved staging qualification
- STUDIO_SELLER_ORIGIN exact HTTPS origin (e.g. https://studio.ryzova.com only after domain verification)
- STUDIO_SUPABASE_URL=https://tzdoixizwhsuodkfwpim.supabase.co
- STUDIO_SUPABASE_PUBLISHABLE_KEY: use the project's publishable key, not a secret/service role key.

Ryzova Core is the selected candidate, verified present but not changed. Invitation requires an existing verified non-anonymous Supabase user and administrator-managed app_metadata.studio_reseller = "active". There is no self-service signup or privilege grant. Use a dedicated seller identity; do not reuse HQ admin accounts. Every dashboard request validates the token via Supabase Auth user endpoint, including current admin metadata. User-editable metadata never grants access. MFA-enrolled accounts are rejected until a supported challenge flow exists.

Login sends password only to the configured Auth endpoint over HTTPS, never logs it, never stores it. Cookie is Secure, HttpOnly, SameSite=Strict, host-only and limited to one hour or token lifetime; no refresh token retained. Same-origin POST required. Logout clears the browser cookie; issued access token can remain valid until expiry. External Auth availability and rate limiting are dependencies. Before activation, qualify rate limits/WAF, MFA strategy, login and revocation behavior, cross-origin handling, cookie flags, and real isolated test accounts. Never enable production by merely setting environment variables without those checks.

Read-only private dashboard shows draft catalogue and support, no real orders, customer PII, checkout or delivery. It intentionally does not contain fake counts. Tenant-specific persistence, RLS, admin integration, paid order endpoints, approved prices and cost validation remain subsequent work.

No backend schema, accounts, production env vars, DNS, provider payments or deployment settings were changed. Do not expose Core service credentials.
