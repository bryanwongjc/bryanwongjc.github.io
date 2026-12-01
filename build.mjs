#!/usr/bin/env node
// Static site builder. No dependencies: needs only Node 18+.
// Reads content/profile.json, renders src/ templates, writes dist/.
// Usage: node build.mjs            -> builds dist/ for production: TODO placeholders are left out
//        node build.mjs --drafts   -> shows TODO placeholders as highlighted "To fill" marks (local preview only)
//        node build.mjs --inline   -> also writes dist/preview.html with CSS/JS inlined (single-file preview)
// The build fails if production output still contains a placeholder or points to a local file that does not exist.
import { readFile, writeFile, mkdir, cp, rm, access } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const out = join(root, "dist");
const drafts = process.argv.includes("--drafts");
const data = JSON.parse(await readFile(join(root, "content/profile.json"), "utf8"));

// ---------- helpers ----------
const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const isTodo = (v) => typeof v === "string" && v.startsWith("TODO:");
const todos = [];
// Escapes text, then turns **bold** into <strong>. TODO values become a visible placeholder
// with --drafts, and are left out of the production build.
const text = (v) => {
  if (isTodo(v)) {
    todos.push(v.slice(5).trim());
    return drafts ? `<mark class="todo" title="Placeholder">${esc(v.slice(5).trim())}</mark>` : "";
  }
  return esc(v).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
};
const plain = (v) => esc(String(v).replace(/\*\*/g, ""));
const has = (v) => v && !isTodo(v);
const exists = async (p) => access(join(root, p)).then(() => true, () => false);
const tags = (list = []) =>
  list.length ? `<ul class="tags" aria-label="Tools and topics">${list.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : "";

// A section shows in production only when none of its fields is still a TODO.
const ready = (...vals) => drafts || vals.every((v) => !isTodo(v));

const { site, person, hero, nextChapter: now, testimonial: quote, experience, projects, skills, education, training } = data;

// ---------- sections ----------
// Link-preview image: the configured one if the file exists, else the headshot.
const ogImage = (await exists(site.ogImage)) ? site.ogImage : (await exists("assets/photo.jpg")) ? "assets/photo.jpg" : null;
const ogCard = ogImage === site.ogImage ? "summary_large_image" : "summary";
const photoPath = has(person.photo) ? person.photo : (await exists("assets/photo.jpg")) ? "assets/photo.jpg" : null;
if (isTodo(person.photo) && !photoPath) todos.push(person.photo.slice(5).trim());
const avatar = photoPath
  ? `<img class="avatar" src="${esc(photoPath)}" alt="Portrait of ${esc(person.name)}" width="112" height="112">`
  : `<div class="avatar avatar--initials" role="img" aria-label="${esc(person.name)}">${esc(person.initials)}</div>`;

const emailBtn = has(person.email)
  ? `<button class="btn" type="button" data-copy="${esc(person.email)}">Copy email</button><span class="sr-status" role="status" aria-live="polite"></span>`
  : text(person.email);
const resumeBtn = has(person.resumePdf)
  ? `<a class="btn btn--ghost" href="${esc(person.resumePdf)}">Résumé (PDF)</a>`
  : text(person.resumePdf);

const timeline = experience
  .slice()
  .reverse()
  .map((e) => `<li><a href="#exp-${slug(e.org)}">${esc(e.org)}</a><span>${esc(e.period.split("–").pop().trim().slice(-4))}</span></li>`)
  .join("");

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
${ogImage ? `<meta property="og:image" content="${esc(new URL(ogImage, site.url).href)}">` : ""}
<meta property="og:locale" content="${esc(site.locale)}">
<meta name="twitter:card" content="${ogCard}">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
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
        <li><a href="#experience">Experience</a></li>
        <li><a href="#projects">Projects</a></li>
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
    ${avatar}
    <p class="eyebrow">${text(hero.eyebrow)}</p>
    <h1 id="hero-title">${text(hero.headline)}</h1>
    <p class="lede">${text(hero.intro)}</p>
    <div class="actions">
      ${resumeBtn}
      ${has(person.linkedin) ? `<a class="btn btn--ghost" href="${esc(person.linkedin)}" rel="me noopener">LinkedIn</a>` : ""}
      ${emailBtn}
    </div>
    <ol class="trail" aria-label="Career timeline, oldest first">${timeline}<li class="trail__now"><a href="#now">ARTC FYP</a><span>Now</span></li></ol>
  </section>

  <section class="wrap" id="now" aria-labelledby="now-title">
    <div class="now">
      <p class="label"><span class="pulse" aria-hidden="true"></span>${text(now.label)}</p>
      <h2 id="now-title">${text(now.title)}</h2>
      <p>${text(now.summary)}</p>
      <dl class="grid-dl">${now.details.map((d) => `<div><dt>${text(d.k)}</dt><dd>${text(d.v)}</dd></div>`).join("")}</dl>
      ${now.note && ready(now.note) ? `<p class="small">${text(now.note)}</p>` : ""}
    </div>
  </section>

  ${quote && quote.quote && ready(quote.quote, quote.author, quote.title) ? `<section class="wrap" aria-label="Recommendation">
    <figure class="quote">
      <blockquote><p>${text(quote.quote)}</p></blockquote>
      <figcaption>${text(quote.author)} · ${text(quote.title)}</figcaption>
    </figure>
  </section>` : ""}

  <section class="wrap section" id="experience" aria-labelledby="exp-title">
    <h2 class="section__title" id="exp-title"><span>01</span>Experience</h2>
    <ol class="xp">
      ${experience.map((e) => `<li class="xp__item" id="exp-${slug(e.org)}">
        <div class="xp__when"><time>${esc(e.period)}</time>${e.type ? `<span>${esc(e.type)}</span>` : ""}</div>
        <div class="xp__body">
          <h3>${esc(e.role)} <span class="at">· ${esc(e.org)}</span></h3>
          <ul>${e.points.map((p) => `<li>${text(p)}</li>`).join("")}</ul>
          ${tags(e.tags)}
        </div>
      </li>`).join("")}
    </ol>
  </section>

  <section class="wrap section" id="projects" aria-labelledby="proj-title">
    <h2 class="section__title" id="proj-title"><span>02</span>Projects &amp; research</h2>
    <div class="cards">
      ${projects.map((p) => `<article class="card">
        <p class="card__meta">${text(p.meta)}</p>
        <h3>${has(p.link) ? `<a href="${esc(p.link)}">${esc(p.title)}</a>` : esc(p.title)}</h3>
        <p>${text(p.summary)}</p>
        ${tags(p.tags)}
        ${isTodo(p.link) && drafts ? `<p class="small">${text(p.link)}</p>` : ""}
      </article>`).join("")}
    </div>
  </section>

  <section class="wrap section" id="skills" aria-labelledby="skills-title">
    <h2 class="section__title" id="skills-title"><span>03</span>Skills</h2>
    <dl class="skills">
      ${skills.map((s) => `<div><dt>${esc(s.group)}</dt><dd>${tags(s.items)}</dd></div>`).join("")}
    </dl>
  </section>

  <section class="wrap section" id="education" aria-labelledby="edu-title">
    <h2 class="section__title" id="edu-title"><span>04</span>Education</h2>
    <ul class="edu">
      ${education.map((e) => `<li>
        <h3>${esc(e.school)}</h3>
        <p>${esc(e.degree)}</p>
        <p class="small"><time>${esc(e.period)}</time> · ${esc(e.note)}</p>
      </li>`).join("")}
    </ul>
    ${training?.length ? `<h3 class="sub">Further training</h3><ul class="plain">${training.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
  </section>

  <section class="wrap section contact" id="contact" aria-labelledby="contact-title">
    <h2 id="contact-title">Let's talk.</h2>
    <p class="lede">${text(data.contactBlurb)}</p>
    <div class="actions">
      ${emailBtn}
      ${has(person.linkedin) ? `<a class="btn btn--ghost" href="${esc(person.linkedin)}" rel="me noopener">LinkedIn</a>` : ""}
      ${has(person.github) ? `<a class="btn btn--ghost" href="${esc(person.github)}" rel="me noopener">GitHub</a>` : ""}
    </div>
  </section>
</main>

<footer class="foot wrap">
  <p>© <span data-year>${new Date().getFullYear()}</span> ${esc(person.name)} (${esc(person.legalName)}) · ${esc(person.location)}</p>
  <p><a href="#top">Back to top ↑</a></p>
</footer>
<script src="assets/main.js" defer></script>
</body>
</html>
`;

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

// ---------- checks ----------
// Every local file the page points to must exist, and production must not show placeholders.
const problems = [];
const refs = [...html.matchAll(/(?:src|href)="([^"#][^"]*)"/g)].map((m) => m[1])
  .filter((u) => !/^(https?:|mailto:|tel:|data:|\/\/)/.test(u));
for (const r of new Set(refs)) if (!(await exists(r))) problems.push(`missing local file: ${r}`);
if (!drafts && /class="todo"|TODO:/.test(html)) problems.push("a TODO placeholder reached the production page");

// List every TODO in the content, including ones in sections left out of the page.
const walk = (v) => (isTodo(v) ? todos.push(v.slice(5).trim()) : v && typeof v === "object" && Object.values(v).forEach(walk));
walk(data);
const unique = [...new Set(todos)];
console.log(`Built dist/ (${(html.length / 1024).toFixed(1)} KB)${drafts ? " with placeholders shown (--drafts)" : ""}.`);
if (!ogImage || ogImage !== site.ogImage) console.log(`Note: ${site.ogImage} not found; link previews use ${ogImage ?? "no image"}.`);
if (unique.length) console.log(`\n${unique.length} placeholder(s) still to fill${drafts ? "" : " (hidden from the live page)"}:\n- ` + unique.join("\n- "));
if (problems.length) {
  console.error(`\nBuild check failed:\n- ` + problems.join("\n- "));
  process.exit(1);
}
