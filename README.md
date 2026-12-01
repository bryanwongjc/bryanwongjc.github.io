# Bryan Wong — personal résumé site

A small static site with no framework and no dependencies. Content and layout are separate:

| File | What it holds | When to edit |
|---|---|---|
| `content/profile.json` | Every word on the page (experience, projects, skills…) | Whenever your résumé changes |
| `assets/styles.css` | Colours, type, layout (design tokens at the top) | To change the look |
| `assets/main.js` | Theme toggle, copy-email button | Rarely |
| `build.mjs` | Turns the JSON into `dist/index.html`, `404.html`, `sitemap.xml`, `robots.txt` | Only to add a section |
| `.github/workflows/pages.yml` | Builds and deploys to GitHub Pages on every push to `main` | Never |

## Update the site (from a phone works too)
1. Edit `content/profile.json` on github.com (pencil icon) and commit to `main`.
2. GitHub Actions rebuilds and publishes in about a minute.

Any value that starts with `TODO:` is left out of the live page (a section whose fields are all TODOs disappears). `node build.mjs` lists every TODO still open, and `node build.mjs --drafts` shows them as yellow "To fill" marks for a local preview. The build fails if a placeholder reaches the live page or the page points to a local file that doesn't exist.

## Build locally
```
node build.mjs            # writes dist/ (production: placeholders hidden)
node build.mjs --drafts   # same, with TODO placeholders shown
node build.mjs --inline   # also writes dist/preview.html (single file, CSS and JS inlined)
npx serve dist            # optional local preview
```

## Images
- `assets/photo.jpg`: square headshot, picked up automatically.
- `assets/og-image.png`: 1200 × 630 link-preview image for LinkedIn/WhatsApp. Until it exists, link previews use the headshot.
- `assets/Bryan-Wong-Resume.pdf`: public résumé without phone number or address.

## Rules for content
Only facts from your own résumé go here. Nothing confidential from an employer or ARTC, and no phone number, address, NRIC or personal IDs.
