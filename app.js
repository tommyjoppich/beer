// Load settings without letting a typo in config.js freeze the whole page.
let firebaseConfig = {}, ADMIN_PASSWORD = "ilovebeer", GOAL = 1000000, CONFIG_ERR = "";
try {
  const m = await import("./config.js?v=" + Date.now()); // always fetch the latest settings
  firebaseConfig = m.firebaseConfig || {};
  if (m.ADMIN_PASSWORD) ADMIN_PASSWORD = m.ADMIN_PASSWORD;
  if (m.GOAL) GOAL = m.GOAL;
} catch (e) { CONFIG_ERR = e?.message || String(e); }

const FB = "https://www.gstatic.com/firebasejs/13.4.0/";
const DEMO = !CONFIG_ERR && (!firebaseConfig.apiKey || String(firebaseConfig.apiKey).startsWith("PASTE"));

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = n => n.toLocaleString("en-US");
const pad = n => String(n).padStart(2, "0");
const localNow = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const dayNum = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
const fromNum = n => new Date(n * 864e5).toISOString().slice(0, 10);
const monday = s => { const n = dayNum(s); return fromNum(n - (new Date(n * 864e5).getUTCDay() + 6) % 7); };
const shortDate = s => new Date(dayNum(s) * 864e5).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const hourLbl = h => `${(h % 12) || 12}${h < 12 ? "am" : "pm"}`;
const when = s => { const h = +s.slice(11, 13); return `${shortDate(s)}, ${(h % 12) || 12}:${s.slice(14, 16)}${h < 12 ? "am" : "pm"}`; };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const MISC = "Misc";
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const dowOf = s => (new Date(dayNum(s) * 864e5).getUTCDay() + 6) % 7;
const LISTS = [["drinkers", "Drinkers"], ["types", "Beer types"], ["vessels", "Vessels"]];

let freq = { drinkers: {}, types: {}, vessels: {} }, pools = { fD: [], fB: [], fV: [] };
let days = new Map(), cfg = { drinkers: [], types: [], vessels: [] }, sel = "__all", admShow = 30, isAdmin = false, store;

/* ───────────── Data backends ───────────── */

async function firebaseStore() {
  const [{ initializeApp }, fs] = await Promise.all([
    import(FB + "firebase-app.js"), import(FB + "firebase-firestore.js")
  ]);
  const db = fs.getFirestore(initializeApp(firebaseConfig));
  const dayRef = d => fs.doc(db, "days", d), cfgRef = fs.doc(db, "config", "main");
  return {
    subscribe(onDays, onCfg, onErr) {
      fs.onSnapshot(fs.collection(db, "days"), s => onDays(s.docs.map(d => [d.id, d.data().e || []])), onErr);
      fs.onSnapshot(cfgRef, s => onCfg(s.exists() ? s.data() : {}), () => {});
    },
    addBeers: (day, items) => fs.setDoc(dayRef(day), { e: fs.arrayUnion(...items) }, { merge: true }),
    delBeer: (day, entry) => fs.updateDoc(dayRef(day), { e: fs.arrayRemove(entry) }),
    cfgAdd: (k, v) => fs.setDoc(cfgRef, { [k]: fs.arrayUnion(v) }, { merge: true }),
    cfgRemove: (k, v) => fs.setDoc(cfgRef, { [k]: fs.arrayRemove(v) }, { merge: true })
  };
}

function demoStore() {
  // Made-up sample data so you can preview the site before connecting Firebase. Nothing is saved.
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ppl = ["Jake", "Maya", "Dev", "Sam", "Priya"], types = ["Hazy IPA", "Lager", "Stout", "Pilsner", "Wheat"], ves = ["Can", "Bottle", "Pint glass", "Mug", "Solo cup"];
  const mem = new Map(), today = dayNum(localNow());
  for (let k = 0; k < 340; k++) {
    const p = ppl[Math.floor(rnd() ** 1.6 * ppl.length)], dn = today - Math.floor(rnd() * 38), h = [12, 17, 18, 19, 20, 20, 21, 21, 22, 23][Math.floor(rnd() * 10)];
    const s = `${fromNum(dn)}T${pad(h)}:${pad(Math.floor(rnd() * 60))}`;
    if (s > localNow()) continue;
    const d = s.slice(0, 10); if (!mem.has(d)) mem.set(d, []);
    mem.get(d).push({ i: newId() + k, d: p, s, b: rnd() < .3 ? MISC : types[Math.floor(rnd() ** 1.3 * types.length)], v: ves[Math.floor(rnd() ** 1.4 * ves.length)] });
  }
  let C = { drinkers: [...ppl], types: [...types], vessels: [...ves] }, cbs = {};
  const push = () => { cbs.d?.([...mem].map(([k, v]) => [k, [...v]])); cbs.c?.({ ...C }); };
  return {
    subscribe(onDays, onCfg) { cbs = { d: onDays, c: onCfg }; setTimeout(push, 50); },
    async addBeers(day, items) { mem.set(day, [...(mem.get(day) || []), ...items]); push(); },
    async delBeer(day, entry) { mem.set(day, (mem.get(day) || []).filter(e => e.i !== entry.i)); push(); },
    async cfgAdd(k, v) { if (!C[k].includes(v)) C[k] = [...C[k], v]; push(); },
    async cfgRemove(k, v) { C[k] = C[k].filter(x => x !== v); push(); }
  };
}

