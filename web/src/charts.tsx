import { useState } from "react";
import { cats, stats, sum, month, type Entry } from "./model";
export const money = (n: number) =>
  new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    currencyDisplay: "narrowSymbol",
  }).format(n / 100);
export const pretty = (m: string, short = false) =>
  new Date(m + "-01T12:00").toLocaleString(
    "en-CA",
    short ? { month: "short" } : { month: "long", year: "numeric" },
  );
export const colors = [
  "#ed7049",
  "#289e89",
  "#ecb443",
  "#7e82d9",
  "#5aa5cc",
  "#c575ab",
  "#87a564",
  "#9f9c97",
];
export const color = (cat: string) => colors[cats.indexOf(cat)] || "#289e89";
export function Trend({ rows, m }: { rows: Entry[]; m: string }) {
  const [hover, h] = useState(5);
  const points = Array.from({ length: 6 }, (_, i) => {
    const date = month(m, i - 5);
    return { date, ...stats(rows, date) };
  });
  const step = Math.max(
    10000,
    Math.ceil(
      Math.max(...points.flatMap((p) => [p.income, p.expense])) / 40000,
    ) * 10000,
  );
  const y = (n: number) => 160 - (n * 38) / step;
  const active = points[hover];
  return (
    <section className="card trend">
      <div className="between">
        <h2>Cash flow</h2>
        <small>Last 6 months</small>
      </div>
      <div className="legend">
        <span>
          <i />
          Income
        </span>
        <span>
          <i />
          Expenses
        </span>
      </div>
      <div className="plot">
        <svg
          viewBox="0 0 540 190"
          role="img"
          aria-label="Monthly income and expenses"
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i}>
              <text x="0" y={y(i * step) + 4}>
                {"$" +
                  new Intl.NumberFormat("en", { notation: "compact" }).format(
                    (step * i) / 100,
                  )}
              </text>
              <path
                d={"M48 " + y(i * step) + "H540"}
                stroke="var(--line)"
                strokeDasharray="4 4"
              />
            </g>
          ))}
          {points.map((p, i) => (
            <g
              key={p.date}
              transform={"translate(" + (88 + i * 82) + ",0)"}
              onMouseEnter={() => h(i)}
              onFocus={() => h(i)}
              tabIndex={0}
              aria-label={
                pretty(p.date) +
                " income " +
                money(p.income) +
                " expenses " +
                money(p.expense)
              }
            >
              <rect x="-40" y="0" height="185" width="80" fill="transparent" />
              {[p.income, p.expense].map((n, j) => (
                <rect
                  key={j}
                  x={j ? 2 : -23}
                  y={y(n)}
                  width="21"
                  height={160 - y(n)}
                  rx="5"
                  fill={j ? "#ed7049" : "#289e89"}
                  opacity={hover === i ? 1 : 0.79}
                />
              ))}
              <text x="0" y="182" textAnchor="middle">
                {pretty(p.date, true)}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <small className="caption">
        {pretty(active.date, true)} · {money(active.income)} in &nbsp; / &nbsp;{" "}
        {money(active.expense)} out
      </small>
    </section>
  );
}
export function Breakdown({ costs }: { costs: Entry[] }) {
  const [focus, F] = useState("");
  const total = sum(costs);
  const groups = cats
    .map((c) => ({ c, n: sum(costs.filter((x) => x.category === c)) }))
    .filter((x) => x.n)
    .sort((a, b) => b.n - a.n);
  let start = 0;
  const slices = groups.map(({ c, n }) => {
    const a = start;
    start += (100 * n) / total;
    return (
      <circle
        key={c}
        cx="60"
        cy="60"
        r="49"
        fill="none"
        stroke={color(c)}
        strokeWidth={focus === c ? 16 : 13}
        pathLength="100"
        strokeDasharray={Math.max(0.05, start - a - 0.6) + " 100"}
        strokeDashoffset={-a}
        transform="rotate(-90 60 60)"
        onMouseEnter={() => F(c)}
      />
    );
  });
  const part = groups.find((x) => x.c === focus);
  return (
    <section className="card">
      <div className="between">
        <h2>Spending</h2>
        <small>By category</small>
      </div>
      {total ? (
        <div className="breakdown" onMouseLeave={() => F("")}>
          <div className="ring">
            <svg viewBox="0 0 120 120">{slices}</svg>
            <div>
              <small>{part?.c || "Total spent"}</small>
              <b>{money(part?.n ?? total)}</b>
            </div>
          </div>
          <div className="parts">
            {groups.map(({ c, n }) => (
              <div
                tabIndex={0}
                onFocus={() => F(c)}
                onBlur={() => F("")}
                onMouseEnter={() => F(c)}
                key={c}
              >
                <i style={{ background: color(c) }} />
                {c}
                <strong>{Math.round((n * 100) / total)}%</strong>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="empty">Add an expense to see your breakdown.</p>
      )}
    </section>
  );
}
