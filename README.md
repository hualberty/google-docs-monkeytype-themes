# Monkeytype Themes for Google Docs™

A browser extension (Chrome and Firefox) that applies
[Monkeytype](https://github.com/monkeytypegame/monkeytype)'s color themes to
Google Docs. See [PLAN.md](PLAN.md) for how it works.

![A document in serika dark](assets/screenshots/1-serika-dark.png)

## Try it

```
npm install
npm run build
```

- **Chrome:** open `chrome://extensions`, turn on Developer mode, choose
  "Load unpacked" and pick `.output/chrome-mv3`.
- **Firefox:** run `npm run build:firefox`, open `about:debugging`, choose
  "This Firefox", "Load Temporary Add-on" and pick
  `.output/firefox-mv2/manifest.json`.

Reload any Google Doc that was already open.

## Tests

- `npm test`: color rules, on every theme.
- `npm run test:e2e`: the built extension in Chromium, on a stand-in page.
  Needs Playwright.
- `DOC_URL=<public doc> node tests/live.mjs`: screenshots of a real Google Doc.
- `DOC_URL=<public doc> node tests/audit.mjs`: opens menus and dialogs, and
  lists colors that don't come from the theme.

## Updating the themes

`npm run import-themes` downloads them from the Monkeytype commit pinned in
`scripts/import-themes.mjs` and writes `src/themes.generated.ts`.

## Packaging for the stores

```
npm run zip            # .output/...-chrome.zip
npm run zip:firefox    # .output/...-firefox.zip, plus -sources.zip for Mozilla's review
```

Bump `version` in `package.json` before every upload. Icons come from
`assets/icon.svg` (`node scripts/render-icons.mjs`) and the promo tile from
`node scripts/render-promo.mjs`. Listing text is in
[docs/store-listing.md](docs/store-listing.md), and the privacy policy is
[PRIVACY.md](PRIVACY.md).

## Unofficial

Not affiliated with or endorsed by Google or Monkeytype. Google Docs is a
trademark of Google LLC. Theme colors come from Monkeytype (GPL-3.0); this
extension is GPL-3.0 too.
