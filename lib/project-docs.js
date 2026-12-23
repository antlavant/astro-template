/**
 * project-docs.js - Standard project docs offered on every new project.
 * Framework-agnostic: takes setup answers, returns files to write.
 */

import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const TEMPLATE_DIR = join(dirname(fileURLToPath(import.meta.url)), '../templates/docs');

export const DESCRIPTION_MAX = 150;

// Docs Claude must read before writing copy. CLAUDE.md imports these with @path so they load
// automatically; a plain markdown link does not load the file.
const IMPORTED_DOCS = ['writing', 'tone'];

const SPELLING = {
  us: 'US English. Use US spelling and phrasing: optimization, behavior, color, catalog.',
  uk: 'UK English. Use UK spelling and phrasing: optimisation, behaviour, colour, catalogue.',
};

export const SPELLING_OPTIONS = [
  { value: 'us', label: 'US English' },
  { value: 'uk', label: 'UK English' },
  { value: '', label: 'Decide later' },
];

/** writing-rules.md comes with tone-of-voice.md, which builds on it. */
export function resolveDocIds(selectedIds) {
  const ids = new Set(selectedIds);
  if (ids.has('tone')) ids.add('writing');
  return [...ids];
}

export const PROJECT_DOCS = [
  { id: 'claude', label: 'CLAUDE.md', hint: 'Notes for Claude', path: 'CLAUDE.md' },
  {
    id: 'todo',
    label: 'projects-to-do.md',
    hint: 'Bigger work still ahead',
    path: 'docs/projects-to-do.md',
  },
  {
    id: 'brand',
    label: 'brand-guidelines.md',
    hint: 'Look and feel',
    path: 'docs/brand-guidelines.md',
  },
  {
    id: 'tone',
    label: 'tone-of-voice.md',
    hint: 'How the brand writes, with writing-rules.md',
    path: 'docs/tone-of-voice.md',
  },
  {
    id: 'writing',
    label: 'writing-rules.md',
    hint: 'Writing rules shared across projects',
    path: 'docs/writing-rules.md',
  },
  {
    id: 'variables',
    label: 'universal-variables.json',
    hint: 'Single source for the brand words, read by the build',
    path: 'docs/universal-variables.json',
  },
];

const DOC_SUMMARIES = {
  todo: 'the bigger work still ahead',
  brand: 'look and feel',
  tone: 'how the brand writes',
  writing: 'writing rules shared across projects',
  variables: 'the brand words; the build reads from here, never hard-code them',
};

export function validateDescription(value) {
  if (value && value.length > DESCRIPTION_MAX) {
    return `Keep it to ${DESCRIPTION_MAX} characters or fewer (currently ${value.length}).`;
  }
  return undefined;
}

function fill(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => values[key] ?? '');
}

function jsonSafe(values) {
  return Object.fromEntries(
    Object.entries(values).map(([k, v]) => [k, JSON.stringify(String(v)).slice(1, -1)]),
  );
}

/**
 * @param {{ name: string, description?: string, url?: string, spelling?: 'us' | 'uk' | '', holdDomain?: boolean }} answers
 * @param {string[]} selectedIds ids from PROJECT_DOCS
 * @returns {{ path: string, content: string }[]}
 */
export function renderProjectDocs(answers, selectedIds) {
  const ids = resolveDocIds(selectedIds);
  const selected = PROJECT_DOCS.filter((d) => ids.includes(d.id));
  const imported = IMPORTED_DOCS.map((id) => selected.find((d) => d.id === id)).filter(Boolean);

  const writingSection = imported.length
    ? [
        '',
        '## Writing copy',
        '',
        'Follow these for any words a reader will see. They load automatically.',
        '',
        ...imported.map((d) => `@${d.path}`),
        '',
      ].join('\n')
    : '';

  const docsList = selected
    .filter((d) => d.id !== 'claude' && !IMPORTED_DOCS.includes(d.id))
    .map((d) => `- [${d.label}](${d.path}): ${DOC_SUMMARIES[d.id]}.`)
    .join('\n');

  const values = {
    name: answers.name,
    description: answers.description || 'Add a one-line description.',
    url: answers.url || '',
    docsList: docsList ? `\n${docsList}\n` : '\nNo other project docs yet.\n',
    writingSection,
    holdDomainNote: answers.holdDomain
      ? "\n- Replaces a live site. Until launch this project only has its workers.dev address, so an unfinished site can't take over the domain. `wrangler.jsonc` says how to attach the domain at launch."
      : '',
    spellingVoice: answers.spelling ? `\n- **${SPELLING[answers.spelling].replace('. ', '.** ')}\n` : '',
    spellingTodo: answers.spelling ? '' : '- Spelling convention (US or UK English)\n',
  };

  return selected.map((d) => {
    const template = readFileSync(join(TEMPLATE_DIR, d.path.split('/').pop()), 'utf8');
    const content = d.path.endsWith('.json')
      ? fill(template, jsonSafe({ ...values, description: answers.description || '' }))
      : fill(template, values);
    return { path: d.path, content };
  });
}
