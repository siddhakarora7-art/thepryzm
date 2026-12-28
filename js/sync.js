// How two copies of someone's Pryzm become one. No page or network code, so it can be tested on its own.
// Every item remembers when it last changed (m); every deletion is remembered too (gone), so a phone that
// was offline can't bring back something you removed.

const LISTS = ["entries", "goals", "decisions", "splits", "dares"];
const KEEP_GONE = 200 * 864e5;
const bare = ({ m, deposits, ...rest }) => JSON.stringify(rest);
const byId = (list) => new Map((list || []).map((x) => [x.id, x]));

// Compare what was with what is, and mark what changed.
export function stamp(before, after, now) {
  after.gone = { ...(before.gone || {}) };
  after.when = { ...(before.when || {}) };
  const track = (was, is) => {
    for (const x of is) {
      const old = was.get(x.id);
      x.m = old && bare(old) === bare(x) ? old.m || 0 : now;
      if (!old) delete after.gone[x.id];
    }
    const ids = new Set(is.map((x) => x.id));
    for (const id of was.keys()) if (!ids.has(id)) after.gone[id] = now;
  };
  for (const k of LISTS) track(byId(before[k]), after[k] || []);
  const pots = (s) => byId(s.goals.flatMap((g) => g.deposits));
  track(pots(before), after.goals.flatMap((g) => g.deposits));
  for (const day of after.quiet) if (!before.quiet.includes(day)) delete after.gone[`q:${day}`];
  for (const day of before.quiet) if (!after.quiet.includes(day)) after.gone[`q:${day}`] = now;
  for (const k of ["plan", "profile", "upi"]) if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) after.when[k] = now;
  return after;
}

export function merge(a, b, now = Date.now()) {
  const gone = { ...(a.gone || {}) };
  for (const [id, t] of Object.entries(b.gone || {})) gone[id] = Math.max(t, gone[id] || 0);
  const join = (x, y) => {
    const out = byId(x);
    for (const item of y || []) { const mine = out.get(item.id); if (!mine || (item.m || 0) > (mine.m || 0)) out.set(item.id, item); }
    return [...out.values()].filter((i) => !(gone[i.id] >= (i.m || 0) && gone[i.id])).sort((p, q) => (p.at || 0) - (q.at || 0) || String(p.id).localeCompare(String(q.id)));
  };
  const out = { ...a, gone, when: {} };
  out.entries = join(a.entries, b.entries);
  out.decisions = join(a.decisions, b.decisions).reverse();
  out.splits = join(a.splits, b.splits);
  out.dares = join(a.dares, b.dares);
  const [ga, gb] = [byId(a.goals), byId(b.goals)];
  out.goals = join(a.goals, b.goals).map((g) => ({ ...g, deposits: join(ga.get(g.id)?.deposits, gb.get(g.id)?.deposits) })).sort((p, q) => String(p.created).localeCompare(String(q.created)) || String(p.id).localeCompare(String(q.id)));
  out.quiet = [...new Set([...a.quiet, ...b.quiet])].filter((d) => !gone[`q:${d}`]).sort();
  for (const k of ["plan", "profile", "upi"]) {
    const ta = a.when?.[k] || 0; const tb = b.when?.[k] || 0;
    const useB = tb > ta || (tb === ta && !a[k] && b[k]);
    out[k] = useB ? b[k] : a[k];
    out.when[k] = Math.max(ta, tb);
  }
  // Someone who skipped setup on a new phone still wants the profile they made on the old one.
  if (out.profile?.skipped) { const real = [a.profile, b.profile].find((p) => p && !p.skipped); if (real) out.profile = real; }
  out.hint = { income: a.hint.income || b.hint.income, name: a.hint.name || b.hint.name, ray: a.hint.ray || b.hint.ray };
  for (const [id, t] of Object.entries(gone)) if (now - t > KEEP_GONE) delete gone[id];
  return out;
}
