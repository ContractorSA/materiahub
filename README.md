# Materia Hub

Static HTML, CSS and JavaScript website with Greek, English and Portuguese editions.

## Build and deployment

Node.js 20 or newer is required. No npm dependencies are needed.

```bash
npm run build
npm run check:articles
npm run check:carpets
```

The build produces the public website in `dist/`. Vercel reads `vercel.json` and runs the same build command. Keep the source files and their folder structure when uploading an update.

The build generates localized pages, canonical and language links, the shared header/footer and `dist/sitemap.xml`. The maintained root `sitemap.xml` is a copy of the current generated sitemap.

## Shared appearance and navigation

- `styles.css`: shared visual styles, including the Tapibel collection pages.
- `script.js`: shared interactions, including collection search.
- `ui.js`: shared header/footer markup in all three languages.
- `header.js`: desktop dropdowns, keyboard interaction and mobile navigation.
- `language.js`: language switching and localized internal links.
- `translations/`: maintained page text in Greek, English and Portuguese.

## Tapibel collections

The CARPETS menu contains `wall-to-wall-carpet.html` and `carpet-tiles.html`. Their English and Portuguese URLs are generated automatically beneath `/en/` and `/pt/`.

The supplied catalog contains 37 wall-to-wall collections and 30 carpet-tile collections, matching the two official Tapibel listings used for this update. Every card opens its corresponding Tapibel product page in a new tab. Product cards are present in the static HTML and remain usable without JavaScript.

All 85 unique listing photographs and hero images are stored locally in `tapibelimg/`. Each card includes the original scene and alternate detail photo. The WebP assets preserve the original composition, with maximum dimensions of 1200 px for product images and 1800 px for heroes. Product images load lazily.

`tapibel-catalog.json` records collection names, exact destination links, local image paths, dimensions and source URLs. The build uses it for the CollectionPage / ItemList structured data; `tools/verify-carpets.mjs` verifies that the static cards and all image assignments match it. When updating a collection, update both its catalog entry and the corresponding source HTML card. Keep the translation dictionaries and image dimension attributes consistent.

Official listing sources:

- https://www.tapibel.be/wall-to-wall-carpet
- https://www.tapibel.be/carpet-tiles

The catalogue is a maintained snapshot, not an automatic synchronization with Tapibel.

## Articles

Article content, images, categories and generation tools are in `articles/`. See `articles/README.md` for the editorial workflow and photo-source fields.
