# Gezana web

The website of Gezana Solution: a private work tool for resort staff. It shows the forecast, prices, revenue, staff
schedule, promotions and guest feedback. Everything needs a login. There is no public page and no sign-up.

Next.js 16, React 19, React Query, Tailwind CSS 4. The data comes from the API in the `prediction-api` repo, and the
agreement between the two is `docs/CONTRACT.md` there.

## Run it on your computer

1. Start the local API and login service. The `prediction-api` README explains how.
2. `cp .env.example .env.local` and fill in the values.
3. `npm ci`
4. `npm run dev`, then open the address in `SITE_URL`.

Use the same host in the browser and in `SITE_URL`. With another one, saving is refused.

## Settings

| Name | What it is |
|---|---|
| `SUPABASE_URL` | address of the login service |
| `SUPABASE_ANON_KEY` | its public key. Never the service key |
| `API_BASE_URL` | address of the API |
| `SITE_URL` | address of this website |
| `ALLOW_INSECURE_COOKIES` | `true` only on localhost over http |

The server does not start when one of the first four is missing. All of them stay on the server.

## How login works

- The browser sends the email and password to `/api/auth/login`. The server gets the tokens and keeps them in `httpOnly`
  cookies. Code in the browser never sees them.
- Every other request goes to `/api/<path in the contract>`. `lib/server/gateway.ts` checks that it comes from our own page
  and is on the list in `lib/server/allowlist.ts`, adds the token and passes it on.
- `app/(app)/layout.tsx` and `requireRole()` decide who sees a page. The API checks the role again for every request.
- Invite and password links come from the owner (People and access). "Forgot password" sends an email only when the login
  service has email set up and its reset template links to `{{ .SiteURL }}/reset-password?token={{ .TokenHash }}`.
- The limit on login tries is kept in the memory of one server. The login service has its own limits too.

## Check your work

`npm run lint` · `npm run typecheck` · `npm test` · `npm run build` · `npm audit`

## More

- [docs/UI.md](docs/UI.md): parts for building pages, and the pattern every page follows
- [docs/DESIGN.md](docs/DESIGN.md): colours, type and tone
