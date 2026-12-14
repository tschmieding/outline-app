/* Outline sync merge: three-way merge of outline trees.
   base   = the copy both devices last agreed on (may be null on first sync)
   local  = this device's tree
   remote = the copy just downloaded from GitHub
   Changes to different items merge silently. The same item changed in two
   different ways becomes a "conflict": the result keeps this device's version
   for now (nothing is lost) and the conflict records the other version so the
   person can choose later. */
(function (g) {
  'use strict';

  function flat(root) {
    const m = new Map();
    if (!root) return m;
    const walk = (n, parent) => {
      let prev = null;
      n.kids.forEach((k, i) => {
        m.set(k.id, { id: k.id, text: k.text || '', rich: k.rich || '', done: !!k.done, open: k.open !== false,
          parent, prev, pos: i, kids: k.kids.map(c => c.id) });
        prev = k.id;
        walk(k, k.id);
      });
    };
    walk(root, 'root');
    return m;
  }
  const content = x => x.text + '\u0000' + x.rich;

  function pathOf(m, id) {
    const out = [];
    let p = m.get(id) && m.get(id).parent, guard = 0;
    while (p && p !== 'root' && m.has(p) && guard++ < 200) { out.unshift(m.get(p).text); p = m.get(p).parent; }
    return out;
  }

  function merge3(base, local, remote) {
    const B = flat(base), L = flat(local), R = flat(remote);
    const conflicts = [];
    const out = new Map();          // id -> merged record
    const posFrom = new Map();      // id -> 'local' | 'remote'
    const ids = new Set([...L.keys(), ...R.keys()]);

    for (const id of ids) {
      const b = B.get(id), l = L.get(id), r = R.get(id);
      if (l && r) {
        const rec = { id, open: l.open };
        // text
        if (content(l) === content(r)) { rec.text = l.text; rec.rich = l.rich; }
        else if (b && content(l) === content(b)) { rec.text = r.text; rec.rich = r.rich; }
        else if (b && content(r) === content(b)) { rec.text = l.text; rec.rich = l.rich; }
        else {
          rec.text = l.text; rec.rich = l.rich;
          conflicts.push({ id, kind: 'edit', local: { text: l.text, rich: l.rich }, remote: { text: r.text, rich: r.rich }, path: pathOf(L, id) });
        }
        // finished
        if (l.done === r.done) rec.done = l.done;
        else if (b && l.done === b.done) rec.done = r.done;
        else rec.done = l.done;
        // location
        const lMoved = !b || l.parent !== b.parent, rMoved = !b || r.parent !== b.parent;
        if (l.parent === r.parent) {
          rec.parent = l.parent;
          const lReord = !b || l.prev !== b.prev;
          posFrom.set(id, lReord ? 'local' : 'remote');
        } else if (!lMoved) { rec.parent = r.parent; posFrom.set(id, 'remote'); }
        else if (!rMoved) { rec.parent = l.parent; posFrom.set(id, 'local'); }
        else {
          rec.parent = l.parent; posFrom.set(id, 'local');
          conflicts.push({ id, kind: 'move', localParent: l.parent, remoteParent: r.parent,
            localPath: pathOf(L, id), remotePath: pathOf(R, id), text: rec.text });
        }
        out.set(id, rec);
      } else if (l) {
        if (!b) { out.set(id, { id, text: l.text, rich: l.rich, done: l.done, open: l.open, parent: l.parent }); posFrom.set(id, 'local'); }
        else if (content(l) !== content(b) || l.done !== b.done || l.parent !== b.parent) {
          // the other device deleted it, this device changed it: keep it for now and ask
          out.set(id, { id, text: l.text, rich: l.rich, done: l.done, open: l.open, parent: l.parent }); posFrom.set(id, 'local');
          conflicts.push({ id, kind: 'deletedThere', text: l.text, path: pathOf(L, id) });
        }
      } else if (r) {
        if (!b) { out.set(id, { id, text: r.text, rich: r.rich, done: r.done, open: r.open, parent: r.parent }); posFrom.set(id, 'remote'); }
        else if (content(r) !== content(b) || r.done !== b.done || r.parent !== b.parent) {
          // this device deleted it, the other device changed it: bring it back for now and ask
          out.set(id, { id, text: r.text, rich: r.rich, done: r.done, open: r.open, parent: r.parent }); posFrom.set(id, 'remote');
          conflicts.push({ id, kind: 'deletedHere', text: r.text, path: pathOf(R, id) });
        }
      }
    }

    // A kept item whose parent was deleted: keep the parent too, so nothing is orphaned.
    let changed = true, guard = 0;
    while (changed && guard++ < 50) {
      changed = false;
      for (const rec of [...out.values()]) {
        const p = rec.parent;
        if (p === 'root' || out.has(p)) continue;
        const src = L.get(p) || R.get(p);
        if (!src) { rec.parent = 'root'; changed = true; continue; }
        out.set(p, { id: p, text: src.text, rich: src.rich, done: src.done, open: true, parent: src.parent });
        posFrom.set(p, L.has(p) ? 'local' : 'remote');
        conflicts.push({ id: p, kind: L.has(p) ? 'deletedThere' : 'deletedHere', text: src.text, path: pathOf(L.has(p) ? L : R, p), kept: 'has new items inside' });
        changed = true;
      }
    }
    // Break any loop made by two moves (A under B here, B under A there).
    for (const rec of out.values()) {
      const seen = new Set([rec.id]); let p = rec.parent, n = 0;
      while (p !== 'root' && out.has(p) && n++ < 500) {
        if (seen.has(p)) { rec.parent = 'root'; break; }
        seen.add(p); p = out.get(p).parent;
      }
    }

    // Order the children of each parent.
    const byParent = new Map();
    for (const rec of out.values()) { if (!byParent.has(rec.parent)) byParent.set(rec.parent, []); byParent.get(rec.parent).push(rec.id); }
    const kidsOf = (M, pid, rootObj) => pid === 'root' ? (rootObj ? rootObj.kids.map(k => k.id) : []) : (M.get(pid) ? M.get(pid).kids : []);
    const order = new Map();
    for (const [pid, members] of byParent) {
      const set = new Set(members);
      const list = kidsOf(R, pid, remote).filter(id => set.has(id) && posFrom.get(id) === 'remote' && out.get(id).parent === pid);
      const placed = new Set(list);
      const lk = kidsOf(L, pid, local).filter(id => set.has(id) && !placed.has(id));
      const lAll = kidsOf(L, pid, local);
      for (const id of lk) {
        let at = 0;
        const i = lAll.indexOf(id);
        for (let j = i - 1; j >= 0; j--) { const k = list.indexOf(lAll[j]); if (k >= 0) { at = k + 1; break; } }
        list.splice(at, 0, id); placed.add(id);
      }
      for (const id of members) if (!placed.has(id)) { list.push(id); placed.add(id); }
      order.set(pid, list);
    }
    const build = id => {
      const rec = out.get(id);
      const o = { id, text: rec.text, done: rec.done, open: rec.open, kids: (order.get(id) || []).map(build) };
      if (rec.rich) o.rich = rec.rich;
      return o;
    };
    const root = { id: 'root', text: '', done: false, open: true, kids: (order.get('root') || []).map(build) };
    // de-duplicate conflicts by id+kind
    const seenC = new Set();
    return { root, conflicts: conflicts.filter(c => { const k = c.id + c.kind; if (seenC.has(k)) return false; seenC.add(k); return true; }) };
  }

  const api = { merge3, flat };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else g.OutlineMerge = api;
})(typeof self !== 'undefined' ? self : this);
