# Math Empire

Math Empire is an Arabic-first mathematics learning platform for preparatory-school students. It provides practice tests, a daily challenge, timed exams, a points system, certificates, lessons, a community, and the MODY learning assistant.

## Technology

- TanStack Start and TanStack Router
- React and TypeScript
- Tailwind CSS
- Supabase Auth, Postgres, Storage, and Row Level Security
- Vercel for production hosting
- GitHub Actions for verification, CodeQL analysis, and dependency review

## Local development

Use Bun 1.3.14 (the version used by CI).

```sh
git clone https://github.com/MohamedD2025/math-empire.git
cd math-empire
bun install --frozen-lockfile
```

Create a local .env from .env.example and provide development credentials. Never commit the resulting file or any real secret.

```sh
bun run dev
```

## Quality checks

```sh
bun run test
bun run lint
bun run build
```

The verification workflow runs unit tests, the configured lint scope, a service-worker syntax check, and a production build. Security workflows run CodeQL and dependency review; Dependabot proposes dependency and GitHub Actions updates.

## Production

Production URL: https://math-empire-two.vercel.app

The operational guide is in [docs/production-operations.md](docs/production-operations.md). The liveness endpoint is [https://math-empire-two.vercel.app/api/health](https://math-empire-two.vercel.app/api/health).

## Security

Read [SECURITY.md](SECURITY.md) before reporting a suspected vulnerability. Keep privileged credentials on the server and preserve Supabase RLS and storage ownership checks.

## Project contribution rules

- Keep changes narrowly scoped and reviewable.
- Do not modify question banks, scoring rules, challenge rules, certificate rules, or MODY behavior unless that change is specifically requested and tested.
- Do not edit generated route/type files by hand.
- Do not add or modify database migrations or RLS policies through application-code changes.
- Add or update tests for behavior changes, and keep the production build passing.
