# ASALvest engineering guide

- src/app holds App Router pages and the authenticated outbound messaging API.
- src/components holds the portal, operations, reports and shadcn/ui components.
- src/lib holds queries, calculations, message templates and server provider calls.
- supabase/migrations holds ordered SQL. Add numbered migrations for deployed databases. Use UUID keys, snake_case, date for business days, numeric for KSh, and fractions for percentages. Enable RLS before granting access. Never trust editable user metadata for roles.
- docs contains the reference workbook. Keep member data and credentials out of Git.
- Run npm ci, npm run typecheck, npm run lint, npm test and npm run build. Test both portals before merging.

Only ASALvest admins may read or write the full feedlot. Member requests go through the rate-limited server endpoint and receive only that owner's read-only projection. Do not restore cooperative access. Sandbox controls may only write browser data. Keep the service role key on the server.

Use src/lib/herd.ts and math.ts for both modes. Keep version checks, database validation and settlement locks. Limit batches to 20 with one stay and breed. Cap advances at 50%. Allocate shared costs once. Freeze accrued deductions at sale. Positive profit is split 70% member and 30% ASALvest. Both shares are zero otherwise. Pay entry less advance plus member share. Never send live messages in tests.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
