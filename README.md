# Digital Directory

A public directory of emergency contacts, government responsibilities and businesses. Release 1 has no user accounts.

| Folder | What it holds |
|---|---|
| `apps/api` | NestJS API and background worker, Prisma, PostgreSQL 16 with PostGIS |
| `apps/mobile` | Flutter app for Android and iOS, `com.ameetpandye.digitaldirectory` |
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

## Check it

```bash
cd apps/api
createdb -h localhost -U dd dd_test   # once
pnpm typecheck && pnpm lint && pnpm test && pnpm test:e2e && pnpm test:db
cd ../mobile && flutter analyze && flutter test
```

`pnpm test:e2e` empties the test database each time and refuses any database without "test" in its name.

## Rules the code keeps

- **Emergency numbers need two people.** `data/official/emergency-candidates.json` holds numbers with their sources. They load as `PENDING_REVIEW`, and no guest can see them until they are approved. There is no approval screen yet; it comes with the admin portal.
- **Sample data is always labelled.** Names say "Sample", numbers start with 00000, the app shows a banner, and the seed refuses to load samples in production.
- **Guests never see people.** Profile rows are excluded before any search runs.
- **Phone numbers stay out of logs.** The request log holds the route pattern, never the address, query or body.
- **The offline emergency copy is signed.** The app shows a saved copy only when its signature is valid.

## Before a release build

1. Create a signing key pair: `openssl genpkey -algorithm ed25519 -outform DER | openssl base64 -A`. Set it as `OFFLINE_SIGNING_KEY` on the server and keep it secret. A release app refuses to start with the development key.
2. Get the public half: `echo "$OFFLINE_SIGNING_KEY" | openssl base64 -d -A | openssl pkey -inform DER -pubout -outform DER | tail -c 32 | openssl base64 -A`.
3. Build with `--dart-define=API_BASE_URL=https://...` and `--dart-define=BUNDLE_PUBLIC_KEY=...`.
4. Add your own Android signing key in `apps/mobile/android/app/build.gradle.kts`. It still signs with the debug key.
5. Set `CURSOR_SECRET`, `CHANNEL_HASH_KEY`, `GRIEVANCE_CONTACT` and `TRUST_PROXY_HOPS` on the server.

## Change the pilot district or application ID

- **District:** edit `data/official/locations.json` and run the seed. The app reads the live districts from the server.
- **Application ID:** `applicationId` and `namespace` in `apps/mobile/android/app/build.gradle.kts`, the package of `MainActivity.kt`, and `PRODUCT_BUNDLE_IDENTIFIER` in `apps/mobile/ios/Runner.xcodeproj/project.pbxproj`. It is permanent after the first store release.