/* ───────────── Stats ───────────── */

function allEntries() {
  const a = []; for (const d of days.values()) for (const e of d) a.push(e);
  return a.sort((x, y) => (y.s < x.s ? -1 : y.s > x.s ? 1 : 0));
}

function stats() {
  const E = allEntries(), P = new Map(), W = new Map();
  for (const e of E) {
    let p = P.get(e.d);
    if (!p) P.set(e.d, p = { n: 0, b: {}, v: {}, h: Array(24).fill(0), wd: Array(7).fill(0), mvd: 0 });
    p.n++; p.b[e.b] = (p.b[e.b] || 0) + 1; p.v[e.v] = (p.v[e.v] || 0) + 1; p.h[+e.s.slice(11, 13)]++; p.wd[dowOf(e.s)]++;
    const w = monday(e.s); let m = W.get(w); if (!m) W.set(w, m = {}); m[e.d] = (m[e.d] || 0) + 1;
  }
  const thisWk = monday(localNow()), weeks = [];
  for (const [w, m] of [...W].sort((a, b) => (a[0] < b[0] ? 1 : -1))) {
    const top = Math.max(...Object.values(m)), win = Object.keys(m).filter(k => m[k] === top).sort();
    const cur = w >= thisWk;
    if (!cur) for (const k of win) P.get(k).mvd++;
    weeks.push({ w, top, win, cur, m });
  }
  return { E, P, weeks, thisWk };
}

/* ───────────── Rendering ───────────── */

const hbars = (obj, cls = "") => {
  const r = Object.entries(obj).sort((a, b) => b[1] - a[1]);
  if (!r.length) return '<div class="empty">Nothing yet</div>';
  const mx = r[0][1];
  return `<div class="hb">${r.slice(0, 8).map(([k, n]) => `<span class="t" title="${esc(k)}">${esc(k)}</span><span class="r"><i class="${cls}" style="width:${n / mx * 100}%"></i></span><span class="n">${fmt(n)}</span>`).join("")}</div>`;
};

const hourChart = h => {
  const mx = Math.max(1, ...h), any = h.some(x => x), top = h.indexOf(Math.max(...h));
  return `<div class="hrs" role="img" aria-label="Beers by hour of day">${h.map((n, i) => `<i title="${hourLbl(i)}: ${n}" class="${any && i === top ? "top" : ""}" style="height:${n / mx * 100}%"></i>`).join("")}</div>
  <div class="hl"><span>12am</span><span>6am</span><span>12pm</span><span>6pm</span></div>
  ${any ? `<p class="note">Peak hour: <b>${hourLbl(top)}–${hourLbl((top + 1) % 24)}</b></p>` : ""}`;
};

