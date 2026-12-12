# Studio 2.0 qualification and commercial launch gates

## Current candidate (not production)
ST2.2: seller TOTP/AAL2, current-session/member guard and synthetic authorization regression passed; real enrollment/recovery/provider qualification pending.
ST2.3: six-package selector, draft rates and bounded configuration; ST2.8D all priced-line economics evaluated using illustrative assumptions. Founder approval and measured evidence pending.
ST2.4/5: scope requests, order/invoice/receipt/preview/QA gates and source manifest/download candidates. Synthetic end-to-end passed; real upload/scanning/storage pending.
ST2.6: 100 Q&A, eight templates and server-side Academy search; content approval pending.
ST2.7: HQ PR #15 private operator controls and reviewed receipt reconciliation with revision-safe save; matching synthetic ledger qualification passed. Live integration pending.
ST2.8: synthetic database and mocked Auth/REST/storage-policy qualification passed before UI polish; actual browser, provider and bank qualification pending. Current-head CI must be checked separately.
ST2.9: draft recruitment kit, selection and onboarding runbook, agreement outline and first-cohort operating plan prepared. Founder and legal/commercial approval, real provider qualification and channel review remain pending. No posts, invitations or promises published.

ACT.1: central Ryzova Account identity contract and fixed account management links; same Core Auth project confirmed from both repository sources. Separate Studio session and seller authorization retained. See STUDIO-ACT-1-ACCOUNT-INTEGRATION.md.

ACT.2A: candidate production membership/CAPTCHA config gate and login-only CAPTCHA integration; extended synthetic authorization and revocation tests. Real provider enrollment, recovery and abuse qualification remain mandatory. See STUDIO-ACT-2A-AUTH-QUALIFICATION.md.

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
