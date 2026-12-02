#!/usr/bin/env node
// Static site builder. No dependencies: needs only Node 18+.
// Reads content/profile.json, renders src/ templates, writes dist/.
// Usage: node build.mjs            -> builds dist/ (public: unfinished TODO items are left out)
//        node build.mjs --drafts   -> shows TODO items as yellow placeholders, for reviewing gaps
//        node build.mjs --inline   -> also writes dist/preview.html with CSS/JS inlined (single-file preview)
import { readFile, writeFile, mkdir, cp, rm, access } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const out = join(root, "dist");
const data = JSON.parse(await readFile(join(root, "content/profile.json"), "utf8"));

// ---------- helpers ----------
const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const isTodo = (v) => typeof v === "string" && v.startsWith("TODO:");
const drafts = process.argv.includes("--drafts");
const todos = [];
// Escapes text, then turns **bold** into <strong>. TODO values become a visible placeholder.
const text = (v) => {
  if (isTodo(v)) {
    todos.push(v.slice(5).trim());
    if (!drafts) return "";
    return `<mark class="todo" title="Placeholder">${esc(v.slice(5).trim())}</mark>`;
  }
  return esc(v).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
};
const plain = (v) => esc(String(v).replace(/\*\*/g, ""));
const has = (v) => v && !isTodo(v);
const exists = async (p) => access(join(root, p)).then(() => true, () => false);
const tags = (list = []) =>
  list.length ? `<ul class="tags" aria-label="Tools and topics">${list.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : "";

const { site, person, hero, nextChapter: now, testimonial: quote, experience, projects, skills, education, training, highlights = [] } = data;
const mainXp = experience.filter((e) => !e.additional);
const moreXp = experience.filter((e) => e.additional);
// Inline SVG illustrations from assets/art/<name>.svg so they follow the light/dark theme.
const art = async (name) => (name && (await exists(`assets/art/${name}.svg`)) ? (await readFile(join(root, `assets/art/${name}.svg`), "utf8")).trim() : "");
const heroArt = await art(hero.art);
// One-colour company logos from assets/logos/<name>.svg, inlined so they take the text colour.
const logos = {};
const wordmark = {}; // wide logos (e.g. Schaeffler) already spell the name, so the text name is hidden visually
const inlineSvg = (svg, cls) => svg.trim().replace(/<title>.*?<\/title>/, "").replace(/\srole="img"/, "")
  .replace("<svg ", `<svg class="${cls}" aria-hidden="true" focusable="false" fill="currentColor" `);
for (const e of experience) {
  if (e.logo && (await exists(`assets/logos/${e.logo}.svg`))) {
    const raw = await readFile(join(root, `assets/logos/${e.logo}.svg`), "utf8");
    const [, , , w, h] = (raw.match(/viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/) || []).map(Number);
    wordmark[e.org] = w / h > 3;
    // Explicit aspect-ratio so Safari sizes width:auto inline SVGs from the viewBox.
    logos[e.org] = inlineSvg(raw, `${wordmark[e.org] ? "logo logo--word" : "logo"} logo--${e.logo}`).replace("<svg ", `<svg style="aspect-ratio:${w} / ${h}" `);
  }
}
// UI icons (mail, LinkedIn, GitHub) for the contact buttons.
const icon = async (n) => ((await exists(`assets/icons/${n}.svg`)) ? inlineSvg(await readFile(join(root, `assets/icons/${n}.svg`), "utf8"), "ico") : "");
const icons = { mail: await icon("mail"), linkedin: await icon("linkedin"), github: await icon("github") };
const projectArt = await Promise.all(projects.map((p) => art(p.art)));
const monogram = (org) => org.replace(/[^A-Za-z* ]/g, "").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
const xpItem = (e) => `<li class="xp__item" id="exp-${slug(e.org)}">
        <span class="mono" aria-hidden="true">${logos[e.org] || esc(e.mono || monogram(e.org))}</span>
        <div class="xp__body">
          <div class="xp__head"><h3>${esc(e.role)} <span class="at">· ${esc(e.org)}</span></h3><time>${esc(e.period)}</time></div>
          ${(() => {
            const key = e.key || [0];
            const rest = e.points.filter((_, i) => !key.includes(i));
            return `<ul class="xp__key">${key.map((i) => `<li>${text(e.points[i])}</li>`).join("")}</ul>
          ${rest.length ? `<details><summary>More</summary><ul>${rest.map((p) => `<li>${text(p)}</li>`).join("")}</ul></details>` : ""}
          ${tags(e.tags)}`;
          })()}
        </div>
      </li>`;

// One tile per employer: logo, name, role and year, then that job's headline result,
// so every number sits inside the company it belongs to.
const brandTile = (e) => `<li><a href="#exp-${slug(e.org)}">
      <span class="brand-mark"><span class="logo-slot">${logos[e.org] || `<span class="logo-mono">${esc(e.mono || monogram(e.org))}</span>`}</span><span class="brand-name${wordmark[e.org] ? " sr-only" : ""}">${esc(e.org)}</span></span>
      <span class="brand-role">${esc(e.role)} · ${esc(e.period.split("–").pop().trim().slice(-4))}</span>
      ${e.result ? `<span class="brand-result"><strong>${esc(e.result.value)}</strong><span>${text(e.result.label)}</span></span>` : ""}
    </a></li>`;

// ---------- sections ----------
const photoPath = has(person.photo) ? person.photo : (await exists("assets/photo.jpg")) ? "assets/photo.jpg" : null;
if (isTodo(person.photo) && !photoPath) todos.push(person.photo.slice(5).trim());
const avatar = photoPath
  ? `<img class="avatar" src="${esc(photoPath)}" alt="Portrait of ${esc(person.name)}" width="112" height="112" fetchpriority="high" decoding="async">`
  : `<div class="avatar avatar--initials" role="img" aria-label="${esc(person.name)}">${esc(person.initials)}</div>`;

const emailBtn = has(person.email)
  ? `<button class="btn" type="button" data-copy="${esc(person.email)}">${icons.mail}<span>Copy email</span></button><span class="sr-status" role="status" aria-live="polite"></span>`
  : drafts ? text(person.email) : "";
const resumeBtn = has(person.resumePdf)
  ? `<a class="btn btn--ghost" href="${esc(person.resumePdf)}">Résumé (PDF)</a>`
  : drafts ? text(person.resumePdf) : "";



function slug(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(site.title)}</title>
<meta name="description" content="${esc(site.description)}">
<link rel="canonical" href="${esc(site.url)}">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#f5f3ee" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#111317" media="(prefers-color-scheme: dark)">
<meta property="og:type" content="profile">
<meta property="og:title" content="${esc(site.title)}">
<meta property="og:description" content="${esc(site.description)}">
<meta property="og:url" content="${esc(site.url)}">
<meta property="og:image" content="${esc(new URL(site.ogImage, site.url).href)}">
<meta property="og:locale" content="${esc(site.locale)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="assets/apple-touch-icon.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(person.name)}, ${esc(person.role)}">
${drafts ? '<meta name="robots" content="noindex">' : ""}
<link rel="stylesheet" href="assets/styles.css">
<script>/* set theme before paint to avoid a flash */try{var t=localStorage.getItem("theme");if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
<script type="application/ld+json">${JSON.stringify({
  "@context": "https://schema.org",
  "@type": "Person",
  name: person.name,
  alternateName: person.legalName,
  jobTitle: person.role,
  url: site.url,
  address: { "@type": "PostalAddress", addressCountry: "SG" },
  alumniOf: education.map((e) => ({ "@type": "CollegeOrUniversity", name: e.school })),
  sameAs: [person.linkedin, person.github].filter(has),
}).replace(/</g, "\\u003c")}</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="nav">
  <div class="wrap nav__inner">
    <a class="brand" href="#top" aria-label="${esc(person.name)}, home"><span class="brand__mark" aria-hidden="true">${esc(person.initials)}</span><span>${esc(person.name)}</span></a>
    <nav aria-label="Primary">
      <ul>
        <li><a href="#projects">Work</a></li>
        <li><a href="#experience">Experience</a></li>
        <li><a href="#skills">Skills</a></li>
        <li><a href="#contact">Contact</a></li>
      </ul>
    </nav>
    <button class="theme" type="button" aria-label="Switch colour theme" data-theme-toggle>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9Z"/></svg>
    </button>
  </div>
</header>

<main id="main">
  <section class="hero wrap" id="top" aria-labelledby="hero-title">
    <div class="hero__text">
      <div class="hero__avatar-sm">${avatar}</div>
      <p class="eyebrow">${text(hero.eyebrow)}</p>
      <h1 id="hero-title">${text(hero.headline)}</h1>
      <p class="lede">${text(hero.intro)}</p>
      <div class="actions">
        ${emailBtn}
        ${has(person.linkedin) ? `<a class="btn btn--ghost" href="${esc(person.linkedin)}" rel="me noopener">${icons.linkedin}<span>LinkedIn</span></a>` : ""}
        ${has(person.github) ? `<a class="btn btn--ghost" href="${esc(person.github)}" rel="me noopener">${icons.github}<span>GitHub</span></a>` : ""}
        ${resumeBtn}
      </div>
    </div>
    ${heroArt ? `<div class="hero__art art">${heroArt}</div>` : photoPath ? `<div class="hero__photo"><img src="${esc(photoPath)}" alt="" width="400" height="400" decoding="async"></div>` : ""}
  </section>

  <section class="wrap" aria-labelledby="brands-title">
    <h2 class="brands__label" id="brands-title">Experience at</h2>
    <ul class="brands">${mainXp.map(brandTile).join("")}</ul>
    ${moreXp.length ? `<ul class="brands brands--more" aria-label="Earlier">${moreXp.map(brandTile).join("")}</ul>` : ""}
  </section>

  <section class="wrap section" id="projects" aria-labelledby="proj-title">
    <h2 class="section__title" id="proj-title">Selected work</h2>
    <div class="cards">
      ${projects.map((p, i) => `<article class="card">
        ${projectArt[i] ? `<div class="card__art art">${projectArt[i]}</div>` : ""}
        <div class="card__body">
          <p class="card__meta">${text(p.meta)}</p>
          <h3>${has(p.link) ? `<a href="${esc(p.link)}">${esc(p.title)}</a>` : esc(p.title)}</h3>
          <p>${text(p.summary)}</p>
          ${tags(p.tags.slice(0, 3))}
          ${isTodo(p.link) && drafts ? `<p class="small">${text(p.link)}</p>` : ""}
        </div>
      </article>`).join("")}
    </div>
  </section>

  <section class="wrap section" id="now" aria-labelledby="now-title">
    <div class="now">
      <p class="label"><span class="pulse" aria-hidden="true"></span>${text(now.label)}</p>
      <h2 id="now-title">${text(now.title)}</h2>
      <p>${text(now.summary)}</p>
      <dl class="grid-dl">${now.details.filter((d) => d.k !== "Organisation").map((d) => `<div><dt>${text(d.k)}</dt><dd>${text(d.v)}</dd></div>`).join("")}</dl>
      ${now.note && text(now.note) ? `<p class="small">${text(now.note)}</p>` : ""}
    </div>
  </section>

  ${quote && quote.quote && (drafts || !isTodo(quote.quote)) ? `<section class="wrap" aria-label="Recommendation">
    <figure class="quote">
      <blockquote><p>${text(quote.quote)}</p></blockquote>
      <figcaption>${text(quote.author)} · ${text(quote.title)}</figcaption>
    </figure>
  </section>` : ""}

  <section class="wrap section" id="experience" aria-labelledby="exp-title">
    <h2 class="section__title" id="exp-title">Experience</h2>
    <ol class="xp">
      ${mainXp.map(xpItem).join("")}
    </ol>
    ${moreXp.length ? `<h3 class="sub">Earlier</h3>
    <ul class="xp-more">${moreXp.map((e) => `<li id="exp-${slug(e.org)}"><div>${logos[e.org] ? `<span class="mini-logo">${logos[e.org]}</span>` : ""}<strong>${esc(e.role)}</strong> · ${esc(e.org)}</div><time>${esc(e.period)}</time></li>`).join("")}</ul>` : ""}
  </section>

  <section class="wrap section" id="skills" aria-labelledby="skills-title">
    <h2 class="section__title" id="skills-title">Skills</h2>
    <dl class="skills">
      ${skills.map((s) => `<div><dt>${esc(s.group)}</dt><dd>${tags(s.items)}</dd></div>`).join("")}
    </dl>
  </section>

  <section class="wrap section" id="education" aria-labelledby="edu-title">
    <h2 class="section__title" id="edu-title">Education</h2>
    <ul class="edu">
      ${education.map((e) => `<li>
        <h3>${esc(e.school)}</h3>
        <p>${esc(e.degree)}</p>
        <p class="small"><time>${esc(e.period)}</time> · ${esc(e.note)}</p>
      </li>`).join("")}
    </ul>
  </section>

</main>

<footer class="foot wrap" id="contact" aria-labelledby="contact-title">
  <div class="foot__cta">
    <h2 id="contact-title">Let's talk.</h2>
    <p>${text(data.contactBlurb)} ${has(person.email) ? `<a href="mailto:${esc(person.email)}">${esc(person.email)}</a>` : ""}</p>
  </div>
  <p>© <span data-year>${new Date().getFullYear()}</span> ${esc(person.name)} (${esc(person.legalName)}) · ${esc(person.location)}</p>
  <p><a href="#top">Back to top ↑</a></p>
</footer>
<script src="assets/main.js" defer></script>
</body>
</html>
`;

