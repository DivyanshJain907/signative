# SIGNATIVE Quotation Management

Phase 1 foundation for SIGNATIVE's quotation and client workflow. The application uses Next.js App Router, TypeScript, MongoDB Atlas, Mongoose, Tailwind CSS, and Auth.js Credentials authentication.

## Requirements

- Node.js 20.9 or newer
- MongoDB Atlas connection string (or a compatible MongoDB deployment)

## Local setup

1. Copy `.env.example` to `.env.local`.
2. Set `MONGODB_URI`, a strong random `AUTH_SECRET`, and `NEXTAUTH_URL`.
3. Set `ADMIN_USERNAME`, `ADMIN_NAME`, and a strong `ADMIN_PASSWORD` for the one-time bootstrap.
4. Install dependencies with `npm install`.
5. Create the initial admin account with `npm run seed:admin`. The command refuses to create another bootstrap admin if one already exists.
6. Start the application with `npm run dev`, then sign in at `http://localhost:3000/login`.

Passwords must contain at least 12 characters with uppercase and lowercase letters, a number, and a symbol. Passwords are hashed with bcrypt; the initial password is never returned by the application.

## Architecture

```text
src/
  app/
    admin/                 Admin routes and section pages
    employee/              Employee routes and section pages
    api/                   Auth.js and protected route handlers
    login/                 Credentials sign-in
  components/              Dashboard, account, and record-management UI
  lib/                     Mongo connection, authorization, validation, audit
  models/                  User, Client, Product, Quotation, settings, audit
  types/                   Domain and session types
  auth.ts                  Credentials provider and JWT/session callbacks
  proxy.ts                 Optimistic role redirects (not the authorization boundary)
scripts/
  create-admin.ts          One-time initial admin bootstrap
```

Server components and API handlers verify the signed session against the active MongoDB user record. Employee API reads are scoped to the signed-in employee where applicable. Admin routes and restricted APIs enforce the role server-side; the Proxy only provides early redirects. Password updates invalidate existing sessions.

## Phase 1 scope

Implemented: account/session foundation, admin and employee workspaces, client access assignments, product catalog, quotation drafts with manually entered amounts, activity logging, reports, and company settings.

Not implemented: production costing, internal material or process rates, pricing formulas or margins, PDF generation, and cost-snapshot/version workflows. Employee-facing APIs and screens do not expose internal costing fields.

## Commands

- `npm run dev` — local development
- `npm run lint` — ESLint
- `npx tsc --noEmit` — TypeScript check
- `npm run build` — production build
- `npm run seed:admin` — create initial admin from `.env.local`

MongoDB-dependent login and data operations require valid Atlas credentials and an initialized admin account; those cannot be exercised without environment secrets.

Future model boundaries are kept separate from current quotation records: `PaperConfiguration`, `PrintingConfiguration`, `LaminationConfiguration`, `TreatmentConfiguration`, `CorrosionConfiguration`, `DieCuttingConfiguration`, `PastingConfiguration`, `PVCConfiguration`, `PricingConfiguration`, `CostingSnapshot`, and `QuotationVersion`. These are intentionally not instantiated in Phase 1; each can be added as an independent model/service without placing internal cost fields in employee-facing DTOs.
