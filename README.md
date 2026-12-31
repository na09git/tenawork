# TenaWork

A healthcare hiring platform that connects healthcare professionals with employers.

## Features

- **Professionals:** profile, job search, saved jobs, applications, AI match recommendations, messages, verification, testimonials.
- **Employers:** organization profile, job postings, applicant management, AI candidate matching, messages, verification.
- **Admins:** users and organizations, verification review, announcements, testimonials, taxonomy, AI governance, audit logs, admin accounts. Access depends on the admin role.

## Tech stack

| App       | Path             | Built with                                                              |
| --------- | ---------------- | ----------------------------------------------------------------------- |
| Web       | `apps/web`       | React 18, React Router 7, Vite 8, Tailwind CSS, Zustand, TanStack Query |
| API       | `apps/api`       | Node.js, Express, PostgreSQL                                            |
| AI engine | `apps/ai-engine` | Python, FastAPI                                                         |

## Prerequisites

- Node.js 22.12 or newer
- Python 3.11 (for the AI engine)
- PostgreSQL with the `uuid-ossp` extension

## Local setup

Each app is installed and run separately.

### 1. API

Create a PostgreSQL database, then:

```bash
cd apps/api
cp .env.example .env    # then edit it, see "Environment variables"
npm install
npm run db:migrate
npm start               # http://localhost:3000
```

### 2. AI engine

```bash
cd apps/ai-engine
python3.11 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 3. Web

```bash
cd apps/web
cp .env.example .env    # set VITE_API_URL=http://localhost:3000/api/v1
npm install
npm run dev
```

## Environment variables

Some names in the `.env.example` files are outdated. Use the names below. Never commit `.env` files.

### API

| Variable                                                               | Purpose                                                                                                    |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                         | **Required.** PostgreSQL connection URL (or use `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) |
| `JWT_SECRET`                                                           | **Required.** Signs access and password reset tokens                                                       |
| `JWT_REFRESH_SECRET`                                                   | **Required.** Signs refresh tokens                                                                         |
| `NODE_ENV`                                                             | Set to `production` when deployed                                                                          |
| `CORS_ORIGINS`                                                         | Allowed web origins, comma-separated. Set in production                                                    |
| `CLIENT_URL`                                                           | Web address used in email links                                                                            |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`        | Email for verification, password reset and admin invitations. Required in production                       |
| `AI_ENGINE_URL`                                                        | AI engine address. Default `http://127.0.0.1:8000`                                                         |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Image uploads                                                                                              |

Optional:

| Variable                                      | Purpose                                              |
| --------------------------------------------- | ---------------------------------------------------- |
| `PORT`                                        | API port, default `3000`                             |
| `DB_SSL`, `DB_SSL_CA`                         | Enable TLS outside production; custom CA certificate |
| `JWT_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`    | Token lifetimes, default `15m` and `7d`              |
| `AUTH_COOKIE_SAME_SITE`, `AUTH_COOKIE_DOMAIN` | Refresh cookie settings                              |
| `TRUST_PROXY`                                 | Set when running behind a trusted proxy              |
| `DOCUMENT_SIGNING_SECRET`                     | Signs document links, defaults to `JWT_SECRET`       |

### Web

| Variable       | Purpose                         |
| -------------- | ------------------------------- |
| `VITE_API_URL` | API address ending in `/api/v1` |

## Create the first admin

The app can't create the first admin itself. Generate a password hash:

```bash
cd apps/api
read -rs -p "Admin password: " PW; echo
PW="$PW" node -e 'console.log(require("bcrypt").hashSync(process.env.PW, 12))'
unset PW
```

Then run this against your database, replacing the placeholders:

```sql
INSERT INTO users (email, full_name, password, role, admin_role, is_email_verified)
VALUES ('<ADMIN_EMAIL>', '<ADMIN_NAME>', '<BCRYPT_HASH>', 'ADMIN', 'super_admin', TRUE);
```

Use a lowercase email. Add further admins from the admin dashboard.

## Tests and build

```bash
cd apps/api && npm test                  # API tests
cd apps/ai-engine && python -m pytest    # AI engine tests
cd apps/web && npm run build             # production build
```

Run each line from the project root.

## Deployment

Deploy in this order:

1. **Neon:** create a database and back it up before any later migration.
2. **Migrations:** run `NODE_ENV=production npm run db:migrate` from `apps/api` with `DATABASE_URL` set to the Neon direct (not pooled) connection string.
3. **AI engine (Render):** deploy `apps/ai-engine` using its Dockerfile. It has no authentication, so don't expose it publicly.
4. **API (Render):** root `apps/api`, build `npm ci`, start `npm run start:prod`. Add the API environment variables.
5. **Web (Vercel):** root `apps/web`, build `npm run build`, output `dist`. Set `VITE_API_URL`.

**Render free plan:** SMTP ports 25, 465 and 587 are blocked, and local files are lost on restart or redeploy.

## Troubleshooting

| Problem                     | Check                                            |
| --------------------------- | ------------------------------------------------ |
| `relation does not exist`   | Run migrations on the same database the API uses |
| Web requests blocked (CORS) | `CORS_ORIGINS` matches the web address exactly   |
| Emails not arriving         | SMTP variables, API logs and blocked ports       |
| Matching fails              | `AI_ENGINE_URL` points to the running AI engine  |

> **Warning:** `npm run db:seed` deletes users, profiles and jobs before adding demo data. Never run it on production.