const dayChart = w => {
  const mx = Math.max(1, ...w), any = w.some(x => x), top = w.indexOf(Math.max(...w));
  return `<div class="days" role="img" aria-label="Beers by day of week">${w.map((n, i) => `<i title="${DOW[i]}: ${n}" class="${any && i === top ? "top" : ""}" style="height:${n / mx * 100}%">${n ? `<b>${fmt(n)}</b>` : ""}</i>`).join("")}</div>
  <div class="dl">${DOW.map(d => `<span>${d}</span>`).join("")}</div>
  ${any ? `<p class="note">Biggest day: <b>${["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][top]}</b></p>` : ""}`;
};

const feedItem = (e, del) => `<li><span class="who">${esc(e.d)}</span><span class="when">${esc(when(e.s))}</span><span class="what">${esc(e.b)} · ${esc(e.v)}</span>${del ? `<button class="x" data-del="${esc(e.i)}" data-day="${esc(e.s.slice(0, 10))}" aria-label="Delete this beer">Delete</button>` : ""}</li>`;

function render() {
  const { E, P, weeks, thisWk } = stats(), tot = E.length;

  // hero
  $("total").textContent = fmt(tot);
  const pc = tot / GOAL * 100;
  $("pct").textContent = (tot && pc < 0.001 ? "<0.001" : pc.toFixed(pc < 1 ? 3 : 1)) + "%";
  $("barFill").style.width = Math.min(100, pc) + "%";
  const lvl = Math.max(tot ? 4 : 0, Math.min(1, tot / GOAL) * 240);
  $("beerLvl").setAttribute("y", 262 - lvl); $("beerLvl").setAttribute("height", lvl + 20); $("foamLvl").setAttribute("y", 262 - lvl - 14);
  $("kDrinkers").textContent = P.size;
  $("kLeft").textContent = fmt(Math.max(0, GOAL - tot));
  const cw = weeks.find(w => w.cur);
  $("kWeek").textContent = fmt(cw ? Object.values(cw.m).reduce((a, b) => a + b, 0) : 0);
  if (tot > 1) {
    const span = Math.max(1, dayNum(localNow()) - dayNum(E[E.length - 1].s) + 1), yrs = (GOAL - tot) / (tot / span) / 365;
    $("kPace").textContent = yrs > 975 ? "3000+" : String(new Date().getFullYear() + Math.ceil(yrs));
  } else $("kPace").textContent = "—";

  // weekly race
  if (cw) {
    const r = Object.entries(cw.m).sort((a, b) => b[1] - a[1]);
    $("race").innerHTML = `<span>This week's MVD race:</span> <b>${esc(cw.win.join(" & "))}</b> <span>leads with ${fmt(cw.top)}</span>${r[1] && !cw.win.includes(r[1][0]) ? `<span class="dim">· next: ${esc(r[1][0])} (${fmt(r[1][1])})</span>` : ""}`;
  } else $("race").innerHTML = `<span>This week's MVD race is wide open. First beer takes the lead.</span>`;

  // leaderboard
  const ranked = [...P].sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0])), mx = ranked[0]?.[1].n || 1;
  $("lb").innerHTML = ranked.length ? ranked.map(([d, p], i) => `<button class="lbr" data-d="${esc(d)}"><span class="rk">${i + 1}</span><span><span class="nm">${esc(d)}</span>${p.mvd ? `<span class="crown">${p.mvd}× MVD</span>` : ""}<div class="bar"><i style="width:${p.n / mx * 100}%"></i></div></span><span class="ct">${fmt(p.n)}<small>${Math.round(p.n / Math.max(1, tot) * 100)}%</small></span></button>`).join("")
    : '<div class="empty">No beers logged yet. The admin can start the tab.</div>';

  // drinker stats
  if (sel !== "__all" && !P.has(sel)) sel = "__all";
  $("dsel").innerHTML = [["__all", "Everyone"], ...ranked.map(([d]) => [d, d])].map(([k, l]) => `<button class="chip" data-k="${esc(k)}" aria-pressed="${k === sel}">${esc(l)}</button>`).join("");
  let p;
  if (sel === "__all") {
    p = { n: tot, b: {}, v: {}, h: Array(24).fill(0), wd: Array(7).fill(0), mvd: weeks.filter(w => !w.cur).length };
    for (const x of P.values()) { x.h.forEach((v, i) => p.h[i] += v); x.wd.forEach((v, i) => p.wd[i] += v); for (const k in x.b) p.b[k] = (p.b[k] || 0) + x.b[k]; for (const k in x.v) p.v[k] = (p.v[k] || 0) + x.v[k]; }
  } else p = P.get(sel);
  const fav = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0];
  const favB = fav(Object.fromEntries(Object.entries(p.b).filter(([k]) => k !== MISC))), favV = fav(p.v);
  $("dstats").innerHTML = `
    <div class="card wide"><div class="stat">
      <div><b>${fmt(p.n)}</b>beers drank</div>
      <div><b>${fmt(p.mvd)}</b>${sel === "__all" ? "MVD weeks so far" : "MVD awards"}</div>
      ${favB ? `<div><b class="txt">${esc(favB[0])}</b>go-to beer</div>` : ""}
      ${favV ? `<div><b class="txt">${esc(favV[0])}</b>go-to vessel</div>` : ""}
    </div></div>
    <div class="card"><h3>Beers by type</h3>${hbars(p.b)}</div>
    <div class="card"><h3>Most common vessels</h3>${hbars(p.v, "v")}</div>
    <div class="card"><h3>Favorite drinking hours</h3>${hourChart(p.h)}</div>
    <div class="card"><h3>Favorite days of the week</h3>${dayChart(p.wd)}</div>`;

  // MVD history
  const past = weeks.filter(w => !w.cur);
  $("mvd").innerHTML = past.length ? past.map(w => `<div class="mw"><div><div class="w">${esc(shortDate(w.w))} – ${esc(shortDate(fromNum(dayNum(w.w) + 6)))}</div><div class="p">🏆 ${esc(w.win.join(" & "))}</div></div><div class="c">${fmt(w.top)}</div></div>`).join("")
    : '<div class="empty">The first MVD is crowned when the first full week ends (Sunday night).</div>';

  $("recent").innerHTML = E.slice(0, 15).map(e => feedItem(e)).join("") || '<li class="empty">Waiting on the first sip.</li>';

  // admin
  $("admRecent").innerHTML = E.slice(0, admShow).map(e => feedItem(e, true)).join("") || '<li class="empty">Nothing logged yet.</li>';
  $("more").hidden = E.length <= admShow;
  renderLists();
}

