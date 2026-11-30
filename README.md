# Phosfor: Lanternfall

A showcase site for Phosfor, a five-person indie game studio, and its debut game **Lanternfall**: a lantern-lit roguelite about a moth knight relighting a sleeping city.

The design is retro-inspired, in electric blue and neon yellow, with a boot-up loading screen, pixel details and interactive 3D models.

## Sections

- **Boot screen**: a fake console loader
- **Hero**: key art and a scroll-to-light-the-city intro
- **Handheld**: a 3D handheld console showing the handheld edition
- **The knight**: a character file for Wick, the moth knight, with a 3D model
- **Worlds**: Rooftops, Sunken Market, Clockwork Woods and Night Harbour
- **Features**: candle crafting, lantern puzzles, moth jousting, rooftop races, secret cats and sleepy bosses
- **Devlog** and **Studio**: updates and the team
- **Wishlist** call to action

## Run locally

It is a static site with no build step. Serve the folder with any static server:

```bash
npx serve .
# or
python -m http.server 8080
```

Then open the URL it prints.

## Project structure

| Path | What it is |
|---|---|
| `index.html` | The page |
| `css/style.css` | All styles |
| `js/main.js` | Page logic, scroll animation and interactions |
| `js/scenes.js` | three.js scenes |
| `js/pixels.js` | Pixel effects |
| `js/vendor/` | three.js, GSAP, ScrollTrigger, CustomEase, Lenis |
| `models/` | 3D models (handheld console and moth knight) |
| `assets/` | Images (WebP) and fonts (Figtree, Geist Mono, Handjet) |

## Tech

HTML, CSS, vanilla JavaScript, three.js, GSAP + ScrollTrigger + CustomEase, Lenis.

---

Vibe coded by Agha Ajab Khan.
