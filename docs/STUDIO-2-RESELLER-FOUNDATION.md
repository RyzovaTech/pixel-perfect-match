# ST2.0 — Ryzova Studio reseller foundation

Status: private engineering review; no live reseller orders, invoices, payments, or releases.

## Business decision
Ryzova Studio is a white-label B2B development supplier. Independent resellers own their brand, customer contracts, customer communication, retail price and collections. They pay Ryzova the agreed wholesale price and keep their own gross retail margin. Ryzova does not pay reseller commissions, collect the end customer's retail payment, operate a seller wallet, or recruit developers during the cold start. Ryzova supplies engineering, QA and agreed delivery, and does not solicit a reseller's customers or contact them without permission, except where a legal/security obligation requires it. Preserve required disclosure, third-party notices and customer data protections.

## Draft rate card (not approved for sale)
Business Website: USD 250; five standard pages, responsive design, contact form, basic SEO, two minor revision rounds, source and deployment documentation, 14 days of technical support/covered defect fixes starting at delivery.
Optional draft modules: authentication USD 100; basic database/dashboard USD 50; additional standard page USD 20 (proposed); minor revision round USD 10. Hosting/domain USD 40/month and bounded maintenance USD 50/month are optional, separate recurring charges. Paid external services are excluded. Module scope, resource limits, actual engineering labor, vendor costs, renewals, refunds, tax and sustainable future contractor costs must be approved before the catalogue becomes orderable. Larger work needs custom scope and quote. Defects against agreed scope are not paid revisions. No unlimited work claims.

## ST2.0 code
- src/lib/studio/reseller/wholesale.ts: isolated draft estimate calculator, integer USD cents, bounded add-ons, distinct monthly totals, immutable estimate and proposed lifecycle predicates.
- src/lib/studio/reseller/wholesale.test.ts: regression cases for prices, invalid inputs, milestone gates and disputes.
- Legacy direct Studio workflow is retired on the cleanup branch; recover it from the pinned pre-cleanup revision if needed. Do not import the private wholesale rate card in public routes or client bundles. The policy functions do not authenticate users or verify payments. No live ordering is enabled.
- The proposed 50/50 split is illustrative and needs founder approval. Before order acceptance, price/scope/version and payment schedule must be persisted as a server-authorized snapshot. Only verified settlement records loaded by the server can advance the real order. Use idempotent event IDs, evidence-based state transitions, dispute/reversal holds, and authorization checks on every handoff request.

## Next delivery milestones
1. ST2.1: validate unit economics for landing/business websites first, define scope/revision/hosting limits; confirm service payment provider and manual invoice flow.
2. ST2.2: invitation-only /seller workspace, no public navigation, noindex, private no-store, server-side authenticated reseller membership and tenant isolation. Fail closed without configuration. No public wholesale pricing, browser-only auth or fake accounts. Do not reintroduce legacy public intake without a separate approved migration. Integrate Ryzova Core only after confirming identity and data boundaries.
3. ST2.3: catalogue/configurator, internal wholesale quote and separate white-label retail quotation. Server re-prices inputs; draft figures cannot create payable orders.
4. ST2.4: order submission, scope approval, milestone invoices and verified incoming bank/payment receipts; payment acceptance must be approved for service orders. No commission/withdrawal system.
5. ST2.5: QA, staging, revisions/change orders, paid add-ons, final settlement gate, repository transfer and documentation; no direct client contact without consent. No source/IP transfer before agreed full settlement. No third-party secrets in delivered repos.
6. ST2.6: reseller academy (questions, approved answers, scripts, objections, service limits, support email), support and agreement review.
7. ST2.7: isolated tenant/security/payment/reversal tests, founder acceptance, then explicitly authorized private pilot. Recruit resellers only after payment and delivery readiness. Developer network follows demonstrated funded demand.

## Boundaries
No production deployment, database migration, real payment, public recruitment, release or merge authorized by this engineering phase. Do not treat this document as a legal contract or the sample rates as published prices. Phase 08 remains in its separate historical branch/PR; review and selectively port it only after approval.
