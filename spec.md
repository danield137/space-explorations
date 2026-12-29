# Better open-source tools for space science

## 1. Goal

A fun project to find interesting gaps in current database tooling for huge-scale space exploration. The goal is to advance space exploration science with open-source contributions (e.g. to DataFusion) or even new tools. **Secondary goal:** Open-source general-purpose algorithms for physical AI.

## 2. Research questions

Each question names the current tool to beat (see sections 3 and 5).

- **Exoplanets (Astropy BLS):** Can we [test more orbits](https://arxiv.org/html/2302.01293v1) per star without missing faint, repeating dips?
- **Asteroids (THOR):** Can we recover tracks in [crowded fields NEOWISE skipped](https://irsa.ipac.caltech.edu/data/WISE/docs/release/NEOWISE/expsup/sec4_3.html#Adaptations)?
- **Dark energy (Corrfunc):** Can we measure [galaxy spacing](https://www.desi.lbl.gov/the-desi-science-mission/) faster without shifting the clustering peak?
- **Black holes (PyCBC):** Can we test more merger patterns without increasing false alarms?
- **Reading data (DataFusion):** Can we skip more of the data a query doesn't need?

## 3. Datasets

| NAME | SIZE | SCHEMA | WHAT IS IT USED FOR |
|---|---|---|---|
| [TESS](https://registry.opendata.aws/mast-tess/), [Kepler](https://registry.opendata.aws/mast-kepler/), [K2](https://registry.opendata.aws/mast-k2/) light curves | **Development:** 430 files, 5.41M rows (554 MB)<br>**Validation:** [146,294 injected Kepler signals](https://exoplanetarchive.ipac.caltech.edu/docs/KeplerSimulated.html#mod_lc)<br>**Discovery:** [24.4M TESS segments (sectors 1–26)](https://archive.stsci.edu/hlsp/qlp) | Star ID, time, brightness, error, quality flag | Find planets by timing repeated dips in starlight with [BLS](https://docs.astropy.org/en/stable/timeseries/bls.html). |
| [NEOWISE](https://irsa.ipac.caltech.edu/data/WISE/docs/release/NEOWISE/index.html) infrared survey | **Development:** [year 1, sky tile 0 (164 MB)](https://nasa-irsa-wise.s3.us-west-2.amazonaws.com/wise/neowiser/catalogs/p1bs_psd/healpix_k5/year1/neowiser-healpix_k5-year1.parquet/healpix_k0=0/healpix_k5=0/part0.snappy.parquet)<br>**Validation:** [1.63M confirmed sightings (C51)](https://irsa.ipac.caltech.edu/data/WISE/docs/release/NEOWISE/expsup/sec1_5.html#tracklets)<br>**Discovery:** [199.8B detections (42 TB)](https://irsa.ipac.caltech.edu/docs/notebooks/neowise-source-table-strategies.html) | [Time, sky position, brightness in two infrared bands](https://irsa.ipac.caltech.edu/data/WISE/docs/release/NEOWISE/expsup/sec2_1a.html) | Link sightings with [THOR](https://github.com/B612-Asteroid-Institute/thor) and check asteroid tracks against [JPL orbits](https://ssd.jpl.nasa.gov/tools/sbdb_query.html). |
| [DESI DR1](https://data.desi.lbl.gov/doc/releases/dr1/#large-scale-structure-catalogs) galaxy survey | **Development:** [2.14M red galaxies (207 MB)](https://data.desi.lbl.gov/public/dr1/survey/catalogs/dr1/LSS/iron/LSScats/v1.5/)<br>**Validation:** [1,000 mock surveys](https://data.desi.lbl.gov/public/dr1/survey/catalogs/dr1/mocks/EZmock/) and [results](https://data.desi.lbl.gov/doc/releases/dr1/vac/full-shape-bao-clustering/)<br>**Discovery:** [5.7M](https://arxiv.org/abs/2404.03000) [galaxies and quasars](https://data.desi.lbl.gov/public/dr1/survey/catalogs/dr1/LSS/iron/LSScats/v1.2/) | [Object ID, sky position, redshift, survey weights](https://desidatamodel.readthedocs.io/en/25.3/DESI_ROOT/survey/catalogs/RELEASE/LSS/SPECPROD/LSScats/VERSION/data_clustering.html) | Measure cosmic expansion from galaxy spacing with [Corrfunc](https://github.com/cosmodesi/Corrfunc). |
| [LIGO](https://gwosc.org/events/GW150914/) gravitational waves | **Development:** [H1](https://gwosc.org/GW150914data/H-H1_LOSC_4_V2-1126259446-32.hdf5) and [L1](https://gwosc.org/GW150914data/L-L1_LOSC_4_V2-1126259446-32.hdf5), 32 s each (2.05 MB)<br>**Validation:** [30 days](https://arxiv.org/abs/2209.11146) of [mergers added to noise](https://github.com/gwastro/ml-mock-data-challenge-1)<br>**Discovery:** [O4a](https://gwosc.org/O4/O4a/), [~127 days of joint data](https://gwosc.org/timeline/show/O4a/) | [Detector, start time, sample rate, strain, quality flags](https://gwosc.org/techdetails/) | Use [PyCBC](https://pycbc.org/pycbc/latest/html/filter.html) to find black hole mergers seen by both detectors. |

Join `habitable-zone-planets.csv` and `habitable-zone-light-curves.csv` on `tic_id` ([45 planets](https://zenodo.org/records/18134528), [27 transiting](https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html)).

## 4. Methodology

Use well-defined tasks with example results to measure new approaches against current ones. Develop on small samples. Match known results before searching full surveys. On identical hardware and inputs, compare cold/warm runtime, peak RAM, S3 requests, bytes read and cost including setup. A new approach wins if it gets the same results for less time or money, or finds more with no extra false detections.

## 5. High-level design

Use [DataFusion](https://datafusion.apache.org/blog/2025/08/15/external-parquet-indexes/) to select observations from Parquet catalogs on S3. Run analysis near the data. Test storage and algorithm changes separately. Keep an index only if it beats a tuned scan.

## 6. Queries and measurements

| ID | DATASET | QUESTION IN PLAIN TEXT | WHAT THIS QUESTION MEANS | QUERY | MEASUREMENTS |
|---|---|---|---|---|---|
| Q1 | **TESS** | How long is each planet's year? | A planet dims TOI-700 once per orbit. Time the gaps between dips. | `x=mask(first21,b,c)`<br>`p=best_BLS(x,1..100d,1..6h)`<br>`q=rerun_BLS(mask(x,p))`<br>`check_dips(p,q,last16)` | Periods/dollar; missed dips and median timing error (min) for [37.42](https://ntrs.nasa.gov/citations/20210012802) and [27.81](https://arxiv.org/abs/2301.03617) days. |
| Q2 | **NEOWISE** | Which sightings show the same asteroid? | Flip through sky photos. Stars look still, but an asteroid moves. | `m=remove_still(sightings)`<br>`t=link(m.xy,m.time,min=5)`<br>`review=unmatched(t,JPL)` | Sightings/s; correct, wrong and missed links on known tracks. |
| Q3 | **DESI** | How has the universe expanded? | A common spacing between galaxies acts like a cosmic ruler. | `FOR EACH redshift band:`<br>`G,R=galaxies,matched_randoms`<br>`n=weighted_bins(GG,GR,RR)`<br>`fit_peak(correlation(n))` | Seconds/survey; count error per distance bin; peak shift (%). |
| Q4 | **LIGO** | Did two black holes merge? | The same ripple in space should reach both detectors almost together. | `a,b=match(detectors,models)`<br>`coincide(a,b,same_model,15ms)`<br>[`repeat_with_time_shifts(a,b)`](https://arxiv.org/abs/1508.02357) | Models/s; simulated mergers found (%) at [one false alarm/month](https://arxiv.org/abs/2209.11146). |
