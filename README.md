# concat

A collection of small tools for everyday developer and office chores: hashing, encoding, formatting JSON, converting images, merging PDFs, making QR codes and so on. Everything runs in your browser. There is no backend, and the site makes no network requests with your input, so text and files you put in never leave your machine.

> *Live site: [rzkytmgr/concat](https://rzkytmgr.github.io/concat/)*

## What's in it

81 tools, grouped into ten categories:

| Category | Tools | Examples |
| --- | --- | --- |
| Text | 11 | case converter, slugs, word count, line sorting, text diff, Markdown preview |
| Encoding | 9 | Base64, Base32, Base58, hex, URL encoding, HTML entities, Morse |
| Numbers & time | 9 | number bases, units, Unix timestamps, time zones, subnets, cron |
| Hashes & secrets | 7 | SHA, MD5, BLAKE3, CRC32, HMAC, AES-GCM, passwords and API keys |
| Ciphers | 5 | Caesar, ROT13, Vigenère, Atbash, rail fence, XOR |
| Test data | 4 | lorem ipsum, fake people and addresses, test card numbers, UUIDs |
| Web & data | 14 | JSON formatter and diff, JSON/YAML/CSV/XML conversion, regex tester, JWT decoder, SQL formatter |
| Images & color | 14 | format conversion and compression, crop, resize, EXIF removal, image to Base64, SVG optimizer, gradients, contrast |
| Files & PDF | 5 | merge, split and reorder PDFs, images to PDF, zip and tar |
| QR & barcodes | 3 | QR codes and barcodes as SVG or PNG, QR reader |

A few tools (calculator, time zones, to-do list, text editor) and the theme setting keep their state in `localStorage` so it survives a reload. Nothing else is stored.

## Running it locally

You need Node 24 and pnpm 10.

```bash
pnpm install
pnpm dev        # dev server on http://localhost:5173
pnpm test       # unit tests for packages/core
pnpm check      # svelte-check and TypeScript
pnpm build      # static site in apps/web/build
```

To build for a subpath the way GitHub Pages serves it, set `BASE_PATH`:

```bash
BASE_PATH=/concat pnpm build
```

`SITE_URL` and `REPO_URL` are also read at build time for canonical links, the sitemap and structured data. They default to the GitHub Pages address of this repo.

## Layout

```
apps/web        SvelteKit app (Svelte 5, adapter-static)
packages/core   the logic behind the tools, plus the tool registry and tests
```

Most of the actual work (parsers, converters, hashing, color math) lives in `packages/core` as plain TypeScript, which keeps it testable without a browser. `apps/web` holds the UI: one Svelte component per tool in `src/lib/tools`, loaded lazily so a tool page only pulls in the libraries it uses.

Adding a tool means writing its logic in `packages/core` with tests, adding an entry to `packages/core/src/registry.ts`, and adding the component to `apps/web/src/lib/tools/index.ts` and an icon to `apps/web/src/lib/components/ToolIcon.svelte`.

## Deployment

Pushing to `master` runs `.github/workflows/deploy.yml`, which tests, builds and publishes the site to GitHub Pages. Pull requests run type checks, tests and a build through `ci.yml`, and CodeQL scans the code weekly and on every change.

## Third-party code

concat bundles a number of open-source libraries. Almost all of them are under MIT, BSD or Apache-2.0. Two are worth calling out:

- [libheif-js](https://github.com/catdad-experiments/libheif-js), used to open HEIC images, is under LGPL-3.0. It is loaded as a separate, unmodified chunk only when a HEIC file is opened.
- The Newsreader and Onest fonts (via Fontsource) are under the SIL Open Font License 1.1.

## License

Apache License 2.0. See [LICENSE](LICENSE).

---

<sub>[MIT License](?tab=MIT-1-ov-file) © Rizky Aulia Tumangger 🍞</sub>