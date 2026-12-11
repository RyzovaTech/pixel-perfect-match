# Ryzova Studio 2.0

White-label software development for independent resellers. **Your business. Our engineering.**

## Current status
Pre-launch clean foundation. The public site is informational only. No live seller login, order submission, checkout, production engineering or source delivery exists yet.

## Development
Use Node.js 24 and Bun, matching CI. Run `bun install --frozen-lockfile`, `bun run dev`, `bun run build`, `bunx --no-install tsc --noEmit`, and `bun run test`. Build regenerates the TanStack route tree; do not manually edit generated files. Preserve Lovable integration and follow AGENTS.md.

## Architecture
- src/routes: public foundation; private seller routes will follow authenticated server authorization.
- src/lib/studio/reseller: draft wholesale policy and tests, not imported into public routes.
- src/lib/studio/response-security.ts: response privacy policy.
- public: branded icons and public-only PWA fallback.
- docs/STUDIO-2-RESELLER-FOUNDATION.md: commercial design and launch gates.

Legacy Studio 1 source, demo payment flows, local workspace and engineering pilots are retired from the active tree. See docs/STUDIO-2-CLEANUP.md for recovery references. No existing browser draft data or remote database records are erased by this code change.

Do not accept live orders or publish provisional rates before founder approval, payment readiness and security qualification.
