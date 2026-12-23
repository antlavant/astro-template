# CLAUDE.md

Keep this file current: when the owner gives a lasting preference or decision, add it here.

## The project

**{{name}}**: {{description}}

Add a line or two on who it's for and what it needs to do.

## Decisions so far

- Built with Astro and Tailwind, scaffolded from astro-template.
- Page addresses have no trailing slash (`trailingSlash: 'never'`), matching most WordPress URLs.
- Format dates with `timeZone: 'UTC'`, or dates from content show a day early in US time zones.{{holdDomainNote}}

Add each lasting decision as a bullet, with the reason if it isn't obvious.

## Project docs
{{docsList}}{{writingSection}}
## Working with the owner

- Lead replies with a table of what changed: What, Where, Brief details and Importance (🟢 low, 🟡 medium, 🔴 high). Keep the prose around it short.
- State test and build results plainly, including failures.
- Resolve what you can in the session. Give the owner any steps they must take in the reply, not in a doc.
- `docs/projects-to-do.md` is only for later content and performance work on the website.
- Ask before launching, changing DNS or deleting anything.

Add more as the owner's preferences come up.
