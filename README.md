# Canyon Apartments web app

The public site, the booking system and the staff back office (`/staff`) in one Next.js app.

## Staff back office (Dec 2026)

- **Sign-in is one shared PIN.** Set it on the first-run PIN pad. Change it at `/staff/password`. The hash, the wrong-try count and the 15-minute lockout live in `app_metadata.staff_pin` on the properties@ Supabase user. A correct PIN sets an HMAC-signed `canyon_staff` cookie for 400 days (`lib/staff-cookie.ts`, `lib/staff-pin.ts`, `middleware.ts`).
- **Look:** Canyon Glass, scoped by the `.cg-staff` block at the end of `app/globals.css`.
- **How-To guide** (`/staff/howto`): there's a demo for every task. Each one loads the real staff page in an iframe named `canyon-howto`. Inside that frame, `lib/howto/demo-mode.ts` answers every `/api/` call from the sample data in `lib/howto/demo-api.ts`, so nothing real is touched. File pickers and `/api/` download links are blocked in the frame.
  - **Scripts:** `lib/howto/scripts.ts` (log-rent) and `lib/howto/demos/*.ts`, one file per section. The script language (tap, type, pick, point, note, wait, waitFor) is in `lib/howto/engine.ts`. The task list is in `lib/howto/catalog.ts`.
  - **Modes:** *Try it* (the default) makes the person tap the glowing target themselves. *Watch* plays the demo automatically.
  - **When a staff page changes**, re-run its demo. A finder that matches on button text breaks if the label changes.
- **Rate changes are scheduled.** Changing a weekly rate means picking the week it starts, defaulting to the first Monday at least 14 days out. Every change is kept in `tenancies.rate_changes` (jsonb, added by `supabase/rate-changes-migration.sql`). `lib/rate.ts` works out the rate for any week, so past weeks on the Rent board stay right. `lib/rate-sync.ts` moves `weekly_rate` over when the week arrives; that happens when someone opens the Rent board, the Tenants list or a tenant's page.
- **Waitlist notify fix:** `app/api/waitlist/blast` now reads city and bedrooms from the waitlist row, with the lead's fields as a fallback. It used to match nobody.

## Going live (not done yet)

All of this is on the `booking-system` branch; `main` is still the Calendly site.
1. Put the env vars on Netlify.
2. Point the Supabase Auth URL at canyon-apts.com.
3. Restore `NEXT_PUBLIC_SITE_URL`.
4. Merge `booking-system` into `main`.

Push alerts go to the last phone that subscribed, because everyone shares one staff identity.

---

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
