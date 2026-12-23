# Projects to do

## Hosting

- [x] Fix the Cloudflare option: static on Cloudflare Workers by default, adapter only for server code, wrangler config and deploy hint.
- [ ] Cloudflare with server code doesn't build. `@astrojs/cloudflare` 15 no longer reads `wrangler.jsonc` and wants a `cloudflare.config.ts` (`npx cf migrate --bundler vite`). Static sites are fine.
- [x] Keep the live domain off a project that replaces a live site until launch (`replacesLiveSite`).

## Project docs

- [ ] Add a design system doc to the standard docs.

## Tooling

- [ ] The generated `.eslintrc.cjs` uses the old ESLint config format and a parser that isn't installed. ESLint 9 and later ignore it, so `eslint` doesn't run in new projects. Move to `eslint.config.js`.
- [x] Add a test file so `pnpm test` passes. Vitest exits with an error when there are no tests.
- [ ] Netlify projects always use the server adapter. Make them static by default, like Cloudflare.

## Setup

- [x] `GITHUB_TOKEN` in `.env` is rejected by GitHub (expired or revoked) and wins over the `gh` login, so repo creation fails. Renew it, or fall back to `gh auth token` when the `.env` token fails.
- [x] Let answers carry the GTM container ID (and GA4 ID) so setup fills them in instead of leaving `GTM-XXXXXXX`.
- [x] Setup doesn't check the Node version. The default nvm Node (22.16.0) is below the 22.23.4 Astro needs. Add a version check, or bump the nvm default.
- [x] Run `pnpm install` before the first commit so the repo has `pnpm-lock.yaml` and can deploy from the first push.
- [x] Print plain step lines instead of the spinner when output isn't a terminal.
- [ ] The expired `GITHUB_TOKEN` is still in `.env`. Renew it or delete the line, since setup now uses the `gh` login anyway.
- [ ] Make Node 24 the nvm default (`nvm alias default 24`) so new terminals don't start on 22.16.0.
