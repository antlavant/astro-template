# Projects to do

## Hosting

- [ ] Fix the Cloudflare option: setup.js pins `@astrojs/cloudflare` ^12, which needs Astro 5, but the template uses Astro 6 (needs ^13). New Cloudflare projects will fail to install.
- [ ] Let Cloudflare projects stay static (no adapter, no `output: 'server'`) unless they need server code. Add a wrangler config and a Cloudflare deploy hint to the setup outro, like the Netlify one.
- [ ] Rename "Cloudflare Pages" to Cloudflare Workers, which Cloudflare now recommends for new sites.

## Project docs

- [ ] Add a design system doc to the standard docs.
- [ ] Merge feat/project-docs into main. Setup run from main doesn't include the docs step yet.
