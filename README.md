# Mahmoud Abdelzein — Backend Developer Portfolio

Bilingual (English / Arabic, LTR / RTL) 3D scroll-driven portfolio built with **Vite**, **Three.js**, **GSAP (ScrollTrigger)**, and **Lenis**.

## Scripts

```bash
npm install        # install dependencies
npm run dev        # start local dev server
npm run check:i18n # verify EN/AR keys, empty values, and [FILL] markers
npm run build      # production build into dist/
npm run preview    # preview the built dist/ locally
```

## Project Structure

```text
├── index.html              # Semantic HTML, SEO/JSON-LD, pre-paint lang/lite script
├── public/assets/          # Static files copied to dist/assets/ (CV, portrait, project art)
├── scripts/check-i18n.mjs  # Translation integrity checker
├── src/
│   ├── config.js           # Single source of truth (name, email, links, asset paths, fonts)
│   ├── main.js             # Bootstrapping, i18n, WebGL tiering, ScrollTrigger, navigation
│   ├── signature.js        # Procedural SVG handwritten signature
│   ├── i18n/               # en.js & ar.js dictionaries ([[text]] isolates LTR inside RTL)
│   ├── scenes/             # Persistent WebGL stage (hero, about, contact) + 2D dissolve
│   ├── styles/             # base.css (tokens), scenes.css (hero/lite), sections.css
│   └── ui/                 # Carousel/dialog, interactive service demos, accordion/copy/drag
└── legacy/                 # Previous non-Vite version kept for reference
```

## Updating Content

- Owner name, email, links, repos, and asset paths live in `src/config.js`.
- All visible copy lives in `src/i18n/en.js` and `src/i18n/ar.js`. Run `npm run check:i18n` after editing.
- Replace images in `public/assets/` using the same filenames listed in `public/assets/README.md`.

## Deployment

Deploy the repository or the built `dist/` folder to any static host (**Cloudflare Pages**, **Vercel**, **Netlify**, or **GitHub Pages**):

- Build command: `npm run build`
- Output directory: `dist`