function renderLists() {
  const seen = { drinkers: new Set(cfg.drinkers), types: new Set(cfg.types), vessels: new Set(cfg.vessels) };
  for (const d of days.values()) for (const e of d) { seen.drinkers.add(e.d); seen.types.add(e.b); seen.vessels.add(e.v); }
  freq = { drinkers: {}, types: {}, vessels: {} };
  for (const d of days.values()) for (const e of d) { freq.drinkers[e.d] = (freq.drinkers[e.d] || 0) + 1; freq.types[e.b] = (freq.types[e.b] || 0) + 1; freq.vessels[e.v] = (freq.vessels[e.v] || 0) + 1; }
  pools = { fD: [...seen.drinkers], fB: [...seen.types].filter(x => x !== MISC), fV: [...seen.vessels] };
  if ($("lists").contains(document.activeElement)) return;
  $("lists").innerHTML = LISTS.map(([k, l]) => `<div class="card"><h3>${l}</h3><div class="tags">${(cfg[k] || []).map(x => `<span class="tag">${esc(x)}<button class="x" data-rm="${k}" data-v="${esc(x)}" aria-label="Remove ${esc(x)}">×</button></span>`).join("") || '<span class="note">None yet</span>'}</div><form class="add" data-k="${k}"><input placeholder="Add…" aria-label="Add to ${l}"><button class="btn">Add</button></form></div>`).join("");
}

/* ───────────── Routing + admin ───────────── */

function route() {
  const a = location.hash === "#admin";
  $("pub").hidden = a; $("adm").hidden = !a;
  $("navPub").toggleAttribute("aria-current", !a); $("navAdm").toggleAttribute("aria-current", a);
  $("loginSec").hidden = isAdmin; $("admBody").hidden = !isAdmin;
  if (a && isAdmin && !$("fT").value) $("fT").value = localNow();
  if (a) scrollTo(0, 0);
}
addEventListener("hashchange", route);

const setStatus = (t, demo) => { $("status").textContent = t; $("status").classList.toggle("demo", !!demo); };
const msg = (el, t, bad) => { $(el).textContent = t; $(el).classList.toggle("bad", !!bad); };
const errText = () => "Couldn't save. Check your connection and try again.";

// Simple lock screen. Remembered on this device so you don't retype it every time.
const KEY = "beerAdminUnlocked";
const setAdmin = ok => {
  isAdmin = ok;
  try { ok ? localStorage.setItem(KEY, "1") : localStorage.removeItem(KEY); } catch (e) {}
  $("admWho").textContent = ok ? (DEMO ? "Demo mode: changes aren't saved." : "Unlocked. Log away!") : "Enter the password to log beers.";
  route();
};
$("loginForm").addEventListener("submit", ev => {
  ev.preventDefault();
  if ($("pw").value === ADMIN_PASSWORD) { $("pw").value = ""; msg("loginMsg", ""); setAdmin(true); }
  else msg("loginMsg", "Wrong password.", true);
});
$("logout").addEventListener("click", () => setAdmin(false));
try { isAdmin = localStorage.getItem(KEY) === "1"; } catch (e) {}

