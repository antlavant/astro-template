#!/usr/bin/env node
/**
 * setup.js - Interactive Astro project scaffolder
 * Run with: node setup.js
 * Or with no prompts: node setup.js --answers answers.json (see answers.example.json)
 */

import {
  intro,
  outro,
  text,
  select,
  multiselect,
  confirm,
  spinner,
  note,
  cancel,
  isCancel,
} from '@clack/prompts';
import { readFileSync, readdirSync, existsSync, mkdirSync, copyFileSync, writeFileSync } from 'fs';
import { spawnSync } from 'child_process';
import { resolve, dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { homedir } from 'os';
import dotenv from 'dotenv';
import semver from 'semver';
import {
  PROJECT_DOCS,
  DESCRIPTION_MAX,
  SPELLING_OPTIONS,
  validateDescription,
  resolveDocIds,
  renderProjectDocs,
} from './lib/project-docs.js';
import { resolveVersions } from './lib/resolve-versions.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Read the template's own .env, wherever setup is run from.
dotenv.config({ path: resolve(__dirname, '.env'), quiet: true });

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function loadFeatures() {
  const raw = readFileSync(resolve(__dirname, 'features.config.json'), 'utf8');
  return JSON.parse(raw).features;
}

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');
}

function validateProjectName(value) {
  if (!value || value.trim().length === 0) return 'Project name is required.';
  const slug = slugify(value);
  if (slug.length === 0) return 'Name must contain at least one alphanumeric character.';
  return undefined;
}

const TRACKING_IDS = {
  gtmId: { feature: 'analytics-gtm', pattern: /^GTM-[A-Z0-9]+$/, example: 'GTM-ABC1234', label: 'Tag Manager container ID' },
  gaId: { feature: 'analytics-ga', pattern: /^G-[A-Z0-9]+$/, example: 'G-ABC123XYZ9', label: 'GA4 measurement ID' },
};

/** Empty is fine (setup leaves a placeholder). Otherwise it must look like a real ID. */
function validateTrackingId(key, value) {
  if (!value) return undefined;
  const { pattern, example, label } = TRACKING_IDS[key];
  return pattern.test(value) ? undefined : `${label} should look like ${example}.`;
}

function validateSiteUrl(value) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (!/^https?:$/.test(url.protocol)) return 'Use an http or https URL.';
  } catch {
    return 'Enter a full URL, like https://example.com';
  }
  return undefined;
}

/** Astro 7 needs this Node version or newer. */
const MIN_NODE = '22.23.4';

/** Stop early with a clear message when Node is too old, instead of failing later in the build. */
function checkNodeVersion() {
  if (semver.lt(process.versions.node, MIN_NODE)) {
    cancel(
      `Node ${process.versions.node} is too old. Astro 7 needs ${MIN_NODE} or newer. ` +
        'Switch first, for example with "nvm use 24", then run setup again.',
    );
    process.exit(1);
  }
}

/**
 * Find a GitHub token that works. Tries GITHUB_TOKEN (environment or the template's .env)
 * first, then the GitHub CLI login, and checks each one with GitHub before using it.
 * Returns { token, login, note } or throws if none work.
 */
async function resolveGitHubAuth() {
  const candidates = [];
  if (process.env.GITHUB_TOKEN) candidates.push({ source: 'GITHUB_TOKEN', token: process.env.GITHUB_TOKEN });
  // gh hands back GITHUB_TOKEN itself when it's set (and .env sets it), so ask without it
  // to get the token from the gh login.
  const { GITHUB_TOKEN: _envToken, GH_TOKEN: _ghToken, ...ghEnv } = process.env;
  const gh = spawnSync('gh', ['auth', 'token'], { stdio: 'pipe', env: ghEnv });
  if (gh.status === 0 && gh.stdout.toString().trim()) {
    candidates.push({ source: 'gh login', token: gh.stdout.toString().trim() });
  }
  if (candidates.length === 0) {
    throw new Error(
      `No GitHub token found. Sign in with "gh auth login", or add GITHUB_TOKEN to ${resolve(__dirname, '.env')}.`,
    );
  }

  const rejected = [];
  for (const c of candidates) {
    const login = await getAuthenticatedUser(c.token).catch(() => '');
    if (login) {
      const note = rejected.length
        ? `GitHub rejected ${rejected.join(' and ')} (expired or revoked?), so the ${c.source} was used. Renew or remove it.`
        : '';
      return { token: c.token, login, note };
    }
    rejected.push(c.source === 'GITHUB_TOKEN' ? 'GITHUB_TOKEN' : 'the gh login');
  }
  throw new Error(
    `GitHub rejected ${rejected.join(' and ')}. Run "gh auth login", or renew GITHUB_TOKEN in ${resolve(__dirname, '.env')}.`,
  );
}

/**
 * clack's spinner redraws the line many times a second. That's fine in a terminal, but when
 * output goes to a file or another program (like Claude running setup) it floods the log.
 * Off a terminal, print each step once instead.
 */
function makeSpinner() {
  if (process.stdout.isTTY) return spinner();
  return {
    start: (msg) => console.log(`- ${msg}`),
    stop: (msg) => console.log(`  ${msg}`),
    message: () => {},
  };
}

function bail(message) {
  cancel(message || 'Setup cancelled.');
  process.exit(0);
}

function handleCancel(value, message) {
  if (isCancel(value)) bail(message);
}

// ---------------------------------------------------------------------------
// GitHub helpers
// ---------------------------------------------------------------------------

async function createGitHubRepo({ owner, name, description, token, login }) {
  const url =
    owner === login
      ? 'https://api.github.com/user/repos'
      : `https://api.github.com/orgs/${owner}/repos`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: JSON.stringify({
      name,
      description,
      private: true,
      auto_init: false,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `GitHub API error: ${res.status}`);
  }

  return res.json();
}

