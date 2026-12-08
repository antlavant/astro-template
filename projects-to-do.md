# Projects to do

## Hosting

- [x] Fix the Cloudflare option: static on Cloudflare Workers by default, adapter only for server code, wrangler config and deploy hint.

## Project docs

- [ ] Add a design system doc to the standard docs.

## Tooling

- [ ] The generated `.eslintrc.cjs` uses the old ESLint config format and a parser that isn't installed. ESLint 9 and later ignore it, so `eslint` doesn't run in new projects. Move to `eslint.config.js`.
- [ ] Add a test file so `pnpm test` passes. Vitest exits with an error when there are no tests.
- [ ] Netlify projects always use the server adapter. Make them static by default, like Cloudflare.
