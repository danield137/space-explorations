---
status: proposed
date: 2026-12-30
decision-makers: Daniel Dror
consulted:
informed:
---

# Serve the site as static files

## 1. Context and Problem Statement

Planet Finder started as a sketch: one HTML file with its data inside, made by a build script and kept outside this repository. Now it should be a real website that lives here. What, if anything, has to run on a server? An early idea was a small Rust server that runs the searches in DataFusion when you press a button.

## 2. Decision Drivers

* Anyone can use it from a link, without installing anything.
* It costs nothing to keep online.
* A full scan stays fast enough to watch.
* Every number can be traced back to NASA's original files.
* This is a side project, so there should be little to look after.

## 3. Considered Options

* Static files, with the search running in the browser
* A Rust server that runs the search in DataFusion
* The sketch as it is: one built HTML file

## 4. Decision Outcome

Chosen option: "Static files, with the search running in the browser", because it's free to host, has no server to look after, and still runs a full scan in about 5 seconds.

### 4.1 Before and After

Block diagrams fit best, because the change is about where the parts live and run.

#### 4.1.1 Before

```mermaid
flowchart LR
    Archive[NASA's archive] -->|37 files| Scripts[Data scripts]
    Scripts -->|readings| Build[Build script]
    Code[Page code] --> Build
    Build --> Page[One HTML file on a laptop]
    Page --> Browser[Browser: search and pictures]
    Archive -->|raw rows| Browser
```

#### 4.1.2 After

```mermaid
flowchart LR
    Archive[NASA's archive] -->|37 files| Scripts[pipeline/]
    Scripts -->|readings| Page[site/ on any static host]
    Code[site/js/] --> Page
    Page --> Browser[Browser: search and pictures]
    Archive -->|raw rows| Browser
```

### 4.2 Consequences

* Good, because what's in `site/` is exactly what visitors get. There's no build step.
* Good, because the tests import the site's own code.
* Bad, because nothing on the page runs in DataFusion, which is what this project is about. The page only shows the SQL, and a test checks that both give the same answers.
* Bad, because a slow device takes longer to scan.
* Bad, because new readings from TESS only appear after someone runs `pipeline/` again.

### 4.3 Confirmation

`npm test` and `tests/queries.py` pass on every push. `pipeline/check.js` traces every dot back to NASA's files whenever the data is rebuilt.

## 5. Pros and Cons of the Options

### 5.1 Static files, with the search running in the browser

* Good, because any static host works, including free ones.
* Good, because the search uses a shortcut that suits these evenly spaced readings, so one browser tab is enough.
* Bad, because the search now exists twice: in JavaScript, and in the SQL shown on the page.

### 5.2 A Rust server that runs the search in DataFusion

* Good, because the page would show DataFusion doing the work, and could race it against other engines.
* Neutral, because it can still be added later, next to the static site.
* Bad, because a full scan takes DataFusion 22 to 24 seconds with this SQL.
* Bad, because someone has to host it, pay for it and keep it safe.

### 5.3 The sketch as it is: one built HTML file

* Good, because it opens with a double-click.
* Bad, because the code, the data and the font end up in one 860 KB file that's hard to review and has to be downloaded again after every change.

## 6. More Information

The scan times were measured on an Apple M4 Max in December 2026, with the half-hour averages of TOI-700.
