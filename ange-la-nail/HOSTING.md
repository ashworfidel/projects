# Hosting the nail studio

## Launch checklist for Ange La

The existing Vercel project is **ange-la-nail**. Its two Supabase databases are already initialized. The production settings are stored in Vercel. **Skip the database setup commands** for these projects.

1. Keep the Vercel **Root Directory** set to `ange-la-nail`. That folder contains both `package.json` and `vercel.json`. Other projects can live alongside it.
2. The connected production branch is `main` on `ashworfidel/projects`. Check that the latest successful Vercel deployment matches the commit you intended to publish. Production data is unavailable to preview builds.
3. On the final HTTPS site open `/admin`. The first hosted password is in `HOSTED-LOGIN.txt` in the original Mac’s private `.studio-data/hosting` folder. Enrol a new authenticator entry, save the backup codes privately, then change the password. Keep the private environment backup away from the repository.
4. In **Settings** confirm prices, hours, public address and the salon’s WhatsApp and Facebook details. In **Steward dashboard → Contact icons** set Steward’s WhatsApp number, public email and optional Facebook page. Verify both sets of links on a phone.
5. Check an online appointment and a website enquiry before sharing the public address. The Mac continues to use its own private test database. Later local changes do not sync with Supabase.

| Where | Saved information |
| --- | --- |
| Supabase project `angelanail`, schema `nail_studio` | Studio settings, calendar, bookings, customers, owner sign-in, reviews, uploads and usage counts |
| Supabase project `steward`, schema `steward` | Website contact links in `contact` and project briefs, response history, quotes and follow-ups in `enquiries` |
| Owner dashboard `/admin?tab=web` | Steward dashboard with Enquiries, Projects, Follow-ups, Insights and Contact icons |
| Projects `/admin?tab=web&view=projects` | Owner-only milestones, payment history and outstanding balances by currency |

Steward can also view individual messages in the Supabase Table Editor by selecting the **steward** schema and the **enquiries** table. Use the website inbox for replies and status changes. The reference on a message is the same one shown to the person who sent it. The website inbox hides enquiries after 180 days and cleans up expired rows on subsequent submissions.

## Technical reference

The Mac launcher already runs the full application locally. Use this guide **after the owner has tested it and approved a release**. The source contains no account credentials. No GitHub repository, Vercel project, public domain or hosted database is required for the local version.

## How this project runs

| Environment | Application | Persistent storage |
| --- | --- | --- |
| Local test | `Start Studio.command` or `npm start` | SQLite in `.studio-data/` |
| Vercel | `api/studio.js` and `vercel.json` | Two PostgreSQL connections through `DATABASE_URL` and `STEWARD_DATABASE_URL` |
| Offline demo | `index.html` opened directly | Temporary example records in one browser |

