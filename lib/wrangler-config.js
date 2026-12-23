/**
 * wrangler-config.js - Builds wrangler.jsonc for new Cloudflare projects.
 */

/** The bare domain of a site URL, without www. Empty for no URL or a placeholder. */
export function siteDomain(siteUrl) {
  if (!siteUrl) return '';
  const host = new URL(siteUrl).hostname.replace(/^www\./, '');
  if (host === 'example.com' || host.endsWith('.workers.dev') || !host.includes('.')) return '';
  return host;
}

/** True when the live domain should stay off the new project until launch. */
export function holdsDomain({ siteUrl, hosting, replacesLiveSite }) {
  return Boolean(replacesLiveSite && hosting === 'hosting-cloudflare' && siteDomain(siteUrl));
}

/**
 * Static sites run a small Worker for the www and https redirects, then serve dist/.
 * Server sites run the adapter's Worker instead.
 *
 * Each deploy attaches the domains in "routes" and creates their DNS records. When the project
 * replaces a live site, they're left as a comment until launch, so an unfinished site can't
 * take over the domain.
 */
export function renderWranglerConfig({
  projectName,
  siteUrl,
  cloudflareServer,
  replacesLiveSite,
  date = new Date().toISOString().slice(0, 10),
}) {
  const domain = siteDomain(siteUrl);
  const hold = Boolean(domain && replacesLiveSite);
  const routes = [
    { pattern: domain, custom_domain: true },
    { pattern: `www.${domain}`, custom_domain: true },
  ];
  const base = { $schema: './node_modules/wrangler/config-schema.json', name: projectName };
  const config = cloudflareServer
    ? {
        ...base,
        main: '@astrojs/cloudflare/entrypoints/server',
        compatibility_date: date,
        compatibility_flags: ['nodejs_compat', 'global_fetch_strictly_public'],
        assets: { binding: 'ASSETS', directory: './dist' },
        observability: { enabled: true },
      }
    : {
        ...base,
        compatibility_date: date,
        main: 'worker/index.js',
        assets: {
          directory: './dist',
          binding: 'ASSETS',
          not_found_handling: '404-page',
          html_handling: 'drop-trailing-slash',
          run_worker_first: true,
        },
      };
  if (domain && !hold) config.routes = routes;
  if (hold) config.workers_dev = true;

  const json = JSON.stringify(config, null, 2) + '\n';
  if (!hold) return json;

  const comment = [
    "  // The live domain is attached at launch, so an unfinished site can't replace the current one.",
    '  // At launch, replace "workers_dev" with:',
    '  // "routes": [',
    ...routes.map((r, i) => `  //   ${JSON.stringify(r)}${i === 0 ? ',' : ''}`),
    '  // ]',
  ].join('\n');
  return json.replace('  "workers_dev": true', `${comment}\n  "workers_dev": true`);
}
