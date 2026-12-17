// Some file viewers deny storage. Keep the sample ledger usable in memory.
const temp = new Map<string, string>();
export const storage = {
  getItem(key: string) {
    try {
      return localStorage.getItem(key);
    } catch {
      return temp.get(key) ?? null;
    }
  },
  setItem(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      if (e instanceof DOMException && e.name === "QuotaExceededError") throw e;
      temp.set(key, value);
    }
  },
};
