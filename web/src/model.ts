import Papa from "papaparse";
export type Kind = "income" | "expense" | "budget" | "goal";
export type Entry = {
  id: string;
  kind: Kind;
  label: string;
  date: string;
  cents: number;
  category: string;
  monthly: boolean;
  saved: number;
};
export const cats = [
  "Housing",
  "Food",
  "Transport",
  "Shopping",
  "Leisure",
  "Health",
  "Bills",
  "Other",
];
export const pad = (n: number) => String(n).padStart(2, "0");
export const today = () => {
  const d = new Date();
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
};
export const month = (v: string, n = 0) => {
  const d = new Date(+v.slice(0, 4), +v.slice(5, 7) - 1 + n, 1);
  return d.getFullYear() + "-" + pad(d.getMonth() + 1);
};
export const days = (m: string) =>
  new Date(+m.slice(0, 4), +m.slice(5), 0).getDate();
export function cents(input: string) {
  const v = input.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(v))
    throw Error("Use a positive amount with at most two decimal places.");
  const [whole, part = ""] = v.split(".");
  const n = Number(whole) * 100 + Number(part.padEnd(2, "0"));
  if (n > 99999999999) throw Error("Amount exceeds the supported limit.");
  return n;
}
export const sum = (rows: Entry[]) => rows.reduce((a, b) => a + b.cents, 0);
export const occur = (e: Entry, m: string) =>
  m + "-" + pad(Math.min(days(m), +e.date.slice(-2)));
export const inMonth = (rows: Entry[], m: string) =>
  rows
    .filter(
      (e) =>
        ["income", "expense"].includes(e.kind) &&
        (e.date.startsWith(m) || (e.monthly && e.date.slice(0, 7) < m)),
    )
    .sort(
      (a, b) =>
        occur(b, m).localeCompare(occur(a, m)) ||
        a.label.localeCompare(b.label),
    );
export function stats(rows: Entry[], m: string) {
  const records = inMonth(rows, m),
    costs = records.filter((x) => x.kind === "expense");
  const income = sum(records.filter((x) => x.kind === "income")),
    expense = sum(costs);
  return { records, costs, income, expense, net: income - expense };
}
export function entry(
  kind: Kind,
  date: string,
  label = "",
  category = "Food",
  amount = 0,
  monthly = false,
  saved = 0,
): Entry {
  return {
    id: crypto.randomUUID(),
    kind,
    date,
    label,
    category,
    cents: amount,
    monthly,
    saved,
  };
}
export function sample(m: string) {
  const rows = [
    entry("income", month(m, -6) + "-01", "Payroll", "Salary", 428000, true),
    entry(
      "expense",
      month(m, -6) + "-01",
      "Apartment rent",
      "Housing",
      119000,
      true,
    ),
    entry(
      "expense",
      month(m, -6) + "-03",
      "Transit pass",
      "Transport",
      10200,
      true,
    ),
  ];
  for (let i = 0; i < 6; i++) {
    const date = (d: number) => month(m, -i) + "-" + pad(d);
    rows.push(
      entry(
        "income",
        date(10),
        "Design project",
        "Freelance",
        i ? 48500 : 62000,
      ),
    );
    const bills: [number, string, string, number][] = [
      [2, "Corner café", "Food", 685],
      [4, "Farmers market", "Food", 8235],
      [6, "Internet", "Bills", 6900],
      [7, "Bookshop", "Shopping", 4880],
      [9, "Climbing gym", "Leisure", 8600],
      [11, "Groceries", "Food", 12684],
      [12, "Pharmacy", "Health", 2314],
      [14, "Running shoes", "Shopping", 14500],
      [15, "Noodle house", "Food", 2640],
      [16, "Cinema", "Leisure", 3250],
      [17, "Coffee & Co.", "Food", 725],
      [19, "City taxi", "Transport", 2240],
      [22, "Electricity", "Bills", 8430],
      [26, "Market", "Food", 12450],
      [28, "Concert tickets", "Leisure", 8900],
    ];
    for (const [d, l, c, n] of bills)
      if (i || date(d) <= today())
        rows.push(
          entry(
            "expense",
            date(d),
            l,
            c,
            Math.round(n * [1, 1.13, 0.88, 1.32, 0.94, 1.05][i]),
          ),
        );
  }
  for (const [i, n] of [1350, 450, 180, 250, 160].entries())
    rows.push(entry("budget", m + "-01", cats[i], cats[i], n * 100, true));
  rows.push(
    entry(
      "goal",
      month(m, 6) + "-01",
      "Emergency fund",
      "Savings",
      600000,
      false,
      387500,
    ),
    entry(
      "goal",
      month(m, 4) + "-01",
      "Summer trip",
      "Savings",
      180000,
      false,
      68000,
    ),
  );
  return rows;
}
export const template =
  "Date,Description,Amount,Category\n2026-12-04,Groceries,-42.50,Food\n2026-12-05,Pay,1250.00,Salary";
export function parseCsv(text: string, existing: Entry[]) {
  const csv = Papa.parse<string[]>(text.trim(), { skipEmptyLines: "greedy" });
  if (csv.errors.length)
    throw Error("Invalid CSV. Check delimiters and quotes.");
  const heads = csv.data.shift()?.map((v) => v.trim().toLowerCase()) || [];
  const [d, l, a, c] = ["date", "description", "amount", "category"].map((k) =>
    heads.indexOf(k),
  );
  if (Math.min(d, l, a) < 0 || !csv.data.length)
    throw Error(
      "Include Date, Description and Amount headers and at least one row.",
    );
  const key = (x: Entry) =>
    JSON.stringify([x.date, x.label.toLowerCase(), x.kind, x.cents]);
  const seen = new Set(existing.map(key));
  let skipped = 0;
  const items: Entry[] = [];
  csv.data.forEach((r, i) => {
    try {
      const date = r[d].trim(),
        label = r[l].trim(),
        raw = r[a].trim(),
        expense = raw.startsWith("-");
      const value = cents(raw.replace(/^[-+]/, ""));
      if (
        !value ||
        !label ||
        label.length > 90 ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        date < "1900-01-01" ||
        date > "2200-12-31" ||
        new Date(date).toISOString().slice(0, 10) !== date
      )
        throw Error();
      const cat = r[c]?.trim() || "Other";
      const x = entry(
        expense ? "expense" : "income",
        date,
        label,
        expense
          ? cats.find((v) => v.toLowerCase() === cat.toLowerCase()) || "Other"
          : cat.slice(0, 40),
        value,
      );
      if (seen.has(key(x))) skipped++;
      else {
        items.push(x);
        seen.add(key(x));
      }
    } catch {
      throw Error(
        "Invalid CSV row " +
          (i + 2) +
          ". Check the date, description and signed amount.",
      );
    }
  });
  return { items, skipped };
}
