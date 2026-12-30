// The 1931 challenge is independent of Leaflet and the modern DFO requests.
import {columns, units, comparison, roundsFor, routeFor} from "./cannery-model.mjs";

const byId = id => document.getElementById("cannery" + (id ? "-" + id : ""));
const panel = byId();
const records = JSON.parse(panel.dataset.records);
const countyNames = Object.keys(records);
const selectors = [byId("a"), byId("b")];
const picks = [...byId("picks").querySelectorAll("button")];
const stages = [...byId("stage").querySelectorAll("button")];
const lines = panel.querySelectorAll(".dock-line");
const series = ["Landed", "Marketed fresh", "Canned"];
const rounds = roundsFor(records);
const question = byId("title").textContent;
const dollars = byId("value");
const details = panel.querySelector("details");
const format = n => n == null ? "—" : (dollars.checked ? "$" : "") + n.toLocaleString("en-CA");
let round, stage, playing;

// Pixel centres for the quantity rows on the retained 987 × 1560 facsimile.
// The column lines lean slightly left as they descend the printed page.
const scanY = {4:470, 10:619, 12:700, 16:821, 18:902, 22:1008, 26:1128, 30:1251, 32:1318, 34:1385};
function scan(name, figure) {
  const row = records[name].row;
  const y = scanY[row];
  const x = 568 - Math.round((y - 470) / 225);
  const offset = Number(dollars.checked);
  const proof = document.createElement("figure");
  // Crop in the browser so each highlight always shows the same source as the archive.
  proof.innerHTML = `<figcaption></figcaption>
    <div><span>Landed</span><span>Fresh</span><span>Canned</span></div>
    <svg viewBox="${x - 2} ${y - 11} 217 36" aria-hidden="true">
      <image width="987" height="1560" href="./data/fisheries-1931-p84.webp"/>
      <rect x="${x + stage * 71}" y="${y - 7 + offset * 13.5}" width="70" height="14"
        fill="#ffc13c" fill-opacity=".22" stroke="#ae3814" stroke-width="1.4"/>
    </svg>`;
  const value = figure == null ? "dash" : format(figure) + (offset ? "" : " " + units[stage]);
  proof.querySelector("figcaption").textContent = `${name} · row ${row + offset} · ${value}`;
  return proof;
}

function draw() {
  const counties = selectors.map(input => input.value);
  const {figures:numbers, widths, winner, difference} = comparison(records, counties, stage, dollars.checked);
  byId("unit").textContent = series[stage] + " · " + (dollars.checked ? "1931 dollars" : units[stage]);
  lines.forEach((line, i) => {
    line.querySelector("span").textContent = counties[i];
    line.querySelector("strong").textContent = format(numbers[i]);
    line.querySelector("i").style.width = widths[i] + "%";
    line.classList.toggle("is-dash", numbers[i] === null);
    for (const option of selectors[i].options) option.disabled = option.value === counties[1-i];
  });
  stages.forEach((button, i) => button.setAttribute("aria-pressed", String(i === stage)));
  if (playing) {
    byId("note").textContent = "These are barrels of clams and quahogs brought ashore. Guess who led in canned cases.";
    return;
  }
  const missing = numbers.includes(null);
  if (panel.dataset.comparing === "true") {
    if (missing) {
      byId("result").textContent = numbers.every(n => n == null) ? "Both entries are dashes."
        : "No figure for " + counties[numbers.indexOf(null)] + ".";
    } else {
      const unit = dollars.checked ? "" : " " + units[stage];
      byId("result").textContent = winner === 2 ? "Both counties reported the same figure."
        : counties[winner] + " led by " + format(difference) + unit + ".";
    }
  }
  const note = dollars.checked
    ? "Values are in 1931 dollars."
    : "Compare counties within each column. Barrels landed or used fresh and cases canned are different units.";
  byId("note").textContent = (missing ? "A dash means no figure was printed. " : "") + note;
  if (details.open) byId("scans").replaceChildren(...counties.map((name, i) => scan(name, numbers[i])));
}

function reveal(guess) {
  playing = false;
  stage = 2;
  const [a,b] = rounds[round];
  const {figures:amounts, winner} = comparison(records, [a,b], stage, false);
  const verdict = guess === undefined ? "" : guess === winner ? "Correct! " : "Missed it! ";
  const answer = winner === 2
    ? `Both counties reported ${format(amounts[0])} cases.`
    : `${rounds[round][winner]} reported ${format(amounts[winner])} cases to ${rounds[round][1-winner]}’s ${format(amounts[1-winner])}.`;
  byId("title").textContent = "From the dock to the cannery";
  byId("result").textContent = verdict + answer;
  byId("picks").hidden = true;
  byId("controls").hidden = false;
  byId("evidence").hidden = false;
  draw();
  if (guess !== undefined) {
    history.replaceState(null, "", "#cannery=1931&view=answer" + (round ? "&round=" + (round+1) : ""));
    byId("result").focus({preventScroll:true});
  }
}

function start(index, answer = false) {
  panel.hidden = false;
  panel.dataset.comparing = "false";
  round = index;
  playing = true;
  stage = 0;
  dollars.checked = false;
  details.open = false;
  rounds[round].forEach((name, i) => {
    selectors[i].value = name;
    picks[i].textContent = name;
  });
  byId("title").textContent = question;
  byId("result").textContent = "";
  byId("picks").hidden = false;
  byId("controls").hidden = true;
  byId("evidence").hidden = true;
  if (answer) reveal();
  else draw();
}

function showRoute(event) {
  const state = routeFor(location.hash, rounds, records);
  if (!state) {
    if (!panel.hidden) {
      panel.hidden = true;
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }
    return;
  }
  start(state.round, state.answer);
  if (state.compare) {
    stage = state.compare.column;
    dollars.checked = state.compare.dollars;
    selectors.forEach((input, i) => { input.value = state.compare.names[i]; });
    panel.dataset.comparing = "true";
    draw();
  }
  window.scrollTo(0, 0);
  if (event) byId("title").focus({preventScroll:true});
}

function explore() {
  panel.dataset.comparing = "true";
  const [a,b] = selectors.map(input => input.value);
  const params = new URLSearchParams({cannery:"1931", view:"answer", a, b, column:columns[stage]});
  if (dollars.checked) params.set("unit", "value");
  if (round) params.set("round", round + 1);
  history.replaceState(null, "", "#" + params);
  draw();
}
for (const input of selectors) {
  for (const name of countyNames) input.add(new Option(name, name));
  input.addEventListener("change", explore);
}
picks.forEach((button, i) => button.addEventListener("click", () => reveal(i)));
stages.forEach((button, i) => button.addEventListener("click", () => {
  stage = i;
  explore();
}));
dollars.addEventListener("change", explore);
details.addEventListener("toggle", () => { if (details.open) draw(); });
byId("next").addEventListener("click", () => {
  location.hash = "cannery=1931&view=play&round=" + ((round + 1) % rounds.length + 1);
});
window.addEventListener("hashchange", showRoute);
showRoute();
