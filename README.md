# SignalPath

SignalPath is a Jira project workspace for delivery visibility. It brings Jira issues and related Confluence pages together, highlights potential delivery risks, and makes proposed Jira actions reviewable before anything is changed.

## What it does

- Reads recent Jira issues and project-related Confluence pages using the signed-in Atlassian user.
- Shows project pulse, issue details, filters, search, and a delivery risk radar.
- Computes a transparent **Delivery Health Score** (0–100) from the loaded records, with a per-factor breakdown (blocked, overdue, missing owners, stale work, flow). It describes the current snapshot only — it is not a forecast.
- Surfaces **Top 3 today** focus actions, a **What changed** movement digest (24 hours / 7 days / quiet for 14+ days), and **owner workload balance** with unassigned work called out first.
- Generates a one-click, copyable **standup brief** in markdown (health, top risks, recent changes, stale work, owners who may need help), with a download fallback if the clipboard is unavailable.
- Creates a project brief and exports the currently visible context as CSV.
- Provides a clearly labeled demo workspace with fictional sample records.
- Supports explicit approval before posting a Jira comment, applying a workflow transition, or assigning an issue to the current user.
- Includes a Rovo triage agent that separates evidence from hypotheses and recommends next steps without making Jira changes unless the user approves the exact action.

## Requirements

- Node.js 22 (matches the Forge runtime configured in `manifest.yml`).
- pnpm 12 or newer.
- Atlassian Forge CLI, authenticated to the Atlassian account and site where you will install the app.

## Local development

```bash
pnpm install
pnpm dev
```

The Next.js development preview is standalone; Forge bridge calls require the app to run inside Jira. Use **Explore demo** to inspect the interface with fictional data outside Jira. To work on the Forge app, build the static UI and install or deploy it through the Forge CLI:

```bash
pnpm run build:forge
pnpm run install:forge
```

`build:forge` type-checks the TypeScript and builds the static export into `out`, which is the Forge resource configured in `manifest.yml`. `install:forge` runs `forge install` and will prompt for the target Atlassian site and environment as needed.

## Deploying

```bash
pnpm run deploy:forge
```

This runs the type check and production build before `forge deploy`. Follow the Forge CLI prompts to select the target environment. After deploying, install or upgrade the app on the target site with `forge install` or the corresponding Forge CLI upgrade flow.

## Forge configuration

The Forge app declares a Jira global page (available from the Apps menu, where users choose a project), a Jira project page, and the **SignalPath Triage** Rovo agent in `manifest.yml`. The app requests these scopes:

- `read:jira-work` — read project issues, workflow state, and issue details.
- `write:jira-work` — perform user-approved comments, transitions, and assignment actions.
- `read:jira-user` — identify the signed-in user for the workspace and self-assignment.
- `read:confluence-content.all` — search project-related Confluence pages.

Review requested scopes and approve them through Forge when installing or upgrading the app. Access to returned Jira and Confluence records remains subject to the current user's Atlassian permissions. Mutations are not performed automatically: users must approve each supported action, and the backend checks project/issue ownership and current workflow transitions before applying it.

## Project structure

- `app/` — Next.js routes, including the live workspace and demo route.
- `components/` — workspace UI, risk analysis, issue details, and supporting components.
- `src/index.ts` — Forge resolver for Atlassian reads and approved Jira actions.
- `manifest.yml` — Forge app modules, runtime, resources, and scopes.
- `next.config.mjs` — static export configuration for Forge Custom UI.

## Useful scripts

| Script | Purpose |
| --- | --- |
| `pnpm dev` | Run the local Next.js development preview. |
| `pnpm build` | Build the Next.js static export. |
| `pnpm build:forge` | Type-check and build the Forge static resource. |
| `pnpm install:forge` | Run `forge install`. |
| `pnpm deploy:forge` | Type-check, build, and run `forge deploy`. |
| `pnpm start` | Serve the built Next.js app with `next start` (for non-Forge hosting). |
| `pnpm test` | Run unit tests for the delivery analytics logic. |
