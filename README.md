# RealHouz

RealHouz is a Next.js 16 property and construction-planning application for Telangana. It combines property discovery, 2D/3D design concepts, construction estimates, buyer/seller workflows, and optional Supabase-backed authentication and data storage.

The repository root is the application root. All source code, scripts, assets, tests, and configuration are in this folder.

## Features

- **Property discovery:** search, filters, saved searches, comparisons, and property details
- **Design Studio:** 2D floor plans and 3D building concepts
- **Construction planning:** cost estimates and a working-calendar construction schedule
- **Buyer and seller workflows:** saved projects, visit requests, seller applications, and administration
- **Discover services:** service providers, sales leads, leases, maintenance requests, and evidence
- **Responsive interface:** desktop and mobile layouts
- **Optional Supabase integration:** real authentication, database access, storage, and row-level security

This is a product implementation and demo, not a production planning-permission or property-verification service. Listing content and sample parcels are not guaranteed to represent real properties or current planning rules.

## Technology

- Next.js 16 / React 19
- TypeScript
- Tailwind CSS
- React Three Fiber and Three.js
- Supabase
- Zod
- Vitest
- Playwright

## Project structure

```text
RealHouz/
├── src/
│   ├── app/                 # Routes, layouts, API handlers
│   ├── components/          # UI and feature components
│   └── lib/                 # Data, auth, engines, stores, and integrations
├── public/                  # Images, models, and videos
├── scripts/                 # Asset generation scripts
├── supabase/
│   ├── migrations/          # Database migrations
│   └── seed.sql             # Optional sample data
├── tests/
│   ├── e2e/                 # Playwright browser tests
│   └── integration/         # Live integration tests
└── docs/                    # Planning, acceptance, and test documentation
```

## Requirements

- Node.js 22.14 or newer
- npm
- Supabase account (only required for live authentication and database features)
- Optional Mapbox, OpenAI, Groq, Resend, or SMTP credentials for enabled integrations

## Run locally

From the repository root:

```powershell
npm.cmd install
npm.cmd run dev
```

Open <http://localhost:3000>.

The app can run in an isolated browser-local demo when Supabase environment variables are not configured. The npm scripts use `npm.cmd` to avoid PowerShell script execution-policy issues on Windows.

### Generate procedural assets

Generated 3D models and illustrations are optional:

```powershell
npm.cmd run models
node scripts/generate-illustrations.mjs
```

## Environment configuration

Copy the example file:

```powershell
Copy-Item .env.example .env.local
```

Configure the variables needed for the features you use. Public variables are included in browser code and must not contain service credentials.

| Variable | Required | Purpose |
|---|---:|---|
| `NEXT_PUBLIC_SITE_URL` | No | Application origin used in generated links |
| `NEXT_PUBLIC_SUPABASE_URL` | For Supabase | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | For Supabase | Supabase browser and RLS key |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional | Server-only administration and password-reset operations |
| `AUTH_SESSION_SECRET` | Production | Signs server-side authentication sessions |
| `MAPBOX_ACCESS_TOKEN` | Optional | Telangana address candidate lookup |
| `OPENAI_API_KEY` | Optional | OpenAI-backed survey extraction |
| `OPENAI_MODEL` | Optional | OpenAI survey-extraction model |
| `GROQ_API_KEY` | Optional | Groq-backed design assistance |
| `GROQ_MODEL` | Optional | Groq chat model |
| `GROQ_VISION_MODEL` | Optional | Groq vision model |
| `GOOGLE_CLIENT_ID` | Optional | Google OAuth fallback |
| `GOOGLE_CLIENT_SECRET` | Optional | Google OAuth fallback |
| `RESEND_API_KEY` | Optional | Resend email delivery |
| `SMTP_URL` | Optional | SMTP URL for email delivery |
| `SMTP_HOST` | Optional | SMTP server |
| `SMTP_PORT` | Optional | SMTP port, defaults to 587 |
| `SMTP_USER` | Optional | SMTP username |
| `SMTP_PASS` | Optional | SMTP password |
| `EMAIL_FROM` | Optional | Sender address |

Never expose `SUPABASE_SERVICE_ROLE_KEY`, OAuth secrets, model API keys, or SMTP passwords to browser code.

## Supabase setup