async function getAuthenticatedUser(token) {
  const res = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (!res.ok) throw new Error(`GitHub rejected the token (${res.status}).`);
  const data = await res.json();
  return data.login;
}

// ---------------------------------------------------------------------------
// Scaffolding helpers
// ---------------------------------------------------------------------------

function ensureDir(dir) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

function copyTemplate(src, dest) {
  if (existsSync(src)) {
    ensureDir(dirname(dest));
    copyFileSync(src, dest);
  }
}

function writeFile(filePath, content) {
  ensureDir(dirname(filePath));
  writeFileSync(filePath, content, 'utf8');
}

/**
 * Scaffold project files into the target directory.
 * Returns warnings from version resolution, if any.
 */
/** The bare domain of a site URL, without www. Empty for no URL or a placeholder. */
function siteDomain(siteUrl) {
  if (!siteUrl) return '';
  const host = new URL(siteUrl).hostname.replace(/^www\./, '');
  if (host === 'example.com' || host.endsWith('.workers.dev') || !host.includes('.')) return '';
  return host;
}

/** The pnpm version on this machine, to pin in package.json. Empty if pnpm isn't found. */
let cachedPnpmVersion;
function pnpmVersion() {
  if (cachedPnpmVersion === undefined) {
    const result = spawnSync('pnpm', ['--version'], { stdio: 'pipe' });
    const version = result.status === 0 ? result.stdout.toString().trim() : '';
    cachedPnpmVersion = /^\d+\.\d+\.\d+$/.test(version) ? version : '';
  }
  return cachedPnpmVersion;
}

