# Studio GitHub integration — authorization boundary

A pasted repository URL is a reference, not a grant. The founder's GitHub connection used for development must never be reused for customer operations.

Register a public-installable Ryzova Studio GitHub App; set HTTPS callback and setup URLs on the dedicated Studio host once verified. Request Metadata read, Contents read/write, Pull requests write; no administration, secrets, actions or workflow-write permission. Customers choose selected repositories, including private repos. GitHub App installation permissions can include write, but Studio uses a repository-scoped read token for sync, and a repository-scoped write token only for an explicitly approved operation.

Implementation gates:
1. Server creates short-lived single-use state tied to authenticated guest project; callback verifies state and installation via GitHub API, and user authorization and effective repository access. Never trust installation IDs from query strings alone.
2. Persist minimal project/repository/installation identifiers and revocation status in approved durable storage; credentials server-side only. Revalidate membership and permissions for each operation. Respond to verified installation/repository removal webhooks. No personal access tokens in UI or logs.
3. Sync reads an explicitly selected branch at a pinned commit SHA. Do not execute untrusted source on the web host. No model execution before verified payment.
4. Push requires verified order entitlement, exact artifact hash, base commit and explicit customer approval; use a new ryzova-studio/ branch and pull request. Recheck base SHA and permission, atomically consume approval, do not force-push, merge or alter default branch, and never write workflow files or secrets. If base moved, stop for review.
5. Delivery can remain ZIP-only for customers declining GitHub access. Disconnect/revoke via app settings; purge retained source according to retention policy.

Current implementation: repository-reference UI and pure authorization policy only. No app registration, credentials, customer session, callback, token exchange, source storage, webhook or live API has been enabled. No production access is granted.
