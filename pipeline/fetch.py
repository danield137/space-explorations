# /// script
# requires-python = ">=3.12"
# ///
from __future__ import annotations

import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ARCHIVE = "https://stpubdata.s3.amazonaws.com/"
STAR = "0000/0001/5042/8135"  # TOI-700 is number 150428135 in NASA's catalogue
# fmt: off
SECTORS = (1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 27, 28, 30, 31, 33, 34, 35, 36, 37, 38,
           61, 62, 63, 64, 65, 66, 68, 69, 87, 88, 89, 90, 93, 95, 96, 97)
# fmt: on
TRIES = 5
LISTED = re.compile(r"<Key>([^<]*s_lc\.fits)</Key>.*?<Size>(\d+)</Size>", re.DOTALL)


def read(address: str) -> bytes:
    """Connections to the archive sometimes stall, so give up quickly and try again."""
    for attempt in range(1, TRIES + 1):
        try:
            with urllib.request.urlopen(address, timeout=15) as reply:
                return reply.read()
        except OSError:
            if attempt == TRIES:
                raise
    raise AssertionError("unreachable")


def download(sector: int, folder: Path) -> Path:
    prefix = f"tess/public/tid/s{sector:04d}/{STAR}/"
    found = LISTED.search(read(f"{ARCHIVE}?list-type=2&prefix={prefix}").decode())
    if not found:
        raise LookupError(f"NASA's archive has no file for sector {sector}")
    key, size = found[1], int(found[2])
    path = folder / key.rsplit("/", 1)[1]
    if not path.exists() or path.stat().st_size != size:
        path.write_bytes(read(ARCHIVE + key))
    return path


def main(folder: Path) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(8) as pool:
        paths = list(pool.map(lambda sector: download(sector, folder), SECTORS))
    megabytes = sum(path.stat().st_size for path in paths) / 1e6
    print(f"{len(paths)} files, {megabytes:.1f} MB")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
