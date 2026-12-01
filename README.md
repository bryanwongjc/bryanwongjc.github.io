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

Any value that starts with `TODO:` is left off the public site. `node build.mjs` lists every gap, and `node build.mjs --drafts` shows them on the page as yellow "To fill" placeholders.

## Build locally
```
node build.mjs            # writes dist/
node build.mjs --inline   # also writes dist/preview.html (single file, CSS and JS inlined)
npx serve dist            # optional local preview
```

## Build checks
The build stops (and nothing deploys) if a `TODO:` value would show on the public page, or if the page points to a local file that doesn't exist (for example a renamed photo).

## Images
- `assets/photo.jpg`: square headshot, picked up automatically.
- `assets/og-image.png`: 1200 × 630 link-preview image for LinkedIn/WhatsApp (regenerate if your photo or title changes).
- `assets/apple-touch-icon.png`: 180 × 180 home-screen icon.
- `assets/Bryan-Wong-Resume.pdf`: public résumé without phone number or address.

## Rules for content
Only facts from your own résumé go here. Nothing confidential from an employer or ARTC, and no phone number, address, NRIC or personal IDs.
