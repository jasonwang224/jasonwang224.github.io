# Jason Wang’s homepage

[The portfolio](https://hijasonwang.com/) is a static site served by GitHub Pages from the root of `main`. There is no build step. The root `CNAME` sets the account’s domain.

## Editing the homepage

- `index.html` contains the introduction, project articles, links, and About section.
- `style.css` lays out the page, switches between portrait and wide illustrations, and respects reduced motion.
- `site.js` runs the navigation, gallery views, theme switch, lake reflections, and optional Web Audio ambience. Theme and layout preferences stay in the visitor’s browser. Audio always starts off.
- `assets/` contains the lake and desk illustrations, the Emberwild cover based on its game sprites, a view of The Starry Night, Nudge artwork, and a render of the sink cover. DM Sans and Newsreader are served locally with their licenses in `assets/fonts/`.

To add a project, copy one of the existing `article` elements, assign unique IDs, and update the link, preview, accessible name, description, and notes. Both views use the same articles.

## The Far Shore

The speaker plays an original piece in 6/8 with a 96-second loop. The two arrangements in `assets/shore-day.mp3` and `assets/shore-night.mp3` share a tempo map. Switching scenes crossfades at the same point in the music. Each recording loads on demand while sound is on.

The score uses [Versilian Studios Chamber Orchestra 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) instrument samples (CC0) with synthesized lake, breeze, bird and cricket sounds.

## Project routes

[Emberwild](https://hijasonwang.com/emberwild/), [Nudge](https://hijasonwang.com/nudge-ios/), and [Sink Guard Studio](https://hijasonwang.com/sink-guard-studio/) publish from their own project repositories. [Roma](https://hijasonwang.com/rome/) and [The Starry Night](https://hijasonwang.com/starry-night/) live here in `rome/` and `starry-night/`. The homepage uses WebP previews of Roma’s Piazza del Colosseo and Piazza at dusk panoramas.

## Local preview

Serve this directory with any static HTTP server. Links to the three separate project repositories require those sites to be mounted under the corresponding paths or tested on the live domain.