const clampQty = v => Math.max(1, Math.min(24, Math.round(+v) || 1));
$("qMinus").addEventListener("click", () => $("fN").value = clampQty(+$("fN").value - 1));
$("qPlus").addEventListener("click", () => $("fN").value = clampQty(+$("fN").value + 1));

$("logForm").addEventListener("submit", async ev => {
  ev.preventDefault();
  const d = canon("fD", $("fD").value), s = $("fT").value, b = canon("fB", $("fB").value) || MISC, v = canon("fV", $("fV").value), n = clampQty($("fN").value);
  if (!d || !s || !v) return;
  $("fSave").disabled = true; msg("msg", "Pouring…");
  try {
    const items = Array.from({ length: n }, () => ({ i: newId(), d, s, b, v }));
    await store.addBeers(s.slice(0, 10), items);
    for (const [k, val] of [["drinkers", d], ["types", b], ["vessels", v]]) if (val !== MISC && !(cfg[k] || []).includes(val)) await store.cfgAdd(k, val);
    msg("msg", `Logged ${n} beer${n > 1 ? "s" : ""} for ${d}. Cheers!`);
    $("fN").value = 1;
    $("fD").focus(); $("fD").select();
  } catch (e) { msg("msg", errText(e), true); }
  $("fSave").disabled = false;
});

document.addEventListener("click", async ev => {
  const t = ev.target.closest("button"); if (!t) return;
  if (t.classList.contains("lbr")) { sel = t.dataset.d; render(); $("stats").scrollIntoView({ behavior: "smooth" }); return; }
  if (t.classList.contains("chip") && t.dataset.k) { sel = t.dataset.k; render(); return; }
  if (t.id === "more") { admShow += 50; render(); return; }
  if (t.dataset.del) {
    if (t.dataset.confirm !== "1") { t.dataset.confirm = "1"; t.textContent = "Sure?"; setTimeout(() => { if (t.isConnected) { t.dataset.confirm = ""; t.textContent = "Delete"; } }, 3000); return; }
    const entry = (days.get(t.dataset.day) || []).find(e => e.i === t.dataset.del);
    if (!entry) return;
    t.disabled = true;
    try { await store.delBeer(t.dataset.day, entry); msg("msg", "Deleted."); } catch (e) { msg("msg", errText(e), true); t.disabled = false; }
    return;
  }
  if (t.dataset.rm) { try { await store.cfgRemove(t.dataset.rm, t.dataset.v); } catch (e) { msg("msg", errText(e), true); } }
});

document.addEventListener("submit", async ev => {
  const f = ev.target.closest("form.add"); if (!f) return;
  ev.preventDefault();
  const inp = f.querySelector("input"), v = inp.value.trim(); if (!v) return;
  inp.value = ""; inp.blur();
  try { await store.cfgAdd(f.dataset.k, v); } catch (e) { msg("msg", errText(e), true); }
});

/* ───────────── Autocomplete (Enter takes the top match) ───────────── */

const AC_KEY = { fD: "drinkers", fB: "types", fV: "vessels" }, AC_NEXT = { fD: "fT", fB: "fV", fV: "fSave" };
const acState = { fD: { list: [], at: 0 }, fB: { list: [], at: 0 }, fV: { list: [], at: 0 } };

function canon(id, raw) {
  const v = raw.trim(); if (!v) return "";
  return pools[id].find(x => x.toLowerCase() === v.toLowerCase()) || v;
}

function acMatches(id) {
  const q = $(id).value.trim().toLowerCase(), f = freq[AC_KEY[id]];
  const byUse = (a, b) => (f[b] || 0) - (f[a] || 0) || a.localeCompare(b);
  if (!q) return [...pools[id]].sort(byUse).slice(0, 6);
  const score = x => { const l = x.toLowerCase(); return l.startsWith(q) ? 0 : l.split(/[\s\-/]+/).some(w => w.startsWith(q)) ? 1 : l.includes(q) ? 2 : 9; };
  return pools[id].map(x => [x, score(x)]).filter(a => a[1] < 9).sort((a, b) => a[1] - b[1] || byUse(a[0], b[0])).slice(0, 6).map(a => a[0]);
}

