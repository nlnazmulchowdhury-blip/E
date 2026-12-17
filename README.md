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

## Deploy on Cloudflare Workers

This app is built for Cloudflare with [OpenNext](https://opennext.js.org/cloudflare) — see `wrangler.jsonc` and `open-next.config.ts`.

- Build: `npx opennextjs-cloudflare build` (output goes to `.open-next/`)
- Deploy: `npx wrangler deploy`, or `npm run deploy` (build + deploy)
- Preview locally: `npm run preview` (runs the Worker in Wrangler)

Prisma talks to Postgres over TCP through `@prisma/adapter-pg`, so `DATABASE_URL` must be reachable from Cloudflare's network (Neon, Supabase, Prisma Postgres, or a Cloudflare Hyperdrive connection string). Set `DATABASE_URL`, `AUTH_SECRET`, `AUTH_TRUST_HOST=true` and `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` as Worker variables/secrets.

Run `npx prisma migrate deploy` (or `npx prisma db push`) against that database before the first deploy. For local Worker previews, put the values in `.dev.vars`.

> Windows note: the OpenNext bundle step creates symlinks, which needs Developer Mode enabled (Settings → System → For developers).

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
