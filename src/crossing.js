import "./crossing.css";
import { galleryLevel, km, limit, metres, ruptured } from "./crossing-model.js";
import { nearest, values } from "./marine.js";

const chapters = [
  {
    key: "site",
    kicker: "01 · Poser la question",
    title: "Comment relier les deux rives ?",
    lead: "Depuis la côte, l’autre rive paraît proche. Mais la ligne la plus courte franchit-elle aussi le fond le moins profond ? Comparez deux axes dessinés pour l’atelier, pas deux projets officiels.",
    plate: "Deux passages à comparer",
    detail:
      "Or : axe examiné · gris : autre hypothèse · vue satellite EOX 2016",
    next: "Mettre un pont à l’essai →",
  },
  {
    key: "pont",
    kicker: "02 · Au-dessus de l’eau",
    title: "Sur quoi poser un pont ?",
    lead: "Retirons l’eau : les appuis doivent rejoindre le fond, tandis que le tablier doit laisser passer les navires. Testez la réponse dessinée d’un pont fictif ; le relief, lui, vient de la grille.",
    plate: "Un pont au-dessus du chenal",
    detail:
      "Or : ouvrage fictif, hors échelle · vert : relief ETOPO · fonds ×9",
    next: "Passer sous le fond →",
  },
  {
    key: "tunnel",
    kicker: "03 · Sous le plancher marin",
    title: "Que traverserait un train ?",
    lead: "Le trait vert marque le fond, pas une couche de roche. Sous ce trait, la géologie locale n’est pas renseignée. La galerie en pointillés illustre une question de tracé, pas un tunnel dimensionné.",
    plate: "Une fenêtre sous le fond",
    detail:
      "Face grise : sous-sol non renseigné · pointillés : galerie fictive · fonds ×9",
    next: "Comparer les études à engager →",
  },
  {
    key: "bilan",
    kicker: "04 · Préparer la décision",
    title: "Que faut-il vérifier d’abord ?",
    lead: "Un axe plus court peut rencontrer un fond plus profond. Ces deux chiffres cadrent l’enquête ; ils ne suffisent à choisir ni une technologie ni un tracé.",
    plate: "Deux hypothèses, aucun verdict",
    detail:
      "Axes pédagogiques · distances entre repères terrestres · aucun tracé approuvé",
    next: "Explorer la carte libre ↗",
  },
];
const $ = (id) => document.getElementById(id);

function sectionPlot(axis) {
  const gallery = galleryLevel(axis);
  const top = Math.ceil(Math.max(0, ...axis.rows.map((r) => r.z)) / 100) * 100;
  const bottom = Math.floor((gallery - 115) / 100) * 100;
  const x = (m) => (41 + (288 * m) / axis.length).toFixed(2);
  const y = (z) => (9 + (119 * (top - z)) / (top - bottom)).toFixed(2);
  const path = axis.rows
    .map((r, i) => `${i ? "L" : "M"}${x(r.m)},${y(r.z)}`)
    .join("");
  return `<title>Coupe de l’axe ${axis.name}. Fond le plus bas : ${metres(axis.low.z)}. Sous-sol non renseigné.</title>
    <defs><pattern id="unknownHatch" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#374957"/><path d="M-1 1L1 -1M0 8L8 0M7 9L9 7" stroke="#69808d" stroke-width=".8"/></pattern></defs>
    <path d="M41 ${y(0)}H329V128H41Z" fill="#17586d"/>
    <path d="${path}L329 128H41Z" fill="url(#unknownHatch)"/>
    <path d="M41 ${y(0)}H329" stroke="#e1f4f3" stroke-dasharray="2 4"/>
    <path d="${path}" stroke="#8ff9de" stroke-width="2" fill="none"/>
    <path d="M${x(axis.length * 0.28)} ${y(gallery)}H${x(axis.length * 0.72)}" stroke="#ffc574" stroke-width="3" stroke-dasharray="7 4"/>
    <g fill="#e1eeee" font-size="10" font-family="system-ui"><text x="35" y="${+y(0) + 3}" text-anchor="end">0</text><text x="35" y="128" text-anchor="end">${bottom}</text><text x="41" y="145">A · 0 km</text><text x="329" y="145" text-anchor="end">B · ${km(axis.length)}</text></g>`;
}

export function studyRoute(hash) {
  const [route, chapter, axis] = hash.slice(1).split("/");
  if (route && route !== "traversee") return null;
  return {
    step: Math.max(
      0,
      chapters.findIndex((c) => c.key === chapter),
    ),
    axis: axis === "ouest" ? 1 : 0,
  };
}

