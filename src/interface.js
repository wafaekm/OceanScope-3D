const $ = (s) => document.querySelector(s);
const norm = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
export function controls(geo, go, zoom, north, redraw) {
  const input = $("#search"),
    results = $("#results"),
    views = $("#views"),
    fold = $("#fold");
  function expand(open) {
    $("#chooser").hidden = !open;
    fold.setAttribute("aria-expanded", open);
  }
  function menu(open) {
    views.hidden = !open;
    $("#viewMenu").setAttribute("aria-expanded", open);
  }
  fold.onclick = () => expand($("#chooser").hidden);
  if (innerWidth <= 740) expand(false);
  $("#plus").onclick = () => zoom(0.75);
  $("#minus").onclick = () => zoom(1 / 0.75);
  $("#orient").onclick = north;
  $("#brand").onclick = () => $("#reset").click();
  $("#viewMenu").onclick = () => menu(views.hidden);
  views.addEventListener("click", () => menu(false));
  $("#catalog").addEventListener("click", () => expand(false));
  $("nav").addEventListener("click", () => {
    if (innerWidth <= 740) expand(false);
  });
  const targets = [
    ["Détroit de Gibraltar", 0],
    ["Port de Gibraltar", 5],
    ["Rocher de Gibraltar", 4],
    ["Chenal", 2],
    ["Tarifa", -5.605, 36.014],
    ["Tanger", -5.81, 35.775],
    ["Algésiras", -5.455, 36.13],
    ["Ceuta", -5.32, 35.89],
    ["Asilah", -6.03, 35.46],
    ...geo.features
      .filter((f) => f.properties.kind !== "CET" && f.properties.name)
      .map((f) => [f.properties.name, ...f.geometry.coordinates]),
  ];
  function find() {
    const q = norm(input.value);
    results.replaceChildren();
    for (const [name, x, y] of targets
      .filter((t) => norm(t[0]).includes(q))
      .slice(0, 7)) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = name;
      btn.onclick = () => {
        input.value = name;
        results.hidden = true;
        input.blur();
        go(x, y, name);
        input.value = name;
        if (innerWidth <= 740) expand(false);
      };
      results.append(btn);
    }
    if (!results.children.length)
      results.textContent = "Aucun lieu dans cette zone";
    results.hidden = false;
  }
  input.onclick = find;
  input.onfocus = find;
  input.oninput = find;
  $("#searchBox").onsubmit = (e) => {
    e.preventDefault();
    results.firstElementChild?.click();
  };
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest("#searchBox")) results.hidden = true;
    if (!e.target.closest("#camera")) menu(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      results.hidden = true;
      menu(false);
      input.blur();
      $("#dismiss").click();
      $("#hideFeature").click();
      $("#unselect").click();
      $("section").hidden = true;
    }
  });
  for (const [i, c] of [...document.querySelectorAll("nav canvas")].entries()) {
    c.width = 132;
    c.height = 76;
    c.getContext("2d").drawImage(redraw(i), 0, 0, 132, 76);
  }
}
