# Digital Directory

A public directory of emergency contacts, government responsibilities and businesses. People can also have an account, with a profile that is private until they open it, and contact each other only after a request is accepted.

| Folder | What it holds |
|---|---|
| `apps/api` | NestJS API and background worker, Prisma, PostgreSQL 16 with PostGIS |
| `apps/admin` | Next.js admin portal: directory, cases, accounts, privacy, content, plans, administrators and audit log |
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

### Accounts

The app shows nothing about accounts until the server has an `SMS_PROVIDER` and a policy named `privacy-notice` is in force (portal, under Policies). `SMS_PROVIDER=dev` is for development: it sends nothing, and every sign-in code is `123456`. Production refuses it. **No real SMS provider is connected yet**, so leave `SMS_PROVIDER` unset in production. To connect one, add it in `apps/api/src/config.ts` and `src/account/sign-in-code.service.ts`.

With the sample data loaded, sign in with any mobile number and search for "maths tutor" under People. The worker (`pnpm worker`) keeps people in search up to date, ends old requests and erases accounts seven days after someone asks for it.

To try a business: open a sample business, choose "Is this your business?" and send a claim. Approve it in the portal under Business claims (role `verification_officer`). Then another number can write to it, and the owner finds the message under Your businesses. Changes to its name, category or contact details wait in the portal under Changes by owners. The worker also ends badges on their last day and removes old proofs.

### Administrators

The first administrator is invited from the server's command line. After that, people are invited in the portal, under Administrators. Both give a setup code that works once, for 48 hours. Give it to the person directly. They set a password and an authenticator app at `/setup`.

```bash
cd apps/api
pnpm admin invite person@example.in "Full Name" super_admin,verification_officer,moderator,privacy_officer,finance_admin
pnpm admin disable person@example.in
```

The built-in roles are in `apps/api/src/admin/roles.ts` and can be changed in the portal, under Roles. A new release only adds permissions that did not exist before. The super administrator cannot open abuse cases, verifications, privacy requests or payments, so whoever does that work needs those roles as well. Add `--location <id>` or `--department <id>` to limit someone to one area. Inviting a person again resets their password, authenticator and roles. **You need two people** before the first official record or emergency number can go public.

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

## Database

Any PostgreSQL 16 with PostGIS, `pg_trgm` and `unaccent` works. The hosted one is the Neon project `digital-directory` in Singapore. Its `main` branch holds the tables, roles, categories and places, and its `demo` branch adds the sample data. Use the direct address, not the pooled one, for `pnpm db:migrate`. Never put a connection string in this repository.

`main` has no helpline candidates yet. Run `pnpm seed` once with the server's own keys, because the seed stores a keyed hash of every phone number.

## Rules the code keeps