async function scaffoldProject(targetDir, selections) {
  const {
    projectName,
    displayName,
    siteUrl,
    description,
    docs,
    spelling,
    hosting,
    cloudflareServer,
    features,
    analytics,
    gtmId,
    gaId,
    useCms,
  } = selections;
  const site = siteUrl || 'https://example.com';

  ensureDir(targetDir);

  // -- package.json --------------------------------------------------------
  const pkgDeps = {};
  const pkgDevDeps = {};

  const selectedIds = new Set([
    ...features,
    ...(analytics || []),
    ...(useCms ? ['cms-emdash'] : []),
    ...(hosting && hosting !== 'none' ? [hosting] : []),
  ]);

  // Immutable packages
  const allFeatures = loadFeatures();
  const immutable = allFeatures.filter((f) => f.immutable);
  for (const f of immutable) {
    for (const p of f.packages) pkgDeps[p] = 'latest';
    for (const p of f.devPackages) pkgDevDeps[p] = 'latest';
  }

  // Optional selected packages
  for (const id of selectedIds) {
    const feat = allFeatures.find((f) => f.id === id);
    if (!feat) continue;
    for (const p of feat.packages) pkgDeps[p] = 'latest';
    for (const p of feat.devPackages) pkgDevDeps[p] = 'latest';
  }
  if (cloudflareServer) pkgDeps['@astrojs/cloudflare'] = 'latest';

  // Newest releases that work together, looked up now so every new repo starts current.
  const { versions, warnings } = await resolveVersions([
    ...Object.keys(pkgDeps),
    ...Object.keys(pkgDevDeps),
  ]);
  for (const p of Object.keys(pkgDeps)) pkgDeps[p] = versions[p];
  for (const p of Object.keys(pkgDevDeps)) pkgDevDeps[p] = versions[p];

  const pkg = {
    name: projectName,
    version: '0.1.0',
    description,
    type: 'module',
    // Hosts build with their own pnpm unless it's pinned. Cloudflare's pnpm 9 can't read pnpm-workspace.yaml.
    ...(pnpmVersion() ? { packageManager: `pnpm@${pnpmVersion()}` } : {}),
    scripts: {
      dev: 'astro dev',
      build: 'astro check && astro build',
      preview: 'astro preview',
      check: 'astro check',
      test: 'vitest run',
      ...(hosting === 'hosting-cloudflare'
        ? { deploy: 'astro build && wrangler deploy', 'preview:worker': 'astro build && wrangler dev' }
        : {}),
    },
    dependencies: sortObject(pkgDeps),
    devDependencies: sortObject(pkgDevDeps),
  };

  writeFile(join(targetDir, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');

  // -- .env.example --------------------------------------------------------
  writeFile(join(targetDir, '.env.example'), 'GITHUB_TOKEN=your_personal_access_token_here\n');

  // -- .node-version ------------------------------------------------------
  // Hosts such as Cloudflare and Netlify build with this Node version. Astro 7 needs 22.23.4 or newer.
  writeFile(join(targetDir, '.node-version'), '24\n');

  // -- pnpm-workspace.yaml -------------------------------------------------
  // pnpm 11 skips install scripts unless they're allowed here.
  writeFile(
    join(targetDir, 'pnpm-workspace.yaml'),
    ['allowBuilds:', '  esbuild: true', '  sharp: true', '  workerd: true', ''].join('\n'),
  );

  // -- .gitignore ----------------------------------------------------------
  writeFile(
    join(targetDir, '.gitignore'),
    [
      '# Dependencies',
      'node_modules/',
      '',
      '# Build output',
      'dist/',
      '.astro/',
      '',
      '# Environment',
      '.env',
      '.env.local',
      '',
      '# Cloudflare',
      '.wrangler/',
      '',
      '# Editor',
      '.DS_Store',
      '.vscode/',
    ].join('\n') + '\n',
  );

  // -- .eslintrc.cjs -------------------------------------------------------
  writeFile(
    join(targetDir, '.eslintrc.cjs'),
    `/** @type {import("eslint").Linter.Config} */
module.exports = {
  env: {
    browser: true,
    es2022: true,
    node: true,
  },
  extends: ['plugin:astro/recommended'],
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
  overrides: [
    {
      files: ['*.astro'],
      parser: 'astro-eslint-parser',
      parserOptions: {
        parser: '@typescript-eslint/parser',
        extraFileExtensions: ['.astro'],
      },
    },
  ],
};
`,
  );

  // -- .prettierrc ---------------------------------------------------------
  writeFile(
    join(targetDir, '.prettierrc'),
    JSON.stringify(
      {
        semi: true,
        singleQuote: true,
        trailingComma: 'all',
        printWidth: 100,
        tabWidth: 2,
        plugins: ['prettier-plugin-tailwindcss'],
      },
      null,
      2,
    ) + '\n',
  );

  // -- tsconfig.json -------------------------------------------------------
  writeFile(
    join(targetDir, 'tsconfig.json'),
    JSON.stringify(
      {
        extends: 'astro/tsconfigs/strict',
        compilerOptions: {
          baseUrl: '.',
          paths: {
            '@/*': ['./src/*'],
          },
        },
      },
      null,
      2,
    ) + '\n',
  );

  // -- tailwind.config.mjs -------------------------------------------------
  // Tailwind 4 uses CSS-based configuration instead of a config file.
  // The @tailwindcss/typography plugin is imported via CSS when selected.

  // -- astro.config.mjs ----------------------------------------------------
  const astroImports = [
    "import { defineConfig } from 'astro/config';",
    "import tailwindcss from '@tailwindcss/vite';",
    "import sitemap from '@astrojs/sitemap';",
  ];
  const astroIntegrations = ['sitemap()'];
  const astroExtras = [
    '  vite: {',
    '    plugins: [tailwindcss()],',
    '  },',
  ];

  if (selectedIds.has('react')) {
    astroImports.push("import react from '@astrojs/react';");
    astroIntegrations.push('react()');
  }

  if (selectedIds.has('sentry')) {
    astroImports.push("import sentry from '@sentry/astro';");
    astroIntegrations.push('sentry()');
  }

  if (hosting === 'hosting-netlify') {
    astroImports.push("import netlify from '@astrojs/netlify';");
    astroExtras.push("  output: 'server',", "  adapter: netlify(),");
  } else if (hosting === 'hosting-cloudflare' && cloudflareServer) {
    astroImports.push("import cloudflare from '@astrojs/cloudflare';");
    astroExtras.push("  output: 'server',", "  adapter: cloudflare(),");
  }

  // -- wrangler.jsonc ------------------------------------------------------
  // Static sites run a small Worker for the www and https redirects, then serve dist/.
  // Server sites run the adapter's Worker instead.
  if (hosting === 'hosting-cloudflare') {
    const domain = siteDomain(siteUrl);
    const canonicalHost = siteUrl ? new URL(siteUrl).hostname : '';
    // Each deploy attaches these domains and creates their DNS records.
    const routes = domain
      ? {
          routes: [
            { pattern: domain, custom_domain: true },
            { pattern: `www.${domain}`, custom_domain: true },
          ],
        }
      : {};
    const wrangler = cloudflareServer
      ? {
          $schema: './node_modules/wrangler/config-schema.json',
          name: projectName,
          main: '@astrojs/cloudflare/entrypoints/server',
          compatibility_date: new Date().toISOString().slice(0, 10),
          compatibility_flags: ['nodejs_compat', 'global_fetch_strictly_public'],
          assets: { binding: 'ASSETS', directory: './dist' },
          observability: { enabled: true },
          ...routes,
        }
      : {
          $schema: './node_modules/wrangler/config-schema.json',
          name: projectName,
          compatibility_date: new Date().toISOString().slice(0, 10),
          main: 'worker/index.js',
          assets: {
            directory: './dist',
            binding: 'ASSETS',
            not_found_handling: '404-page',
            html_handling: 'drop-trailing-slash',
            run_worker_first: true,
          },
          ...routes,
        };
    writeFile(join(targetDir, 'wrangler.jsonc'), JSON.stringify(wrangler, null, 2) + '\n');

    if (!cloudflareServer) {
      writeFile(
        join(targetDir, 'worker/index.js'),
        readFileSync(resolve(__dirname, 'templates/cloudflare/worker.js'), 'utf8').replace(
          "const CANONICAL_HOST = '';",
          `const CANONICAL_HOST = '${canonicalHost}';`,
        ),
      );
      copyTemplate(
        resolve(__dirname, 'templates/cloudflare/worker.test.js'),
        join(targetDir, 'worker/index.test.js'),
      );
    }
  }

  writeFile(
    join(targetDir, 'astro.config.mjs'),
    [
      ...astroImports,
      '',
      '// https://astro.build/config',
      'export default defineConfig({',
      `  site: "${site}",`,
      '  // Page addresses have no trailing slash, the same as most WordPress sites.',
      "  trailingSlash: 'never',",
      `  integrations: [${astroIntegrations.join(', ')}],`,
      ...astroExtras,
      '});',
      '',
    ].join('\n'),
  );

  // -- Project docs -------------------------------------------------------
  for (const doc of renderProjectDocs(
    { name: displayName, description, url: siteUrl, spelling },
    docs,
  )) {
    writeFile(join(targetDir, doc.path), doc.content);
  }

  // -- src/config/site.config.ts -------------------------------------------
  // Reads docs/universal-variables.json when it was created, otherwise holds the same values inline.
  const varsSource = docs.includes('variables')
    ? "import vars from '../../docs/universal-variables.json';"
    : `const vars = ${JSON.stringify(
        {
          name: displayName,
          title: displayName,
          tagline: '',
          subTagline: '',
          description,
          siteUrl,
          shareImageAlt: '',
          themeColour: '',
          linkPreview: [
            { label: '', data: '' },
            { label: '', data: '' },
          ],
        },
        null,
        2,
      )};`;

  writeFile(
    join(targetDir, 'src/config/site.config.ts'),
    `${varsSource}

const DESCRIPTION_MAX = ${DESCRIPTION_MAX};

if (vars.description.length > DESCRIPTION_MAX) {
  throw new Error(
    \`Site description is \${vars.description.length} characters. Keep it to \${DESCRIPTION_MAX} or fewer.\`,
  );
}

export const siteConfig = {
  name: vars.name,
  title: vars.title || vars.name,
  tagline: vars.tagline,
  subTagline: vars.subTagline,
  description: vars.description,
  url: vars.siteUrl || 'https://example.com',
  ogImage: '/og-image.png',
  ogImageAlt: vars.shareImageAlt,
  themeColour: vars.themeColour,
  linkPreview: vars.linkPreview.filter((item) => item.label && item.data),
  locale: '${spelling === 'us' ? 'en-US' : 'en-GB'}',
};
`,
  );

  // -- src/config/site.config.test.ts --------------------------------------
  // A first test, so \`pnpm test\` passes on a new project. Vitest fails when there are none.
  writeFile(
    join(targetDir, 'src/config/site.config.test.ts'),
    `import { describe, expect, it } from 'vitest';
import { siteConfig } from './site.config';

describe('siteConfig', () => {
  it('has a site name', () => {
    expect(siteConfig.name.trim()).not.toBe('');
  });

  it('has a full site URL', () => {
    expect(() => new URL(siteConfig.url)).not.toThrow();
  });

  it('keeps the description to ${DESCRIPTION_MAX} characters', () => {
    expect(siteConfig.description.length).toBeLessThanOrEqual(${DESCRIPTION_MAX});
  });
});
`,
  );

  // -- src/components/Seo.astro --------------------------------------------
  writeFile(
    join(targetDir, 'src/components/Seo.astro'),
    `---
import Seo from '@jdevalk/astro-seo-graph/Seo.astro';
import { siteConfig } from '../config/site.config';

interface Props {
  title?: string;
  description?: string;
  image?: string;
}

const {
  title = siteConfig.title,
  description = siteConfig.description,
  image = siteConfig.ogImage,
} = Astro.props;

// Slack shows these as extra facts under the link preview.
const linkPreviewMeta = siteConfig.linkPreview.flatMap((item, i) => [
  { name: \`twitter:label\${i + 1}\`, content: item.label },
  { name: \`twitter:data\${i + 1}\`, content: item.data },
]);
---

<Seo
  title={title === siteConfig.title ? title : \`\${title} | \${siteConfig.name}\`}
  description={description}
  ogImage={new URL(image, siteConfig.url).href}
  ogImageAlt={siteConfig.ogImageAlt || undefined}
  siteName={siteConfig.name}
  extraMeta={linkPreviewMeta}
/>
`,
  );

  // -- src/components/BaseHead.astro ----------------------------------------
  writeFile(
    join(targetDir, 'src/components/BaseHead.astro'),
    `---
import Seo from './Seo.astro';
import { siteConfig } from '../config/site.config';

interface Props {
  title?: string;
  description?: string;
  image?: string;
}

const { title, description, image } = Astro.props;
---

<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
{siteConfig.themeColour && <meta name="theme-color" content={siteConfig.themeColour} />}
<Seo title={title} description={description} image={image} />
`,
  );

  // -- src/styles/global.css -----------------------------------------------
  const cssLines = ['@import "tailwindcss";'];
  if (selectedIds.has('tailwind-typography')) {
    cssLines.push('@plugin "@tailwindcss/typography";');
  }
  writeFile(
    join(targetDir, 'src/styles/global.css'),
    cssLines.join('\n') + '\n',
  );

  // -- src/layouts/BaseLayout.astro ----------------------------------------
  let gaSnippet = '';
  let gtmHeadSnippet = '';
  let gtmBodySnippet = '';

  // Fill in the tracking ID when we have one, and drop the "Replace ..." reminder with it.
  const fillId = (content, placeholder, id) =>
    id
      ? content
          .split('\n')
          .filter((line) => !line.includes(`Replace ${placeholder}`))
          .join('\n')
          .replaceAll(placeholder, id)
      : content;

  if (selectedIds.has('analytics-ga')) {
    const gaTemplate = join(__dirname, 'templates/analytics/ga.snippet.html');
    if (existsSync(gaTemplate)) {
      gaSnippet = fillId(readFileSync(gaTemplate, 'utf8').trim(), 'GA_MEASUREMENT_ID', gaId);
    }
  }

  if (selectedIds.has('analytics-gtm')) {
    const gtmTemplate = join(__dirname, 'templates/analytics/gtm.snippet.html');
    if (existsSync(gtmTemplate)) {
      const gtmContent = fillId(readFileSync(gtmTemplate, 'utf8').trim(), 'GTM-XXXXXXX', gtmId);
      // Split GTM into head and body parts
      const headMatch = gtmContent.match(/<!-- GTM Head[\s\S]*?-->([\s\S]*?)(?=<!-- GTM Body|$)/);
      const bodyMatch = gtmContent.match(/<!-- GTM Body[\s\S]*?-->([\s\S]*)/);
      gtmHeadSnippet = headMatch ? headMatch[1].trim() : gtmContent;
      gtmBodySnippet = bodyMatch ? bodyMatch[1].trim() : '';
    }
  }

  writeFile(
    join(targetDir, 'src/layouts/BaseLayout.astro'),
    `---
import BaseHead from '../components/BaseHead.astro';
import '../styles/global.css';

interface Props {
  title?: string;
  description?: string;
  image?: string;
}

const { title, description, image } = Astro.props;
---

<!doctype html>
<html lang="en">
  <head>
    <BaseHead title={title} description={description} image={image} />
${gaSnippet ? `    ${gaSnippet}\n` : ''}${gtmHeadSnippet ? `    ${gtmHeadSnippet}\n` : ''}  </head>
  <body>
${gtmBodySnippet ? `    ${gtmBodySnippet}\n\n` : ''}    <slot />
  </body>
</html>
`,
  );

  // -- src/pages/index.astro -----------------------------------------------
  writeFile(
    join(targetDir, 'src/pages/index.astro'),
    `---
import BaseLayout from '../layouts/BaseLayout.astro';
import { siteConfig } from '../config/site.config';
---

<BaseLayout title={siteConfig.title} description={siteConfig.description}>
  <main class="min-h-screen flex items-center justify-center bg-white">
    <div class="text-center px-4">
      <h1 class="text-4xl font-bold tracking-tight text-gray-900 sm:text-6xl">
        {siteConfig.name}
      </h1>
      <p class="mt-4 text-lg text-gray-600">{siteConfig.description}</p>
    </div>
  </main>
</BaseLayout>
`,
  );

  // -- public/robots.txt ---------------------------------------------------
  writeFile(
    join(targetDir, 'public/robots.txt'),
    `User-agent: *
Allow: /

Sitemap: ${new URL('/sitemap-index.xml', site).href}
`,
  );

  // -- Template files for optional features --------------------------------
  // GSAP
  if (selectedIds.has('gsap')) {
    const gsapSrc = join(__dirname, 'templates/gsap/gsap.setup.js');
    if (existsSync(gsapSrc)) {
      copyTemplate(gsapSrc, join(targetDir, 'src/config/gsap.setup.js'));
    }
  }

  // Stripe
  if (selectedIds.has('stripe')) {
    const stripeSrc = join(__dirname, 'templates/stripe/stripe.setup.js');
    if (existsSync(stripeSrc)) {
      copyTemplate(stripeSrc, join(targetDir, 'src/config/stripe.setup.js'));
    }
  }

  // emdash CMS
  if (useCms) {
    const emdashSrc = join(__dirname, 'templates/emdash/emdash.setup.md');
    if (existsSync(emdashSrc)) {
      copyTemplate(emdashSrc, join(targetDir, 'emdash.setup.md'));
    }
  }

  // README
  writeFile(
    join(targetDir, 'README.md'),
    `# ${displayName}

${description || 'An Astro-based website project.'}

## Getting Started

\`\`\`bash
pnpm install
pnpm dev
\`\`\`

## Scripts

| Script | Description |
|--------|-------------|
| \`pnpm dev\` | Start development server |
| \`pnpm build\` | Type-check and build for production |
| \`pnpm preview\` | Preview production build |
| \`pnpm check\` | Run Astro type checks |
| \`pnpm test\` | Run Vitest tests |

## Project Structure

\`\`\`
src/
  components/     # Reusable Astro and React components
  config/         # Global configuration and utilities
  layouts/        # Page layout templates
  pages/          # File-based routing
public/           # Static assets
docs/             # Project docs and universal-variables.json
\`\`\`

---

*Scaffolded with [astro-template](https://github.com/antlavant/astro-template)*
`,
  );

  return warnings;
}

function sortObject(obj) {
  return Object.fromEntries(Object.entries(obj).sort(([a], [b]) => a.localeCompare(b)));
}

// ---------------------------------------------------------------------------
// Git helpers for local scaffold
// ---------------------------------------------------------------------------

function runGit(args, cwd) {
  const result = spawnSync('git', args, { cwd, stdio: 'pipe' });
  if (result.status !== 0) {
    const stderr = result.stderr ? result.stderr.toString().trim() : '';
    throw new Error(`git ${args[0]} failed: ${stderr}`);
  }
}

/**
 * Install packages before the first commit, so the repo starts with pnpm-lock.yaml and any
 * pnpm-workspace.yaml changes pnpm makes during install. Without them, hosts like Cloudflare
 * can't build the first push. Returns '' on success, or a warning to show.
 */
function installDependencies(targetDir) {
  const result = spawnSync('pnpm', ['install'], { cwd: targetDir, stdio: 'pipe' });
  if (result.error) return 'pnpm was not found, so packages were not installed. Run "pnpm install" and commit pnpm-lock.yaml.';
  if (result.status !== 0) {
    const out = `${result.stdout || ''}${result.stderr || ''}`.trim().split('\n').slice(-8).join('\n');
    return `pnpm install failed, so the first commit has no lockfile. Fix it, run "pnpm install" and commit pnpm-lock.yaml.\n${out}`;
  }
  return '';
}

function initGitRepo(targetDir, remoteUrl) {
  runGit(['init'], targetDir);
  runGit(['add', '-A'], targetDir);
  runGit(['commit', '-m', 'Initial scaffold from astro-template'], targetDir);
  if (remoteUrl) {
    runGit(['remote', 'add', 'origin', remoteUrl], targetDir);
  }
}

// ---------------------------------------------------------------------------
// Answers
// ---------------------------------------------------------------------------

const DEFAULT_OWNER = 'antlavant';

/** Ask every question in the terminal. Returns the same shape as readAnswersFile. */
async function promptAnswers(allFeatures) {
  // 1. Project name
  const rawName = await text({
    message: 'Project name',
    placeholder: 'my-awesome-site',
    validate: validateProjectName,
  });
  handleCancel(rawName);
  const projectName = slugify(String(rawName));

  // 2. Display name
  const rawDisplayName = await text({
    message: 'Display name (how the brand name is written)',
    initialValue: String(rawName).trim(),
    validate: (value) => (value && value.trim() ? undefined : 'Display name is required.'),
  });
  handleCancel(rawDisplayName);
  const displayName = String(rawDisplayName).trim();

  // 3. Site URL
  const rawSiteUrl = await text({
    message: 'Site URL (optional)',
    placeholder: 'https://example.com',
    validate: validateSiteUrl,
  });
  handleCancel(rawSiteUrl);
  const siteUrl = String(rawSiteUrl || '').trim().replace(/\/+$/, '');

  // 4. Description
  const description = await text({
    message: `Project description (optional, ${DESCRIPTION_MAX} characters max)`,
    placeholder: 'A description of your project',
    validate: validateDescription,
  });
  handleCancel(description);

  // 5. Project docs (writing-rules.md follows tone-of-voice.md, so it isn't offered on its own)
  const offeredDocs = PROJECT_DOCS.filter((d) => d.id !== 'writing');
  const pickedDocs = await multiselect({
    message: 'Project docs (space to toggle)',
    options: offeredDocs.map((d) => ({ value: d.id, label: d.label, hint: d.hint })),
    initialValues: offeredDocs.map((d) => d.id),
    required: false,
  });
  handleCancel(pickedDocs);
  const docs = resolveDocIds(pickedDocs);

  // 5b. Spelling convention, written into tone-of-voice.md
  let spelling = '';
  if (docs.includes('tone')) {
    spelling = await select({
      message: 'Spelling convention',
      options: SPELLING_OPTIONS,
    });
    handleCancel(spelling);
  }

  // 6. Hosting
  const hosting = await select({
    message: 'Hosting provider',
    options: [
      { value: 'hosting-netlify', label: 'Netlify', hint: 'Netlify adapter' },
      { value: 'hosting-cloudflare', label: 'Cloudflare Workers', hint: 'Static by default' },
      { value: 'none', label: "None / I'll configure later" },
    ],
  });
  handleCancel(hosting);

  let cloudflareServer = false;
  if (hosting === 'hosting-cloudflare') {
    cloudflareServer = await select({
      message: 'How should Cloudflare serve this site?',
      options: [
        {
          value: false,
          label: 'As a static site (recommended)',
          hint: 'Pages are built once and served as files. Fastest, free, nothing to maintain. Forms can post to a form service.',
        },
        {
          value: true,
          label: 'With server code on each request',
          hint: 'Adds the Cloudflare adapter and runs a Worker. Needed for logins, private pages, or your own form handling and APIs.',
        },
      ],
    });
    handleCancel(cloudflareServer);
  }

  // 7. Optional features
  const optionalFeatures = allFeatures.filter(
    (f) => !f.immutable && !f.hosting && !f.analytics && !f.cms,
  );
  const features = await multiselect({
    message: 'Optional features (space to toggle)',
    options: optionalFeatures.map((f) => ({ value: f.id, label: f.label, hint: f.hint })),
    required: false,
  });
  handleCancel(features);

  // 8. Analytics
  const analyticsFeatures = allFeatures.filter((f) => f.analytics && !f.cms);
  const analytics = await multiselect({
    message: 'Analytics and monitoring (space to toggle)',
    options: analyticsFeatures.map((f) => ({ value: f.id, label: f.label, hint: f.hint })),
    required: false,
  });
  handleCancel(analytics);

  // 8b. Tracking IDs for the picked analytics, so the layout doesn't ship with placeholders
  const trackingIds = { gtmId: '', gaId: '' };
  for (const [key, { feature, example, label }] of Object.entries(TRACKING_IDS)) {
    if (!analytics.includes(feature)) continue;
    const value = await text({
      message: `${label} (optional, leave blank to fill in later)`,
      placeholder: example,
      validate: (v) => validateTrackingId(key, String(v || '').trim().toUpperCase()),
    });
    handleCancel(value);
    trackingIds[key] = String(value || '').trim().toUpperCase();
  }

  // 9. emdash CMS
  const useCms = await confirm({
    message: 'Include emdash CMS setup instructions?',
    initialValue: false,
  });
  handleCancel(useCms);

  // 10. Output method
  const outputMethod = await select({
    message: 'How would you like to output this project?',
    options: [
      {
        value: 'github',
        label: 'Create GitHub repo automatically',
        hint: 'Uses GITHUB_TOKEN from the template .env, or your gh login',
      },
      { value: 'local', label: 'Scaffold locally (download files)' },
    ],
  });
  handleCancel(outputMethod);

  let githubOwner = DEFAULT_OWNER;
  if (outputMethod === 'github') {
    const ownerInput = await text({
      message: 'GitHub username or organisation to create the repo under',
      placeholder: DEFAULT_OWNER,
      initialValue: DEFAULT_OWNER,
    });
    handleCancel(ownerInput);
    githubOwner = String(ownerInput).trim() || DEFAULT_OWNER;
  }

  return {
    projectName,
    displayName,
    siteUrl,
    description: String(description || ''),
    docs,
    spelling,
    hosting,
    cloudflareServer,
    features,
    analytics,
    ...trackingIds,
    useCms,
    outputMethod,
    githubOwner,
    parentDir: process.cwd(),
  };
}

/**
 * Read answers from a JSON file, so setup can run with no prompts (used by the /new-site skill).
 * Everything except "name" is optional. Throws with every problem found.
 */
function readAnswersFile(file, allFeatures) {
  const raw = JSON.parse(readFileSync(resolve(file), 'utf8'));
  const errors = [];
  const ids = (list) => (Array.isArray(list) ? list.map(String) : []);
  const known = (list, pool, label) => {
    for (const id of list) if (!pool.some((f) => f.id === id)) errors.push(`Unknown ${label}: ${id}`);
  };

  const nameError = validateProjectName(String(raw.name || ''));
  if (nameError) errors.push(nameError);
  const projectName = slugify(String(raw.name || ''));

  const siteUrl = String(raw.siteUrl || '').trim().replace(/\/+$/, '');
  const urlError = validateSiteUrl(siteUrl);
  if (urlError) errors.push(`siteUrl: ${urlError}`);

  const description = String(raw.description || '').trim();
  const descError = validateDescription(description);
  if (descError) errors.push(`description: ${descError}`);

  const offeredDocs = PROJECT_DOCS.filter((d) => d.id !== 'writing');
  const pickedDocs = raw.docs === undefined ? offeredDocs.map((d) => d.id) : ids(raw.docs);
  known(pickedDocs, PROJECT_DOCS, 'doc');
  const docs = resolveDocIds(pickedDocs);

  const spelling = docs.includes('tone') ? String(raw.spelling || '') : '';
  if (!SPELLING_OPTIONS.some((o) => o.value === spelling)) errors.push(`Unknown spelling: ${spelling}`);

  const hostingAliases = { netlify: 'hosting-netlify', cloudflare: 'hosting-cloudflare' };
  const hostingRaw = String(raw.hosting || 'none');
  const hosting = hostingAliases[hostingRaw] || hostingRaw;
  if (hosting !== 'none' && !allFeatures.some((f) => f.hosting && f.id === hosting)) {
    errors.push(`Unknown hosting: ${hostingRaw}`);
  }

  const optionalFeatures = allFeatures.filter(
    (f) => !f.immutable && !f.hosting && !f.analytics && !f.cms,
  );
  const features = ids(raw.features);
  known(features, optionalFeatures, 'feature');
  const analytics = ids(raw.analytics);
  known(analytics, allFeatures.filter((f) => f.analytics && !f.cms), 'analytics option');

  const trackingIds = {};
  for (const [key, { feature }] of Object.entries(TRACKING_IDS)) {
    const value = String(raw[key] || '').trim().toUpperCase();
    const idError = validateTrackingId(key, value);
    if (idError) errors.push(`${key}: ${idError}`);
    if (value && !analytics.includes(feature)) errors.push(`${key} is set but "${feature}" isn't in analytics.`);
    trackingIds[key] = value;
  }

  const outputMethod = String(raw.output || 'github');
  if (!['github', 'local'].includes(outputMethod)) errors.push(`Unknown output: ${outputMethod}`);

  if (errors.length) throw new Error(`Answers file has problems:\n  ${errors.join('\n  ')}`);

  return {
    projectName,
    displayName: String(raw.displayName || raw.name).trim(),
    siteUrl,
    description,
    docs,
    spelling,
    hosting,
    cloudflareServer: hosting === 'hosting-cloudflare' && raw.cloudflareServer === true,
    features,
    analytics,
    ...trackingIds,
    useCms: raw.cms === true,
    outputMethod,
    githubOwner: String(raw.owner || DEFAULT_OWNER).trim(),
    parentDir: resolve(String(raw.parentDir || process.cwd()).replace(/^~(?=\/|$)/, homedir())),
  };
}

/** Drop features that need React when React isn't picked. Returns the ones removed. */
function dropOrphanedFeatures(answers, allFeatures) {
  if (answers.features.includes('react')) return [];
  const removed = answers.features.filter((id) =>
    allFeatures.some((f) => f.id === id && f.requiresFeature === 'react'),
  );
  answers.features = answers.features.filter((id) => !removed.includes(id));
  return removed;
}

/** A folder that already has files in it would be overwritten, so stop instead. */
function checkTargetDir(targetDir) {
  if (existsSync(targetDir) && readdirSync(targetDir).length > 0) {
    throw new Error(`${targetDir} already has files in it. Use an empty or new folder.`);
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  intro('Welcome to astro-template - Astro project scaffolder');
  checkNodeVersion();

  const allFeatures = loadFeatures();
  const answersFlag = process.argv.indexOf('--answers');
  const answersPath = answersFlag > -1 ? process.argv[answersFlag + 1] : '';
  if (answersFlag > -1 && !answersPath) bail('Give a file after --answers.');

  const answers = answersPath
    ? readAnswersFile(answersPath, allFeatures)
    : await promptAnswers(allFeatures);

  const removed = dropOrphanedFeatures(answers, allFeatures);
  if (removed.length > 0) {
    note(
      `Removed React-dependent features because React was not selected:\n${removed.join(', ')}`,
      'Note',
    );
  }

  const {
    projectName,
    displayName,
    siteUrl,
    description,
    docs,
    spelling,
    hosting,
    features,
    analytics,
    useCms,
    outputMethod,
    githubOwner,
    parentDir,
  } = answers;
  const targetDir = resolve(parentDir, projectName);
  checkTargetDir(targetDir);

  // Check the GitHub token before anything is written, so a bad token fails fast.
  let github = { token: '', login: '', note: '' };
  if (outputMethod === 'github') {
    try {
      github = await resolveGitHubAuth();
    } catch (err) {
      cancel(err.message);
      process.exit(1);
    }
    if (github.note) note(github.note, 'GitHub');
  }

  // 11. Summary
  const allSelected = [
    ...allFeatures.filter((f) => f.immutable).map((f) => f.label),
    ...allFeatures
      .filter((f) => features.includes(f.id) || analytics.includes(f.id))
      .map((f) => f.label),
    ...(useCms ? ['emdash CMS'] : []),
    ...(hosting !== 'none' ? [allFeatures.find((f) => f.id === hosting)?.label ?? hosting] : []),
  ];

  note(
    [
      `Project name:   ${projectName}`,
      `Display name:   ${displayName}`,
      `Site URL:       ${siteUrl || '(none)'}`,
      `Description:    ${description || '(none)'}`,
      `Project docs:   ${PROJECT_DOCS.filter((d) => docs.includes(d.id)).map((d) => d.label).join(', ') || '(none)'}`,
      ...(docs.includes('tone')
        ? [`Spelling:       ${SPELLING_OPTIONS.find((o) => o.value === spelling).label}`]
        : []),
      `Hosting:        ${hosting === 'none' ? 'None' : (allFeatures.find((f) => f.id === hosting)?.label ?? hosting)}${answers.cloudflareServer ? ' (server code)' : hosting === 'hosting-cloudflare' ? ' (static)' : ''}`,
      ...Object.entries(TRACKING_IDS)
        .filter(([, { feature }]) => analytics.includes(feature))
        .map(([key, { label }]) => `${label}: ${answers[key] || '(placeholder, fill in later)'}`),
      ...(analytics.includes('analytics-ga') && analytics.includes('analytics-gtm')
        ? ['Note: GA4 and Tag Manager are both on. If GA4 runs inside Tag Manager, drop GA4 or it counts twice.']
        : []),
      `Folder:         ${targetDir}`,
      `Output:         ${outputMethod === 'github' ? `GitHub (${githubOwner}/${projectName}, private)` : 'Local'}`,
      '',
      'Features included:',
      ...allSelected.map((l) => `  - ${l}`),
    ].join('\n'),
    'Summary',
  );

  // The answers file was already agreed in conversation, so only ask in the terminal.
  if (!answersPath) {
    const proceed = await confirm({ message: 'Confirm and proceed?', initialValue: true });
    handleCancel(proceed);
    if (!proceed) bail('Setup cancelled.');
  }

  // 12. Scaffold
  const s = makeSpinner();
  let versionWarnings = [];
  let installWarning = '';
  const nextSteps = (installed) => [
    'Next steps:',
    `  cd ${targetDir}`,
    ...(installed ? [] : ['  pnpm install']),
    '  pnpm dev',
  ];

  if (outputMethod === 'local') {
    s.start(`Scaffolding project into ${targetDir} ...`);

    try {
      versionWarnings = await scaffoldProject(targetDir, answers);
      s.stop('Files scaffolded.');

      s.start('Installing packages ...');
      installWarning = installDependencies(targetDir);
      s.stop(installWarning ? 'Install failed.' : 'Packages installed.');

      s.start('Initialising git repository ...');
      initGitRepo(targetDir, null);
      s.stop('Git repository initialised.');
    } catch (err) {
      s.stop('Scaffolding failed.');
      cancel(err.message);
      process.exit(1);
    }

    if (versionWarnings.length) note(versionWarnings.join('\n'), 'Version notes');
    if (installWarning) note(installWarning, 'Install');
    outro([`Project ready at ${targetDir}`, '', ...nextSteps(!installWarning)].join('\n'));
  } else {
    // GitHub
    s.start('Creating GitHub repository ...');
    let repoData;
    try {
      repoData = await createGitHubRepo({
        owner: githubOwner,
        name: projectName,
        description,
        token: github.token,
        login: github.login,
      });
      s.stop(`Repository created: ${repoData.html_url}`);
    } catch (err) {
      s.stop('Failed to create repository.');
      cancel(err.message);
      process.exit(1);
    }

    s.start('Scaffolding project files ...');
    try {
      versionWarnings = await scaffoldProject(targetDir, answers);
      s.stop('Files scaffolded.');
    } catch (err) {
      s.stop('Scaffolding failed.');
      cancel(err.message);
      process.exit(1);
    }

    s.start('Installing packages ...');
    installWarning = installDependencies(targetDir);
    s.stop(installWarning ? 'Install failed.' : 'Packages installed.');

    s.start('Pushing to GitHub ...');
    try {
      initGitRepo(targetDir, repoData.clone_url.replace('https://', `https://${github.token}@`));
      runGit(['push', '-u', 'origin', 'main'], targetDir);
      // Don't leave the token saved in the project's git config.
      runGit(['remote', 'set-url', 'origin', repoData.clone_url], targetDir);
      s.stop('Files pushed to GitHub.');
    } catch (err) {
      s.stop('Push failed.');
      cancel(err.message);
      process.exit(1);
    }

    if (versionWarnings.length) note(versionWarnings.join('\n'), 'Version notes');
    if (installWarning) note(installWarning, 'Install');
    outro(
      [
        `Repository live at: ${repoData.html_url}`,
        `Local folder: ${targetDir}`,
        '',
        ...nextSteps(!installWarning),
        ...(hosting === 'hosting-netlify'
          ? [
              '',
              'Netlify:',
              `  Deploy: https://app.netlify.com/start/repos/${encodeURIComponent(githubOwner + '/' + projectName)}`,
              '  Settings:',
              '    Build command:     pnpm build',
              '    Publish directory: dist',
              '    Framework preset:  Astro',
            ]
          : []),
        ...(hosting === 'hosting-cloudflare'
          ? [
              '',
              'Cloudflare:',
              '  Dashboard: Compute > Workers & Pages > Create application > import this repo',
              '  Settings:',
              '    Build command:   pnpm build',
              '    Deploy command:  npx wrangler deploy',
            ]
          : []),
      ].join('\n'),
    );
  }
}

main().catch((err) => {
  cancel(err.message || 'Unexpected error occurred.');
  process.exit(1);
});
