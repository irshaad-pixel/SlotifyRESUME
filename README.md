# SlotifyRESUME

Check a resume against a job, fix mistakes, and build a better resume. Free, no paid AI.

## Folders
- `site/`      the website (this is what Netlify publishes)
- `supabase/`  the backend code you paste into Supabase (database file + functions). Not published.
- `netlify.toml` tells Netlify to publish the `site` folder

## Backend (Supabase free plan)
1. SQL Editor: run `supabase/schema.sql`.
2. Authentication: turn Email on.
3. Edge Functions: create a function named exactly `admin-portal`, paste `supabase/functions/admin-portal/index.ts`, deploy.
4. Edge Functions > Secrets: add `ADMIN_PASSWORD` with a long password of your own.
5. `site/index.html`: the Supabase URL and anon key near the top of the script. The anon key is meant to be public.
   NEVER put a service_role key or any password in this repository.

## Admin portal
Open `your-site/#admin-resume-portal` and enter the admin password.

## Optional AI (costs money, off by default)
`supabase/functions/ai-review/index.ts` plus `const AI_ENABLED=true` in `site/index.html`.
