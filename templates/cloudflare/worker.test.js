import { describe, expect, it } from 'vitest';
import worker, { redirectTarget } from './index.js';

const env = { ASSETS: { fetch: async () => new Response('site', { status: 200 }) } };

describe('redirectTarget', () => {
  it('sends www to the main domain and keeps the path', () => {
    expect(redirectTarget('https://www.example.org/guides?x=1', 'example.org')).toBe(
      'https://example.org/guides?x=1',
    );
  });

  it('sends the bare domain to www when the site URL uses www', () => {
    expect(redirectTarget('https://example.org/a', 'www.example.org')).toBe(
      'https://www.example.org/a',
    );
  });

  it('sends http to https', () => {
    expect(redirectTarget('http://example.org/contact', 'example.org')).toBe(
      'https://example.org/contact',
    );
  });

  it('fixes http and www in one step', () => {
    expect(redirectTarget('http://www.example.org/', 'example.org')).toBe('https://example.org/');
  });

  it('leaves the main domain, other hosts and localhost alone', () => {
    expect(redirectTarget('https://example.org/guides', 'example.org')).toBeNull();
    expect(redirectTarget('https://my-site.workers.dev/', 'example.org')).toBeNull();
    expect(redirectTarget('http://localhost:8787/', 'example.org')).toBeNull();
  });
});

describe('worker', () => {
  it('serves the built site when no redirect is needed', async () => {
    const res = await worker.fetch(new Request('https://my-site.workers.dev/guides'), env);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('site');
  });

  it('answers a redirect with a 301', async () => {
    const res = await worker.fetch(new Request('http://my-site.workers.dev/'), env);
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('https://my-site.workers.dev/');
  });
});