1. Create a Supabase project.
2. Enable email/password authentication.
3. Apply migrations in numerical order:

   ```text
   supabase/migrations/001_initial.sql
   supabase/migrations/002_hardening.sql
   supabase/migrations/003_discovery.sql
   supabase/migrations/004_services.sql
   supabase/migrations/005_design_studio_compare.sql
   supabase/migrations/006_discover_filters.sql
   supabase/migrations/007_studio_enhancements.sql
   supabase/migrations/008_admin_management_system.sql
   supabase/migrations/009_estimation_support_email_logs.sql
   supabase/migrations/010_ai_interior_redesigns.sql
   supabase/migrations/011_agent_partners.sql
   ```

4. Optionally seed sample listings with `supabase/seed.sql`.
5. Add your public Supabase URL and anon key to `.env.local`.
6. Configure Supabase Auth redirect URLs for the application origin.
7. Use a disposable project before running live integration tests.

The migration scripts configure tables, storage, and row-level security. Administrative operations must be performed by authorised server-side or SQL processes; client signup metadata must not grant admin access.

## Real estate partners

The homepage partner button opens the broker application. Verification administrators review applications in **Admin → Agent Management**. Approved partners sign in through **Others → Agent/Broker**. Buyers can search the public directory at `/agents`. Enquiries and appointment requests appear in the assigned partner’s dashboard.

Configure the server-only `DATABASE_URL` with the PostgreSQL URI for the existing Supabase project. For an existing installation, run `node scripts/migrate-partners.mjs` once. The runner reads the local environment, verifies the Supabase TLS certificate and applies migration 011 in a transaction. The private schema contains the applications, certificate files, review history, customer requests and email delivery records. One fictional directory profile is seeded for demonstration.

Set `NEXT_PUBLIC_SITE_URL` to the public site origin and `AUTH_SESSION_SECRET` to the deployment’s shared session secret. Decision emails use the existing SMTP or Resend settings. Administrators can retry a queued or failed message from the application details.

The partner browser workflow in `tests/e2e/agent-partners.spec.ts` uses a migrated disposable PostgreSQL database on 127.0.0.1, a separate `REALHOUZ_DATA_DIR`, test administrator credentials, and a local SMTP capture port. Enable it with `REALHOUZ_PARTNER_E2E=1` and set the same test environment on the server and Playwright process. The carousel layout test also runs independently.

## Available scripts

| Command | Description |
|---|---|
| `npm.cmd run dev` | Start the development server |
| `npm.cmd run build` | Create a production build |
| `npm.cmd start` | Start the production server |
| `npm.cmd run typecheck` | Run TypeScript checking |
| `npm.cmd test` | Run Vitest unit tests |
| `npm.cmd run test:e2e` | Run Playwright browser tests |
| `npm.cmd run models` | Generate procedural 3D models |

For a full local validation:

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run test:e2e
npm.cmd run build
```

## Demo walkthrough

1. Open the home page.
2. Use **Discover** to search and compare sample properties.
3. Open **Building Studio** and load the sample plot.
4. Switch between the 2D plan and 3D studio.
5. Review rules and sources before using a sample calculation.
6. Save a concept and use the buyer/seller demo workflows.
7. Open the property-services and sales-workflow areas if Supabase-backed demo data is available.

## Architecture notes

- `src/app/[section]/page.tsx` dispatches section routes to the application interface.
- `src/lib/engine.ts` contains deterministic planning calculations, Zod schemas, geometry, and scheduling logic.
- `src/lib/discover-engine.ts` ranks and filters discovery listings.
- `src/lib/studio-architect.ts` provides design-studio generation and editing logic.
- `src/components/design-studio/` contains 2D and 3D design-studio interfaces.
- `src/components/discover/` contains discovery cards, filters, and virtual-tour UI.
- `src/app/api/` contains server-side authentication, geocoding, discovery, and design APIs.
- `supabase/migrations/` contains database schema and row-level-security changes.
- `tests/` contains unit, integration, and browser coverage.

## Testing and release

Live integration tests are opt-in and require a disposable Supabase project plus test credentials. Follow `tests/integration/README.md`.

Before a real planning or transaction launch:

- verify current parcel boundaries and jurisdiction data;
- verify the current planning-rule chain and source records;
- configure HTTPS and production authentication;
- protect all service-role credentials;
- run database security tests;
- review public/private storage permissions;
- replace fictional listings and sample identities.

Additional planning and acceptance details are available in:

- [docs/PLANNING_SOURCES.md](docs/PLANNING_SOURCES.md)
- [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md)
- [docs/TEST_RESULTS.md](docs/TEST_RESULTS.md)
