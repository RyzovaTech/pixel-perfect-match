# ST2.2–ST2.9 integration mission
One Studio branch; final merge only after integrated qualification. ST2.1 has been merged.
Read-only Core inspection found no hq or studio relations. Do not assume HQ persistence is live.
The SQL under docs is a review candidate, not a migration or applied schema. It intentionally does not grant financial or delivery mutations, expose schemas, create users, change shared Auth or provision paid infrastructure.
Next gate: disposable schema/RLS tests, operator authorization, real MFA session validation, verified receipt settlement/reversal and source release, then HQ companion integration. No seller or admin service-role secret in browser.
