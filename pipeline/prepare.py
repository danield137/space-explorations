# /// script
# requires-python = ">=3.12"
# dependencies = ["astropy==8.0.3", "numpy==2.6.0", "scipy==1.18.1"]
# ///
from __future__ import annotations

import base64
import json
import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from astropy.io import fits
from scipy.ndimage import median_filter

SLOTS_PER_DAY = 48  # half-hour averages
SMOOTHING = 1081  # rows in the 1.5-day running median
EDGE_DAYS = 0.25  # the light drifts this close to a gap
MIN_ROWS = 8  # skip half-empty averages
# Why a good row was still left out. site/js/fits.js puts these into words.
NEAR_GAP, SPIKE, HALF_EMPTY, SHORT_STRETCH = 1, 2, 3, 4


@dataclass(slots=True)
class RawFile:
    path: Path
    sector: int
    begins: float
    ends: float
    time: np.ndarray
    flux: np.ndarray
    error: np.ndarray  # how far off NASA expects each brightness to be
    good: np.ndarray  # rows NASA didn't flag and that hold a value
    flat: np.ndarray  # brightness compared with normal, 0 = normal
    why: np.ndarray

    def used(self) -> np.ndarray:
        return self.good[self.why[self.good] == 0]


@dataclass(slots=True, frozen=True)
class Readings:
    start: float  # when the first half hour begins, in NASA's TESS days
    slot: np.ndarray  # half hours since then
    ppm: np.ndarray  # brightness compared with normal, in parts per million
    counted: np.ndarray  # electrons per second, as NASA delivers it
    expected: np.ndarray  # jitter to expect, in parts per million
    n: np.ndarray  # rows in the average
    sector: np.ndarray


def read_file(path: Path) -> RawFile:
    with fits.open(path) as parts:
        star, rows = parts[0].header, parts[1].data
        time = np.array(rows["TIME"], "f8")
        flux = np.array(rows["PDCSAP_FLUX"], "f8")
        good = (np.array(rows["QUALITY"]) == 0) & np.isfinite(time) & np.isfinite(flux)
        return RawFile(
            path=path,
            sector=star["SECTOR"],
            begins=star["TSTART"],
            ends=star["TSTOP"],
            time=time,
            flux=flux,
            error=np.array(rows["PDCSAP_FLUX_ERR"], "f8"),
            good=np.flatnonzero(good),
            flat=np.full(len(time), np.nan),
            why=np.zeros(len(time), "u1"),
        )


def clean(file: RawFile) -> None:
    """Compare each row with the light around it, and mark the rows we can't trust."""
    gaps = np.flatnonzero(np.diff(file.time[file.good]) > 0.5) + 1
    for rows in np.split(file.good, gaps):
        if len(rows) <= SMOOTHING:
            file.why[rows] = SHORT_STRETCH
            continue
        time, flux = file.time[rows], file.flux[rows]
        flat = flux / median_filter(flux, SMOOTHING, mode="nearest")
        file.flat[rows] = flat - 1
        file.why[rows[flat >= 1 + 4 * scatter(flat)]] = SPIKE
        near_gap = (time <= time[0] + EDGE_DAYS) | (time >= time[-1] - EDGE_DAYS)
        file.why[rows[near_gap]] = NEAR_GAP


def scatter(values: np.ndarray) -> float:
    """The usual distance from the middle, measured so that a few wild values don't matter."""
    return float(1.4826 * np.median(np.abs(values - np.median(values))))


def average(files: list[RawFile]) -> Readings:
    """Average the good rows in each half hour, and mark the rows of half-empty ones."""
    used = [file.used() for file in files]
    time, flat, flux, error = (
        np.concatenate([getattr(file, name)[rows] for file, rows in zip(files, used)])
        for name in ("time", "flat", "flux", "error")
    )
    sector = np.concatenate([np.full(len(rows), file.sector) for file, rows in zip(files, used)])
    start = np.floor(time.min() * SLOTS_PER_DAY)
    slot, inverse, n = np.unique(
        np.floor(time * SLOTS_PER_DAY) - start, return_inverse=True, return_counts=True
    )
    full = n >= MIN_ROWS
    ends = np.cumsum([len(rows) for rows in used])[:-1]
    for file, rows, is_full in zip(files, used, np.split(full[inverse], ends)):
        file.why[rows[~is_full]] = HALF_EMPTY
    total = np.bincount(inverse, flux)
    ppm = np.round(np.bincount(inverse, flat) / n * 1e6)
    expected = np.sqrt(np.bincount(inverse, error**2)) / total * 1e6
    return Readings(
        start=start / SLOTS_PER_DAY,
        slot=slot[full].astype("<i4"),
        ppm=np.clip(ppm[full], -32000, 32000).astype("<i2"),
        counted=(total / n)[full].astype("<f4"),
        expected=np.round(expected[full]).astype("<u2"),
        n=n[full].astype("u1"),
        sector=(np.bincount(inverse, sector) / n)[full].astype("u1"),
    )


def left_out(file: RawFile) -> list[list[int]]:
    """Runs of good rows we skipped, as [first row, last row, why].

    Flagged rows inside a run speak for themselves, so a run can span them.
    """
    why = file.why[file.good]
    edges = np.flatnonzero(np.diff(why, prepend=0, append=0))
    runs = zip(edges, np.append(edges[1:], len(why)))
    return [
        [int(file.good[first]), int(file.good[end - 1]), int(why[first])]
        for first, end in runs
        if end > first and why[first]
    ]


def describe(file: RawFile) -> dict[str, object]:
    return {
        "sector": file.sector,
        "name": file.path.name,
        "bytes": file.path.stat().st_size,
        "begins": round(file.begins, 4),
        "ends": round(file.ends, 4),
        "leftOut": left_out(file),
    }


def encode(values: np.ndarray) -> str:
    return base64.b64encode(values.tobytes()).decode()


def main(folder: Path, output: Path) -> None:
    files = sorted(map(read_file, folder.glob("*.fits")), key=lambda file: file.sector)
    for file in files:
        clean(file)
    readings = average(files)
    columns = ("slot", "ppm", "counted", "expected", "n", "sector")
    page = {
        "start": readings.start,
        "noise": round(scatter(readings.ppm)),
        "rows": sum(len(file.time) for file in files),
        "used": int(readings.n.sum()),
        **{name: encode(getattr(readings, name)) for name in columns},
        "files": [describe(file) for file in files],
    }
    output.write_text(json.dumps(page) + "\n")
    print(f"{page['rows']:,} raw rows, {page['used']:,} used in {len(readings.slot):,} readings")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
