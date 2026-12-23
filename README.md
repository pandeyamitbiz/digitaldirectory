# Digital Directory

A public directory of emergency contacts, government responsibilities and businesses. Release 1 has no user accounts.

| Folder | What it holds |
|---|---|
| `apps/api` | NestJS API and background worker, Prisma, PostgreSQL 16 with PostGIS |
| `apps/admin` | Next.js admin portal: review, two-person approval, sources, imports, audit log |
| `apps/web` | Next.js public website in English and Hindi, for people and search engines without the app |
| `apps/mobile` | Flutter app for Android and iOS, `com.ameetpandye.digitaldirectory` |
| `apps/scraper` | Collects official data and open business listings into import files for review |
| `openapi/openapi.yaml` | The API contract. API tests fail when an answer does not match it. |
| `data` | Categories with English and Hindi search words, places, helpline candidates, sample listings |

## Run it

Needs Node 22 or later with pnpm, Docker, and Flutter 3.50.4.

```bash
docker compose up -d
cd apps/api
cp .env.example .env
pnpm install
pnpm db:generate && pnpm db:migrate && pnpm build
pnpm seed --sample     # leave out --sample to load no invented listings
pnpm start:prod        # http://localhost:3000/api/v1
pnpm worker            # second terminal: keeps search up to date
```

```bash
cd apps/mobile
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000/api/v1   # Android emulator
```

On an iOS simulator, leave out `--dart-define`.

```bash
cd apps/admin
cp .env.example .env
pnpm install && pnpm dev     # http://localhost:3100
```

```bash
cd apps/web
cp .env.example .env
pnpm install && pnpm dev     # http://localhost:3200
```

### Administrators

Every administrator is invited from the server's command line. The command prints a setup code that works once, for 48 hours. Give it to the person directly. They set a password and an authenticator app at `/setup`.

```bash
cd apps/api
pnpm admin invite person@example.in "Full Name" super_admin
pnpm admin disable person@example.in
```

Roles are in `apps/api/src/admin/roles.ts`. Add `--location <id>` or `--department <id>` to limit someone to one area. Inviting a person again resets their password, authenticator and roles. **You need two people** before the first official record or emergency number can go public.

## Check it

```bash
cd apps/api
createdb -h localhost -U dd dd_test   # once
pnpm typecheck && pnpm lint && pnpm test && pnpm test:e2e && pnpm test:db
cd ../admin && pnpm typecheck && pnpm build
cd ../web && pnpm test && pnpm typecheck && pnpm build && pnpm test:site
cd ../mobile && flutter analyze && flutter test
```

`pnpm test:e2e` empties the test database each time and refuses any database without "test" in its name.

## Rules the code keeps

- **Responsibilities and officers' names follow the same rule.** The portal's Responsibilities page says which office answers for which problem and where. A guest sees one only while its office is public too.
- **Official records and emergency numbers need two people.** Whoever enters or changes a record, or uploads the import it came from, cannot publish it. An emergency number also needs a check by someone other than the publisher after its last change. Any edit takes it out of the public directory and the offline copy.
- **Nothing is public without permission from its source.** The importer never publishes, and a file cannot grant permission. A super administrator records who gave it, under Sources. The database refuses to publish without it. Withdrawing it suspends that source's public listings; places already added stay and must be removed by hand.
- **The numbers in `data/official/emergency-candidates.json` are candidates.** They load as `PENDING_REVIEW`. Nobody has checked them yet.
- **Admin sessions** need a password and a code from an authenticator app, end after 30 idle minutes, and lock for 15 minutes after five wrong tries. The audit log cannot be changed or deleted.
- **Sample data is always labelled.** Names say "Sample", numbers start with 00000, the app and the website show a banner, the website tells search engines to stay away, and the seed refuses to load samples in production.
- **Guests never see people.** Profile rows are excluded before any search runs.
- **Phone numbers stay out of logs.** The request log holds the route pattern, never the address, query or body.
- **The offline emergency copy is signed.** The app shows a saved copy only when its signature is valid.

