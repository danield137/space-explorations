# Space explorations

A fun project to find interesting gaps in today's database tools, using huge space datasets. The [spec](spec.md) has the full plan.

The first piece is **Planet Finder**, a website where you find the planets of a real star yourself, using NASA's own readings.

![Planet c crossing its star, with the dip it makes in the star's light](site/preview.jpg)

## 1. Usage example

```bash
python3 -m http.server --directory site 8700
```

Open <http://localhost:8700>, go to **Find** and press **Scan all 113,872 orbits**. A few seconds later it stops at 16.05 days, which is planet c. Press **Hide it and scan for the next one** to find the other three.

## 2. Setup instructions

The site needs nothing but a web server and a recent browser. There's no build step. Opening `site/index.html` directly doesn't work, because browsers only load the site's code from a web server.

The tests and the data scripts need [Node](https://nodejs.org) 22 or newer and [uv](https://docs.astral.sh/uv/).

| Command | What it does |
|---|---|
| `npm test` | Tests the search, the file reader and the expected jitter |
| `uv run tests/queries.py` | Runs the SQL shown on the page in DataFusion, and checks it gives the same answers as the page |
| `uv run pipeline/fetch.py originals` | Downloads the 37 original files from NASA (73 MB) |
| `uv run pipeline/prepare.py originals site/data/readings.json` | Rebuilds the site's data from them |
| `node pipeline/check.js originals` | Traces every dot on the site back to NASA's raw rows |

## 3. Architecture overview

1. `pipeline/` downloads NASA's files: 719,218 two-minute readings of the star TOI-700, taken from 2018 to 2025.
2. It removes bad readings and slow drifts, then averages each half hour. The 37,402 averages go into `site/data/readings.json`.
3. `site/` is plain files, and everything runs in the visitor's browser. The scan scores 113,872 made-up planets against those averages, and the highest score is a planet.
4. The "Raw data" section reads NASA's original files live from their public archive.

[Why there's no server](docs/adr/site/2026-12-30-serve-the-site-as-static-files.md) is written down separately.

## 4. Limitations

- It only covers one star, and orbits from 5 to 45 days.
- The page shows its SQL but doesn't run it. The scan itself is JavaScript.
- A dip that falls right where one orbit ends and the next begins gets cut in two, so it scores too low. None of these four planets are affected.
- It needs Chrome or Edge 124, Safari 17.4, Firefox 138, or anything newer.
- It isn't published yet. `.github/workflows/site.yml` publishes it once GitHub Pages is switched on for this repository.
