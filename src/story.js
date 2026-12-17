export const chapters = [
  [
    "Port de Gibraltar",
    "Dans quel sens coule la mer ?",
    "Depuis les quais, on voit les bateaux entrer et sortir. Pour savoir si l’eau fait le même voyage dans les deux sens, quittons le port.",
    "Gagner le détroit",
  ],
  [
    "En surface",
    "Cap sur la Méditerranée",
    "Suis les traits sur l’eau. En moyenne, l’eau de l’Atlantique entre ici vers l’est. La marée peut changer ce que tu vois à cette heure. Déplace le curseur pour comparer.",
    "Retirer la surface",
  ],
  [
    "Le chenal",
    "Et sous les vagues ?",
    "Imagine qu’on vide le détroit. Entre les deux côtes, le bleu foncé dessine un chenal. Il est assez profond pour qu’une autre masse d’eau passe sous la première. Dans quel sens voyage-t-elle ?",
    "Plonger dans le chenal",
  ],
  [
    "En immersion",
    "Le voyage inverse",
    "En Méditerranée, l’évaporation concentre le sel. L’eau plus salée et plus dense repart vers l’Atlantique sous le courant de surface. Ici, tu vois le relief. Le modèle de surface ne mesure pas ce retour profond.",
    "Remonter à la surface",
  ],
  [
    "Retour au détroit",
    "Un détroit, deux sens",
    "Depuis le quai, le trajet profond restait invisible. Maintenant, imagine les deux trajets superposés. Pour explorer le passage à ton tour, trace une coupe entre l’Espagne et le Maroc.",
    "Ouvrir la coupe",
  ],
];
export function reading(v, date, archive) {
  return [
    archive ? "Archive" : "Prévision",
    date,
    Number.isFinite(v)
      ? v.toLocaleString("fr-FR") + " km/h"
      : "Vitesse indisponible",
  ].join(" · ");
}
export function guide(show, close) {
  const el = (id) => document.getElementById(id),
    card = el("story");
  let step = -1;
  function end() {
    if (step < 0) return;
    step = -1;
    document.body.classList.remove("guided");
    card.hidden = true;
    el("tour").setAttribute("aria-expanded", "false");
    close();
    if (location.hash === "#recit")
      history.replaceState(null, "", location.pathname + location.search);
    el("tour").focus();
  }
  function go(i) {
    if (i === chapters.length) {
      end();
      el("cut").click();
      return;
    }
    const [where, title, body, next] = chapters[i];
    step = i;
    card.hidden = false;
    document.body.classList.add("guided");
    el("tour").setAttribute("aria-expanded", "true");
    el("chapter").textContent =
      i + 1 + " / " + chapters.length + "   ·   " + where;
    el("headline").textContent = title;
    el("copy").textContent = body;
    el("forward").textContent = next + "  →";
    el("previous").disabled = i === 0;
    el("exchange").hidden = i !== 4;
    el("evidence").hidden = i === 4;
    el("progress").style.width = (100 * (i + 1)) / chapters.length + "%";
    show(i);
    card.scrollTop = 0;
    el("headline").focus({ preventScroll: true });
  }
  el("tour").onclick = () => (step < 0 ? go(0) : end());
  el("leave").onclick = end;
  el("previous").onclick = () => go(Math.max(0, step - 1));
  el("forward").onclick = () => go(step + 1);
  document.addEventListener("keydown", (e) => {
    if (
      step < 0 ||
      document.querySelector("dialog[open]") ||
      e.target.matches("input") ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey
    )
      return;
    if (e.key === "Escape") end();
    if (e.key === "ArrowRight") go(step + 1);
    if (e.key === "ArrowLeft" && step > 0) go(step - 1);
  });
  document.addEventListener(
    "click",
    (e) => {
      if (
        e.target.closest(
          "#brand,#cut,#dive,#reset,#searchBox,#views,#studyOpen",
        )
      )
        end();
    },
    true,
  );
  return () => go(0);
}
