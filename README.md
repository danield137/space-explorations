# Space explorations

A fun project to find interesting gaps in today's database tools, using huge space datasets. The [spec](spec.md) has the full plan.

The first piece is **[Planet Finder](https://danield137.github.io/space-explorations/)**, a website where you find the planets of a real star yourself, using NASA's own readings.

![Sliding to a year of 8.03 days: the dips line up, and a shadow appears in front of the star](site/preview.jpg)

## 1. Usage example

Open [Planet Finder](https://danield137.github.io/space-explorations/). It works like a game:

1. Slide the year up or down, and move your planet along the timeline. The arrows are for small steps.
2. When the dips line up, a shadow crosses the star together with your planet, and the score turns green.
3. Drag the sides of the box to fit the dip. The score is highest when the box is as wide as the time it takes to cross the star.
4. Press **Lock in** to find out whether it's a planet.

Stuck? Tick **Hints**, or press **Show everything**.

## 2. Setup instructions

To run it on your own computer, start the server and open <http://localhost:8700>:

```bash
python3 serve.py
```

The site needs nothing but a web server and a recent browser. There's no build step. Opening `site/index.html` directly doesn't work, because browsers only load the site's code from a web server. Python's own `python3 -m http.server` isn't enough either: Chrome asks for all 40 files at once, and it drops some of them. That's why there's a `serve.py`.

The tests and the data scripts need [Node](https://nodejs.org) 22 or newer and [uv](https://docs.astral.sh/uv/).

| Command | What it does |
|---|---|
| `npm test` | Tests the search, the hunt for planets, the file reader and the expected jitter |
| `uv run tests/queries.py` | Runs the SQL shown on the page in DataFusion, and checks it gives the same answers as the page |
| `uv run pipeline/fetch.py originals` | Downloads the 37 original files from NASA (73 MB) |
| `uv run pipeline/prepare.py originals site/data/readings.json` | Rebuilds the site's data from them |
| `node pipeline/check.js originals` | Traces every dot on the site back to NASA's raw rows |

## 3. Architecture overview

1. `pipeline/` downloads NASA's files: 719,218 two-minute readings of the star TOI-700, taken from 2018 to 2025.
2. It removes bad readings and slow drifts, then averages each half hour. The 37,402 averages go into `site/data/readings.json`.
3. `site/` is plain files, and everything runs in the visitor's browser. Every guess is scored against those averages. Real planets score high, and so do some echoes of them. With hints on, the browser tries 93,070 years between 1 and 60 days by itself, each with four crossing times.
4. The "Raw data" section reads NASA's original files live from their public archive.
5. Every push to `main` runs the tests, then publishes `site/` with GitHub Pages. That also adds Cloudflare's visit counter, so copies on your own computer aren't counted.

[Why there's no server](docs/adr/site/2026-12-30-serve-the-site-as-static-files.md) is written down separately.

## 4. Limitations

- It only covers one star, years from 1 to 60 days, and crossings of 1 to 4 hours. With a year that short, no planet can take longer to cross this star.
- The page shows its SQL but doesn't run it. The search itself is JavaScript.
- A dip that falls right where one orbit ends and the next begins gets cut in two, so it scores too low. None of these four planets are affected.
- It needs Chrome or Edge 124, Safari 17.4, Firefox 138, or anything newer.

## 5. License

[MIT](LICENSE). The Exo font in `site/fonts/` keeps its own license, the [SIL Open Font License](site/fonts/OFL.txt). The readings are made from NASA's public TESS data.
