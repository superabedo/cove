/// <reference types="vite/client" />
import { storage } from "./storage";
import { sample, today, type Entry } from "./model";
export const offline = location.protocol === "file:" || import.meta.env.MODE === "demo";
let token = "";
async function request(path: string, method = "GET", data?: object) {
  const login = path === "login";
  const response = await fetch("/api/" + path, {
    method,
    headers: {
      "X-CSRF-TOKEN": token,
      "Content-Type": login
        ? "application/x-www-form-urlencoded"
        : "application/json",
    },
    body: login
      ? new URLSearchParams(data as Record<string, string>)
      : JSON.stringify(data),
  });
  if (!response.ok)
    throw Error(
      response.status === 409
        ? path === "register"
          ? "Could not register. Try signing in."
          : "Another tab saved changes. Reload before editing."
        : response.status === 401 && login
          ? "Check your email and password."
          : [401, 403].includes(response.status)
            ? "Session expired. Reload to sign in."
            : "Check your entries and try again.",
    );
  const t = await response.text();
  return t ? JSON.parse(t) : {};
}
export async function session() {
  const s = await request("session");
  token = s.token;
  return s.email as string;
}
export async function auth(email: string, password: string, signup: boolean) {
  await session();
  if (signup) await request("register", "POST", { email, password });
  await request("login", "POST", { username: email, password });
  return session();
}
export const logout = () => request("logout", "POST");
export type Book = { revision: number; items: Entry[] };
const key = "cove-demo-v1";
export async function load(demo: boolean): Promise<Book> {
  if (!demo) return request("ledger");
  const saved = storage.getItem(key);
  return saved
    ? JSON.parse(saved)
    : { revision: 0, items: sample(today().slice(0, 7)) };
}
export async function save(demo: boolean, book: Book) {
  if (book.items.length > 5000)
    throw Error("Limit of 5,000 entries per ledger.");
  if (!demo) return (await request("ledger", "PUT", book)).revision;
  if ((await load(true)).revision !== book.revision)
    throw Error("Another tab saved changes. Reload first.");
  storage.setItem(
    key,
    JSON.stringify({ ...book, revision: book.revision + 1 }),
  );
  return book.revision + 1;
}