- **Responsibilities and officers' names follow the same rule.** The portal's Responsibilities page says which office answers for which problem and where. A guest sees one only while its office is public too.
- **Official records and emergency numbers need two people.** Whoever enters or changes a record, or uploads the import it came from, cannot publish it. An emergency number also needs a check by someone other than the publisher after its last change. Any edit takes it out of the public directory and the offline copy.
- **Nothing is public without permission from its source.** The importer never publishes, and a file cannot grant permission. A super administrator records who gave it, under Sources. The database refuses to publish without it. Withdrawing it suspends that source's public listings; places already added stay and must be removed by hand.
- **The numbers in `data/official/emergency-candidates.json` are candidates.** They load as `PENDING_REVIEW`. Nobody has checked them yet.
- **Admin sessions** need a password and a code from an authenticator app, end after 30 idle minutes, and lock for 15 minutes after five wrong tries. The audit log cannot be changed or deleted.
- **Private details need a case.** Phone numbers are masked everywhere. Someone with the right role can show one number or email for five minutes, for an open case they have taken, and has to say why. The audit log records it before the value is shown.
- **Cases have one owner.** Others cannot open a case that somebody took. An appeal goes to someone who did not decide the case. A moderator cannot hide an official record.
- **Nobody changes their own access,** and the super administrator role cannot be edited.
- **Erasing an account cannot be undone.** It is the last step of an erasure request, after the identity check.
- **Policies are never edited.** People agreed to the exact words, so a change is a new version.
- **The seed respects the portal.** It adds missing categories and leaves existing ones alone. The names of places listed in `data` are set again each time; whether a place is on is not.
- **Sample data is always labelled.** Names say "Sample", numbers start with 00000, the app and the website show a banner, the website tells search engines to stay away, and the seed refuses to load samples in production.
- **Guests never see people.** Profile rows are excluded before any search runs. People who are signed in see only those who chose to be found, and only the fields they opened. Search checks the live records each time, so hiding a profile or blocking someone works at once.
- **Every opened field has its own consent,** tied to the version of the privacy notice the person saw. Hiding the field or withdrawing the consent ends it. Nothing is public without an adult declaration.
- **A phone number is never part of a profile.** Text with a number, an email or a link is refused. A person picks which contact detail to share each time they accept a request, can stop at any time, and each look at it is recorded.
- **Contact requests are limited:** 3 a day for a new account, 10 after 30 clean days, none for a suspicious one, and 30 days of waiting after a refusal. Administrators change the numbers under Risk and limits. Looking at very many people in one day stops people search for that day.
- **A hidden, blocked or missing person gives the same answer,** and so does a phone number that has no account.
- **A report about a child hides the profile** until a moderator decides.
- **Phone numbers stay out of logs.** The request log holds the route pattern, never the address, query or body.
- **The offline emergency copy is signed.** The app shows a saved copy only when its signature is valid.

## Before a release build

1. Create a signing key pair: `openssl genpkey -algorithm ed25519 -outform DER | openssl base64 -A`. Set it as `OFFLINE_SIGNING_KEY` on the server and keep it secret. A release app refuses to start with the development key.
2. Get the public half: `echo "$OFFLINE_SIGNING_KEY" | openssl base64 -d -A | openssl pkey -inform DER -pubout -outform DER | tail -c 32 | openssl base64 -A`.
3. Build with `--dart-define=API_BASE_URL=https://...` and `--dart-define=BUNDLE_PUBLIC_KEY=...`.
4. Add your own Android signing key in `apps/mobile/android/app/build.gradle.kts`. It still signs with the debug key.
5. Set `FIELD_ENCRYPTION_KEY` (`openssl rand -base64 32`; losing it means inviting every administrator again and losing all stored phone numbers), `CURSOR_SECRET`, `CHANNEL_HASH_KEY`, `ACCOUNT_SECRET` (needed once accounts are open), `GRIEVANCE_CONTACT`, `PUBLIC_WEB_URL` (the website, for the QR codes of businesses) and `TRUST_PROXY_HOPS` on the server.
6. For the website, set `SITE_URL`, `API_BASE_URL`, `TRUST_PROXY_HOPS`, and the same new `WEB_CLIENT_KEY` on the website and the API. Without the key, all visitors share one rate limit.
7. Serve the admin portal over HTTPS only, with `API_BASE_URL` pointing at the API.

## Change the look of the app

- **Colours, type and corner radius:** `apps/mobile/lib/app/theme.dart`. Shared pieces such as tiles, rows and headers are in `apps/mobile/lib/widgets/layout.dart`. Green marks public offices and duties, blue marks businesses, and amber marks emergencies and warnings.
- **Font:** Mukta, for English and Hindi, in `apps/mobile/assets/fonts` under the SIL Open Font License.
- **App icon:** edit `apps/mobile/tool/icons/mark.svg` and run `node tool/icons/render.js` (needs Playwright). Repeat a change of shape in `AppMark` (`layout.dart`) and in Android's `ic_launcher_foreground.xml`.

## Change the pilot district or application ID

- **District:** edit `data/official/locations.json` and run the seed. The app reads the live districts from the server.
- **Application ID:** `applicationId` and `namespace` in `apps/mobile/android/app/build.gradle.kts`, the package of `MainActivity.kt`, and `PRODUCT_BUNDLE_IDENTIFIER` in `apps/mobile/ios/Runner.xcodeproj/project.pbxproj`. It is permanent after the first store release.