## Before a release build

1. Create a signing key pair: `openssl genpkey -algorithm ed25519 -outform DER | openssl base64 -A`. Set it as `OFFLINE_SIGNING_KEY` on the server and keep it secret. A release app refuses to start with the development key.
2. Get the public half: `echo "$OFFLINE_SIGNING_KEY" | openssl base64 -d -A | openssl pkey -inform DER -pubout -outform DER | tail -c 32 | openssl base64 -A`.
3. Build with `--dart-define=API_BASE_URL=https://...` and `--dart-define=BUNDLE_PUBLIC_KEY=...`.
4. Add your own Android signing key in `apps/mobile/android/app/build.gradle.kts`. It still signs with the debug key.
5. Set `FIELD_ENCRYPTION_KEY` (`openssl rand -base64 32`; losing it means inviting every administrator again), `CURSOR_SECRET`, `CHANNEL_HASH_KEY`, `GRIEVANCE_CONTACT` and `TRUST_PROXY_HOPS` on the server.
6. For the website, set `SITE_URL`, `API_BASE_URL`, `TRUST_PROXY_HOPS`, and the same new `WEB_CLIENT_KEY` on the website and the API. Without the key, all visitors share one rate limit.
7. Serve the admin portal over HTTPS only, with `API_BASE_URL` pointing at the API.

## Put it online

`deploy/` builds two images, which run on any host that takes a Dockerfile: `api.Dockerfile` for the API and the worker, and `next.Dockerfile` for the website (`APP=web`) and the admin portal (`APP=admin`). Build both from the repository's top folder. Choose a server region near the database.

**On one server** with Docker, `deploy/compose.yaml` runs all four behind Caddy, which gets the HTTPS certificates:

```bash
./deploy/new-secrets.sh          # writes deploy/.env and prints the app's public key
nano deploy/.env                 # names, DATABASE_URL, GRIEVANCE_CONTACT
docker compose -f deploy/compose.yaml up -d --build
docker compose -f deploy/compose.yaml exec api node dist/cli/seed.js
docker compose -f deploy/compose.yaml exec api node dist/cli/admin.js invite person@example.in "Full Name" super_admin
```

Run the third line again for every update. It applies database changes first, and stops if they fail.

**On a managed host**, make four services from the same repository, with the settings of `deploy/compose.yaml`:

| Service | Dockerfile | Command | Public |
|---|---|---|---|
| API | `deploy/api.Dockerfile` | default; before each release `node_modules/.bin/prisma migrate deploy`; health check `/health` | yes |
| Worker | `deploy/api.Dockerfile` | `node dist/worker/main.js` | no |
| Website | `deploy/next.Dockerfile`, `APP=web` | default, port 8080 | yes |
| Admin portal | `deploy/next.Dockerfile`, `APP=admin` | default, port 8080 | yes |

Before opening it to the public:

- **Check `TRUST_PROXY_HOPS`.** Send 70 calls in a minute to `/api/v1/businesses`, each with a different made-up `X-Forwarded-For`. The last ones must answer 429. If they do not, lower the number. Then check from two networks that they are counted apart. If they are not, raise it.
- **Keep the database awake.** The worker asks it for work every two seconds, so it never pauses. A database plan with limited hours per month will stop.
- **Keep a copy of the keys** from `deploy/.env` in a password manager.

## Change the pilot district or application ID

- **District:** edit `data/official/locations.json` and run the seed. The app reads the live districts from the server.
- **Application ID:** `applicationId` and `namespace` in `apps/mobile/android/app/build.gradle.kts`, the package of `MainActivity.kt`, and `PRODUCT_BUNDLE_IDENTIFIER` in `apps/mobile/ios/Runner.xcodeproj/project.pbxproj`. It is permanent after the first store release.
