# Studio 2.0 qualification and commercial launch gates

## Current candidate (not production)
ST2.2: isolated database schema candidate, existing server-verified invitation metadata and optional current member-table check. No MFA flow or real login qualification yet.
ST2.3: private server-rendered six-package selector, Business Website draft quote, bounded extras, recurring totals and gross retail margin. Remaining packages manual-quote until costed. Internal unit economics calculator and illustrative cost worksheet added; actual costs and rates remain unapproved.
ST2.4/5: authenticated seller request submission and own order/invoice/milestone/change read paths, gated by STUDIO_BACKEND_ENABLED=true. Disposable SQL operator approval, receipt verification, invoice issue, reversal and handoff-recording candidates passed previous SQL CI. No live database activation or source transfer; trusted operator integration pending.
ST2.6: 100 FAQ entries in 13 categories, eight sales templates and support email. Founder content approval and user acceptance remain pending.
ST2.7: HQ source reviewed. Core inspection found no hq or studio tables, so no live ledger or API integration claimed. HQ companion PR #15 implements reviewed export import and revision-safe staging. No automatic synchronization, real operator API or live qualification yet.
ST2.8: mocked Auth and REST tests; integrated qualification pending. Test on a disposable database, never production first.
ST2.9: recruitment draft only. No posts, invitations or promises published.

## Launch checklist
- Review all price scopes, labor/vendor costs, capacity, margins and payment provider eligibility; approve rate versions and payment terms.
- Review schema in disposable Supabase with real account A, B, suspended member, unauthenticated and HQ-only accounts. Verify grants, API exposure, RLS and all request mutations; no service-role key in clients.
- Implement qualified MFA, password recovery, session revocation, abuse/rate controls, account invitation and operator role. Test login and logout on intended staging origin.
- Verify transactional scope lock, invoice issue, external reference deduplication, settlement reconciliation, reversal/hold and paid+QA handoff. Test races, retries and cross-tenant access. A transfer receipt upload alone is not verified settlement.
- Private artifact storage and access; no bearer URLs, repository credentials or secrets in seller-visible database rows. No source release until an authorized operator and verified gates.
- Implement HQ companion adapter using existing two-member MFA boundary and revision-safe ledger write. Do not use HQ access for sellers or change shared Auth configuration.
- Verify mobile/desktop, public assets contain no wholesale rates, no public seller links or registrations; disabled route remains unavailable. Confirm Vercel preview and current-head CI.
- Obtain approval of commercial terms, bank/payment collection, accounting and tax process, backup/recovery and seller support.
- Only after founder launch approval enable seller and backend flags, create real invited accounts and publish recruitment material.

## HQ receipt contract proposal
Authoritative input: internal studio receipt UUID, verified amount in integer USD cents, verified timestamp, reversal timestamp, external reference retained privately and invoice/order association. Only a confirmed receipt creates cash income; a scope request or issued invoice does not. A reversal must create a separate auditable correction with its own stable event identifier. Use stable source IDs (studio:receipt:<uuid> and studio:reversal:<uuid>) and a compare-and-swap HQ revision write; replays must not create duplicate ledger income. Accounting treatment, target account and FX are founder-approved. Do not allow seller tokens to read or mutate HQ. No synchronization is live.
