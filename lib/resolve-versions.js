/**
 * resolve-versions.js - Pick the newest versions of a set of packages that work together.
 * Starts from each package's latest release, then steps a package back only when another
 * package in the set has a peer range that its latest release falls outside of
 * (for example @astrojs/check not yet accepting the newest TypeScript).
 */

import semver from 'semver';

const REGISTRY = 'https://registry.npmjs.org';

// Some peer ranges mix in tags that aren't versions ("insiders"). Judge only the parts that are.
function satisfies(version, range) {
  if (semver.validRange(range)) return semver.satisfies(version, range);
  const parts = range.split('||').map((r) => r.trim()).filter((r) => semver.validRange(r));
  return parts.length === 0 || parts.some((r) => semver.satisfies(version, r));
}

async function fetchPackument(name) {
  const res = await fetch(`${REGISTRY}/${name.replace('/', '%2F')}`, {
    // Abbreviated metadata: versions with their peer ranges, without readmes.
    headers: { Accept: 'application/vnd.npm.install-v1+json' },
  });
  if (!res.ok) throw new Error(`${name}: registry returned ${res.status}`);
  return res.json();
}

/**
 * @param {string[]} names package names
 * @returns {Promise<{ versions: Record<string, string>, warnings: string[] }>}
 *   versions maps each name to a caret range, or 'latest' if the registry couldn't be reached.
 */
export async function resolveVersions(names) {
  const docs = {};
  const warnings = [];
  await Promise.all(
    names.map(async (name) => {
      try {
        docs[name] = await fetchPackument(name);
      } catch (err) {
        warnings.push(`Couldn't look up ${name}, so it uses "latest". (${err.message})`);
      }
    }),
  );

  const chosen = {};
  for (const name of Object.keys(docs)) chosen[name] = docs[name]['dist-tags'].latest;

  const peerRangesOn = (target) =>
    Object.keys(chosen)
      .filter((name) => name !== target)
      .map((name) => docs[name].versions[chosen[name]]?.peerDependencies?.[target])
      .filter(Boolean);

  // A step back can change that package's own peer ranges, so repeat until nothing moves.
  for (let pass = 0; pass < 5; pass++) {
    let changed = false;
    for (const target of Object.keys(chosen)) {
      const ranges = peerRangesOn(target);
      if (ranges.every((r) => satisfies(chosen[target], r))) continue;
      const best = semver.maxSatisfying(
        Object.keys(docs[target].versions).filter(
          (v) => !semver.prerelease(v) && ranges.every((r) => satisfies(v, r)),
        ),
        '*',
      );
      if (best && best !== chosen[target]) {
        chosen[target] = best;
        changed = true;
      }
    }
    if (!changed) break;
  }

  for (const target of Object.keys(chosen)) {
    const unmet = peerRangesOn(target).filter((r) => !satisfies(chosen[target], r));
    if (unmet.length) {
      warnings.push(`${target}@${chosen[target]} is outside a peer range it needs to meet (${unmet.join(', ')}).`);
    }
  }

  const versions = Object.fromEntries(
    names.map((name) => [name, chosen[name] ? `^${chosen[name]}` : 'latest']),
  );
  return { versions, warnings };
}
