// In-memory stand-in for the supabase-js calls the page makes: a small query
// engine over plain arrays, with latency and switchable failures. No access
// rules here; test/test_sql.py checks those against real Postgres.
// "?restart" simulates reopening the app with a signed-in session, a change
// still queued on the device, and the device's Per row and reverse-holo choices.
window.__latency = 50; window.__fail = false; window.__signOutFail = false; window.__calls = 0; window.__loads = 0;
window.__db = [
  { user_id: "u1", card_id: "30th-001", n: 2 },
  ...Array.from({ length: 1200 }, (_, i) => ({ user_id: "u1", card_id: "x" + String(i).padStart(4, "0"), n: 1 })),
  { user_id: "u1", card_id: "me05-002", n: 1 },
  { user_id: "u2", card_id: "30th-002", n: 2 },  // another account's collection
];
window.__signups = [];
const restart = location.search.includes("restart");
localStorage.clear();
if (restart) {
  localStorage.setItem("pk-owner", JSON.stringify("u1"));
  localStorage.setItem("pk-saved", JSON.stringify({ "30th-001": 2 }));
  localStorage.setItem("pk-pending", JSON.stringify({ "30th-001": 5 }));
  localStorage.setItem("pk-per-row", "5");
  localStorage.setItem("pk-reverse", "true");
}
const wait = () => new Promise((r) => setTimeout(r, __latency));
const offline = { message: "TypeError: Failed to fetch", code: "" };

window.supabase = { createClient() {
  let cb; const session = { user: { id: "u1", email: "me@example.com" } };
  const auth = {
    onAuthStateChange(fn) { cb = fn; setTimeout(() => fn("INITIAL_SESSION", restart ? session : null), 0); return { data: { subscription: { unsubscribe() {} } } }; },
    async signInWithPassword() { setTimeout(() => cb("SIGNED_IN", session), 0); return { error: null }; },
    // Email confirmation is off on this project, so sign-up returns a session and signs in.
    async signUp({ email }) {
      __signups.push(email);
      const s = { user: { id: "u9", email } };
      setTimeout(() => cb("SIGNED_IN", s), 0);
      return { data: { user: s.user, session: s }, error: null };
    },
    async signOut() {
      if (__signOutFail) return { error: { message: "Failed to fetch" } };
      setTimeout(() => cb("SIGNED_OUT", null), 0);
      return { error: null };
    },
  };

  const from = (table) => {
    const st = { op: "select", filters: [], order: null, limit: Infinity, payload: null };
    const match = (r) => st.filters.every((f) => f(r));
    const run = () => {
      if (table !== "owned") return { data: null, error: { code: "PGRST205", message: `Could not find the table 'public.${table}'` } };
      if (__fail) return { data: null, error: offline };
      if (st.op === "select") {
        if (st.filters.length) __loads++;
        let out = __db.filter(match).map((r) => structuredClone(r));
        if (st.order) out.sort((a, b) => (a[st.order.col] < b[st.order.col] ? -1 : 1) * (st.order.asc ? 1 : -1));
        return { data: out.slice(0, st.limit), error: null };
      }
      __calls++;  // upsert
      for (const raw of [].concat(st.payload)) {
        const r = structuredClone(raw);
        const i = __db.findIndex((x) => x.user_id === r.user_id && x.card_id === r.card_id);
        if (i >= 0) __db[i] = r; else __db.push(r);
      }
      return { data: null, error: null };
    };
    const q = {
      select() { return q; },
      eq(col, v) { st.filters.push((r) => r[col] === v); return q; },
      gt(col, v) { st.filters.push((r) => r[col] > v); return q; },
      order(col, opts = {}) { st.order = { col, asc: opts.ascending !== false }; return q; },
      limit(n) { st.limit = n; return q; },
      upsert(p) { st.op = "upsert"; st.payload = p; return q; },
      then(resolve, reject) { return wait().then(run).then(resolve, reject); },
    };
    return q;
  };
  return { auth, from };
} };
