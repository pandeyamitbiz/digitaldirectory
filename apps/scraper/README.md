# Public data scraper

Writes review-ready import files for Digital Directory from two kinds of source:

- **Official government websites**: offices, institutions, services, helplines and places (`npm run collect`).
- **Overture Maps**, an open dataset: business listings, city by city (`npm run businesses`).

It is a separate component: it never touches the app's database, and nothing it writes is published without a reviewer.

```bash
npm install
npm run collect -- --district jaunpur        # writes out/jaunpur/
npm test && npm run typecheck
```

Needs Node 22.18 or later.

| Option | Meaning |
|---|---|
| `--district` | A file name in `config/districts/`. Default `jaunpur`. |
| `--out` | Output folder. Default `out/<district>`. |
| `--max-age-hours` | Reuse a stored page younger than this. Default 24. |
| `--offline` | Use stored pages only. |
| `--force` | Replace a file even if it would lose more than half its rows. |

Read `REPORT.md` in the output folder after each run. It lists pages that failed, rows with errors, changes since the last run, and the helplines to check by hand. The command exits with code 1 if any page failed.

## Business listings

```bash
npm run businesses                       # the first city in config/cities.json
npm run businesses -- --city varanasi    # one city; repeat --city for more
npm run businesses -- --all
```

It reads the newest [Overture Maps places](https://docs.overturemaps.org/guides/places/) release and writes `out/businesses/<city>/`, one set of files per original dataset, plus `COVERAGE.md` with counts, phone coverage and everything left out, by reason. The newest release is used because Overture deletes old ones.

- **City:** a circle around the centre, set in `config/cities.json`. A listing whose address names another town is left out.
- **Licence:** only CDLA Permissive 2.0, Apache 2.0 and CC0 are accepted. Each row records its dataset, licence, release and record id. When listings are shown, credit the source and link the licence text; the wording is in `source.permittedUse`. No OpenStreetMap data is used, because its share-alike licence could cover our combined database.
- **People:** names that look like a private person, homes, personal email addresses and social media pages are left out. The name check is a word list, so reviewers should still watch for people.
- **Quality:** `minConfidence` drops listings that probably do not exist. Government offices, police and fire stations are left out, because those must come from official sources.
- **Categories:** `config/business-categories.json` maps Overture types to the app's categories. A new type is left out and reported until someone adds it.
- **Applying:** each row takes about 14 queries in one transaction. Apply from a server near the database, or the 120-second limit will stop a full file.

## What it will not do

- When reading websites, fetch anything outside `.gov.in` and `.nic.in`, or any page not listed in the config. It does not follow links or redirects.
- Fetch lists of private people, such as scheme beneficiaries, pensioners or voters.
- Ignore `robots.txt`. It also waits at least 3 seconds between requests to a site.
- Collect home phone numbers or names of officials. Contacts belong to the post, not the person.
- Copy businesses from websites, Google Maps or Google Business Profile. They come from an openly licensed dataset, described below, or from their owners.
- Mark a number as verified. `lastVerifiedAt` is always null, and every row is `SUBMITTED`.
- Guess. An incomplete number becomes an error on the row.

## Permission to publish

The copyright policy on these district sites allows free reuse **after permission is given by email**. Until then every file has `publishAllowed: false`, and the data is for internal review only. When permission arrives, set this in the district config and run again:

```json
"permission": { "status": "GRANTED", "reference": "who wrote, and the date of the email", "...": "..." }
```

`GRANTED` without a reference is refused.

## Import format

`schema/import-file.schema.json` is the contract. There is one file per site and record type.

| In the file | In the database |
|---|---|
| `source` | `data_sources` |
| `import` | `data_imports`. No row may be published while `publishAllowed` is false. |
| `rows[]` | `data_import_rows`. Do not apply a row that has `errors`. |
| `payload.key` | Stable across runs. Match on it to update instead of duplicating. LGD code where there is one. |
| `payload.details` | Facts from the page. For places: `type`, `lgdCode`, `parent`, and `block` in the payload because blocks have no location type. Parents come before children. |
| `payload.suggested` | This tool's guesses (category, department, full title). A reviewer confirms them. |
| `payload.flags` | What the reviewer should look at. |
| `payload.provenance` | Source page, collection date, permitted use, last verified date, next review date. |

Review is due after 30 days for helplines, 90 for posts, services and businesses, 180 for institutions and 365 for places.

| Flag | Meaning |
|---|---|
| `EMERGENCY_NUMBER` | Needs two-person approval. |
| `MEANING_DIFFERS_BETWEEN_SITES` | Another official site describes this number differently. |
| `SOURCE_PAGE_OLD`, `SOURCE_PAGE_UNDATED` | The page was last updated over a year ago, or gives no date. |
| `MOBILE_NUMBER` | Confirm it is an official line before making it public. |
| `STD_CODE_ADDED` | The page printed a local number, and the district's STD code was added. |
| `NON_OFFICIAL_EMAIL` | The office uses a private mail provider. |
| `PLACE_MAPPING_DOUBTFUL` | The page puts the town or panchayat's villages in several tehsils, or gives none. |
| `PARENT_CODE_MISSING` | The parent place has no LGD code yet. |
| `EXISTENCE_UNCERTAIN` | The dataset is less than 70% confident that the business exists. |
| `SHARED_PHONE` | Three or more listings give this number, so it is probably a call centre. |
| `NO_CATEGORY` | The app has no category for this type of business yet. |
| `TITLE_NOT_RECOGNISED` | Add the post to `config/up-designations.json`. |

## Add a district

Copy `config/districts/jaunpur.json`, change the site, STD code and page paths, and remove pages the site does not have. Most district sites share one platform (S3WaaS), but their directory and village pages differ. A page in an unknown layout is reported as failed, never as empty.
