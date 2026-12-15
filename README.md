# Bloom Consulting — Website

Marketing site for Bloom Consulting, built with [Astro](https://astro.build) and deployed on [Vercel](https://vercel.com).

- **Stack:** Astro + Tailwind CSS 4
- **Hosting:** Vercel (serverless)
- **Contact form:** `/api/contact` serverless function, delivered via [Resend](https://resend.com)
- **Spam protection:** two honeypots + a time-trap + per-IP rate limiting (no third-party widget)

## Getting started

```sh
npm install
cp .env.example .env   # then fill in the values
npm run dev
```

## Environment variables

| Variable          | Used by       | Purpose                                                                        |
| :---------------- | :------------ | :----------------------------------------------------------------------------- |
| `RESEND_API_KEY`  | `/api/contact` | [Resend API key](https://resend.com/api-keys) — dev key locally, prod key in Vercel |
| `CONTACT_EMAIL`   | `/api/contact` | Inbox that receives form submissions                                            |

Copy `.env.example` to `.env` and fill them in. `.env` is gitignored — never commit real keys.

## Commands

| Command             | Action                                    |
| :------------------ | :---------------------------------------- |
| `npm run dev`       | Local dev server at `localhost:4321`      |
| `npm run build`     | Production build to `./dist/`             |
| `npm run preview`   | Preview the production build locally      |
| `npm run check`     | Type-check the codebase without running it |
| `npm run astro ...` | Run Astro CLI commands                    |

## How the contact form works

1. `src/pages/contact.astro` renders the form; `src/scripts/contact-form.js` validates fields and POSTs JSON
2. `src/pages/api/contact.ts` re-validates server-side, applying protection in order: per-IP rate limit (5 per 10 min) → two honeypots → time-trap → field validation
3. On success it sends the enquiry via Resend from `hello@bloomconsultinggrp.com` with `replyTo` set to the visitor, so replying goes straight to them

## Deployment (Vercel)

- Framework preset: Astro (`@astrojs/vercel` adapter)
- Required env vars (Production): `RESEND_API_KEY`, `CONTACT_EMAIL`
- `vercel.json` adds security headers (CSP, X-Frame-Options, …)
- Sending requires the domain to be verified in Resend (SPF / DKIM / MX DNS records at the registrar)

## Notes

- Social links are placeholders (`#`) until the client supplies real profile URLs
- Privacy Policy and Terms pages are placeholders awaiting client copy