// ---------- checks (fail the build instead of publishing a broken page) ----------
const problems = [];
if (!drafts && /class="todo"|TODO:/.test(html)) problems.push("a TODO placeholder would appear on the public page");
const localRefs = [...html.matchAll(/(?:src|href)="([^"#:]+?)(?:[?#][^"]*)?"/g)].map((m) => m[1]).filter((r) => r && r !== "./");
for (const ref of new Set([...localRefs, site.ogImage])) {
  if (!(await exists(ref))) problems.push(`missing local file: ${ref}`);
}
if (problems.length) {
  console.error("Build stopped:\n- " + problems.join("\n- "));
  process.exit(1);
}

// ---------- write ----------
await rm(out, { recursive: true, force: true });
await mkdir(join(out, "assets"), { recursive: true });
await cp(join(root, "assets"), join(out, "assets"), { recursive: true });
await writeFile(join(out, "index.html"), html);
await writeFile(join(out, "404.html"), html.replace(/<main id="main">[\s\S]*<\/main>/, `<main id="main" class="wrap section"><h1>Page not found</h1><p><a href="./">Go to the home page</a></p></main>`));
await writeFile(join(out, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${new URL("sitemap.xml", site.url).href}\n`);
await writeFile(join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${esc(site.url)}</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url></urlset>\n`);
await writeFile(join(out, ".nojekyll"), "");

if (process.argv.includes("--inline")) {
  const css = await readFile(join(root, "assets/styles.css"), "utf8");
  const js = await readFile(join(root, "assets/main.js"), "utf8");
  const single = html
    .replace('<link rel="stylesheet" href="assets/styles.css">', `<style>${css}</style>`)
    .replace('<script src="assets/main.js" defer></script>', `<script>${js}</script>`)
    .replace(/<link rel="icon"[^>]*>/, "");
  await writeFile(join(out, "preview.html"), single);
}

// List every TODO in the content file, whether or not it was rendered.
const walk = (v) => (typeof v === "string" ? (isTodo(v) ? [v.slice(5).trim()] : []) : v && typeof v === "object" ? Object.values(v).flatMap(walk) : []);
const unique = [...new Set(walk(data))];
console.log(`Built dist/ (${(html.length / 1024).toFixed(1)} KB).`);
if (unique.length) console.log(`\n${unique.length} placeholder(s) still to fill:\n- ` + unique.join("\n- "));
