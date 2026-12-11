# Deploying Segue HRMS to Vercel with Neon

The app is deployed as **two Vercel projects from the same Git repository**, plus a **Neon** Postgres database:

| Piece | Vercel project | Root Directory | What it serves |
|---|---|---|---|
| Web app (Next.js) | e.g. `segue-hrms` | `frontend` | The site people use; forwards `/api/*` to the API project |
| API (NestJS) | e.g. `segue-hrms-api` | `backend` | REST API as one Vercel Function (`backend/api/index.js`) |
| Database | — | — | Neon Postgres |

The browser only talks to the web app's domain. The web app proxies `/api/*` to the API, so sign-in
cookies stay first-party and no CORS setup is needed.

## 1. Create the Neon database

1. Create a project at [console.neon.tech](https://console.neon.tech). Pick the region closest to your
   Vercel functions (Vercel's default is Washington, D.C. `iad1` → Neon `US East (N. Virginia)`).
2. Open **Connect** and copy two connection strings for the `neondb` database:
   - **Pooled** (host contains `-pooler`) → used by Vercel at runtime.
   - **Direct** (no `-pooler`) → used from your machine to create tables.
   Both must end in `?sslmode=require`.

## 2. Create the tables (from your machine, once)

Run this in PowerShell from the `backend` folder, with the **direct** connection string.

```powershell
$env:DB_TYPE="postgres"; $env:DATABASE_URL="postgresql://USER:PASSWORD@ep-xxxx.REGION.aws.neon.tech/neondb?sslmode=require"; npm run db:sync; npm run root:create
```

`db:sync` creates the platform tables (public schema) and updates every workspace schema; it keeps data.
`root:create` creates the root account `it.accounts@segueit.com` and prints a temporary password
(set `$env:ROOT_ADMIN_PASSWORD` first to choose it). Forgot it later: `npm run root:reset-password`.
Alternative: set `ROOT_ADMIN_PASSWORD` in the API's Vercel env; the root is created at first boot if missing.

**Simplest:** skip both commands. On first start the API creates the platform tables itself if they are missing. After deploy, sign in with `it.accounts@segueit.com` and any password: the
sign-in page asks you to create the root password (only until root has signed in once, so do it right away).

Workspaces are created from the root console after deploy; each gets its own schema (`ws_…`).

Run `npm run db:sync` again after any future deploy that changes database entities. Take a Neon
branch or backup first: a column removed or renamed in code is dropped.

## 3. Deploy the API project

1. In Vercel: **Add New → Project**, import the repository, set **Root Directory** to `backend`.
   Framework Preset stays **Other**. `backend/vercel.json` sets the build and routing.
2. Add these **Environment Variables** (Production, and Preview if you use previews):

   | Name | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `DB_TYPE` | `postgres` |
   | `DATABASE_URL` | Neon **pooled** connection string |
   | `DB_SYNCHRONIZE` | `false` |
   | `DB_POOL_MAX` | `3` |
   | `JWT_ACCESS_SECRET` | long random value (see below) |
   | `JWT_REFRESH_SECRET` | a different long random value |
   | `JWT_ACCESS_TTL` | `15m` |
   | `JWT_REFRESH_TTL` | `7d` |
   | `COOKIE_SECURE` | `true` |
   | `CORS_ORIGIN` | the web app URL, e.g. `https://segue-hrms.vercel.app` |
   | `FILE_STORAGE` | `database` |
   | `MAX_UPLOAD_MB` | `4` |

   Generate each secret with:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```

3. Deploy. Check `https://<api-project>.vercel.app/api/v1/health`: it should return `"status":"ok"`
   and `"database":"postgres"`. API docs are at `/api/docs`.

## 4. Deploy the web project

1. **Add New → Project**, import the same repository, set **Root Directory** to `frontend`.
   Vercel detects Next.js.
2. Add one Environment Variable:

   | Name | Value |
   |---|---|
   | `API_URL` | the API project URL, e.g. `https://segue-hrms-api.vercel.app` (no trailing slash) |

3. Deploy, open the site and sign in.

`API_URL` is read at build time. If you change it, redeploy the web project.

## 5. After the first deploy

- Put the final web URL in the API project's `CORS_ORIGIN` and redeploy the API.
- To use your own domain, add it to the **web** project only. The API can keep its `vercel.app` URL.

## How the code handles Vercel

- **Serverless entry:** `backend/src/serverless.ts` boots Nest once per function instance and reuses it.
  `backend/api/index.js` exports it, and `backend/vercel.json` routes every path to it.
- **Uploads:** Vercel's disk is temporary. `FILE_STORAGE=database` stores file bytes in Postgres
  (`stored_files.content`). Vercel caps request bodies at 4.5 MB, hence `MAX_UPLOAD_MB=4`.
- **Connections:** every function instance has its own small pool (`DB_POOL_MAX=3`). It goes through
  Neon's pooler, so many instances do not exhaust Postgres connections.
- **Rate limits:** visitor IPs are read from `X-Forwarded-For` on Vercel (`TRUST_PROXY` defaults to
  true there). Limits are counted per function instance, so they are looser than on a single server.
- **Audit log:** each entry is written before the response is sent, so it is not lost when the
  function pauses after replying.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Health check returns 500, logs say `relation ... does not exist` | Tables not created. Run step 2. |
| `password authentication failed` or `ENOTFOUND` | Wrong `DATABASE_URL`, or `?sslmode=require` missing |
| Sign-in works, but you are signed out on the next page | `COOKIE_SECURE` not `true`, or the web project's `API_URL` points to the wrong host |
| Every `/api` call returns 404 from the web app | `API_URL` missing at build time. Set it and redeploy the web project. |
| Upload fails with 413 | File is bigger than 4 MB |
| First request after idle is slow | Cold start of the function plus Neon waking from scale-to-zero. Normal on free plans. |
