# emdash CMS Setup

emdash is an open-source, Git-based CMS. See the official repo:
<https://github.com/emdash-cms/emdash/>

## Getting Started

1. Follow the emdash installation instructions at the link above.
2. Point emdash at this repository.
3. Configure your content collections in `src/content/`.

## Recommended Folder Structure

```
src/
  content/
    posts/      # Blog posts or articles
    pages/      # CMS-managed pages
```

## Integration Notes

- emdash works with Astro's Content Collections API.
- Define your schema in `src/content/config.ts`.
- Use `getCollection('posts')` to fetch entries in your Astro pages.

## Resources

- [Astro Content Collections docs](https://docs.astro.build/en/guides/content-collections/)
- [emdash GitHub](https://github.com/emdash-cms/emdash/)