export function crossing(profiles, archive, scene, frame, release) {
  let step = -1,
    selected = 0,
    notch = 0;
  const buttons = [...$("studySteps").children];
  const axes = [...$("studyAxes").querySelectorAll("button")];
  const panels = [...$("study").querySelectorAll("[data-panel]")];
  const refocus = () => frame(profiles, selected, step);
  function bridge() {
    $("loadNotch").value = notch;
    $("notchValue").textContent = notch + " / 4";
    const state = ruptured(notch)
      ? "Limite franchie : tronçon détaché."
      : notch === 0
        ? "Référence : tablier continu."
        : "Sous la limite fictive : tablier continu.";
    $("testState").textContent = state;
    $("loadNotch").setAttribute(
      "aria-valuetext",
      `Cran ${notch} sur 4. ${state}`,
    );
    $("testReset").disabled = notch === 0;
  }
  function show(next, axis = selected, focus = true) {
    step = next;
    selected = axis;
    notch = 0;
    const c = chapters[step],
      route = profiles[axis];
    document.body.classList.add("studying");
    for (const id of ["study", "studyPlate", "studyFrame", "studyExit"])
      $(id).hidden = false;
    $("studyKicker").textContent = c.kicker;
    $("studyTitle").textContent = c.title;
    $("studyLead").textContent = c.lead;
    $("studyNext").textContent = c.next;
    $("studyPrev").disabled = !step;
    $("plateIndex").textContent =
      `Planche 0${step + 1} / 04   ·   ${route.name}`;
    $("plateTitle").textContent = c.plate;
    $("plateDetail").textContent =
      (step === 2 && scene.projected ? "Coupe superposée · " : "") + c.detail;
    buttons.forEach((b, i) =>
      i === step
        ? b.setAttribute("aria-current", "step")
        : b.removeAttribute("aria-current"),
    );
    axes.forEach((b, i) => b.setAttribute("aria-pressed", i === selected));
    panels.forEach((p) => (p.hidden = Number(p.dataset.panel) !== step));
    $("studyAxes").hidden = $("studyValues").hidden = step === 3;
    $("axisLength").textContent = km(route.length);
    $("axisDepth").textContent = "−" + metres(-route.low.z);
    if (step === 1) {
      bridge();
      const { x, y } = route.rows[Math.floor(route.rows.length / 2)];
      const cell = nearest(archive, x, y);
      const [wave, , current] = values(cell, 9);
      const unit = (v, suffix) =>
        Number.isFinite(v)
          ? v.toLocaleString("fr-FR") + " " + suffix
          : "non renseigné";
      const date = new Date(cell.hourly.time[9] + "Z").toLocaleString("fr-FR", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "UTC",
      });
      $("studySea").textContent =
        `Archive du ${date} UTC, maille la plus proche du milieu de l’axe : vagues ${unit(wave, "m")}, courant ${unit(current, "km/h")}.`;
    }
    if (step === 2) $("studyPlot").innerHTML = sectionPlot(route);
    if (step === 3) {
      $("axisComparison").innerHTML = profiles
        .map(
          (p) =>
            `<div class="comparison-row"><b>${p.name}</b><span>${km(p.length)}</span><span>Fond : −${metres(-p.low.z)}</span></div>`,
        )
        .join("");
    }
    refocus();
    scene.show(profiles, selected, step, notch);
    history.replaceState(
      null,
      "",
      `#traversee/${c.key}/${axis ? "ouest" : "tarifa"}`,
    );
    if (focus) {
      $("study").querySelector(".study-scroll").scrollTop = 0;
      $("studyTitle").focus({ preventScroll: true });
    }
  }
  function close() {
    if (step < 0) return;
    step = -1;
    document.body.classList.remove("studying");
    for (const id of ["study", "studyPlate", "studyFrame", "studyExit"])
      $(id).hidden = true;
    scene.clear();
    release();
    if (location.hash.startsWith("#traversee"))
      history.replaceState(null, "", "#carte");
    $("studyOpen").focus({ preventScroll: true });
  }
  function setNotch(value) {
    const changed = ruptured(value) !== ruptured(notch);
    notch = value;
    bridge();
    if (changed) scene.show(profiles, selected, step, notch);
  }
  $("loadNotch").oninput = (e) => setNotch(Number(e.target.value));
  $("testLimit").onclick = () => setNotch(limit);
  $("testReset").onclick = () => setNotch(0);
  $("studyOpen").onclick = () => show(0);
  $("studyExit").onclick = close;
  $("studyNext").onclick = () =>
    step === chapters.length - 1 ? close() : show(step + 1);
  $("studyPrev").onclick = () => show(step - 1);
  buttons.forEach((b, i) => (b.onclick = () => show(i)));
  axes.forEach(
    (b, i) =>
      (b.onclick = () => {
        if (selected !== i) show(step, i, false);
      }),
  );
  $("studyFrame").onclick = refocus;
  document.addEventListener("keydown", (e) => {
    if (step >= 0 && e.key === "Escape") close();
  });
  return {
    show,
    close,
    refocus,
    paint: scene.paint,
    get active() {
      return step >= 0;
    },
  };
}
