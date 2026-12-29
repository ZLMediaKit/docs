# ZLMediaKit Docs

Official documentation for ZLMediaKit, built with [Astro Starlight](https://starlight.astro.build).

## Writing

Pages live in `src/content/docs`: English at the top level, Chinese under `zh`. Images go in `public/images`.

Every page needs both languages. CI fails and nothing is deployed when one is missing. A pull request that changes only one language gets a reminder.

A new page appears in the sidebar by itself. Its position follows the file name, or `sidebar.order` in the frontmatter.

## Local development

Requires Node.js 22.23.4 or later and pnpm.

```sh
pnpm install
pnpm docs:dev     # preview with live reload
pnpm docs:check   # check that every page has both languages
pnpm docs:build   # build the site into dist
```

## Deployment

Every push to `main` builds the site and deploys it to Cloudflare Pages. Pull requests are checked and built, but not deployed.
