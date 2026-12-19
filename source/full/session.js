// esbuild injects this lexical binding only in the full preview. No access to
// the browser's localStorage, even when served from the same origin.
const values = new Map();
export const localStorage = {
  getItem(key) {
    return values.get(key) ?? null;
  },
  setItem(key, value) {
    values.set(key, String(value));
  },
  removeItem(key) {
    values.delete(key);
  },
};
