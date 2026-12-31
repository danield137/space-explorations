// The SQL behind the page, in two tabs.
import { data } from "./data.js";
import { $, makeTabs } from "./dom.js";

async function copyQuery() {
  const query = document.querySelector("#queries pre:not([hidden])");
  try {
    await navigator.clipboard.writeText(query.textContent);
    $("copy").textContent = "Copied";
  } catch {
    getSelection().selectAllChildren(query); // no clipboard access, so let the user copy it
    $("copy").textContent = "Selected";
  }
  setTimeout(() => ($("copy").textContent = "Copy"), 1500);
}

export function startQueries() {
  makeTabs(["one", "every"]);
  $("copy").addEventListener("click", copyQuery);
  $("sql-noise").textContent = data.noise;
}
