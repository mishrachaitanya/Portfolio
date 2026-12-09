# Chaitanya Mishra — Portfolio

Static site for GitHub Pages: https://mishrachaitanya.github.io/Portfolio/

No build step. Open `index.html` through any static server, for example:

```
python -m http.server 5173
```

## Structure

- `index.html` — all content (hero, how I work, selected work, research TV, expertise, evidence, ventures, about, contact)
- `assets/css/site.css` — design tokens, layout and sections
- `assets/css/cursor.css`, `assets/js/cursor.js` — custom cursor (fine pointers only)
- `assets/js/site.js` — Lenis + GSAP/ScrollTrigger motion, research TV, desk, form
- `assets/js/sound.js` — optional sound (off by default), files in `audio/`
- `files/Resume_ChaitanyaMishra_.pdf` — résumé linked from the page

## Editing content

- Research channels: the TV slides are defined in `works` inside `initTV()` in `site.js`; the case notes are the `.channel` items in `index.html`.
- Selected work: the four `.stack-card` articles in `index.html` (diagrams are inline SVG).
- Contact form posts to Formspree (`action` on `#contact-form`).

## Publishing changes

`index.html` loads the CSS and JS with a version number (`site.css?v=4`, `site.js?v=4` and so on). After changing any file in `assets/css` or `assets/js`, raise that number on all five links so visitors get the new files straight away instead of a cached copy (GitHub Pages caches files for about 10 minutes).
