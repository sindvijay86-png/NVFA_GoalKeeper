/* ----------------------------------------------------------------------------
   PROTOTYPE STORAGE:
   This implementation is non-persistent and exists only for the artifact
   prototype. Production deployment must replace the backing store while
   preserving repository interfaces.

   (Not shown to coaches anywhere in the UI — this is a code comment only.
   Artifacts also cannot use localStorage/sessionStorage at all, which is the
   other reason this is in-memory rather than a fake-persistent shim.)

   Each repository exposes the same async-shaped functions a real DB-backed
   version would (get/list/save/remove all return Promises), so swapping the
   implementation for Supabase/Postgres later is a body-only change, not a
   call-site change anywhere in the UI. Screens only ever go through
   useRepositories() — none of them touch the backing arrays directly.
---------------------------------------------------------------------------- */
export function makeInMemoryRepository(initial = []) {
  let rows = [...initial];
  const listeners = new Set();
  const notify = () => listeners.forEach((l) => l(rows));
  return {
    async list() {
      return [...rows];
    },
    async get(id) {
      return rows.find((r) => r.id === id) || null;
    },
    async save(row) {
      const idx = rows.findIndex((r) => r.id === row.id);
      if (idx >= 0) rows[idx] = { ...rows[idx], ...row };
      else rows = [...rows, row];
      notify();
      return row;
    },
    async remove(id) {
      rows = rows.filter((r) => r.id !== id);
      notify();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
