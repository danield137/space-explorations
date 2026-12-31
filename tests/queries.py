# /// script
# requires-python = ">=3.12"
# dependencies = ["datafusion==56.0.0", "numpy==2.6.0", "pyarrow==27.0.0"]
# ///
from __future__ import annotations

import html
import json
import re
import subprocess
from pathlib import Path

import numpy as np
import pyarrow as pa
from datafusion import SessionContext

SITE = Path(__file__).parent.parent / "site"
ORBITS = (5.73, 9.9771, 12.5, 16.051208, 20, 27.8101, 37.423771, 45)
# What the page works out for each orbit: the average light in each half hour, and its score for each crossing time.
PAGE_ANSWERS = """
import { allReadings, data } from "./js/data.js";
import { CROSSINGS, scoreGuess, stack } from "./js/search.js";
const answers = JSON.parse(process.argv[1]).map((orbit) => {
  const { slots, total, seen } = stack(orbit, allReadings);
  const averages = [];
  for (let s = 0; s < slots; s++) if (seen[s]) averages.push([s, total[s] / seen[s]]);
  return { orbit, averages, scores: scoreGuess(orbit, allReadings, data.noise) };
});
const readings = { time: [...allReadings.time], ppm: [...allReadings.ppm] };
console.log(JSON.stringify({ ...readings, noise: data.noise, crossings: CROSSINGS, answers }));
"""


def ask_page() -> dict:
    command = ["node", "--input-type=module", "-e", PAGE_ANSWERS, json.dumps(ORBITS)]
    reply = subprocess.run(command, cwd=SITE, capture_output=True, text=True, check=True)
    return json.loads(reply.stdout)


def shown_query(panel: str, **blanks: object) -> str:
    """The query exactly as the page shows it, with the numbers the page fills in."""
    page = (SITE / "index.html").read_text()
    found = re.search(rf'<pre id="panel-{panel}"[^>]*>(.*?)</pre>', page, re.DOTALL)
    assert found, f"the page has no query called {panel}"
    query = found[1]
    for name, value in blanks.items():
        query, times = re.subn(rf'(<(\w+) id="sql-{name}">)(</\2>)', rf"\g<1>{value}\3", query)
        assert times == 1, f"the {panel} query has no place for {name}"
    return html.unescape(re.sub(r"<[^>]+>", "", query))


def table(**columns: list[float]) -> list[list[pa.RecordBatch]]:
    return [[pa.record_batch({name: np.array(values, "f8") for name, values in columns.items()})]]


def main() -> None:
    page = ask_page()
    context = SessionContext()
    context.register_record_batches("readings", table(time=page["time"], brightness=page["ppm"]))
    context.register_record_batches("guesses", table(orbit=list(ORBITS)))
    for answer in page["answers"]:
        one = context.sql(shown_query("one", orbit=f"{answer['orbit']:.6f}")).to_pydict()
        half_hours, averages = np.array(answer["averages"]).T
        np.testing.assert_array_equal(one["half_hour"], half_hours)
        np.testing.assert_allclose(one["brightness"], averages, atol=1e-9)
    for box, hours in enumerate(page["crossings"]):
        blanks = {"noise": page["noise"], "hours": hours, "more": 2 * hours - 1}
        every = context.sql(shown_query("every", **blanks)).to_pydict()
        scores = dict(zip(every["orbit"], every["score"]))
        for answer in page["answers"]:
            np.testing.assert_allclose(scores[answer["orbit"]], answer["scores"][box], atol=1e-9)
    print(f"DataFusion and the page agree on all {len(ORBITS)} orbits, for every crossing time")


if __name__ == "__main__":
    main()
