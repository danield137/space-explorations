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

// Runs once when you press a button, and keeps going while you hold it down.
export function onHold(button, run) {
  let timer;
  let pressed = false; // pressing already runs it once, so the click that follows shouldn't
  const again = (wait) => {
    run();
    timer = setTimeout(() => again(70), wait);
  };
  button.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    pressed = true;
    again(350);
  });
  for (const end of ["pointerup", "pointerleave", "pointercancel"]) {
    button.addEventListener(end, () => clearTimeout(timer));
  }
  button.addEventListener("click", (e) => {
    const byKeyboard = e.detail === 0;
    if (byKeyboard || !pressed) run();
    pressed = false;
  });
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
