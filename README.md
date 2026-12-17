# André Vu, portfolio (ring)

Portfolio site for André Vu, UX Designer and Technologist in Oslo. The landing page is a WebGL ring of curved project cards you drag to turn; clicking a card zooms it flat and opens a project panel. FULL melts the ring away and opens the projects page. The projects page and the Elmera Group case study share the same dark palette and menu.

Static HTML, CSS and JavaScript with no build step. three.js 0.170 and GSAP 3.12.5 load from public CDNs; fonts from Google Fonts. Most project artwork is drawn in code (`shared/posters.js`, `work/common.js`). Studio Module uses a local WebP scene and depth map, with four Unsplash landscapes for the photo lab.

## Run locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Structure

| Path | What |
|---|---|
| `index.html` | Landing: the ring, menu bar, FEATURED / FULL |
| `shared/ring.js` | WebGL ring: drum geometry in the vertex shader, drag with inertia, picking, zoom, melt transition, render on demand |
| `shared/panel.js` | Project panel that opens out of a card |
| `shared/landing.js`, `shared/landing.css` | Boots the landing: posters, ring, panel, captions, transitions, fallbacks |
| `shared/nav.js`, `shared/nav.css` | Menu bar shared by every page |
| `shared/posters.js`, `shared/data.js` | Code-drawn project images; name, bio and projects |
| `playground/index.html` | Studio Module: drag to tilt the depth mesh, zoom and pan, or choose an object to open its experiment |
| `work/index.html` | Projects page |
| `work/elmera.html` | Building Fuse, with a moving-home demo and shared artwork from `shared/fuse-art.js` |

## Notes

- Only Elmera has a written case study. Nordlys, Atlas Journeys, Fjord & Co and Polar Archive carry placeholder copy; edit them in `shared/data.js`.
- Without WebGL the landing shows a plain project list. Reduced motion turns off the intro spin, bend and the case cover animation.
