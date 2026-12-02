# Claudvia — Company Website

A mobile-first, dark premium company website built with Next.js App Router, TypeScript, and plain CSS. The code is deliberately portable and contains no public visitor accounts or dashboard.

## What's included

- Home, About, Ecosystem, Updates, Documentation, and Contact sections.
- Structured announcement and documentation content in `content/`.
- Responsive navigation and accessible newsletter/contact forms.
- Email-only newsletter architecture with consent records, duplicate prevention, confirmation links, unsubscribe links, expiring one-use confirmation tokens, rate limiting, and a hidden honeypot field.
- A manual update-email script that only sends when explicitly run.
- Local JSON persistence for development so the project can be explored without setting up a database immediately.
- A PostgreSQL adapter for production. Public deployments must use persistent PostgreSQL; serverless local files are intentionally rejected.

## Run on Android / Termux

From the project directory:

```sh
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000` in your phone browser. `npm run dev` already uses Webpack for Android/Termux compatibility.

The local JSON store appears under `data/` after the first subscription-related request. It is development data and is excluded from Git.

## Email delivery

Email goes out through Brevo's transactional API. Set `BREVO_API_KEY` and `EMAIL_FROM` (a sender address verified in Brevo) on the server, plus `CONTACT_EMAIL` for the contact form and `APP_BASE_URL` for links in emails. Keep every credential on the server and never put one in a `NEXT_PUBLIC_` variable.

## Production requirements

1. `CLAUDVIA_DATABASE_URL` pointing to a PostgreSQL database.
2. `CLAUDVIA_TOKEN_SECRET` and `CLAUDVIA_RATE_LIMIT_SECRET`, long random values (at least 32 characters each).
3. `BREVO_API_KEY`, `EMAIL_FROM`, `CONTACT_EMAIL`, `APP_BASE_URL` and `NEXT_PUBLIC_SITE_URL`.
4. `CLAUDVIA_ADMIN_EMAIL` and `CLAUDVIA_ADMIN_PASSWORD_HASH` for the private admin.

Production startup fails closed if the database or token secret is missing.

## Email campaigns (admin)

`/admin/campaigns` is a private composer for emails to confirmed newsletter subscribers. Campaigns are never published on the website, and they are separate from public company updates.

- Recipients are only subscribers with status `active`. Pending and unsubscribed addresses and account holders are never included.
- Preview (desktop and mobile), a test email to `CLAUDVIA_ADMIN_EMAIL`, saved drafts, a recipient count and a typed `SEND` confirmation come before any real send.
- A campaign locks atomically when sending starts, so it can only be sent once. Each recipient is claimed once, so retries and resumes never email anyone twice. Someone who unsubscribes mid-send is skipped.
- Every email has a personal unsubscribe link and `List-Unsubscribe` one-click headers.
- Delivery figures come from our send log and, where the Brevo key permits, Brevo's tagged report.

## Policy versions

`lib/policies.ts` holds `TERMS_VERSION` and `PRIVACY_VERSION`. Change them when the Terms or Privacy Policy change. Signup stores the versions accepted and the timestamps.

## Content updates

- Add or revise company announcements in `content/updates.ts`.
- Add or revise documentation entries in `content/docs.ts`.
- No CMS or public admin account is created at this stage. Content changes go through Git until a real need for a CMS exists.

To email an announcement to all confirmed subscribers, run this manually from the project root after the update is published and email is configured:

```sh
npm run send:update -- --slug=your-update-slug
```

This sends one message per confirmed subscriber. The script checks that the slug exists and asks for no credentials in the terminal; email is sent only because the operator explicitly ran the command. Use a test inbox first and follow applicable email/privacy rules before any real broadcast.

## Verification commands

```sh
npm run typecheck
npm run build
```


