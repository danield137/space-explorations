// Small helpers for the page's elements.
export const $ = (id) => document.getElementById(id);

export function make(tag, className = "", text = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

export function factList(facts) {
  const list = make("dl");
  for (const [name, text] of facts) list.append(make("dt", "", name), make("dd", "", text));
  return list;
}

// A tab called "x" is the button #tab-x, and it opens #panel-x. Arrow keys move between tabs.
export function makeTabs(names, onShow = () => {}) {
  function show(chosen) {
    for (const name of names) {
      const on = name === chosen;
      $(`tab-${name}`).setAttribute("aria-selected", on);
      $(`tab-${name}`).tabIndex = on ? 0 : -1;
      $(`panel-${name}`).hidden = !on;
    }
    onShow(chosen);
  }
  names.forEach((name, i) => {
    $(`tab-${name}`).addEventListener("click", () => show(name));
    $(`tab-${name}`).addEventListener("keydown", (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!step) return;
      const next = names[(i + step + names.length) % names.length];
      show(next);
      $(`tab-${next}`).focus();
    });
  });
  return show;
}
