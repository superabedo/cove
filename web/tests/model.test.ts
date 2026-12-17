import { test } from "node:test";
import assert from "node:assert/strict";
import { entry, cents, month, occur, stats, parseCsv } from "../src/model";
test("decimal conversion works without float rounding", () => {
  assert.equal(cents("19.90") + cents("0.1"), 2000);
  for (const bad of ["-2", "1.006", "1e3", "NaN", ""])
    assert.throws(() => cents(bad));
});
test("December advances to January", () =>
  assert.equal(month("2026-12", 1), "2027-01"));
test("recurring items clamp to month end and resume on day 31", () => {
  const bill = entry("expense", "2024-01-31", "Phone", "Bills", 8750, true);
  assert.equal(occur(bill, "2024-02"), "2024-02-29");
  assert.equal(occur(bill, "2025-02"), "2025-02-28");
  assert.equal(occur(bill, "2025-03"), "2025-03-31");
  assert.equal(stats([bill], "2023-12").expense, 0);
  assert.equal(stats([bill], "2024-01").expense, 8750);
});
test("goals and budgets do not change net flow", () => {
  const make = (k: Parameters<typeof entry>[0], n: number) =>
    entry(k, "2027-03-01", "A", "Other", n);
  assert.equal(
    stats(
      [
        make("goal", 800),
        make("budget", 100),
        make("income", 500),
        make("expense", 225),
      ],
      "2027-03",
    ).net,
    275,
  );
});
test("CSV handles quotes, signs, categories, repeated imports", () => {
  const csv =
    'Date,Description,Amount,Category\n2026-01-01,"Food, market",-20.40,food\n2026-01-02,Pay,50,Salary';
  const { items } = parseCsv(csv, []);
  assert.equal(items[0].category, "Food");
  assert.equal(stats(items, "2026-01").net, 2960);
  assert.equal(parseCsv(csv, items).skipped, 2);
});
test("CSV rejects impossible dates and partial imports", () => {
  assert.throws(() =>
    parseCsv(
      "Date,Description,Amount\n2026-01-01,Tea,-1\n2026-02-29,Coffee,-5",
      [],
    ),
  );
});
