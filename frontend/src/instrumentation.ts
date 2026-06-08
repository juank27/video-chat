// Next.js runs this before any route handler.
// In Claude Code's environment, Node.js is started with --localstorage-file pointing to
// an invalid path, which creates a global `localStorage` whose methods are not functions.
// We replace it with a working in-memory implementation so internal Next.js / Turbopack
// code that calls localStorage.getItem() doesn't crash.
export async function register() {
  if (
    typeof globalThis !== "undefined" &&
    "localStorage" in globalThis &&
    typeof (globalThis as unknown as { localStorage: Storage }).localStorage
      ?.getItem !== "function"
  ) {
    const store: Record<string, string> = {};
    (globalThis as unknown as { localStorage: Storage }).localStorage = {
      getItem: (key: string) => store[key] ?? null,
      setItem: (key: string, value: string) => {
        store[key] = value;
      },
      removeItem: (key: string) => {
        delete store[key];
      },
      clear: () => {
        Object.keys(store).forEach((k) => delete store[k]);
      },
      key: (i: number) => Object.keys(store)[i] ?? null,
      get length() {
        return Object.keys(store).length;
      },
    };
  }
}