function acShow(id) {
  const st = acState[id], ul = $("s" + id), inp = $(id);
  st.list = acMatches(id); st.at = Math.min(st.at, Math.max(0, st.list.length - 1));
  const typed = inp.value.trim() !== "";
  if (!st.list.length) { acHide(id); return; }
  ul.innerHTML = st.list.map((x, i) => `<li role="option" id="o${id}${i}" data-v="${esc(x)}" aria-selected="${i === st.at}"><span>${esc(x)}</span>${i === st.at && typed ? "<small>Enter ↵</small>" : ""}</li>`).join("");
  ul.hidden = false; inp.setAttribute("aria-expanded", "true"); inp.setAttribute("aria-activedescendant", "o" + id + st.at);
}
function acHide(id) { $("s" + id).hidden = true; $(id).setAttribute("aria-expanded", "false"); $(id).removeAttribute("aria-activedescendant"); }
function acPick(id, v) {
  $(id).value = v; acHide(id);
  const nx = $(AC_NEXT[id]); nx.focus(); if (nx.select) nx.select();
}

// Time field: Enter moves on to Beer type instead of saving the form.
$("fT").addEventListener("keydown", ev => {
  if (ev.key === "Enter") { ev.preventDefault(); $("fB").focus(); }
});

for (const id of Object.keys(AC_KEY)) {
  const inp = $(id), ul = $("s" + id);
  inp.addEventListener("input", () => { acState[id].at = 0; acShow(id); });
  inp.addEventListener("focus", () => { acState[id].at = 0; acShow(id); });
  inp.addEventListener("blur", () => setTimeout(() => acHide(id), 120));
  inp.addEventListener("keydown", ev => {
    const st = acState[id], open = !ul.hidden && st.list.length;
    if (ev.key === "ArrowDown" && open) { ev.preventDefault(); st.at = (st.at + 1) % st.list.length; acShow(id); }
    else if (ev.key === "ArrowUp" && open) { ev.preventDefault(); st.at = (st.at - 1 + st.list.length) % st.list.length; acShow(id); }
    else if (ev.key === "Escape") acHide(id);
    else if (ev.key === "Enter") {
      ev.preventDefault();
      const typed = inp.value.trim();
      if (typed && open) acPick(id, st.list[st.at]);
      else acPick(id, typed);
    }
  });
  ul.addEventListener("mousedown", ev => ev.preventDefault());
  ul.addEventListener("click", ev => { const li = ev.target.closest("li"); if (li) acPick(id, li.dataset.v); });
}

/* ───────────── Start ───────────── */

render(); route();
setAdmin(isAdmin);
const withTimeout = (p, ms, what) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(what)), ms))]);
try {
  if (CONFIG_ERR) throw new Error("CONFIG");
  store = DEMO ? demoStore() : await withTimeout(firebaseStore(), 15000, "FIREBASE_LOAD");
  let got = false;
  const timer = setTimeout(() => { if (!got) setStatus("Can't reach the database yet. Check the projectId in config.js and that Firestore is created. Still trying…"); }, 10000);
  store.subscribe(
    list => { days = new Map(list); got = true; clearTimeout(timer); setStatus(DEMO ? "Demo mode: sample data. Connect Firebase in config.js to go live." : "", DEMO); render(); },
    c => { cfg = { drinkers: c.drinkers || [], types: c.types || [], vessels: c.vessels || [] }; renderLists(); },
    e => { clearTimeout(timer); setStatus(e?.code === "permission-denied" ? "The database said no. Paste the rules from firestore.rules into Firestore → Rules and click Publish." : "Couldn't load the scoreboard (" + (e?.code || e?.message || "unknown error") + "). Refresh to try again."); }
  );
} catch (e) {
  const m = String(e?.message || e);
  if (CONFIG_ERR && /fetch|load|import/i.test(CONFIG_ERR) && !/Unexpected|export/i.test(CONFIG_ERR)) setStatus("Couldn't find config.js. Make sure it's uploaded next to index.html (same folder, all lowercase).");
  else if (CONFIG_ERR) setStatus("There's a typo in config.js: " + CONFIG_ERR + ". Compare it with the example in the README.");
  else if (m === "FIREBASE_LOAD" || m.includes("gstatic")) setStatus("Couldn't download Firebase. Check your internet connection or ad blocker, then refresh.");
  else setStatus("Couldn't connect to the database: " + m + ". Check the values in config.js.");
}
