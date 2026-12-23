# astro-template

An interactive scaffolding tool that lets you spin up a new Astro-based website project in minutes. Answer a few questions in your terminal and the script creates a fully configured repo - complete with the libraries, config files, and folder structure you need - ready for you to start building.

---

## What This Template Is For

Stop starting from scratch. Every Astro project you build will have the same core setup: Tailwind, ESLint, Prettier, TypeScript, a base SEO component, sitemap generation, and a test runner. This template bakes all of that in, then lets you layer on optional features (React, GSAP, Stripe, Chart.js, etc.) through an interactive CLI.

---

## Prerequisites

- **Node.js** 22.23.4 or later (Astro 7 needs it)
- **pnpm** (`npm install -g pnpm`)
- **GitHub personal access token** (only required for the "create repo automatically" option)
  - Needs the `repo` scope
  - Generate one at <https://github.com/settings/tokens>

---

## How to Use

### 1. Create a copy of this template

Click the **"Use this template"** button on GitHub to create a fresh repo under your account, then clone it:

```bash
git clone https://github.com/YOUR_USERNAME/YOUR_NEW_REPO.git
cd YOUR_NEW_REPO
```

### 2. Install dependencies

```bash
pnpm install
```

### 3. Sign in to GitHub (optional)

If you want the script to create a GitHub repo automatically, sign in with the GitHub CLI:

```bash
gh auth login
```

Or put a token in `.env` (`cp .env.example .env`, then set `GITHUB_TOKEN`). Setup checks the token with GitHub before it starts. If the `.env` token is rejected, it falls back to your `gh` login and tells you.

### 4. Run the setup script

```bash
node setup.js
```

The script will walk you through:

1. Project name (converted to a URL-safe slug)
2. Display name and site URL
3. Project description (150 characters at most)
4. Project docs: CLAUDE.md, projects-to-do, brand guidelines, tone of voice with writing rules, universal-variables.json
5. Spelling convention (US or UK English), if you picked tone of voice
6. Hosting provider (Netlify, Cloudflare Workers, or none). Cloudflare sites are static unless you say they need server code. If a live site already uses the domain, say so: setup then keeps the domain off the project until launch.
7. Optional features (React, GSAP, Chart.js, Stripe, etc.)
8. Analytics and monitoring (GA4, GTM, PostHog, Sentry), with the GA4 or GTM ID if you have it
9. emdash CMS setup
10. Output method (GitHub repo or local scaffold)

Package versions are looked up when you run setup: each one gets its newest release that works with the rest.

After confirmation, the script scaffolds the project and runs `pnpm install`, so the first commit includes `pnpm-lock.yaml` and Cloudflare or Netlify can build it straight away. If you chose GitHub, it then pushes to a new repo. Setup stops early if Node is older than 22.23.4.

### Or skip the prompts

Put the answers in a JSON file (copy `answers.example.json`) and run:

```bash
node setup.js --answers my-answers.json
```

This is what the `/new-site` Claude Code skill uses: Claude asks the questions in conversation, writes the file, and runs setup. Set `replacesLiveSite` to `true` when the domain already has a live site. Setup won't write into a folder that already has files in it.

---

## Available Scripts (in scaffolded projects)

| Script | Description |
|--------|-------------|
| `pnpm dev` | Start the Astro development server |
| `pnpm build` | Type-check and build for production |
| `pnpm preview` | Preview the production build locally |
| `pnpm check` | Run Astro type checks |
| `pnpm test` | Run Vitest tests |

---

## Immutable Features (always included)

These are installed in every project - no prompts:

| Feature | Packages |
|---------|----------|
| Astro | `astro` |
| Tailwind CSS | `tailwindcss`, `@tailwindcss/vite` |
| Sitemap | `@astrojs/sitemap` |
| TypeScript | `@astrojs/check`, `typescript` |
| ESLint + Prettier | `eslint`, `prettier`, `eslint-plugin-astro`, `prettier-plugin-tailwindcss` |
| SEO | `@jdevalk/astro-seo-graph` |
| Testing | `vitest`, `jsdom` |

---

## Optional Features

All optional features are defined in `features.config.json`. To add a new option in the future, add an entry to that file - no script editing required.

---

## How to Add New Features

1. Open `features.config.json`
2. Add a new object to the `features` array:

```json
{
  "id": "my-library",
  "label": "My Library",
  "hint": "A short description shown in the prompt",
  "immutable": false,
  "packages": ["my-library"],
  "devPackages": [],
  "templateDir": null
}
```

3. Optionally add a `templates/my-library/` folder with any config files to copy across.

That's it. The setup script picks it up automatically.

---

## Folder Structure

```
astro-template/
  .env.example              # GITHUB_TOKEN placeholder
  .gitignore
  .eslintrc.cjs             # ESLint config with Astro plugin
  .prettierrc               # Prettier config with Tailwind plugin
  astro.config.mjs          # Base Astro config
  tailwind.config.mjs       # Base Tailwind config
  tsconfig.json             # TypeScript config for Astro
  package.json              # Scripts and dependencies
  features.config.json      # Single source of truth for all features
  setup.js                  # Interactive setup script
  templates/
    gsap/                   # GSAP setup snippet
    stripe/                 # Stripe config template
    seo/                    # Base SEO component
    analytics/              # GA4 and GTM snippets
    emdash/                 # emdash CMS setup instructions
  src/
    brand/                  # Tone of voice doc
    components/             # Seo.astro, BaseHead.astro
    config/                 # site.config.ts
    layouts/                # BaseLayout.astro
    pages/                  # index.astro
  public/
    robots.txt
```

---

## License

MIT
