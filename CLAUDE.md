# SEM Agency

Autonomous AI SEM Agency — a self-hosted Node/React application that manages multiple websites with AI-powered SEO agents.

## Architecture

| Layer | Tech | Directory |
|-------|------|-----------|
| Frontend | React 19 + Vite + Tailwind 4 + Radix UI | `ui/` |
| Backend | Express.js 5 REST API | `server/` |
| Database | SQLite via Drizzle ORM (better-sqlite3) | `packages/db/` |
| Shared Types | TypeScript interfaces | `packages/shared/` |
| Agent Runtime | Claude Code CLI (heartbeat pattern) | `server/src/services/` |

## Quick Start

```bash
pnpm install
pnpm db:migrate          # Create/update SQLite database
pnpm dev                 # Start API server (port 3100)
pnpm dev:ui              # Start UI dev server (port 5173, proxies /api to 3100)
pnpm dev:all             # Start both concurrently
```

## Multi-Tenant Model

Each **site** (domain) is an independent tenant:
- Creating a site bootstraps 8 agents + 11 scheduled jobs
- All data is scoped by `siteId` foreign key
- Sites have their own content policy, publishing instructions, competitors, and topic clusters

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

## Content Pipeline State Machine

```
proposed → approved → in_writing → in_review → cmo_review → ready_to_publish → published
                                  ↗ revision_needed ↗
```

State transitions auto-enqueue tasks (write_article, edit_article, publish_article).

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
| `.../reports` | Reports and performance logs |
| `.../activity` | Activity audit log |

## Secrets

No auth (local trusted mode). Secrets via `.env` file — see `.env.example`.
Per-site secrets stored in `site_secrets` table (configured in UI Settings).

## Key Commands

```bash
pnpm db:generate   # Generate migration from schema changes
pnpm db:migrate    # Apply migrations
pnpm db:studio     # Open Drizzle Studio (database browser)
```
