import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {roundsFor, comparison, routeFor} from "../web/cannery-model.mjs";

const data = file => JSON.parse(readFileSync(new URL("../web/data/" + file, import.meta.url)));
const amounts = data("districts-1931.json").counties;
const values = data("values-1931.json").counties;
const records = Object.fromEntries(Object.entries(amounts).map(([name, rows]) => [
  name.replace(/ County$/, ""), {count:rows.at(-1).slice(2), value:values[name].slice(1)}
]));
const rounds = roundsFor(records);

test("the first pair swaps leaders between the dock and cannery", () => {
  assert.equal(rounds.length, 3);
  assert.deepEqual(rounds[0], ["Digby", "Halifax"]);
  const landed = comparison(records, rounds[0], 0, false);
  const canned = comparison(records, rounds[0], 2, false);
  assert.equal(landed.winner, 0);
  assert.equal(landed.difference, 7533);
  assert.equal(canned.winner, 1);
  assert.deepEqual(canned.figures, [554, 2090]);
  assert.deepEqual(canned.widths, [554 / 2090 * 100, 100]);
  assert.deepEqual(comparison(records, rounds[0], 1, false).figures, [10819, 1750]);
  assert.deepEqual(comparison(records, rounds[0], 2, true).figures, [2911, 9614]);
});

test("missing entries never turn into zeroes or win a tie", () => {
  const missing = comparison(records, ["Kings", "Hants"], 1, false);
  assert.equal(missing.winner, null);
  assert.deepEqual(missing.widths, [0,0]);
  assert.equal(comparison(records, ["Kings", "Digby"], 0, true).winner, null);
  const extra = {...records, Sample:{count:[0,0,554]}};
  assert.equal(roundsFor(extra).length, 6);
  assert.equal(comparison(extra, ["Sample", "Digby"], 2, false).winner, 2);
});

test("only valid 1931 columns and known, distinct counties restore a comparison", () => {
  const route = hash => routeFor(hash, rounds, records);
  assert.equal(route("#archive"), null);
  assert.deepEqual(route("#cannery=1931&view=play"), {round:0,answer:false});
  assert.deepEqual(route("#cannery=1931&view=answer&round=999&a=constructor&b=Digby&column=landed"),
    {round:0,answer:true});
  assert.deepEqual(route("#cannery=1931&view=answer&a=Hants&b=Hants&column=landed"),
    {round:0,answer:true});
  assert.deepEqual(route("#cannery=1931&view=answer&round=2&a=Annapolis&b=Digby&column=fresh&unit=value"),
    {round:1,answer:true,compare:{names:["Annapolis","Digby"],column:1,dollars:true}});
});
