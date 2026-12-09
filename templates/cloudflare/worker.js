// Sends http:// to https:// and www to the main domain (or the other way round,
// if the site URL starts with www), keeping the path and query. Every other
// request is served from the built site in ./dist.

// The site's main host name, set by setup from the site URL. Empty means no
// domain yet, so only the https redirect applies.
const CANONICAL_HOST = '';

export function redirectTarget(requestUrl, canonicalHost = CANONICAL_HOST) {
  const url = new URL(requestUrl);
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return null;

  let changed = false;
  if (url.protocol === 'http:') {
    url.protocol = 'https:';
    changed = true;
  }
  const bare = (host) => host.replace(/^www\./, '');
  if (canonicalHost && url.hostname !== canonicalHost && bare(url.hostname) === bare(canonicalHost)) {
    url.hostname = canonicalHost;
    changed = true;
  }
  return changed ? url.toString() : null;
}

export default {
  async fetch(request, env) {
    const target = redirectTarget(request.url);
    if (target) return Response.redirect(target, 301);
    return env.ASSETS.fetch(request);
  },
};
