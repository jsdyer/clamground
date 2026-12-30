export const columns = ["landed", "fresh", "canned"];
export const units = ["barrels", "barrels", "cases"];

// Only use pairs where a reader can verify both the clue and the answer.
export function roundsFor(records) {
  const names = Object.keys(records).filter(name =>
    Number.isFinite(records[name].count[0]) && Number.isFinite(records[name].count[2])
  ).sort();
  const rounds = [];
  for (let i = 0; i < names.length; i++) {
    for (let j = i+1; j < names.length; j++) {
      rounds.push([names[i], names[j]]);
    }
  }
  return rounds;
}

export function comparison(records, names, column, dollars) {
  const figures = names.map(name => records[name][dollars ? "value" : "count"][column]);
  const [a,b] = figures;
  const max = Math.max(0, ...figures.filter(Number.isFinite));
  const widths = figures.map(n => max && n != null ? n / max * 100 : 0);
  // The third guess is a tie. Two missing observations never count as a tie.
  const winner = figures.includes(null) ? null : a === b ? 2 : Number(b > a);
  return {figures, widths, winner, difference:winner == null ? null : Math.abs(a - b)};
}

export function routeFor(hash, rounds, records) {
  const params = new URLSearchParams(hash.slice(1));
  if (params.get("cannery") !== "1931") return null;
  const requested = Number(params.get("round")) - 1;
  const round = rounds[requested] ? requested : 0;
  const answer = params.get("view") === "answer";
  const state = {round, answer};
  const names = [params.get("a"), params.get("b")];
  const column = columns.indexOf(params.get("column"));
  if (answer && names[0] !== names[1] && names.every(name => Object.hasOwn(records, name)) && column >= 0) {
    state.compare = {names, column, dollars:params.get("unit") === "value"};
  }
  return state;
}