The Mac and hosted versions share the calendar, booking checks and dashboard. Vercel Functions have a [read-only filesystem with temporary scratch space](https://vercel.com/docs/functions/runtimes#file-system-support). The hosted application keeps salon settings, password hashes, encrypted authenticator records, uploads, customer accounts, requests, appointments, reviews, consent-based usage counts, sessions and rate limits in PostgreSQL. The browser never receives database credentials.

## 1. Prepare a release

- Use the GitHub account and Vercel team approved by the owner. Confirm both identities before importing, pushing or publishing anything. A connected Vercel account and access to a specific GitHub repository are separate permissions.
- Run studio commands from the `ange-la-nail/` folder in this repository. Review the staged files before committing. The `.env.example` template contains no credentials. Keep `.studio-location`, `.studio-data`, passwords, keys, uploads from the database, backups, private environment files, browser traces and client information off GitHub.
- Use Node.js 24. Run `npm ci --ignore-scripts`, `npm run build` and `npm test`. The optional `npm run test:postgres` requires local PostgreSQL tools `initdb` and `pg_ctl` available to a non-root user. It starts a disposable loopback database and ignores hosted database settings.
- The built-in demo has example photography and blank prices. Only mark real work as portfolio photography with permission. Confirm the launch currency, prices, service times, weekly hours, holidays, travel area, studio location and contact channels.

## 2. Initialise new databases only

These steps apply to a **new environment**. Leave the two prepared production schemas in place. A test deployment needs separate, empty test databases. The app never creates tables on a web request or during a build.

Use a trusted setup identity to create the schemas and dedicated runtime logins without database administration, role management or schema creation privileges. The SQL files in `scripts/database` define the tables and runtime access policies. The six salon tables and four Steward tables use row-level security in private schemas. Keep them out of the public Data API.

Use the [Supabase transaction pooler](https://supabase.com/docs/guides/database/connecting-to-postgres#shared-pooler-transaction-mode) for Vercel. Each warm instance opens up to one connection per project. The server checks the hostname and certificate. For a Supabase pooler use the [Supabase CA certificate](https://supabase.com/docs/guides/platform/ssl-enforcement) in `STUDIO_DB_CA`. The second pool uses the same CA unless `STEWARD_DB_CA` is set.

Use a secret manager to supply the setup values shown in `.env.example`. Keep credentials out of commands, logs, source and chat. Use a new temporary `STUDIO_PASSWORD` of at least 12 characters to initialize the owner. The default zone is Africa/Monrovia. A non-standard local data directory can be selected with `DATA_DIR`.

1. Provide the setup connection to a new salon database in `DATABASE_URL`. Run `npm run db:setup` for starter content or `npm run db:setup -- --use-local-settings` for the public name and contacts, service menu, availability, designer options and referenced studio photos.
2. Provide the setup connection for the separate inbox in `STEWARD_DATABASE_URL`. Run `npm run db:steward`. Add `-- --use-local-settings` to copy only Steward’s public contact details. No private enquiries, accounts or bookings are imported.
3. On the appropriate project, create the server login `nail_studio_app` or `steward_app` and run the corresponding `salon-access.sql` or `steward-access.sql` as the schema owner. Give Vercel the runtime connections. Discard the temporary setup credentials. Keep separate backups of both databases and the app’s authenticator encryption key.
4. If you use a private `.env.local` file, Node 24 can load it with `node --env-file=.env.local scripts/setup-postgres.mjs`. Append `--steward` to initialize the inbox. The scripts refuse to replace existing schemas. The Mac backup and recovery commands only operate on SQLite.

If the second connection is missing or unreachable, the dashboard shows an offline notice for website enquiries. Salon bookings stay available. The app never silently saves the brief to a different database. The optional `STEWARD_USE_SALON_DB=1` switch is only for older single-database installations.

Upgrade an existing separate Steward database as the schema owner before deploying the dashboard. Run this in the Steward project only. Fresh installations already include these fields. Local SQLite and single-database installations need no schema change.

```sql
ALTER TABLE steward.contact ADD COLUMN IF NOT EXISTS email text NOT NULL DEFAULT '';
ALTER TABLE steward.enquiries ADD COLUMN IF NOT EXISTS tracking jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(tracking) = 'object');
GRANT UPDATE (tracking) ON steward.enquiries TO steward_app;
```

For an existing inbox without `steward.projects`, run `scripts/database/steward-projects.sql` followed by the block beginning with `-- Project access.` in `scripts/database/steward-access.sql` in one transaction, once. The migration creates projects for unexpired won enquiries, including archived wins. It leaves prices unset and records no payments. The project and payment tables are independent of enquiry cleanup. Back up both with the rest of the Steward schema.

After deployment, use a won test enquiry and check **Test project** before recording a sample payment. Check the balance after reloading. Confirm that delivery preserves amounts due and test amounts stay out of the client totals.

## 3. Connect GitHub to Vercel

For an existing Vercel project, open **Settings → Git** in that project and connect the repository there. Only create a new project if the site has none. Connect Git after verifying the private database and environment settings. Connecting a repository or pushing to it can trigger a deployment.

Use the [Vercel GitHub integration](https://vercel.com/docs/git/vercel-for-github) with access limited to the approved repository. Choose the matching project under the intended Vercel team. If needed, grant the Vercel GitHub app access to this repository.

Choose **Other** as the framework and confirm that **Root Directory** is `ange-la-nail`. The configuration in `vercel.json` defines the install command, build check, static asset directory, routing and Node function. It serves the dynamic app at `/` and the private dashboard at `/admin`. The standalone demo remains outside the public asset directory.

Set environment variables **before deploying**.

| Variable | Scope |
| --- | --- |
| `DATABASE_URL` | Production only. Use the private PostgreSQL URL for that environment. Use a different database for a preview build. |
| `STEWARD_DATABASE_URL` | Production only. Use the dedicated website enquiry login for the Steward project. |
| `STUDIO_DB_CA` | Trusted PEM certificate, with normal or escaped line breaks. Both production connections use it. |
| `STUDIO_MFA_KEY` | Required for owner verification and new traffic counts. Generate a fresh 32-byte cryptographically random secret encoded as exactly 64 hexadecimal characters with a password manager or secret manager. Keep it on the server only. Use separate values for production and preview. |
| `PUBLIC_ORIGIN` | Optional canonical production HTTPS origin, such as `https://salon.example`. No subdirectory. The function also recognises Vercel's system deployment addresses. |
| `PUBLIC_BACKUP_ORIGIN` | Optional second HTTPS address for Vercel production only. First add it to the same project as a verified production domain with no redirect. Use a single origin with no subdirectory, then redeploy. |
| Vercel system variables | Allow Vercel to expose `VERCEL`, `VERCEL_URL`, `VERCEL_ENV` and `VERCEL_PROJECT_PRODUCTION_URL` to the function. |

Keep a separate protected backup of the matching authenticator key. Every instance connected to a given database must use the same key across releases. Replacing or losing it prevents the server from reading enrolled authenticators. The local Mac key is unrelated. A database backup and its corresponding key are both needed to restore the hosted studio. Owner sign-ins require a password followed by a time-based code or one-use backup. Customers sign in with email and password. Follow the [OWASP guidance for multi-factor authentication](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html) and [NIST guidance on authenticator management](https://pages.nist.gov/800-63-4/sp800-63b.html) when maintaining this flow.

Keep database settings server-side. There is no need to set the initial owner password on Vercel. Use the owner's approved release timing. Importing a repository or pushing to a connected production branch can start a deployment.

## 4. Check the hosted site before sharing

1. Open the final HTTPS domain on a phone, visit `/admin`, scan the QR code in an authenticator app, store your new backup codes separately and change the initial password. Set **Settings → Public website address** to this same domain for social links.
2. Verify name, currency, prices, photos, owner contact details and available slots. Hide sample work once the portfolio is ready.
3. With permission, use fictional data to check studio and home visits. Test the confirmation and the private link, verify the booked time disappears, then reschedule or cancel the test appointment.
4. Confirm approved reviews appear and unpublished ones disappear. Check a share preview at `/look/<design-id>`. A public design link is safe to post. Individual booking or review links belong only to their recipient.
5. Verify the Instagram and Facebook profile links and the business WhatsApp number. WhatsApp messages and Stories require a person to send or post them.
6. Confirm backups and restore procedures with the database provider. For code updates, deploy the new application against the existing compatible database. Do not repeat the initial database setup.

## Check website enquiries and review access

- Open `/steward` through **Talk to Steward** in the footer. Use `/admin?tab=web` to sign in and set Steward’s WhatsApp number, public email and optional Facebook page under **Contact icons**. The salon has its own contact settings at `/admin?tab=settings`. The configured links appear only on the corresponding page. **Send enquiry** records the brief in the project inbox even if the visitor never opens WhatsApp. The inbox is available to the authenticated owner. No WhatsApp API token is needed.
- Submit a fictional brief and match its reference in **Steward dashboard**. Confirm the owner can see and update its status. Review the WhatsApp draft without sending it. Check that the WhatsApp and email icons appear beside the form only when configured. Clearing the corresponding field hides that icon. Enquiries are visible for 180 days. Anyone with dashboard access can read them.
- In a test environment, create a reply link, send one sample answer through it, and check **Needs reply**. A second submission with that link must fail. Test saving a plan and archiving and restoring the enquiry. Avoid storing or sharing link URLs in logs.
- Sign in as a test client and complete a sample appointment as owner. Verify **Leave a review** shows **Rate visit** on that account. Repeat with a guest who opted into remembering a visit. Remembered access depends on the same browser and host, and expires after 120 days. The private link still works on a second device.
- Only publish client reviews with consent. A copied one-use link allows the recipient to submit the review. Keep it out of public pages, screenshots, logs and social posts.

## Verify reporting and private customer features

1. Sign up with a test email and password. Send an idea, answer it from **Requests**, accept the quote and check the appointment. Repeat as a guest with the private request link. Check **Profile → Create recovery key** and **Forgot password?** on a test account. Owner sessions last up to 12 hours. Customer sessions last up to seven days.
2. Confirm that the **No thanks** choice allows a customer to book without sending optional analytics. After opting in on a test device, check traffic by channel, approximate region and search. Only on Vercel, the implementation uses [Vercel location headers](https://vercel.com/docs/headers/request-headers) and maps [Liberian subdivision codes](https://www.geonames.org/LR/administrative-division-liberia.html) to county names. No IP lookup service is invoked. A network may return a different city, region or no location. Voluntary county answers are reported separately.
3. Verify the [Liberian country code](https://www.itu.int/dms_pub/itu-t/oth/02/02/T02020000790012PDFE.pdf) and the owner’s contact details. The site opens social apps for manual sending. Email is an account name, with no email verification or message-delivery service configured.
4. Before taking real client information, agree the studio's retention, contact, privacy and account-recovery procedures. Keep appointment data, uploaded photos and authenticator backups private. Counted search terms are limited to salon vocabulary. Traffic records expire after 90 days and are pruned on subsequent usage. Database backups have a separate lifecycle.
5. The server setup script is for an empty schema. If you previously deployed version 1 elsewhere, migrate its schema and settings with a tested private backup before using this version. The Mac installation migrates version 1 automatically.

## Optional single-server hosting

For a traditional single Node process with a persistent disk, run `npm start` behind an HTTPS reverse proxy. Preserve the public Host header, set `PUBLIC_ORIGIN` to the exact HTTPS origin and keep the internal listener private. Configure `DATA_DIR` to point to persistent storage outside the code directory. The local mode uses `HOST` (default `127.0.0.1`) and `PORT` (default `4173`). In a private container, use `HOST=0.0.0.0` with the public origin configured. Only set `TRUST_PROXY=1` when a trusted gateway overwrites `X-Real-IP`. Route all paths to the application, avoid caching private responses and allow 4 MB uploads. Back up SQLite with `npm run backup`. This single-process option is separate from the Vercel deployment.
