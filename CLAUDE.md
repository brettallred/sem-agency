# SEM Agency

Autonomous AI SEM Agency — a self-hosted Node/React application that manages multiple websites with AI-powered SEO agents.

## Architecture

| Layer | Tech | Directory |
|-------|------|-----------|
| Frontend | React 19 + Vite 6 + Tailwind 4 + Radix UI | `ui/` |
| Backend | Express.js 5 REST API | `server/` |
| Database | SQLite via Drizzle ORM (better-sqlite3) | `packages/db/` |
| Shared Types | TypeScript interfaces | `packages/shared/` |
| Agent Runtime | Claude Code CLI (heartbeat pattern) | `server/src/services/` |
| Agent Prompts | Domain-agnostic markdown templates | `server/prompts/` |
| Integrations | Ahrefs MCP, SerpApi, PageSpeed | `server/src/integrations/` |

## Quick Start

```bash
pnpm install
cp .env.example .env        # Fill in API keys
pnpm dev:all                # Start API (3100) + UI (5173) concurrently
```

Or separately:
```bash
pnpm dev                    # API server only (port 3100)
pnpm dev:ui                 # UI dev server only (port 5173, proxies /api to 3100)
```

The database auto-creates and auto-migrates on startup. No manual migration step needed.

## Multi-Tenant Model

Each **site** (domain) is an independent tenant:
- Creating a site bootstraps 8 agents + 11 scheduled jobs
- All data is scoped by `siteId` foreign key
- Sites have their own content policy, publishing instructions, competitors, and topic clusters
- Per-site API keys stored in `site_secrets` table (managed via UI > API Keys)

## 8 Agents

| Agent | Model | Purpose |
|-------|-------|---------|
| Strategist | Opus | Keyword research, content briefs, editorial strategy |
| Writer | Sonnet | Writes articles from approved briefs |
| Editor | Opus | Reviews quality, SEO compliance, content policy |
| Technical SEO | Sonnet | Site health, Core Web Vitals, crawl analysis |
| Analytics | Sonnet | Performance tracking, anomaly detection, reports |
| Web Developer | Haiku | Code fixes, publishing, landing pages |
| Link Builder | Opus | Backlink prospecting, competitor analysis |
| Link Outreach | Opus | Email campaigns, follow-ups |

## Heartbeat Engine

The heartbeat is the core agent execution loop:
1. Claims the highest-priority pending task (optimistic lock)
2. Resolves which agent type handles it via `TASK_AGENT_MAP`
3. Loads the agent's prompt template from `server/prompts/`
4. Injects site context (domain, competitors, clusters, content policy, publishing instructions)
5. Injects task context (pipeline item data, payload)
6. Injects integration credentials (per-site secrets + env fallbacks)
7. Injects API instructions (curl commands for reporting results back)
8. Runs `claude -p <prompt> --model <model>` via child process
9. Records the result (agent_runs, activity_log, task status)

Controlled by:
- `HEARTBEAT_ENABLED=true` in `.env` — auto-runs every 5 minutes
- `POST /api/heartbeat/run` — trigger manually for all active sites
- `POST /api/heartbeat/run/:siteId` — trigger for a specific site

## Content Pipeline State Machine

```
proposed → approved → in_writing → in_review → cmo_review → ready_to_publish → published
                                  ↗ revision_needed ↗
```

State transitions auto-enqueue tasks:
- `approved` → creates `write_article` task
- `in_review` / `revision_needed` → creates `edit_article` task
- `ready_to_publish` → creates `publish_article` task

## Database

15 SQLite tables managed by Drizzle ORM:
- `sites`, `site_secrets` — multi-tenant config
- `agents`, `agent_runs` — agent state and execution history
- `pipeline_items`, `content_requests` — content pipeline
- `tasks`, `scheduled_jobs` — work queue and cron
- `technical_issues`, `performance_logs`, `reports`, `competitor_snapshots` — SEO data
- `link_prospects`, `outreach_campaigns` — link building
- `activity_log` — audit trail

Schema files: `packages/db/src/schema/`
Migrations: `packages/db/drizzle/`

## API Routes

All site-scoped routes: `/api/sites/:siteId/...`

| Route | Purpose |
|-------|---------|
| `/api/sites` | CRUD sites |
| `.../agents` | List/update agents, view runs |
| `.../pipeline` | Content pipeline items |
| `.../tasks` | Task queue (create, claim, complete) |
| `.../issues` | Technical SEO issues |
| `.../links/prospects` | Link building prospects |
| `.../links/outreach` | Outreach campaigns |
| `.../reports` | Reports, performance logs, competitor snapshots |
| `.../activity` | Activity audit log |
| `.../secrets` | Per-site API key management |
| `/api/heartbeat/run` | Trigger heartbeat (all sites or specific) |

## Secrets

No auth (local trusted mode). Two layers of secrets:

1. **`.env` file** — Global defaults (see `.env.example`). Used as fallback.
2. **Per-site secrets** — Stored in `site_secrets` table, managed via UI > API Keys. Takes precedence over `.env`.

The heartbeat injects the right credentials for each agent type:
- Strategist/Link Builder: AHREFS_MCP_KEY, SERPAPI_API_KEY
- Technical SEO: PAGESPEED_API_KEY, AHREFS_MCP_KEY, GSC_SITE_URL
- Analytics: GA4_PROPERTY_ID, SERPAPI_API_KEY
- Web Developer: BLOG_API_URL, ECC_BLOG_API_SECRET, CF_ACCESS_CLIENT_ID/SECRET

## Integrations

| Service | Client | Used By |
|---------|--------|---------|
| Ahrefs Remote MCP | `server/src/integrations/ahrefs.ts` | Strategist, Technical SEO, Link Builder |
| SerpApi | `server/src/integrations/serpapi.ts` | Strategist, Writer, Editor, Analytics |
| PageSpeed Insights | `server/src/integrations/pagespeed.ts` | Technical SEO |

## Key Commands

```bash
pnpm dev:all           # Start everything
pnpm build             # Build all packages
pnpm db:generate       # Generate migration from schema changes
pnpm db:studio         # Open Drizzle Studio (database browser)
```

## UI Pages

| Page | Route | Description |
|------|-------|-------------|
| Site Selector | `/` | Landing page, create/select sites |
| Dashboard | `/site/:id/dashboard` | Stats, agents, pipeline overview |
| Content Pipeline | `/site/:id/pipeline` | Kanban board (7 columns) |
| Pipeline Detail | `/site/:id/pipeline/:itemId` | Brief/draft/review details, timeline |
| Agents | `/site/:id/agents` | Agent cards with model, status, pause/resume |
| Technical SEO | `/site/:id/issues` | Issues with severity badges |
| Link Building | `/site/:id/links` | Prospects + outreach campaigns |
| Reports | `/site/:id/reports` | Expandable report list |
| Activity | `/site/:id/activity` | Audit log timeline |
| Settings | `/site/:id/settings` | Site config, policy, publishing instructions |
| API Keys | `/site/:id/secrets` | 12 common integration keys + custom secrets |
