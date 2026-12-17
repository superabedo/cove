import { storage } from "./storage";
import { useState, useEffect, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Sun,
  Moon,
  Upload,
  LogOut,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Repeat2,
  House,
  ShoppingBasket,
  Car,
  ShoppingBag,
  Music,
  Heart,
  Plug,
  Tag,
  X,
  RotateCcw,
  ArrowRight,
  Target,
  Check,
  Download,
} from "lucide-react";
import {
  today,
  month,
  sample,
  stats,
  sum,
  entry,
  cats,
  cents,
  parseCsv,
  template,
  occur,
  type Entry,
  type Kind,
} from "./model";
import { Trend, Breakdown, color, money, pretty } from "./charts";
import * as api from "./api";
import "./style.css";
const pages = ["Overview", "Transactions", "Budgets", "Goals"];
const now = today(),
  current = month(now);
const error = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong.";
const brand = (
  <div className="brand">
    <svg viewBox="0 0 36 36" width="34" aria-hidden="true">
      <circle cx="18" cy="18" r="18" fill="#ed7049" />
      <path d="M6 20Q17 18 20 6Q23 18 30 20Q16 33 6 20" fill="#fff5df" />
      <path
        d="M7 24Q18 20 27 24"
        fill="none"
        stroke="#ed7049"
        strokeWidth="2"
      />
    </svg>
    Cove
  </div>
);
function App() {
  const [dark, D] = useState(storage.getItem("theme") === "dark"),
    [email, E] = useState(""),
    [demo, M] = useState(api.offline),
    [book, B] = useState<api.Book | null>(null),
    [busy, U] = useState(true),
    [msg, A] = useState(""),
    [signup, S] = useState(false);
  function theme() {
    storage.setItem("theme", dark ? "light" : "dark");
    D(!dark);
  }
  async function run(task: () => Promise<void>) {
    A("");
    U(true);
    try {
      await task();
    } catch (e) {
      A(error(e));
    } finally {
      U(false);
    }
  }
  useEffect(() => {
    void run(async () => {
      if (api.offline) B(await api.load(true));
      else {
        const e = await api.session();
        if (e) {
          E(e);
          B(await api.load(false));
        }
      }
    });
  }, []);
  async function login(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const fd = new FormData(ev.currentTarget);
    await run(async () => {
      E(
        await api.auth(
          String(fd.get("email")),
          String(fd.get("password")),
          signup,
        ),
      );
      M(false);
      B(await api.load(false));
    });
  }
  function exit() {
    void run(async () => {
      if (!demo) await api.logout();
      B(null);
      M(false);
      E("");
      S(false);
    });
  }
  return (
    <div className={dark ? "app dark" : "app"}>
      {!book ? (
        <main className="gate">
          <section className="card">
            {brand}
            <h1>{signup ? "Create your account" : "Welcome back"}</h1>
            <p>Track your money, month by month.</p>
            <form onSubmit={login}>
              <label>
                Email
                <input
                  required
                  type="email"
                  name="email"
                  autoComplete="email"
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  name="password"
                  autoComplete={signup ? "new-password" : "current-password"}
                  minLength={12}
                  required
                />
              </label>
              {signup && (
                <small>At least 12 characters, up to 72 UTF-8 bytes.</small>
              )}
              {msg && <p role="alert">{msg}</p>}
              <button disabled={busy} className="primary">
                {busy ? "Connecting…" : signup ? "Create account" : "Sign in"}
              </button>
            </form>
            <button
              className="bare"
              onClick={() => {
                S(!signup);
                A("");
              }}
            >
              {signup ? "Already registered? Sign in" : "Create a free account"}
            </button>
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  M(true);
                  B(await api.load(true));
                })
              }
            >
              Explore demo <ArrowRight />
            </button>
          </section>
        </main>
      ) : (
        <Dashboard
          {...{ demo, email, book, theme, dark, exit }}
          save={async (items) => {
            const revision = await api.save(demo, {
              items,
              revision: book.revision,
            });
            B({ items, revision });
          }}
        />
      )}
    </div>
  );
}
function Dashboard({
  book,
  demo,
  email,
  dark,
  theme,
  exit,
  save,
}: {
  book: api.Book;
  demo: boolean;
  email: string;
  dark: boolean;
  theme: () => void;
  exit: () => void;
  save: (items: Entry[]) => Promise<void>;
}) {
  const rows = book.items;
  const [page, P] = useState(0),
    [m, M] = useState(current),
    [query, Q] = useState(""),
    [filter, F] = useState("All"),
    [edit, V] = useState<Entry | null>(null),
    [csv, C] = useState<string | null>(null),
    [msg, A] = useState(""),
    [busy, U] = useState(false);
  const { records, income, expense, net, costs } = stats(rows, m);
  const previous = stats(rows, month(m, -1));
  const diff = expense - previous.expense;
  const insight = previous.expense
    ? money(Math.abs(diff)) +
      (diff > 0 ? " more" : " less") +
      " than " +
      pretty(month(m, -1), true)
    : costs.length + " expense entries";
  const budgets = rows.filter((x) => x.kind === "budget"),
    goals = rows.filter((x) => x.kind === "goal");
  const matches = records.filter(
    (x) =>
      (filter === "All" ||
        x.kind === filter ||
        (filter === "Recurring" && x.monthly)) &&
      (x.label + " " + x.category).toLowerCase().includes(query.toLowerCase()),
  );
  const existing = edit && rows.some((x) => x.id === edit.id);
  const isPlan = edit && (edit.kind === "budget" || edit.kind === "goal");
  const todayOrStart = m === current ? now : m + "-01";
  function open(kind: Kind) {
    const category =
      kind === "goal"
        ? "Savings"
        : kind === "budget"
          ? cats.find((c) => !budgets.some((b) => b.category === c)) || "Food"
          : "Food";
    V(
      entry(
        kind,
        kind === "goal" ? month(current, 6) + "-01" : todayOrStart,
        "",
        category,
        0,
        kind === "budget",
      ),
    );
    A("");
  }
  function close() {
    if (!busy) {
      V(null);
      C(null);
      A("");
    }
  }
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [busy]);
  function navigate(i: number) {
    P(i);
    Q("");
    F("All");
  }
  async function commit(next: Entry[], date?: string) {
    U(true);
    A("");
    try {
      await save(next);
      if (date) M(date.slice(0, 7));
      V(null);
      C(null);
      Q("");
      F("All");
    } catch (e) {
      A(error(e));
    } finally {
      U(false);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!edit) return;
    const d = new FormData(e.currentTarget);
    try {
      const kind = edit.kind,
        category = String(d.get("category") || edit.category);
      const x = {
        ...edit,
        label: kind === "budget" ? category : String(d.get("label")).trim(),
        category,
        cents: cents(String(d.get("amount"))),
        date: String(d.get("date") || edit.date),
        monthly: kind === "budget" || d.has("repeat"),
        saved: cents(String(d.get("saved") || "0")),
      };
      if (!x.cents || !x.label || x.saved > x.cents)
        throw Error(
          "Enter a name and positive amount. Savings cannot exceed the goal.",
        );
      if (
        kind === "budget" &&
        budgets.some((b) => b.category === category && b.id !== x.id)
      )
        throw Error("This category already has a budget.");
      void commit(
        [x, ...rows.filter((r) => r.id !== x.id)],
        isPlan || (existing && x.monthly) ? undefined : x.date,
      );
    } catch (e) {
      A(error(e));
    }
  }
  let preview = { items: [] as Entry[], skipped: 0 },
    problem = "";
  if (csv)
    try {
      preview = parseCsv(csv, rows);
    } catch (e) {
      problem = error(e);
    }
  function plans(items: Entry[], goal = false) {
    return items.map((x) => {
      const value = goal
          ? x.saved
          : sum(costs.filter((r) => r.category === x.category)),
        pct = Math.round((100 * value) / x.cents);
      return (
        <button
          key={x.id}
          className="plan"
          onClick={() => {
            A("");
            V(x);
          }}
        >
          <span className="between">
            <strong>{x.label}</strong>
            <small>
              {money(value)} / {money(x.cents)}
            </small>
          </span>
          <span className="track">
            <span
              style={{
                width: Math.min(100, (value * 100) / x.cents) + "%",
                background: goal ? "#289e89" : color(x.category),
              }}
            />
          </span>
          <span className="between">
            <small className={pct > 100 ? "red" : ""}>
              {goal
                ? pct === 100 && value === x.cents
                  ? "Goal reached"
                  : "Target " + x.date
                : money(Math.abs(x.cents - value)) +
                  (value > x.cents ? " over" : " left")}
            </small>
            <small>{pct}%</small>
          </span>
        </button>
      );
    });
  }
  const transactions = (
    <section className="card transactions">
      <div className="between">
        <h2>{page ? "Transactions" : "Recent transactions"}</h2>
        {!page ? (
          <button className="bare" onClick={() => navigate(1)}>
            View all <ArrowRight />
          </button>
        ) : (
          <button
            onClick={() => {
              A("");
              C("");
            }}
          >
            <Upload />
            Import CSV
          </button>
        )}
      </div>
      {page === 1 && (
        <div className="search">
          <input
            aria-label="Search"
            placeholder="Search name or category"
            value={query}
            onChange={(e) => Q(e.target.value)}
          />
          <select
            aria-label="Filter"
            value={filter}
            onChange={(e) => F(e.target.value)}
          >
            {["All", "income", "expense", "Recurring"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
      )}
      {(page ? matches : records.slice(0, 5)).map((x) => {
        const Icon =
          x.kind === "income"
            ? ArrowDownLeft
            : [
                House,
                ShoppingBasket,
                Car,
                ShoppingBag,
                Music,
                Heart,
                Plug,
                Tag,
              ][cats.indexOf(x.category)] || Tag;
        const date = occur(x, m),
          tone = color(x.category);
        return (
          <button
            className="row"
            key={x.id}
            onClick={() => {
              V(x);
              A("");
            }}
          >
            <span
              className="badge"
              style={{ background: tone + "1a", color: tone }}
            >
              <Icon />
            </span>
            <span>
              <strong>
                {x.label}
                {x.monthly && <Repeat2 size={14} />}
              </strong>
              <small>{x.category}</small>
            </span>
            <small>
              {pretty(m, true)} {+date.slice(-2)}
            </small>
            <b className={x.kind === "income" ? "green" : ""}>
              {x.kind === "income" ? "+" : "−"}
              {money(x.cents)}
            </b>
          </button>
        );
      })}
      {!(page ? matches : records).length && (
        <p className="empty">
          {records.length
            ? "No matching transactions."
            : "No transactions this month."}
        </p>
      )}
    </section>
  );
  const action = page === 3 ? "goal" : page === 2 ? "budget" : "transaction";
  return (
    <>
      <header>
        <div className="wrap">
          {brand}
          <nav>
            {pages.map((v, i) => (
              <button
                key={v}
                className={i === page ? "active" : ""}
                onClick={() => navigate(i)}
              >
                {v}
              </button>
            ))}
          </nav>
          <div className="tools">
            {demo ? (
              <span className="demo">Demo</span>
            ) : (
              <span title={email} className="avatar">
                {email[0].toUpperCase()}
              </span>
            )}
            <button aria-label="Toggle theme" onClick={theme}>
              {dark ? <Sun /> : <Moon />}
            </button>
            {demo && (
              <button
                aria-label="Reset demo"
                title="Reset demo"
                onClick={() => {
                  if (
                    confirm(
                      "Replace this browser’s demo changes with sample data?",
                    )
                  ) {
                    M(current);
                    void commit(sample(current));
                  }
                }}
              >
                <RotateCcw />
              </button>
            )}
            {!api.offline && (
              <button
                title={demo ? "Leave demo" : "Sign out"}
                aria-label="Sign out"
                onClick={exit}
              >
                <LogOut />
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="heading">
          <h1>{pages[page]}</h1>
          <div className="tools">
            {page !== 3 && (
              <div className="period">
                <button
                  aria-label="Previous month"
                  disabled={m <= "1900-01"}
                  onClick={() => M(month(m, -1))}
                >
                  <ChevronLeft />
                </button>
                <button
                  title="Return to current month"
                  onClick={() => M(current)}
                >
                  <CalendarDays />
                  {pretty(m)}
                </button>
                <button
                  aria-label="Next month"
                  disabled={m >= "2200-12"}
                  onClick={() => M(month(m, 1))}
                >
                  <ChevronRight />
                </button>
              </div>
            )}
            <button
              className="primary"
              onClick={() =>
                open(page === 3 ? "goal" : page === 2 ? "budget" : "expense")
              }
            >
              <Plus />
              Add {action}
            </button>
          </div>
        </div>
        {msg && !edit && csv === null && <p role="alert">{msg}</p>}
        {!rows.length && (
          <div className="card welcome">
            Start with a transaction or import a CSV from Transactions.{" "}
            <button onClick={() => commit(sample(current), now)}>
              Load sample data
            </button>
          </div>
        )}
        {page === 0 && (
          <>
            <div className="stats">
              {[net, income, expense].map((n, i) => {
                const Icon = [Wallet, ArrowDownLeft, ArrowUpRight][i];
                return (
                  <section key={i} className={"card stat stat" + i}>
                    <div className="between">
                      <span>{["Net cash flow", "Income", "Expenses"][i]}</span>
                      <span className="badge">
                        <Icon />
                      </span>
                    </div>
                    <b>{money(n)}</b>
                    <small>
                      {i === 0
                        ? income
                          ? Math.round((net / income) * 100) +
                            "% of income retained"
                          : "Income minus expenses"
                        : i === 1
                          ? records.length - costs.length + " income entries"
                          : diff === 0 && previous.expense
                            ? "Same as last month"
                            : insight}
                    </small>
                  </section>
                );
              })}
            </div>
            <div className="grid">
              <Trend rows={rows} m={m} />
              <Breakdown costs={costs} />
              {transactions}
              <section className="card">
                <div className="between">
                  <h2>Monthly budgets</h2>
                  <button className="bare" onClick={() => navigate(2)}>
                    View all <ArrowRight />
                  </button>
                </div>
                {plans(budgets.slice(0, 3))}
                {!budgets.length && (
                  <button onClick={() => open("budget")}>Set a budget</button>
                )}
              </section>
            </div>
          </>
        )}
        {page === 1 && transactions}
        {page >= 2 && (
          <section className="card">
            <div className="between">
              <h2>{page === 2 ? "Monthly limits" : "Savings goals"}</h2>
              <Target />
            </div>
            <p>
              {page === 2
                ? "Limits apply to every month. Select a category to edit its limit."
                : "Select a goal to update your savings. Progress is tracked separately from transactions."}
            </p>
            {plans(page === 2 ? budgets : goals, page === 3)}
          </section>
        )}
        <footer>
          CAD · Full-month totals include scheduled entries.{" "}
          {demo
            ? "Demo data stays in this browser. Use fictional data only."
            : "Signed in as " + email}
        </footer>
      </main>
      {(edit || csv !== null) && (
        <div
          className="shade"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <section
            className="card modal"
            role="dialog"
            aria-modal="true"
            aria-label="Editor"
          >
            <div className="between">
              <h2>
                {edit
                  ? (existing ? "Edit " : "Add ") +
                    (isPlan ? edit.kind : "transaction")
                  : "Import transactions"}
              </h2>
              <button aria-label="Close" onClick={close}>
                <X />
              </button>
            </div>
            {edit ? (
              <form onSubmit={submit}>
                {!isPlan && (
                  <div className="switch">
                    {(["expense", "income"] as Kind[]).map((k) => (
                      <button
                        type="button"
                        key={k}
                        className={edit.kind === k ? "active" : ""}
                        onClick={() =>
                          V({
                            ...edit,
                            kind: k,
                            category: k === "income" ? "Salary" : "Food",
                          })
                        }
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                )}
                {edit.kind !== "budget" && (
                  <label>
                    {isPlan ? "Goal name" : "Description"}
                    <input
                      autoFocus
                      required
                      name="label"
                      maxLength={90}
                      defaultValue={edit.label}
                    />
                  </label>
                )}
                <label>
                  {isPlan
                    ? edit.kind === "goal"
                      ? "Target (CAD)"
                      : "Monthly limit (CAD)"
                    : "Amount (CAD)"}
                  <input
                    name="amount"
                    required
                    inputMode="decimal"
                    placeholder="0.00"
                    defaultValue={
                      edit.cents ? (edit.cents / 100).toFixed(2) : ""
                    }
                  />
                </label>
                {edit.kind === "goal" ? (
                  <label>
                    Saved so far (CAD)
                    <input
                      name="saved"
                      inputMode="decimal"
                      defaultValue={(edit.saved / 100).toFixed(2)}
                    />
                  </label>
                ) : (
                  <label>
                    Category
                    <select
                      key={edit.kind}
                      name="category"
                      defaultValue={edit.category}
                    >
                      {(edit.kind === "income"
                        ? Array.from(
                            new Set([
                              "Salary",
                              "Freelance",
                              "Other",
                              edit.category,
                            ]),
                          )
                        : cats
                      ).map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                )}
                {edit.kind !== "budget" && (
                  <label>
                    {isPlan
                      ? "Target date"
                      : edit.monthly
                        ? "Series start date"
                        : "Date"}
                    <input
                      name="date"
                      required
                      type="date"
                      min="1900-01-01"
                      max="2200-12-31"
                      defaultValue={edit.date}
                    />
                  </label>
                )}
                {!isPlan && (
                  <label className="check">
                    <input
                      type="checkbox"
                      name="repeat"
                      defaultChecked={edit.monthly}
                    />
                    Repeat monthly
                  </label>
                )}
                {existing && edit.monthly && !isPlan && (
                  <small>Changes and deletion affect the entire series.</small>
                )}
                <div className="between">
                  {existing && (
                    <button
                      className="bare red"
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (
                          confirm(
                            "Delete this entry" +
                              (edit.monthly ? " for all months" : "") +
                              "?",
                          )
                        )
                          void commit(rows.filter((x) => x.id !== edit.id));
                      }}
                    >
                      Delete
                    </button>
                  )}
                  <button disabled={busy} className="primary">
                    <Check />
                    Save {isPlan ? edit.kind : "transaction"}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <p>
                  Use YYYY-MM-DD dates and negative amounts for expenses.
                  Unknown expense categories become Other.
                </p>
                <a
                  download="cove-template.csv"
                  href={
                    "data:text/csv;charset=utf-8," +
                    encodeURIComponent(template)
                  }
                >
                  <Download /> CSV template
                </a>
                <input
                  aria-label="CSV file"
                  type="file"
                  accept=".csv"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    C("");
                    A("");
                    if (file) {
                      if (file.size > 1000000)
                        return A("Select a CSV smaller than 1 MB.");
                      C(await file.text());
                    }
                  }}
                />
                <textarea
                  placeholder={template}
                  aria-label="Paste CSV"
                  rows={6}
                  value={csv || ""}
                  onChange={(e) => C(e.target.value)}
                />
                {problem ? (
                  <p role="alert">{problem}</p>
                ) : (
                  <p>
                    {preview.items.length} new · {preview.skipped} duplicates
                    skipped
                  </p>
                )}
                <button
                  className="primary"
                  disabled={busy || !preview.items.length}
                  onClick={() =>
                    commit([...preview.items, ...rows], preview.items[0].date)
                  }
                >
                  Import transactions
                </button>
              </>
            )}
            {msg && <p role="alert">{msg}</p>}
          </section>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
