# Aim's website

The public site people download Aim from: the home page (`index.html`, around real screenshots in
`assets/shots/` made by `node tools/screenshots.mjs`), the privacy policy and terms (`privacy.html`
and `terms.html`, generated from `PRIVACY.md` and `TERMS.md`; the Chrome Web Store needs a privacy
policy at a public URL), a page for installing the preview by hand (`install.html`) until the store
listing is live, and `goodbye.html`, which Chrome opens when someone removes Aim (once the extension's
`config.js` names the site in `AIM_ABOUT.siteUrl`). Plain HTML, CSS and a little JavaScript; nothing
loads from other sites; no analytics.

## Before publishing

1. `node tools/build-site.mjs --preview` copies Aim's colors, fonts, mark, covers and scene pictures
   into `assets/`, regenerates `privacy.html` and `terms.html`, and zips the last commit's extension
   into `download/aim-preview.zip` (not committed). Run it again whenever `PRIVACY.md` or `TERMS.md`
   changes.
2. Fill in the contact email in `PRIVACY.md` and `TERMS.md` (they say `[contact email]`) and the
   terms' other placeholders, then rebuild.
3. Edit `config.js`: `contactEmail`; `plusPrice` once it's set; at launch, `storeUrl` (the Chrome Web
   Store listing) and `preview: false`.
4. `node tests/site.test.mjs` checks links, the privacy and terms pages, the screenshots and the
   phone layout.

## Hosting (free options)

The `site` folder is the whole website. Any static host works:

- **Cloudflare Pages** or **Netlify:** create a site and upload the `site` folder (both have a
  drag-and-drop upload). Then add your domain in the host's settings.
- **GitHub Pages:** needs a public repository (or a paid GitHub plan for a private one). Put the
  folder's contents in a public repo and turn on Pages.

Then put `https://<your domain>/privacy.html` in the Chrome Web Store form's Privacy policy URL
(STORE_LISTING.md).
