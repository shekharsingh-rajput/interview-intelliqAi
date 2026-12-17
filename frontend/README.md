# IntelliqAI — Frontend (React + Vite + Tailwind + GSAP)

Warm, tactile editorial landing page for **IntelliqAI** paired with the post-login interview dashboard and live interview runner in `public/pages/`.

## Setup & Development

Requires **Node.js 18+** and **npm**:

```bash
cd frontend
npm install
npm run dev
```

Build for production (Vercel outputs `dist/`):

```bash
npm run build
npm run preview
```

## Project Structure

```text
frontend/
├── index.html                  # Fonts (Fraunces + Source Sans 3) & SEO metadata
├── package.json                # React 18, Vite 5, Tailwind CSS, GSAP
├── tailwind.config.js          # Breakpoints (640/768/1024/1280) & token bindings
├── vercel.json                 # SPA + post-login /dashboard & /interview rewrites
├── public/
│   ├── favicon.svg
│   └── pages/                  # Post-login dashboard.html, interview.html, api.js
└── src/
    ├── App.jsx                 # Root layout + React.lazy below-the-fold/modal splits
    ├── main.jsx
    ├── data/landingData.js     # Frozen STATS_DATA, FEATURES_DATA, TECH_DOMAINS (21)
    ├── styles/
    │   ├── tokens.css          # Color palette, type scale, spacing & glass utilities
    │   └── index.css           # Tailwind layers, grain, skip-link, reduced motion
    ├── utils/api.js            # Auth session & AbortController fetch helper
    └── components/
        ├── ScrollProgress.jsx  # Top GSAP ScrollTrigger progress bar
        ├── OrganicBlobs.jsx    # Fixed clay/ochre/moss blobs with scroll parallax
        ├── Nav.jsx             # Sticky glass header + mobile glass drawer
        ├── Hero.jsx            # Word-mask reveal + cursor-tilting preview glass card
        ├── Stats.jsx           # Viewport count-up stat tiles
        ├── Features.jsx        # Scrubbed title underline + staggered feature cards
        ├── Domains.jsx         # Scrubbed 21 selectable tech domain glass cards
        ├── Footer.jsx          # Dusk footer + legal/contact triggers
        ├── AuthModal.jsx       # Lazy-loaded Login/Signup modal with domain preselect
        └── InfoModal.jsx       # Lazy-loaded Privacy/Terms/Contact dialog
```

## Adjusting the Palette

All surface, ink, pigment, and glassmorphism values live in [`src/styles/tokens.css`](./src/styles/tokens.css) under `:root`:

- `--paper`: Main page background (`#F4EFE6`)
- `--linen`: Fallback opaque surface (`#E9E0D0`)
- `--ink` / `--ink-soft`: Primary and secondary copy (`#201B16`, `#5B5249`)
- `--clay` / `--moss` / `--ochre`: Primary CTA, secondary success, and highlight pigments (`#B5573B`, `#5F6E4F`, `#C9963F`)
- `--dusk`: Footer surface (`#34415A`)
- `.glass-panel` / `.glass-nav`: Adjust `rgba(255,255,255,0.22)`, `blur(...)`, or `@supports not (backdrop-filter: ...)` fallbacks in one place.

## Turning Off Motion

- **Automatic (OS / Browser Preference):** Every GSAP `ScrollTrigger` animation, blob parallax, scroll scrubbing, and hero card 3D tilt is wrapped in `gsap.matchMedia('(prefers-reduced-motion: no-preference)')` and `@media (prefers-reduced-motion: reduce)`. Enabling *Reduce Motion* in Windows/macOS/browser settings disables parallax, scrubbing, and tilt automatically.
- **Manual Disable:** Remove `<ScrollProgress />` and replace the `gsap.matchMedia()` blocks in `Hero.jsx`, `Stats.jsx`, `Features.jsx`, `Domains.jsx`, and `OrganicBlobs.jsx` (or change their media query string) to render all sections statically with zero motion.
