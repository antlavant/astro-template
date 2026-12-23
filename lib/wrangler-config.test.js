import { describe, expect, it } from 'vitest';
import { holdsDomain, renderWranglerConfig, siteDomain } from './wrangler-config.js';

const parse = (jsonc) => JSON.parse(jsonc.replace(/^\s*\/\/.*$/gm, ''));
const site = { projectName: 'my-site', siteUrl: 'https://www.mysite.com' };
const routes = [
  { pattern: 'mysite.com', custom_domain: true },
  { pattern: 'www.mysite.com', custom_domain: true },
];

describe('renderWranglerConfig', () => {
  it.each([false, true])('attaches the domain on a new site (server code: %s)', (cloudflareServer) => {
    const config = parse(renderWranglerConfig({ ...site, cloudflareServer }));
    expect(config.routes).toEqual(routes);
    expect(config.workers_dev).toBeUndefined();
  });

  it.each([false, true])('holds the domain when replacing a live site (server code: %s)', (cloudflareServer) => {
    const text = renderWranglerConfig({ ...site, cloudflareServer, replacesLiveSite: true });
    expect(parse(text).routes).toBeUndefined();
    expect(parse(text).workers_dev).toBe(true);
  });

  it('gives launch routes that work when pasted in', () => {
    const text = renderWranglerConfig({ ...site, replacesLiveSite: true });
    const block = text
      .split('\n')
      .filter((line) => line.startsWith('  // ') && !/^ {2}\/\/ (The|At) /.test(line))
      .map((line) => line.replace('  // ', ''))
      .join('\n');
    expect(JSON.parse(`{${block}}`).routes).toEqual(routes);
  });

  it('adds no domain settings without a real domain', () => {
    const config = parse(renderWranglerConfig({ projectName: 'my-site', siteUrl: '', replacesLiveSite: true }));
    expect(config.routes).toBeUndefined();
    expect(config.workers_dev).toBeUndefined();
  });
});

describe('siteDomain and holdsDomain', () => {
  it('ignores placeholders', () => {
    expect(siteDomain('https://example.com')).toBe('');
    expect(siteDomain('https://my-site.someone.workers.dev')).toBe('');
  });

  it('only holds a real domain on Cloudflare', () => {
    const answers = { siteUrl: site.siteUrl, hosting: 'hosting-cloudflare', replacesLiveSite: true };
    expect(holdsDomain(answers)).toBe(true);
    expect(holdsDomain({ ...answers, hosting: 'hosting-netlify' })).toBe(false);
    expect(holdsDomain({ ...answers, siteUrl: '' })).toBe(false);
    expect(holdsDomain({ ...answers, replacesLiveSite: false })).toBe(false);
  });
});
