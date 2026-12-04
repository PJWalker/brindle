/* Keeper's Desk — Markdown-backed, single-screen GM desk with automatic cross-linking and pop-out cards. */
(() => {
"use strict";

const PLAY_KEY = "keepersdesk.v2.play";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = (p) => p + "-" + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
const byId = (arr, id) => (arr || []).find((x) => x.id === id);
const nowIso = () => new Date().toISOString();
const hhmm = (iso) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const trunc = (s, n) => (s && s.length > n ? s.slice(0, n - 1) + "…" : s || "");

let DATA = { systems: [], settings: [], mysteries: [] };
let STATE = { play: {}, ui: {} };
let XREF = null;
let popStack = [];
let lastRoute = "#/play";

function loadPlay() {
  try {
    const raw = localStorage.getItem(PLAY_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d && typeof d === "object") {
        d.play ||= {};
        d.ui ||= {};
        return d;
      }
    }
  } catch (e) { console.warn("play load failed", e); }
  return { play: {}, ui: {} };
}

let saveTimer;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(PLAY_KEY, JSON.stringify(STATE)); } catch (e) { /* ignore */ }
  }, 120);
}
function commit() { save(); render(); }

const M = () => byId(DATA.mysteries, STATE.ui.activeMysteryId) || DATA.mysteries[0];
const SET = (m = M()) => (m && byId(DATA.settings, m.settingId)) || DATA.settings[0];
const SYS = (st = SET()) => (st && byId(DATA.systems, st.systemId)) || DATA.systems[0];
const allNpcs = (m = M()) => [...(m?.npcs || []), ...(SET(m)?.npcs || [])];
const npcById = (id, m = M()) => byId(allNpcs(m), id);
const allLocs = (m = M()) => [...(SET(m)?.locations || []), ...(m?.locations || [])];
const locById = (id, m = M()) => byId(allLocs(m), id);
const castOf = (m = M()) => {
  if (!m) return [];
  const folk = (m.featuredTownsfolk || []).map((id) => byId(SET(m)?.npcs, id)).filter(Boolean);
  return [...m.npcs, ...folk.filter((f) => !m.npcs.some((n) => n.id === f.id))];
};
const isSuspect = (id, m = M()) => (m?.suspects || []).includes(id);

function P(m = M()) {
  if (!m) return null;
  const p = (STATE.play[m.id] ||= {});
  p.found ||= {}; p.ticks ||= {}; p.log ||= []; p.theories ||= []; p.asked ||= {}; p.seen ||= {};
  p.scene ||= { locationId: m.openingLocationId || "", npcs: [] };
  p.session ||= 1;
  return p;
}
const isSeen = (id) => !!P()?.seen[id];
function log(text, kind = "note") {
  const p = P(); if (!p) return;
  p.log.unshift({ id: uid("l"), at: nowIso(), text, kind, session: p.session });
}

/* ---------------- Formatting & Cross-linking ---------------- */
const L = (text, selfId = "") => window.BRINDLE_MD.linkify(text, selfId, XREF);
const npcName = (id) => npcById(id)?.name || (id ? "Unknown" : "–");
const locName = (id) => locById(id)?.name || "";

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("show"), 2000);
}

function npcChip(id) {
  const n = npcById(id);
  if (!n) return "";
  return `<a class="chip" href="#/npc/${esc(id)}" data-act="pop" data-kind="npc" data-id="${esc(id)}">${esc(n.name)}${isSuspect(id) ? " ·<b>S</b>" : ""}</a>`;
}
function locChip(id) {
  const l = locById(id);
  if (!l) return "";
  return `<a class="chip" href="#/loc/${esc(id)}" data-act="pop" data-kind="loc" data-id="${esc(id)}">${esc(l.name)}</a>`;
}
function clueChip(id) {
  const c = byId(M()?.clues, id);
  if (!c) return "";
  const f = P().found[id];
  return `<a class="chip ${c.type === "void" ? "void" : ""} ${f ? "found" : ""}" href="#/clue/${esc(id)}" data-act="pop" data-kind="clue" data-id="${esc(id)}" title="${esc(c.text)}">${f ? "✓ " : ""}${esc(trunc(c.text, 44))}</a>`;
}
function block(label, html, cls = "") {
  return html ? `<div class="section-label">${esc(label)}</div><div class="pre ${cls}">${html}</div>` : "";
}
function lookSoundHtml(n) {
  const parts = [];
  if (n.look) parts.push(`<span class="ls-tag">Look</span>${esc(n.look)}`);
  if (n.sound) parts.push(`<span class="ls-tag">Sound</span>${esc(n.sound)}`);
  return parts.length ? `<div class="look-sound">${parts.join("<br>")}</div>` : "";
}

/* ---------------- Navigation ---------------- */
const NAV = [
  { to: "#/play", label: "Session", short: "Play", tab: true },
  { to: "#/mystery/overview", label: "Dossier", short: "Case", tab: true, match: "#/mystery/overview" },
  { to: "#/mystery/cast", label: "Cast", short: "Cast", tab: true },
  { to: "#/mystery/clues", label: "Clues", count: () => `${Object.keys(P()?.found || {}).filter((k) => byId(M()?.clues, k)).length}/${M()?.clues.length || 0}` },
  { to: "#/mystery/threats", label: "Threats" },
  { to: "#/mystery/solutions", label: "Solutions" },
  { to: "#/mystery/web", label: "Web" },
  { to: "#/town/map", label: "Town", short: "Town", tab: true, match: "#/town" },
  { to: "#/rules", label: "Rules", short: "Rules", tab: true },
];

function renderNav(hash) {
  const isAct = (it) => hash === it.to || (it.match && hash.startsWith(it.match)) || (it.to !== "#/mystery/overview" && hash.startsWith(it.to));
  $("#topnav").innerHTML = NAV.map((it) =>
    `<a href="${it.to}" class="${isAct(it) ? "active" : ""}">${esc(it.label)}${it.count ? `<span class="count">${esc(it.count())}</span>` : ""}</a>`
  ).join("");
  $("#tabbar").innerHTML = NAV.filter((i) => i.tab).map((it) => {
    const on = isAct(it) || (it.to === "#/mystery/overview" && hash.startsWith("#/mystery/") && !hash.startsWith("#/mystery/cast"));
    return `<a href="${it.to}" class="${on ? "active" : ""}">${esc(it.short)}</a>`;
  }).join("");
  const m = M();
  if (m) {
    $("#brandTitle").textContent = m.title;
    document.title = `${m.title} — ${SET(m)?.name || ""}`;
  }
}

function render() {
  const hash = location.hash || "#/play";
  const parts = hash.slice(2).split("/");

  // Entity deep links open as pop-outs over the last view
  if (["npc", "loc", "clue", "threat"].includes(parts[0]) && parts[1]) {
    const targetId = decodeURIComponent(parts[1]);
    if (!render._renderedBase) {
      renderRoute(lastRoute);
      render._renderedBase = true;
    }
    openPop(parts[0], targetId, { push: false });
    return;
  }

  lastRoute = hash;
  render._renderedBase = true;
  renderRoute(hash);
}

function renderRoute(hash) {
  const parts = hash.slice(2).split("/");
  renderNav(hash);
  const main = $("#main");
  let html;
  try {
    switch (parts[0]) {
      case "play": html = vPlay(); break;
      case "mystery": html = vMystery(parts[1] || "overview"); break;
      case "town": html = vTown(parts[1] || "map"); break;
      case "rules": html = vRules(); break;
      default: html = vPlay();
    }
  } catch (e) {
    console.error(e);
    html = `<div class="card"><h2>Error</h2><p class="pre">${esc(e.stack || e)}</p></div>`;
  }
  main.innerHTML = html;
  initTownMap();
}

function suggestBtns(kind, id) {
  const seenBtn = kind === "npc"
    ? `<button type="button" class="btn xs-btn seen-btn ${isSeen(id) ? "on" : ""}" data-act="seen-toggle" data-id="${esc(id)}">${isSeen(id) ? "✓ Seen" : "Seen"}</button>`
    : "";
  return `<div class="card-actions">
    ${seenBtn}
    <button type="button" class="btn xs-btn" data-act="suggest-clue" data-kind="${kind}" data-id="${esc(id)}">Clue</button>
    <button type="button" class="btn xs-btn" data-act="suggest-comp" data-kind="${kind}" data-id="${esc(id)}">Complication</button>
  </div>`;
}

/* ---------------- Views: Session (#/play) ---------------- */
function vPlay() {
  const m = M(), p = P();
  const found = (id) => !!p.found[id];
  const filter = STATE.ui.clueFilter || "open";
  const clues = m.clues.filter((c) => filter === "all" || (filter === "open" ? !found(c.id) && c.type !== "void" : filter === "found" ? found(c.id) : c.type === "void"));
  const nFound = m.clues.filter((c) => found(c.id) && c.type !== "void").length;
  const nClue = m.clues.filter((c) => c.type !== "void").length;
  const nVoid = m.clues.filter((c) => found(c.id) && c.type === "void").length;
  const sc = p.scene;
  const sceneLoc = locById(sc.locationId);
  const scenePaint = sceneLoc ? [...(sceneLoc.paint || []), ...m.paint.filter((q) => q.locationId === sceneLoc.id && !(sceneLoc.paint || []).includes(q.q)).map((q) => q.q)] : [];

  return `
  <div class="view-bar">
    <div class="grow"><h1 class="view-title">${esc(m.title)} <span class="view-meta">Session ${p.session} · Complexity ${m.complexity}</span></h1></div>
    <div class="btn-row">
      <button class="btn primary" data-act="theorize">Theorise</button>
      <button class="btn" data-act="happening">Town life</button>
      <button class="btn" data-act="complication">Complication</button>
      <button class="btn" data-act="recap">Recap</button>
      <button class="btn" data-act="new-session">New session</button>
    </div>
  </div>

  <div class="fit-grid fit-cols-3">
    <div class="card fit">
      <div class="card-head">
        <h3>${sceneLoc ? `<a class="card-title-link" href="#/loc/${esc(sceneLoc.id)}" data-act="pop" data-kind="loc" data-id="${esc(sceneLoc.id)}">${esc(sceneLoc.name)}</a>` : "Scene"}</h3>
        ${sceneLoc ? `<button class="btn xs-btn" data-act="suggest-clue" data-kind="loc" data-id="${esc(sceneLoc.id)}">Clue</button><button class="btn xs-btn" data-act="suggest-comp" data-kind="loc" data-id="${esc(sceneLoc.id)}">Complication</button>` : ""}
        <button class="btn sm" data-act="scene-edit">Set</button>
      </div>
      <div class="card-scroll scene-detail">
        ${sceneLoc ? `
          <div class="pre" style="margin-bottom:6px">${L(sceneLoc.desc, sceneLoc.id)}</div>
          ${sceneLoc.details ? `<div class="section-label">Keeper's eye</div><div class="pre" style="margin-bottom:6px">${L(sceneLoc.details, sceneLoc.id)}</div>` : ""}
          ${scenePaint.length ? `<div class="section-label">Paint the scene</div>${scenePaint.map((q) => `<div class="quote">${L(q, sceneLoc.id)}</div>`).join("")}` : ""}
          ${(sceneLoc.townLife || []).length ? `<div class="section-label">Town life</div><ul class="steps">${sceneLoc.townLife.map((t) => `<li>${L(t, sceneLoc.id)}</li>`).join("")}</ul>` : ""}
          ${(sceneLoc.areas || []).length ? `<div class="section-label">Rooms &amp; decks</div><ul class="list">${sceneLoc.areas.map((a) => `<li><div class="body xs"><b>${esc(a.name)}</b> — ${L(a.desc, sceneLoc.id)}</div></li>`).join("")}</ul>` : ""}
        ` : `<div class="small" style="margin-bottom:6px">Opening: ${locChip(m.openingLocationId)}</div>`}
        <div class="section-label">On stage (${sc.npcs.length})</div>
        ${sc.npcs.length ? sc.npcs.map((id) => sceneCueCard(npcById(id))).join("") : `<div class="xs" style="font-style:italic">No one on stage.</div>`}
      </div>
    </div>

    <div class="card fit">
      <div class="card-head">
        <h3>Clues <span class="xs sans">${nFound}/${nClue}${nVoid ? ` · ${nVoid} void` : ""}</span></h3>
        <div class="seg-ctl">${[["open", "Open"], ["found", "Found"], ["void", "Void"], ["all", "All"]].map(([k, l]) =>
          `<button class="${filter === k ? "on" : ""}" data-act="clue-filter" data-v="${k}">${l}</button>`).join("")}</div>
      </div>
      <div class="card-scroll">
        <ul class="list">${clues.map((c) => clueRow(c)).join("") || `<li class="small">None.</li>`}</ul>
      </div>
    </div>

    <div class="fit-col">
      <div class="card shrink">
        <div class="card-head"><h3>Threats</h3><a class="btn sm ghost" href="#/mystery/threats">All</a></div>
        ${m.threats.map((t) => threatRow(t, true)).join("")}
      </div>

      <div class="card fit">
        <div class="card-head"><h3>Casebook</h3></div>
        <form class="inline-input" data-form="log"><input type="text" name="text" placeholder="Note…" autocomplete="off"><button class="btn sm primary">Add</button></form>
        <div class="card-scroll">
          <ul class="log">${p.log.map((e) => `<li class="k-${esc(e.kind)}"><span class="t">${esc(hhmm(e.at))}</span><span class="x">${L(e.text)}</span><button data-act="log-del" data-id="${esc(e.id)}" aria-label="Delete">×</button></li>`).join("")}</ul>
        </div>
      </div>
    </div>
  </div>`;
}

function sceneCueCard(n) {
  if (!n) return "";
  return `<div class="cue-item tap" data-act="pop" data-kind="npc" data-id="${esc(n.id)}">
    <div class="cue-head">
      <a class="card-title-link" href="#/npc/${esc(n.id)}" data-act="pop" data-kind="npc" data-id="${esc(n.id)}"><b>${esc(n.name)}</b></a>
      <span class="xs">${esc(n.role || "")}</span>
      <button type="button" class="drop" data-act="scene-drop" data-id="${esc(n.id)}" aria-label="Remove">×</button>
    </div>
    ${lookSoundHtml(n)}
    ${n.quote ? `<div class="quote clamp-1">“${esc(n.quote)}”</div>` : ""}
    ${suggestBtns("npc", n.id)}
  </div>`;
}

function clueRow(c) {
  const f = P().found[c.id];
  return `<li class="${f ? "done" : ""}">
    <button class="check ${c.type === "void" ? "void" : ""} ${f ? "on" : ""}" data-act="clue-toggle" data-id="${esc(c.id)}" aria-label="Found">✓</button>
    <div class="body">
      <div class="clue-text" data-act="pop" data-kind="clue" data-id="${esc(c.id)}">${c.type === "void" ? `<span class="badge void">Void</span> ` : ""}${esc(c.text)}</div>
      <div class="meta">${f
        ? `Found${f.by ? " by " + esc(f.by) : ""}${f.where ? " · " + esc(locName(f.where)) : ""}${f.note ? " · " + esc(f.note) : ""}`
        : [...(c.where || []).map((id) => `@ ${locName(id)}`), ...(c.points || []).map((id) => `→ ${npcName(id)}`)].map(esc).join(" · ")}</div>
    </div>
  </li>`;
}

function clockSvg(t, ticks, cls = "") {
  const n = Math.max(1, t.segments || 4), r = 28, cx = 32, cy = 32;
  let segs = "";
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
    const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0), x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
    const large = a1 - a0 > Math.PI ? 1 : 0;
    segs += n === 1
      ? `<circle class="seg ${ticks > 0 ? "on" : ""}" cx="32" cy="32" r="28"/>`
      : `<path class="seg ${i < ticks ? "on" : ""}" d="M${cx},${cy} L${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 ${large} 1 ${x1.toFixed(2)},${y1.toFixed(2)} Z"/>`;
  }
  return `<svg class="clock ${cls}" viewBox="0 0 64 64" data-act="tick" data-id="${esc(t.id)}" role="button" aria-label="Advance ${esc(t.name)}">${segs}<circle class="ring" cx="32" cy="32" r="28"/></svg>`;
}

function threatRow(t, compact) {
  const ticks = P().ticks[t.id] || 0;
  const curStep = ticks && t.steps?.[ticks - 1] ? t.steps[ticks - 1] : "";
  const nextStep = t.steps?.[ticks] || "";
  return `<div class="threat">
    ${clockSvg(t, ticks)}
    <div class="body">
      <div style="display:flex;gap:5px;align-items:center">
        <a href="#/threat/${esc(t.id)}" class="serif" style="font-weight:700;font-size:.9rem;text-decoration:none" data-act="pop" data-kind="threat" data-id="${esc(t.id)}">${esc(t.name)}</a>
        <span class="xs sans">${ticks}/${t.segments}</span>
        <button class="btn sm ghost" style="margin-left:auto" data-act="untick" data-id="${esc(t.id)}" aria-label="Back">−</button>
      </div>
      ${curStep ? `<div class="xs clamp-1"><b>Now:</b> ${L(curStep, t.id)}</div>` : ""}
      ${nextStep ? `<div class="xs clamp-1">Next: ${L(nextStep, t.id)}</div>` : (!compact ? `<div class="xs clamp-2">${L(t.desc, t.id)}</div>` : "")}
    </div>
  </div>`;
}

/* ---------------- Views: Mystery ---------------- */
function vMystery(tab) {
  switch (tab) {
    case "cast": return vCast();
    case "clues": return vClues();
    case "threats": return vThreats();
    case "solutions": return vSolutions();
    case "web": return vWeb();
    default: return vOverview();
  }
}

function vOverview() {
  const m = M(), p = P();
  const dossierCards = [
    { key: "backstory", title: "Backstory", preview: m.backstory },
    { key: "timeline", title: "That Night", preview: m.timeline.map((x) => `${x.time} ${x.text}`).join(" · ") },
    { key: "study", title: "Albert's Study", preview: m.study },
    { key: "voidThread", title: "The Void Thread", preview: m.voidThread },
  ];
  return `
  <div class="view-bar">
    <div class="grow"><h1 class="view-title">${esc(m.title)} <span class="view-meta">Complexity ${m.complexity}</span></h1></div>
    <div class="btn-row">
      <button class="btn" data-act="pop" data-kind="section" data-id="hook">Hook</button>
      <button class="btn" data-act="pop" data-kind="section" data-id="complications">Complications (${m.complications.length})</button>
    </div>
  </div>

  <div class="fit-grid fit-cols-2">
    <div class="fit-col">
      <div class="card shrink tap" data-act="pop" data-kind="section" data-id="hook">
        <div class="card-head"><h3><a class="card-title-link" href="javascript:void 0" data-act="pop" data-kind="section" data-id="hook">Opening &amp; Hook</a></h3></div>
        <div class="small" style="margin-bottom:4px">${L(m.presenting)}</div>
        <div class="quote clamp-3">${L(m.hook)}</div>
        <div class="section-label">Establishing question</div>
        <div class="small">${L(m.establishing)}</div>
      </div>

      <div class="card-grid g-2">
        ${dossierCards.map((c) => `
          <div class="card tap" data-act="pop" data-kind="section" data-id="${c.key}">
            <div class="card-head"><h3><a class="card-title-link" href="javascript:void 0" data-act="pop" data-kind="section" data-id="${c.key}">${esc(c.title)}</a></h3></div>
            <div class="small clamp-3">${esc(c.preview)}</div>
          </div>
        `).join("")}
      </div>
    </div>

    <div class="fit-col">
      <div class="card shrink">
        <div class="card-head"><h3>Deceased &amp; Suspects</h3><a class="btn sm ghost" href="#/mystery/cast">Full cast</a></div>
        <div class="chips" style="margin-bottom:6px">${m.victimId ? `<span class="badge">Deceased</span>${npcChip(m.victimId)}` : ""}</div>
        <div class="chips">${(m.suspects || []).map(npcChip).join("")}</div>
      </div>

      <div class="card shrink">
        <div class="card-head"><h3>Key Locations</h3><a class="btn sm ghost" href="#/town/map">Map</a></div>
        <div class="chips">${allLocs().filter((l) => m.locations.includes(l) || m.clues.some((c) => (c.where || []).includes(l.id)) || m.paint.some((q) => q.locationId === l.id)).map((l) => locChip(l.id)).join("")}</div>
      </div>

      <div class="card fit">
        <div class="card-head"><h3>Paint the Scene</h3></div>
        <div class="card-scroll">
          <ul class="list">${m.paint.map((q, i) => `
            <li>
              <button class="check ${p.asked[i] ? "on" : ""}" data-act="paint-ask" data-i="${i}" aria-label="Asked">✓</button>
              <div class="body">
                <div class="small">${L(q.q)}</div>
                ${q.locationId ? `<div class="meta">${locChip(q.locationId)}</div>` : ""}
              </div>
            </li>`).join("")}</ul>
        </div>
      </div>
    </div>
  </div>`;
}

function vCast() {
  const m = M(), f = STATE.ui.castFilter || "case";
  let list;
  if (f === "suspects") list = castOf().filter((n) => isSuspect(n.id));
  else if (f === "town") list = SET().npcs;
  else if (f === "all") list = allNpcs();
  else list = m.npcs;

  return `
  <div class="view-bar">
    <h1 class="view-title">Cast <span class="view-meta">${list.length}</span></h1>
    <div class="seg-ctl">${[["case", "Case"], ["suspects", "Suspects"], ["town", "Townsfolk"], ["all", "All"]].map(([k, l]) =>
      `<button class="${f === k ? "on" : ""}" data-act="cast-filter" data-v="${k}">${l}</button>`).join("")}</div>
  </div>
  <div class="card-grid g-4">${list.map(npcCard).join("")}</div>`;
}

function npcCard(n) {
  const m = M();
  const tags = [
    n.id === m.victimId ? `<span class="badge">Deceased</span>` : "",
    isSuspect(n.id) ? `<span class="badge suspect">Suspect</span>` : "",
  ].filter(Boolean).join(" ");
  return `<div class="card tap" data-act="pop" data-kind="npc" data-id="${esc(n.id)}">
    <div class="card-head"><h3><a class="card-title-link" href="#/npc/${esc(n.id)}" data-act="pop" data-kind="npc" data-id="${esc(n.id)}">${esc(n.name)}</a></h3>${tags}</div>
    <div class="xs" style="margin-bottom:3px;font-style:italic">${esc(n.role || "")}</div>
    ${lookSoundHtml(n)}
    ${n.quote ? `<div class="quote clamp-1">“${esc(n.quote)}”</div>` : ""}
    ${suggestBtns("npc", n.id)}
  </div>`;
}

function vClues() {
  const m = M();
  const normal = m.clues.filter((c) => c.type !== "void");
  const voids = m.clues.filter((c) => c.type === "void");
  const nFound = normal.filter((c) => P().found[c.id]).length;
  const vFound = voids.filter((c) => P().found[c.id]).length;
  return `
  <div class="view-bar">
    <h1 class="view-title">Clues <span class="view-meta">${nFound}/${normal.length} found · ${vFound}/${voids.length} void</span></h1>
  </div>
  <div class="fit-grid fit-cols-2">
    <div class="card fit">
      <div class="card-head"><h3>Clues</h3></div>
      <div class="card-scroll"><ul class="list">${normal.map(clueRow).join("")}</ul></div>
    </div>
    <div class="card fit">
      <div class="card-head"><h3>Void Clues</h3></div>
      <div class="card-scroll"><ul class="list">${voids.map(clueRow).join("")}</ul></div>
    </div>
  </div>`;
}

function vThreats() {
  const m = M();
  return `
  <div class="view-bar"><h1 class="view-title">Threats</h1></div>
  <div class="card-grid g-2">
    ${m.threats.map((t) => {
      const ticks = P().ticks[t.id] || 0;
      return `<div class="card tap" data-act="pop" data-kind="threat" data-id="${esc(t.id)}">
        <div class="threat" style="padding:0;border:0">
          ${clockSvg(t, ticks, "lg")}
          <div class="body">
            <div style="display:flex;gap:6px;align-items:center">
              <h3 style="margin:0"><a class="card-title-link" href="#/threat/${esc(t.id)}" data-act="pop" data-kind="threat" data-id="${esc(t.id)}">${esc(t.name)}</a></h3>
              <span class="xs sans">${ticks}/${t.segments}</span>
              <button class="btn sm ghost" style="margin-left:auto" data-act="untick" data-id="${esc(t.id)}" aria-label="Back">−</button>
            </div>
            <div class="small clamp-2" style="margin-top:3px">${L(t.desc, t.id)}</div>
            <ol class="steps">${t.steps.map((s, i) => `<li class="${i < ticks ? "on" : ""}">${L(s, t.id)}</li>`).join("")}</ol>
          </div>
        </div>
      </div>`;
    }).join("")}
  </div>`;
}

function vSolutions() {
  const m = M(), p = P();
  return `
  <div class="view-bar">
    <h1 class="view-title">Possible Solutions <span class="view-meta">${m.solutions.length} theories · Complexity ${m.complexity}</span></h1>
    <button class="btn primary" data-act="theorize">Theorise</button>
  </div>
  <div class="card-grid g-3">
    ${m.solutions.map((s) => {
      const have = s.clues.filter((id) => p.found[id]).length;
      const mod = have - m.complexity;
      return `<div class="card tap" data-act="pop" data-kind="solution" data-id="${esc(s.id)}">
        <div class="card-head">
          <h3><a class="card-title-link" href="javascript:void 0" data-act="pop" data-kind="solution" data-id="${esc(s.id)}">${esc(s.title)}</a></h3>
          <span class="badge">${have}/${s.clues.length} · ${mod >= 0 ? "+" : ""}${mod}</span>
        </div>
        <div class="xs" style="margin-bottom:4px"><b>${s.culprit ? esc(npcName(s.culprit)) : "No single culprit"}</b></div>
        <div class="small clamp-2">${esc(s.motive)}</div>
      </div>`;
    }).join("")}
  </div>`;
}

/* ---------------- Relationship Web (Force-Directed) ---------------- */
const KIND_DASH = { family: "", romance: "2 4", money: "9 4", conflict: "14 4 2 4", ally: "", void: "2 4 9 4", other: "1 3" };
const dashLine = (k, important) => `<svg width="24" height="8" aria-hidden="true"><line x1="0" y1="4" x2="24" y2="4" stroke="currentColor" stroke-width="${important ? 4 : 1.25}" stroke-dasharray="${KIND_DASH[k] ?? ""}"/></svg>`;

function forceLayout(ids, rels, { W, H, pinId = null, padX = 56, padY = 48, iters = 150 }) {
  const cx = W / 2, cy = H / 2;
  const n = ids.length;
  const pos = {};
  const disp = {};
  const golden = Math.PI * (3 - Math.sqrt(5));
  const initR = Math.min(W - padX * 2, H - padY * 2) * 0.36;

  ids.forEach((id, i) => {
    if (id === pinId) {
      pos[id] = { x: cx, y: cy };
    } else {
      const a = i * golden;
      const r = initR * (0.45 + 0.55 * Math.sqrt((i + 1) / Math.max(1, n)));
      pos[id] = { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
    }
    disp[id] = { x: 0, y: 0 };
  });

  const area = (W - padX * 2) * (H - padY * 2);
  const k = Math.sqrt(area / Math.max(2, n)) * 0.88;
  const validEdges = rels.filter((r) => pos[r.a] && pos[r.b] && r.a !== r.b);

  for (let step = 0; step < iters; step++) {
    const temp = Math.max(1.2, (Math.min(W, H) * 0.14) * (1 - step / iters));
    for (const id of ids) { disp[id].x = 0; disp[id].y = 0; }

    // Pairwise repulsion
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const u = ids[i], v = ids[j];
        let dx = pos[u].x - pos[v].x, dy = pos[u].y - pos[v].y;
        let d = Math.hypot(dx, dy);
        if (d < 0.01) { dx = (i - j) * 0.1 || 0.1; dy = 0.1; d = Math.hypot(dx, dy); }
        const f = (k * k) / d;
        const fx = (dx / d) * f, fy = (dy / d) * f;
        disp[u].x += fx; disp[u].y += fy;
        disp[v].x -= fx; disp[v].y -= fy;
      }
    }

    // Spring attraction along edges (important relationships pull tighter)
    for (const r of validEdges) {
      const u = r.a, v = r.b;
      const dx = pos[u].x - pos[v].x, dy = pos[u].y - pos[v].y;
      const d = Math.hypot(dx, dy) || 0.01;
      const target = r.important ? k * 0.72 : k * 1.05;
      const strength = r.important ? 1.45 : 0.75;
      const f = ((d - target) * d / Math.max(1, k)) * strength;
      const fx = (dx / d) * f, fy = (dy / d) * f;
      disp[u].x -= fx; disp[u].y -= fy;
      disp[v].x += fx; disp[v].y += fy;
    }

    // Gentle gravity toward center so disconnected/outer nodes stay balanced
    for (const id of ids) {
      if (id === pinId) continue;
      disp[id].x += (cx - pos[id].x) * 0.08;
      disp[id].y += (cy - pos[id].y) * 0.08;
      const len = Math.hypot(disp[id].x, disp[id].y) || 1;
      const move = Math.min(len, temp);
      pos[id].x = Math.max(padX, Math.min(W - padX, pos[id].x + (disp[id].x / len) * move));
      pos[id].y = Math.max(padY, Math.min(H - padY, pos[id].y + (disp[id].y / len) * move));
    }
  }
  return pos;
}

function npcWebSvg(centerId) {
  const m = M();
  const directRels = m.relationships.filter((r) => r.a === centerId || r.b === centerId);
  if (!directRels.length) return "";
  const others = [...new Set(directRels.map((r) => (r.a === centerId ? r.b : r.a)))].filter((oid) => npcById(oid));
  if (!others.length) return "";
  const ids = [centerId, ...others];
  const idSet = new Set(ids);
  // Include ties among neighbors too so clusters emerge naturally
  const rels = m.relationships.filter((r) => idSet.has(r.a) && idSet.has(r.b));
  const W = 540, H = 280;
  const pos = forceLayout(ids, rels, { W, H, pinId: centerId, padX: 52, padY: 42, iters: 140 });
  const pairCount = {};
  const edges = rels.map((r) => {
    const A = pos[r.a], B = pos[r.b]; if (!A || !B) return "";
    const isDirect = r.a === centerId || r.b === centerId;
    const key = [r.a, r.b].sort().join("|");
    const k = (pairCount[key] = (pairCount[key] || 0) + 1) - 1;
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1;
    const off = k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 26;
    const qx = mx - (dy / len) * off, qy = my + (dx / len) * off;
    const lx = 0.25 * A.x + 0.5 * qx + 0.25 * B.x, ly = 0.25 * A.y + 0.5 * qy + 0.25 * B.y;
    return `<g opacity="${isDirect ? "1" : "0.45"}"><path class="web-edge ${r.important ? "important" : ""}" stroke="currentColor" stroke-dasharray="${KIND_DASH[r.kind] ?? ""}" d="M${A.x.toFixed(1)},${A.y.toFixed(1)} Q${qx.toFixed(1)},${qy.toFixed(1)} ${B.x.toFixed(1)},${B.y.toFixed(1)}"/>${isDirect ? `<text class="web-elabel" x="${lx.toFixed(1)}" y="${(ly - 2).toFixed(1)}">${esc(trunc(r.label, 24))}</text>` : ""}</g>`;
  }).join("");
  const centerNpc = npcById(centerId);
  const centerShort = (centerNpc?.name || "").replace(/^(Sheriff|Deputy|Dr\.|Cpl\.)\s+/, "").split(" ")[0];
  const nodes = ids.map((id) => {
    const n = npcById(id), q = pos[id]; if (!n || !q) return "";
    const isCenter = id === centerId;
    const ncls = isCenter ? "center" : (id === m.victimId ? "victim" : isSuspect(id) ? "suspect" : byId(SET().npcs, id) ? "townsfolk" : "cast");
    const short = n.name.replace(/^(Sheriff|Deputy|Dr\.|Cpl\.)\s+/, "").split(" ")[0];
    return `<g class="web-node ${ncls}" ${isCenter ? "" : `data-act="pop" data-kind="npc" data-id="${esc(id)}"`}>
      <circle cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="${isCenter ? 19 : 13}"/>
      ${isCenter ? `<text class="center-init" x="${q.x.toFixed(1)}" y="${q.y.toFixed(1)}">${esc(centerShort.slice(0, 2).toUpperCase())}</text>` : ""}
      <text x="${q.x.toFixed(1)}" y="${(q.y + (isCenter ? 31 : 25)).toFixed(1)}">${esc(short)}</text>
    </g>`;
  }).join("");
  return `<div class="npc-web-wrap"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Relationships of ${esc(centerNpc?.name || "")}">${edges}${nodes}</svg></div>
    <div class="legend" style="margin-bottom:6px"><span>${dashLine("family", true)}important</span><span>${dashLine("ally", false)}connection</span></div>`;
}

function vWeb() {
  const m = M(), showSecret = STATE.ui.webSecrets !== false, sel = STATE.ui.webSel;
  const rels = m.relationships.filter((r) => showSecret || !r.secret);
  const linkedIds = new Set(m.relationships.flatMap((r) => [r.a, r.b]));
  const ids = [...castOf().map((n) => n.id), ...linkedIds].filter((id, i, a) => linkedIds.has(id) && a.indexOf(id) === i && npcById(id));
  const W = 780, H = 620;
  const center = ids.includes(m.victimId) ? m.victimId : null;
  const pos = forceLayout(ids, rels, { W, H, pinId: center, padX: 62, padY: 56, iters: 180 });
  const pairCount = {};
  const edges = rels.map((r) => {
    const A = pos[r.a], B = pos[r.b]; if (!A || !B) return "";
    const key = [r.a, r.b].sort().join("|"); const k = (pairCount[key] = (pairCount[key] || 0) + 1) - 1;
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1;
    const off = (k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 38) + 12;
    const qx = mx - (dy / len) * off, qy = my + (dx / len) * off;
    const lx = 0.25 * A.x + 0.5 * qx + 0.25 * B.x, ly = 0.25 * A.y + 0.5 * qy + 0.25 * B.y;
    const dim = sel && r.a !== sel && r.b !== sel ? "web-dim" : "";
    const showLabel = sel ? !dim : STATE.ui.webLabels;
    return `<g class="${dim}"><path class="web-edge ${r.important ? "important" : ""}" stroke="currentColor" stroke-dasharray="${KIND_DASH[r.kind] ?? KIND_DASH.other}" data-kind="${esc(r.kind || "other")}" d="M${A.x.toFixed(1)},${A.y.toFixed(1)} Q${qx.toFixed(1)},${qy.toFixed(1)} ${B.x.toFixed(1)},${B.y.toFixed(1)}"/>${showLabel ? `<text class="web-elabel" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}">${esc(trunc(r.label, 28))}</text>` : ""}</g>`;
  }).join("");
  const nodes = ids.map((id) => {
    const n = npcById(id), q = pos[id]; if (!q) return "";
    const linked = !sel || id === sel || rels.some((r) => (r.a === sel && r.b === id) || (r.b === sel && r.a === id));
    const ncls = id === m.victimId ? "victim" : isSuspect(id) ? "suspect" : byId(SET().npcs, id) ? "townsfolk" : "cast";
    const short = n.name.replace(/^(Sheriff|Deputy|Dr\.|Cpl\.)\s+/, "").split(" ")[0];
    return `<g class="web-node ${ncls} ${linked ? "" : "web-dim"}" data-act="web-sel" data-id="${esc(id)}"><circle cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="${id === center ? 24 : 17}"/><text x="${q.x.toFixed(1)}" y="${(q.y + (id === center ? 38 : 31)).toFixed(1)}">${esc(short)}</text><text class="role" x="${q.x.toFixed(1)}" y="${(q.y + (id === center ? 50 : 42)).toFixed(1)}">${esc(trunc(n.role || "", 22))}</text></g>`;
  }).join("");
  const selRels = sel ? m.relationships.filter((r) => r.a === sel || r.b === sel) : m.relationships;

  return `
  <div class="view-bar">
    <h1 class="view-title">Web of Relations</h1>
    <label class="chip"><input type="checkbox" data-act="web-secrets" ${showSecret ? "checked" : ""}> Secret ties</label>
    <label class="chip"><input type="checkbox" data-act="web-labels" ${STATE.ui.webLabels ? "checked" : ""}> Labels</label>
    <div class="legend" style="margin-left:auto"><span>${dashLine("family", true)}important</span><span>${dashLine("ally", false)}connection</span>${["romance", "money", "conflict"].map((k) => `<span>${dashLine(k, false)}${k}</span>`).join("")}</div>
  </div>
  <div class="fit-grid fit-web">
    <div class="web-wrap">
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Web of relations"><rect width="${W}" height="${H}" fill="transparent" data-act="web-sel" data-id=""/>${edges}${nodes}</svg>
    </div>
    <div class="card fit">
      <div class="card-head">
        <h3>${sel ? `<a class="card-title-link" href="#/npc/${esc(sel)}" data-act="pop" data-kind="npc" data-id="${esc(sel)}">${esc(npcName(sel))}</a>` : "All ties"}</h3>
      </div>
      <div class="card-scroll">
        <ul class="list">${selRels.map((r) => `<li><div class="body small">
          <a class="xref" href="#/npc/${esc(r.a)}" data-act="pop" data-kind="npc" data-id="${esc(r.a)}">${esc(npcName(r.a))}</a> ↔
          <a class="xref" href="#/npc/${esc(r.b)}" data-act="pop" data-kind="npc" data-id="${esc(r.b)}">${esc(npcName(r.b))}</a> – ${esc(r.label)}
          ${r.secret ? `<span class="badge void">secret</span>` : ""}
        </div></li>`).join("")}</ul>
      </div>
    </div>
  </div>`;
}

/* ---------------- Views: Town ---------------- */
function vTown(tab) {
  const st = SET();
  const bar = `
  <div class="view-bar">
    <h1 class="view-title">${esc(st.name)}</h1>
    <div class="subtabs">${[["map", "Map"], ["places", "Locations"], ["folk", "Townsfolk"], ["about", "This Week"]].map(([k, l]) =>
      `<a href="#/town/${k}" class="${tab === k ? "active" : ""}">${l}</a>`).join("")}</div>
  </div>`;
  if (tab === "folk") return bar + `<div class="card-grid g-3">${st.npcs.map(npcCard).join("")}</div>`;
  if (tab === "places") return bar + `<div class="card-grid g-4">${allLocs().map(locCard).join("")}</div>`;
  if (tab === "about") return bar + `
    <div class="fit-grid fit-cols-2">
      <div class="card shrink">
        ${block("Overview", L(st.intro))}
        ${block("Tone", L(st.tone))}
      </div>
      <div class="card fit">
        <div class="card-head"><h3>This Week in Town</h3></div>
        <div class="card-scroll"><ul class="steps">${st.happenings.map((x) => `<li>${L(x)}</li>`).join("")}</ul></div>
      </div>
    </div>`;
  return bar + vMap();
}

function locCard(l) {
  const mys = M().locations.includes(l);
  const clueN = M().clues.filter((c) => (c.where || []).includes(l.id)).length;
  return `<div class="card tap" data-act="pop" data-kind="loc" data-id="${esc(l.id)}">
    <div class="card-head">
      <h3><a class="card-title-link" href="#/loc/${esc(l.id)}" data-act="pop" data-kind="loc" data-id="${esc(l.id)}">${l.mapNum != null ? `${l.mapNum}. ` : ""}${esc(l.name)}</a></h3>
      ${mys ? `<span class="badge suspect">Case</span>` : ""}
    </div>
    <div class="xs" style="margin-bottom:3px;font-style:italic">${esc(l.kind || "")}${clueN ? ` · ${clueN} clue${clueN > 1 ? "s" : ""}` : ""}</div>
    <div class="small clamp-2">${esc(l.desc)}</div>
    ${suggestBtns("loc", l.id)}
  </div>`;
}

/* --- Interactive Zoomable Map --- */
const MAP_W = 100, MAP_H = 77.77;
const mapCam = { z: 1, x: 0, y: 0 };
function clampCam() {
  mapCam.z = Math.max(1, Math.min(5, mapCam.z));
  const vw = MAP_W / mapCam.z, vh = MAP_H / mapCam.z;
  mapCam.x = Math.max(0, Math.min(MAP_W - vw, mapCam.x));
  mapCam.y = Math.max(0, Math.min(MAP_H - vh, mapCam.y));
}
let mapSuppressClick = false, mapHoverId = "";
function applyMapCam() {
  const svg = $("#town-map-svg");
  if (!svg) return;
  clampCam();
  const vw = MAP_W / mapCam.z, vh = MAP_H / mapCam.z;
  svg.setAttribute("viewBox", `${mapCam.x.toFixed(3)} ${mapCam.y.toFixed(3)} ${vw.toFixed(3)} ${vh.toFixed(3)}`);
  const zBtn = $("#map-zoom-val");
  if (zBtn) zBtn.textContent = `${Math.round(mapCam.z * 100)}%`;
  const pinScale = 1 / Math.pow(mapCam.z, 0.72);
  const showTitles = mapCam.z >= 1.55;
  const placed = [];
  const pins = $$(".map-pin", svg);
  const fTitle = 1.85 * pinScale;
  const meta = pins.map((g) => {
    const cx = +g.dataset.x, cy = +g.dataset.y, sel = g.classList.contains("sel"), hov = g.dataset.id === mapHoverId, water = g.classList.contains("water");
    const r = (water ? 1.65 : 1.45) * pinScale;
    const c = $("circle", g);
    if (c) { c.setAttribute("r", r.toFixed(3)); c.setAttribute("stroke-width", (0.38 * pinScale).toFixed(3)); }
    const num = $(".pin-num", g);
    if (num) { num.setAttribute("font-size", (1.42 * pinScale).toFixed(3)); num.setAttribute("y", (cy + 0.5 * pinScale).toFixed(3)); }
    const wave = $(".pin-wave", g);
    if (wave) {
      wave.setAttribute("d", `M${(cx - 2.2 * pinScale).toFixed(2)},${(cy + r + 0.45 * pinScale).toFixed(2)} q${(2.2 * pinScale).toFixed(2)},${(0.95 * pinScale).toFixed(2)} ${(4.4 * pinScale).toFixed(2)},0`);
      wave.setAttribute("stroke-width", (0.38 * pinScale).toFixed(3));
    }
    return { g, cx, cy, r, sel, hov };
  });
  const prio = (m) => (m.hov ? 2 : m.sel ? 1 : 0);
  const order = [...meta].sort((a, b) => prio(b) - prio(a));
  for (const m of order) {
    const t = $(".pin-title", m.g);
    if (!t) continue;
    const inView = m.cx >= mapCam.x - 2 && m.cx <= mapCam.x + vw + 2 && m.cy >= mapCam.y - 2 && m.cy <= mapCam.y + vh + 2;
    if (!inView || (!showTitles && !m.sel && !m.hov)) { t.style.display = "none"; continue; }
    t.setAttribute("font-size", fTitle.toFixed(3));
    t.setAttribute("stroke-width", (0.85 * pinScale).toFixed(3));
    const estW = Math.max(4, t.textContent.length * fTitle * 0.56);
    const estH = fTitle * 1.15;
    const pad = 0.45 * pinScale;
    const gap = m.r + 0.55 * pinScale;
    const cands = [
      { tx: m.cx + gap, ty: m.cy + fTitle * 0.34, anc: "start", x0: m.cx + gap, y0: m.cy - estH / 2, x1: m.cx + gap + estW, y1: m.cy + estH / 2 },
      { tx: m.cx - gap, ty: m.cy + fTitle * 0.34, anc: "end", x0: m.cx - gap - estW, y0: m.cy - estH / 2, x1: m.cx - gap, y1: m.cy + estH / 2 },
      { tx: m.cx, ty: m.cy - gap - 0.15 * pinScale, anc: "middle", x0: m.cx - estW / 2, y0: m.cy - gap - estH, x1: m.cx + estW / 2, y1: m.cy - gap },
      { tx: m.cx, ty: m.cy + gap + estH * 0.78, anc: "middle", x0: m.cx - estW / 2, y0: m.cy + gap, x1: m.cx + estW / 2, y1: m.cy + gap + estH },
    ];
    let pick = null;
    for (const k of cands) {
      if (k.x0 < mapCam.x + 0.3 || k.x1 > mapCam.x + vw - 0.3 || k.y0 < mapCam.y + 0.3 || k.y1 > mapCam.y + vh - 0.3) continue;
      if (placed.some((b) => !(k.x1 + pad < b.x0 || k.x0 - pad > b.x1 || k.y1 + pad < b.y0 || k.y0 - pad > b.y1))) continue;
      if (meta.some((o) => o !== m && !(k.x1 < o.cx - o.r || k.x0 > o.cx + o.r || k.y1 < o.cy - o.r || k.y0 > o.cy + o.r))) continue;
      pick = k; break;
    }
    if (!pick && (m.hov || m.sel)) pick = cands[m.cx > mapCam.x + vw * 0.65 ? 1 : 0];
    if (pick) {
      t.style.display = "";
      t.setAttribute("x", pick.tx.toFixed(3));
      t.setAttribute("y", pick.ty.toFixed(3));
      t.setAttribute("text-anchor", pick.anc);
      placed.push(pick);
      if (m.hov && svg.lastElementChild !== m.g) svg.appendChild(m.g);
    } else t.style.display = "none";
  }
}
function zoomMapAt(factor, clientX, clientY) {
  const svg = $("#town-map-svg");
  if (!svg) return;
  const rect = svg.getBoundingClientRect();
  const rx = clientX != null ? (clientX - rect.left) / rect.width : 0.5;
  const ry = clientY != null ? (clientY - rect.top) / rect.height : 0.5;
  const oldW = MAP_W / mapCam.z, oldH = MAP_H / mapCam.z;
  const fx = mapCam.x + rx * oldW, fy = mapCam.y + ry * oldH;
  mapCam.z = Math.max(1, Math.min(5, mapCam.z * factor));
  const newW = MAP_W / mapCam.z, newH = MAP_H / mapCam.z;
  mapCam.x = fx - rx * newW;
  mapCam.y = fy - ry * newH;
  applyMapCam();
}
function focusMapLoc(l) {
  if (!l || l.mapX == null || l.mapY == null) return;
  if (mapCam.z < 2.2) mapCam.z = 2.2;
  const vw = MAP_W / mapCam.z, vh = MAP_H / mapCam.z;
  mapCam.x = l.mapX - vw / 2;
  mapCam.y = l.mapY - vh / 2;
  applyMapCam();
}
function renderMapSelCard(selLoc) {
  if (!selLoc) return "";
  return `<div class="card shrink tap" data-act="pop" data-kind="loc" data-id="${esc(selLoc.id)}">
    <div class="card-head">
      <h3><a class="card-title-link" href="#/loc/${esc(selLoc.id)}" data-act="pop" data-kind="loc" data-id="${esc(selLoc.id)}">${selLoc.mapNum != null ? `${selLoc.mapNum}. ` : ""}${esc(selLoc.name)}</a></h3>
      <button class="btn sm" data-act="scene-here" data-id="${esc(selLoc.id)}">Scene</button>
    </div>
    <div class="small clamp-3">${L(selLoc.desc, selLoc.id)}</div>
    ${suggestBtns("loc", selLoc.id)}
  </div>`;
}

function selectMapPinInPlace(id) {
  STATE.ui.mapSel = id;
  const svg = $("#town-map-svg");
  if (svg) $$(".map-pin", svg).forEach((g) => g.classList.toggle("sel", g.dataset.id === id));
  $$(".map-idx-item").forEach((b) => b.classList.toggle("sel", b.dataset.id === id));
  const slot = $("#map-sel-slot");
  if (slot) slot.innerHTML = renderMapSelCard(locById(id));
  applyMapCam();
}

function initTownMap() {
  const wrap = $("#town-map-wrap"), svg = $("#town-map-svg");
  if (!wrap || !svg) return;
  mapHoverId = "";
  applyMapCam();
  const ptrs = new Map();
  let lastDist = 0, lastMid = null, dragStart = null, dragged = false, captured = false;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const captureAll = () => { if (captured) return; captured = true; for (const id of ptrs.keys()) { try { svg.setPointerCapture(id); } catch {} } };
  svg.addEventListener("pointerdown", (e) => {
    if (e.button && e.button !== 0) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) { dragStart = { x: e.clientX, y: e.clientY, cx: mapCam.x, cy: mapCam.y }; dragged = false; captured = false; }
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; lastDist = dist(a, b); lastMid = mid(a, b); dragged = true; captureAll(); }
  });
  svg.addEventListener("pointermove", (e) => {
    if (!ptrs.has(e.pointerId)) {
      if (ptrs.size === 0 && e.pointerType !== "touch") {
        const pin = e.target.closest?.(".map-pin");
        const hid = pin ? pin.dataset.id : "";
        if (hid !== mapHoverId) {
          mapHoverId = hid;
          if (hid) selectMapPinInPlace(hid);
          else applyMapCam();
        }
      }
      return;
    }
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = dist(a, b), m = mid(a, b);
      if (lastDist > 0 && d > 0) {
        const vw0 = MAP_W / mapCam.z, vh0 = MAP_H / mapCam.z;
        if (lastMid) { mapCam.x -= (m.x - lastMid.x) * vw0 / rect.width; mapCam.y -= (m.y - lastMid.y) * vh0 / rect.height; }
        zoomMapAt(d / lastDist, m.x, m.y);
      }
      lastDist = d; lastMid = m;
    } else if (ptrs.size === 1 && dragStart) {
      const dx = e.clientX - dragStart.x, dy = e.clientY - dragStart.y;
      if (!dragged && Math.hypot(dx, dy) > 5) dragged = true;
      if (dragged && mapCam.z > 1) {
        captureAll();
        const vw = MAP_W / mapCam.z, vh = MAP_H / mapCam.z;
        mapCam.x = dragStart.cx - dx * vw / rect.width;
        mapCam.y = dragStart.cy - dy * vh / rect.height;
        applyMapCam();
      }
    }
  });
  svg.addEventListener("pointerleave", () => { if (mapHoverId) { mapHoverId = ""; applyMapCam(); } });
  const endPtr = (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (dragged && ptrs.size === 0) { mapSuppressClick = true; setTimeout(() => { mapSuppressClick = false; }, 60); }
    if (ptrs.size === 1) { const [p] = [...ptrs.values()]; dragStart = { x: p.x, y: p.y, cx: mapCam.x, cy: mapCam.y }; lastDist = 0; lastMid = null; }
    else if (ptrs.size === 0) { dragStart = null; lastDist = 0; lastMid = null; captured = false; }
  };
  svg.addEventListener("pointerup", endPtr);
  svg.addEventListener("pointercancel", endPtr);
  wrap.addEventListener("wheel", (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    zoomMapAt(Math.exp(-e.deltaY * 0.006), e.clientX, e.clientY);
  }, { passive: false });
  svg.addEventListener("dblclick", (e) => {
    if (mapCam.z > 1.2) { mapCam.z = 1; mapCam.x = 0; mapCam.y = 0; applyMapCam(); }
    else zoomMapAt(2.4, e.clientX, e.clientY);
  });
}

function vMap() {
  const locs = allLocs(), mysLocs = M().locations, sel = STATE.ui.mapSel;
  const pins = locs.filter((l) => l.mapX != null && l.mapY != null).map((l) => {
    const water = l.kind === "Yacht";
    const num = l.mapNum != null ? String(l.mapNum) : (water ? "⚓" : "★");
    return `<g class="map-pin ${mysLocs.includes(l) ? "mys" : ""} ${sel === l.id ? "sel" : ""} ${water ? "water" : ""}" data-act="map-pin" data-id="${esc(l.id)}" data-x="${l.mapX}" data-y="${l.mapY}">
      <circle cx="${l.mapX}" cy="${l.mapY}" r="${water ? 1.65 : 1.45}"/>${water ? `<path class="pin-wave" d="M${l.mapX - 2.2},${l.mapY + 2.1} q2.2,1.0 4.4,0" fill="none"/>` : ""}
      <text class="pin-num" x="${l.mapX}" y="${l.mapY + 0.5}" text-anchor="middle">${esc(num)}</text>
      <text class="pin-title" x="${l.mapX + 2.2}" y="${l.mapY + 0.6}" text-anchor="start" style="display:none">${esc(trunc(l.name.replace(/^The /, ""), 28))}</text></g>`;
  }).join("");
  const selLoc = locById(sel);
  const numbered = locs.filter((l) => l.mapNum != null).sort((a, b) => a.mapNum - b.mapNum);
  const unnumbered = locs.filter((l) => l.mapNum == null);
  const idxItem = (l) => {
    const mys = mysLocs.includes(l);
    const badge = l.mapNum != null ? l.mapNum : (l.kind === "Yacht" ? "⚓" : "★");
    return `<button type="button" class="map-idx-item ${sel === l.id ? "sel" : ""} ${mys ? "mys" : ""}" data-act="map-idx" data-id="${esc(l.id)}"><span class="map-idx-num">${esc(badge)}</span><span class="map-idx-name">${esc(l.name)}</span></button>`;
  };
  return `
  <div class="fit-grid fit-map">
    <div class="map-wrap map-zoomable" id="town-map-wrap">
      <svg id="town-map-svg" viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="Map of ${esc(SET().name)}">
        <image href="img/brindlewood-bay-map.webp" width="${MAP_W}" height="${MAP_H}" preserveAspectRatio="xMidYMid meet"/>
        ${pins}
      </svg>
      <div class="map-ctrls">
        <button type="button" data-act="map-zoom-in" aria-label="Zoom in">+</button>
        <button type="button" data-act="map-zoom-reset" id="map-zoom-val">${Math.round(mapCam.z * 100)}%</button>
        <button type="button" data-act="map-zoom-out" aria-label="Zoom out">−</button>
      </div>
    </div>
    <div class="fit-col">
      <div id="map-sel-slot">${renderMapSelCard(selLoc)}</div>
      <div class="card fit">
        <div class="card-head"><h3>Directory</h3></div>
        <div class="card-scroll">
          ${unnumbered.length ? `<div class="map-index" style="margin-bottom:6px">${unnumbered.map(idxItem).join("")}</div>` : ""}
          <div class="map-index">${numbered.map(idxItem).join("")}</div>
        </div>
      </div>
    </div>
  </div>`;
}

const YACHT_ZONES = [
  { x: 150, y: 18, w: 38, h: 34 }, { x: 122, y: 15, w: 28, h: 40 }, { x: 100, y: 35, w: 22, h: 20 }, { x: 100, y: 15, w: 22, h: 20 },
  { x: 66, y: 15, w: 34, h: 40 }, { x: 36, y: 15, w: 30, h: 20 }, { x: 4, y: 15, w: 32, h: 40 }, { x: 36, y: 35, w: 30, h: 20, below: true },
];
function yachtSvg(l) {
  const sel = STATE.ui.zoneSel;
  return `<div class="map-wrap" style="margin:6px 0"><svg class="yacht" viewBox="0 0 200 70" role="img" aria-label="Deck plan">
    <path class="hull" d="M8,14 L150,14 C176,14 192,30 197,35 C192,40 176,56 150,56 L8,56 Z"/>
    ${(l.areas || []).slice(0, YACHT_ZONES.length).map((a, i) => {
      const z = YACHT_ZONES[i];
      const words = a.name.replace(/\(.*\)/, "").trim().split(/\s*&\s*|\s+/);
      const mid = Math.ceil(words.length / 2);
      const l1 = words.slice(0, mid).join(" "), l2 = words.slice(mid).join(" ");
      return `<g data-act="zone" data-i="${i}"><rect class="zone ${z.below ? "below" : ""} ${sel === i ? "sel" : ""}" x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="${i === 0 ? 12 : 1}"/>
      <text x="${z.x + z.w / 2}" y="${z.y + z.h / 2 - (l2 ? 1 : -1)}" text-anchor="middle">${esc(l1)}</text>${l2 ? `<text x="${z.x + z.w / 2}" y="${z.y + z.h / 2 + 3.5}" text-anchor="middle">${esc(l2)}</text>` : ""}</g>`;
    }).join("")}
    <text x="4" y="66" style="font-size:3px">◀ stern</text><text x="196" y="66" text-anchor="end" style="font-size:3px">bow ▶</text><text x="51" y="63" text-anchor="middle" style="font-size:2.6px">(dashed = below deck)</text>
  </svg></div>`;
}

/* ---------------- Views: Rules ---------------- */
function vRules() {
  const sys = SYS();
  return `
  <div class="view-bar"><h1 class="view-title">${esc(sys.name)} <span class="view-meta">Moves &amp; Rules</span></h1></div>
  <div class="fit-grid fit-cols-2">
    <div class="fit-col">
      <div class="card fit">
        <div class="card-head"><h3>Moves</h3></div>
        <div class="card-scroll">
          ${sys.moves.map((mv) => `
            <div class="cue-item tap" data-act="pop" data-kind="move" data-id="${esc(mv.id)}">
              <div class="cue-head"><a class="card-title-link" href="javascript:void 0" data-act="pop" data-kind="move" data-id="${esc(mv.id)}"><b>${esc(mv.name)}</b></a><span class="badge">${esc(mv.category)}</span></div>
              <div class="xs clamp-2" style="margin-top:2px">${esc(mv.trigger)}</div>
            </div>`).join("")}
        </div>
      </div>
      <div class="card shrink">
        <div class="card-head"><h3>Theorise Odds</h3><span class="xs sans">2d6 + clues − complexity</span></div>
        ${oddsTable()}
      </div>
    </div>

    <div class="fit-col">
      <div class="card fit">
        <div class="card-head"><h3>Keeper Reference</h3></div>
        <div class="card-scroll">
          ${sys.rules.map((r) => `
            <div class="cue-item tap" data-act="pop" data-kind="rule" data-id="${esc(r.id)}">
              <div class="cue-head"><a class="card-title-link" href="javascript:void 0" data-act="pop" data-kind="rule" data-id="${esc(r.id)}"><b>${esc(r.title)}</b></a></div>
              <div class="xs clamp-1" style="margin-top:1px">${esc(r.text.replace(/\n+/g, " "))}</div>
            </div>`).join("")}
        </div>
      </div>
      <div class="card shrink">
        <div class="card-head"><h3>End of Session</h3></div>
        <ol class="steps">${sys.endOfSession.map((q) => `<li>${esc(q)}</li>`).join("")}</ol>
      </div>
    </div>
  </div>`;
}

function dist2d6() { const d = {}; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) d[a + b] = (d[a + b] || 0) + 1; return d; }
function odds(mod) {
  const d = dist2d6(), r = { s12: 0, s10: 0, s7: 0, miss: 0 };
  for (const [k, v] of Object.entries(d)) { const t = +k + mod; if (t >= 12) r.s12 += v; else if (t >= 10) r.s10 += v; else if (t >= 7) r.s7 += v; else r.miss += v; }
  for (const k in r) r[k] = Math.round((r[k] / 36) * 100);
  return r;
}
function oddsHtml(mod) { const o = odds(mod); return `<div class="odds"><div class="o4"><b>${o.s12}%</b><span>12+</span></div><div><b>${o.s10}%</b><span>10–11</span></div><div><b>${o.s7}%</b><span>7–9</span></div><div class="o1"><b>${o.miss}%</b><span>6−</span></div></div>`; }
function oddsTable() {
  const rows = [-3, -2, -1, 0, 1, 2, 3, 4];
  return `<table class="odds-tbl"><tr><th>Mod</th><th>12+</th><th>10–11</th><th>7–9</th><th>6−</th></tr>${rows.map((m) => { const o = odds(m); return `<tr><td>${m >= 0 ? "+" : ""}${m}</td><td>${o.s12}%</td><td>${o.s10}%</td><td>${o.s7}%</td><td>${o.miss}%</td></tr>`; }).join("")}</table>`;
}

/* ---------------- Pop-out Card System ---------------- */
const modal = () => $("#modal");
function showModalHtml(html, keepScroll = false) {
  const d = modal(), y = keepScroll && d.open ? $(".modal-body", d)?.scrollTop : 0;
  d.innerHTML = html;
  if (!d.open) d.showModal();
  if (y) $(".modal-body", d).scrollTop = y;
}
function closeModal() {
  const d = modal();
  if (d.open) d.close();
  d.innerHTML = "";
  popStack = [];
  if (/^#\/(npc|loc|clue|threat)\//.test(location.hash)) {
    history.replaceState(null, "", lastRoute || "#/play");
  }
}

function openPop(kind, id, { push = true, keepScroll = false } = {}) {
  closeSheet();
  const top = popStack[popStack.length - 1];
  if (push) {
    if (!top || top.kind !== kind || top.id !== id) popStack.push({ kind, id });
  } else {
    popStack = [{ kind, id }];
  }
  renderPop(keepScroll);
}

function popBack() {
  if (popStack.length > 1) {
    popStack.pop();
    renderPop(false);
  } else {
    closeModal();
  }
}

function popHead(title, eyebrow = "", actions = "") {
  const backBtn = popStack.length > 1 ? `<button type="button" class="btn sm" data-act="pop-back">← Back</button>` : "";
  return `<div class="modal-head">${backBtn}<h2>${eyebrow ? `<span class="eyebrow">${esc(eyebrow)}</span>` : ""}${esc(title)}</h2>${actions}<button type="button" class="icon-btn" data-act="modal-close" aria-label="Close">✕</button></div>`;
}

function renderPop(keepScroll = false) {
  const cur = popStack[popStack.length - 1];
  if (!cur) return closeModal();
  const { kind, id } = cur;
  if (kind === "npc") return showModalHtml(popNpc(id), keepScroll);
  if (kind === "loc") return showModalHtml(popLoc(id), keepScroll);
  if (kind === "clue") return showModalHtml(popClue(id), keepScroll);
  if (kind === "threat") return showModalHtml(popThreat(id), keepScroll);
  if (kind === "solution") return showModalHtml(popSolution(id), keepScroll);
  if (kind === "section") return showModalHtml(popSection(id), keepScroll);
  if (kind === "move") return showModalHtml(popMove(id), keepScroll);
  if (kind === "rule") return showModalHtml(popRule(id), keepScroll);
}

function popNpc(id) {
  const m = M(), n = npcById(id);
  if (!n) return `<div class="modal-inner">${popHead("Not found")}<div class="modal-body">No record.</div></div>`;
  const inSetting = !!byId(SET().npcs, id);
  const rels = m.relationships.filter((r) => r.a === id || r.b === id);
  const clues = m.clues.filter((c) => (c.points || []).includes(id));
  const sols = m.solutions.filter((s) => s.culprit === id);
  const onStage = P().scene.npcs.includes(id);
  const eyebrow = [inSetting ? "Townsfolk" : "Cast", isSuspect(id) ? "Suspect" : "", id === m.victimId ? "Deceased" : "", n.role].filter(Boolean).join(" · ");

  return `<div class="modal-inner">
    ${popHead(n.name, eyebrow, `<button type="button" class="btn sm seen-btn ${isSeen(id) ? "on" : ""}" data-act="seen-toggle" data-id="${esc(id)}">${isSeen(id) ? "✓ Seen" : "Seen"}</button><button type="button" class="btn sm ${onStage ? "" : "primary"}" data-act="stage-toggle" data-id="${esc(id)}">${onStage ? "Dismiss" : "On stage"}</button>`)}
    <div class="modal-body">
      ${lookSoundHtml(n)}
      ${n.quote ? `<div class="quote big">“${L(n.quote, id)}”</div>` : ""}
      <dl class="dl">
        ${[["Right now", n.life], ["If the murder comes up", n.guarded], ["Manner", n.personality], ["Wants", n.wants], ["Hides", n.hides]]
          .filter((x) => x[1])
          .map(([k, v]) => `<dt>${k}</dt><dd>${L(v, id)}</dd>`).join("")}
      </dl>
      ${(n.prompts || []).length ? `<div class="section-label">Ways to play</div><ul class="steps">${n.prompts.map((x) => `<li>${L(x, id)}</li>`).join("")}</ul>` : ""}
      ${rels.length ? `<div class="section-label">Relationships</div>${npcWebSvg(id)}<ul class="list">${rels.map((r) => {
        const o = r.a === id ? r.b : r.a;
        return `<li><div class="body small"><a class="xref" href="#/npc/${esc(o)}" data-act="pop" data-kind="npc" data-id="${esc(o)}">${esc(npcName(o))}</a> – ${esc(r.label)} ${r.important ? `<span class="badge suspect">important</span>` : ""}${r.secret ? ` <span class="badge void">secret</span>` : ""}</div></li>`;
      }).join("")}</ul>` : ""}
      ${clues.length ? `<div class="section-label">Clues</div><div class="chips">${clues.map((c) => clueChip(c.id)).join("")}</div>` : ""}
      ${sols.length ? `<div class="section-label">Working theories</div><div class="chips">${sols.map((s) => `<a class="chip" href="javascript:void 0" data-act="pop" data-kind="solution" data-id="${esc(s.id)}">${esc(s.title)}</a>`).join("")}</div>` : ""}
    </div>
    <div class="modal-foot">
      <button type="button" class="btn sm" data-act="suggest-clue" data-kind="npc" data-id="${esc(id)}">Suggest clue</button>
      <button type="button" class="btn sm" data-act="suggest-comp" data-kind="npc" data-id="${esc(id)}">Suggest complication</button>
      <span class="spacer"></span>
    </div>
  </div>`;
}

function popLoc(id) {
  const l = locById(id), m = M();
  if (!l) return `<div class="modal-inner">${popHead("Not found")}<div class="modal-body">No record.</div></div>`;
  const clues = m.clues.filter((c) => (c.where || []).includes(id));
  const paint = [...(l.paint || [])];
  m.paint.filter((q) => q.locationId === id && !paint.includes(q.q)).forEach((q) => paint.push(q.q));
  const zs = STATE.ui.zoneSel;

  return `<div class="modal-inner">
    ${popHead(l.name, l.kind || "Location", `<button type="button" class="btn sm primary" data-act="scene-here" data-id="${esc(id)}">Set scene</button>`)}
    <div class="modal-body">
      ${block("Description", L(l.desc, id))}
      ${block("Keeper's eye", L(l.details, id))}
      ${paint.length ? `<div class="section-label">Paint the scene</div>${paint.map((q) => `<div class="quote">${L(q, id)}</div>`).join("")}` : ""}
      ${(l.townLife || []).length ? `<div class="section-label">Town life</div><ul class="steps">${l.townLife.map((t) => `<li>${L(t, id)}</li>`).join("")}</ul>` : ""}
      ${l.map === "yacht" ? `<div class="section-label">Deck plan</div>${yachtSvg(l)}` : ""}
      ${(l.areas || []).length ? `<div class="section-label">Rooms &amp; decks</div><ul class="list">${l.areas.map((a, i) => `<li class="${zs === i ? "sel" : ""}" id="area-${i}"><div class="body small"><b>${esc(a.name)}</b> — ${L(a.desc, id)}</div></li>`).join("")}</ul>` : ""}
      ${clues.length ? `<div class="section-label">Likely clues</div><ul class="list">${clues.map(clueRow).join("")}</ul>` : ""}
    </div>
    <div class="modal-foot">
      <button type="button" class="btn sm" data-act="suggest-clue" data-kind="loc" data-id="${esc(id)}">Suggest clue</button>
      <button type="button" class="btn sm" data-act="suggest-comp" data-kind="loc" data-id="${esc(id)}">Suggest complication</button>
      <span class="spacer"></span>
    </div>
  </div>`;
}

function popClue(id) {
  const m = M(), c = byId(m.clues, id), f = P().found[id] || {};
  if (!c) return `<div class="modal-inner">${popHead("Not found")}<div class="modal-body">No record.</div></div>`;
  return `<form class="modal-inner" data-form="clue" data-id="${esc(id)}">
    ${popHead(c.type === "void" ? "Void Clue" : "Clue", c.id)}
    <div class="modal-body">
      <div class="quote big">${L(c.text, id)}</div>
      ${block("Notes", L(c.notes, id))}
      <div class="chips" style="margin:8px 0 10px">${(c.where || []).map(locChip).join("")}${(c.points || []).map(npcChip).join("")}</div>
      <div class="hr"></div>
      <div class="field"><label class="chip"><input type="checkbox" name="found" ${P().found[id] ? "checked" : ""}> Found</label></div>
      <div class="field"><label>Found by</label><input type="text" name="by" value="${esc(f.by || "")}" placeholder="Name"></div>
      <div class="field"><label>Where</label><select name="where"><option value="">–</option>${allLocs().map((l) => `<option value="${esc(l.id)}" ${(f.where || P().scene.locationId) === l.id ? "selected" : ""}>${esc(l.name)}</option>`).join("")}</select></div>
      <div class="field"><label>How it surfaced</label><input type="text" name="note" value="${esc(f.note || "")}" placeholder="Detail"></div>
    </div>
    <div class="modal-foot"><button type="button" class="btn" data-act="modal-close">Cancel</button><button class="btn primary">Save</button></div>
  </form>`;
}

function popThreat(id) {
  const t = byId(M().threats, id);
  if (!t) return `<div class="modal-inner">${popHead("Not found")}<div class="modal-body">No record.</div></div>`;
  const ticks = P().ticks[t.id] || 0;
  return `<div class="modal-inner">
    ${popHead(t.name, `Threat · ${ticks}/${t.segments}`)}
    <div class="modal-body">
      <div style="display:flex;gap:14px;align-items:center;margin-bottom:10px">
        ${clockSvg(t, ticks, "lg")}
        <div class="btn-row">
          <button class="btn" data-act="untick" data-id="${esc(t.id)}">− Back</button>
          <button class="btn primary" data-act="tick" data-id="${esc(t.id)}">+ Advance</button>
        </div>
      </div>
      <div class="pre" style="margin-bottom:10px">${L(t.desc, id)}</div>
      <div class="section-label">Steps</div>
      <ol class="steps">${t.steps.map((s, i) => `<li class="${i < ticks ? "on" : ""}">${L(s, id)}</li>`).join("")}</ol>
    </div>
  </div>`;
}

function popSolution(id) {
  const m = M(), p = P(), s = byId(m.solutions, id);
  if (!s) return `<div class="modal-inner">${popHead("Not found")}<div class="modal-body">No record.</div></div>`;
  const have = s.clues.filter((cid) => p.found[cid]).length;
  const mod = have - m.complexity;
  return `<div class="modal-inner">
    ${popHead(s.title, `Working theory · ${have}/${s.clues.length} clues · ${mod >= 0 ? "+" : ""}${mod}`)}
    <div class="modal-body">
      <div class="chips" style="margin-bottom:8px">${s.culprit ? npcChip(s.culprit) : `<span class="badge">No single culprit</span>`}</div>
      ${block("Motive", L(s.motive, id))}
      ${block("Method", L(s.method, id))}
      <div class="section-label">Supporting clues</div>
      <div class="chips">${s.clues.map(clueChip).join("")}</div>
    </div>
  </div>`;
}

function popSection(key) {
  const m = M();
  let title = "", body = "";
  if (key === "hook") {
    title = "Opening & Hook";
    body = `${block("Opening", L(m.presenting))}${block("Hook", `<div class="quote big">${L(m.hook)}</div>`)}${block("Establishing Question", L(m.establishing))}`;
  } else if (key === "backstory") {
    title = "Backstory";
    body = `<div class="pre">${L(m.backstory)}</div>`;
  } else if (key === "timeline") {
    title = "That Night";
    body = `<dl class="dl">${m.timeline.map((x) => `<dt>${esc(x.time)}</dt><dd>${L(x.text)}</dd>`).join("")}</dl>`;
  } else if (key === "study") {
    title = "Albert's Study";
    body = `<div class="pre">${L(m.study)}</div>`;
  } else if (key === "voidThread") {
    title = "The Void Thread";
    body = `<div class="pre">${L(m.voidThread)}</div>`;
  } else if (key === "complications") {
    title = "Complications";
    body = `<ul class="steps">${m.complications.map((c) => `<li>${L(c)}</li>`).join("")}</ul>`;
  }
  return `<div class="modal-inner">${popHead(title, m.title)}<div class="modal-body">${body}</div></div>`;
}

function popMove(id) {
  const mv = byId(SYS().moves, id);
  if (!mv) return "";
  return `<div class="modal-inner">
    ${popHead(mv.name, mv.category)}
    <div class="modal-body">
      ${mv.trigger ? `<div class="quote">${esc(mv.trigger)}</div>` : ""}
      <div class="pre">${L(mv.text)}</div>
      ${mv.gm ? `<div class="hr"></div>${block("Keeper's note", L(mv.gm))}` : ""}
    </div>
  </div>`;
}

function popRule(id) {
  const r = byId(SYS().rules, id);
  if (!r) return "";
  return `<div class="modal-inner">
    ${popHead(r.title, SYS().name)}
    <div class="modal-body"><div class="pre">${L(r.text)}</div></div>
  </div>`;
}

/* ---------------- Operational Modals (Theorise, Scene, Recap, Draw) ---------------- */
function openTheorize(keep) {
  const m = M(), p = P(), t = (STATE.ui.theory ||= { culprit: "", text: "", clues: [] });
  const foundClues = m.clues.filter((c) => p.found[c.id]);
  const n = t.clues.filter((id) => p.found[id]).length, mod = n - m.complexity;
  const sols = m.solutions
    .map((s) => ({ s, k: s.clues.filter((id) => t.clues.includes(id)).length + (t.culprit && s.culprit === t.culprit ? 2 : 0) }))
    .filter((x) => x.k > 0).sort((a, b) => b.k - a.k).slice(0, 3);
  popStack = [];
  showModalHtml(`<form class="modal-inner" data-form="theory">
    <div class="modal-head"><h2>Theorise</h2><button type="button" class="icon-btn" data-act="modal-close">✕</button></div>
    <div class="modal-body">
      <div style="display:flex;gap:14px;align-items:center;margin-bottom:6px">
        <div><div class="big-num">${mod >= 0 ? "+" : ""}${mod}</div><div class="xs">${n} clue${n === 1 ? "" : "s"} − ${m.complexity}</div></div>
        <div style="flex:1">${oddsHtml(mod)}</div>
      </div>
      <div class="field"><label>Culprit</label><select name="culprit" data-act="theory-field"><option value="">–</option>${allNpcs().map((x) => `<option value="${esc(x.id)}" ${t.culprit === x.id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></div>
      <div class="field"><label>Theory</label><textarea name="text" rows="2" data-act="theory-field">${esc(t.text)}</textarea></div>
      <div class="field"><div class="lbl">Clues explained</div>
        <div class="multi">${foundClues.map((c) => `<label><input type="checkbox" data-act="theory-clue" value="${esc(c.id)}" ${t.clues.includes(c.id) ? "checked" : ""}>${c.type === "void" ? "◎ " : ""}${esc(trunc(c.text, 56))}</label>`).join("") || `<span class="small">None found yet.</span>`}</div></div>
      ${sols.length ? `<div class="section-label">Closest theories</div>${sols.map(({ s }) => `<div class="xs" style="margin-bottom:4px"><b>${esc(s.title)}</b> – ${esc(trunc(s.method, 120))}</div>`).join("")}` : ""}
      <div class="field" style="margin-top:8px"><label>Roll total</label><input type="number" inputmode="numeric" name="roll" placeholder="2d6 + ${mod}"></div>
    </div>
    <div class="modal-foot"><button type="button" class="btn ghost" data-act="theory-clear">Clear</button><span class="spacer"></span><button class="btn primary">File</button></div>
  </form>`, keep);
}
function bandFor(total) { return total >= 12 ? "12+ caught cleanly" : total >= 10 ? "10–11 right, with a wrinkle" : total >= 7 ? "7–9 culprit takes upper hand" : "6− wrong"; }

function openScene() {
  const sc = P().scene;
  popStack = [];
  showModalHtml(`<form class="modal-inner" data-form="scene">
    <div class="modal-head"><h2>Scene</h2><button type="button" class="icon-btn" data-act="modal-close">✕</button></div>
    <div class="modal-body">
      <div class="field"><label>Location</label><select name="loc"><option value="">–</option>${allLocs().map((l) => `<option value="${esc(l.id)}" ${sc.locationId === l.id ? "selected" : ""}>${esc(l.name)}</option>`).join("")}</select></div>
      <div class="field"><div class="lbl">On stage</div><div class="multi">${castOf().concat(SET().npcs.filter((n) => !castOf().includes(n))).map((n) => `<label><input type="checkbox" data-multi="npcs" value="${esc(n.id)}" ${sc.npcs.includes(n.id) ? "checked" : ""}>${esc(n.name)}</label>`).join("")}</div></div>
    </div>
    <div class="modal-foot"><button type="button" class="btn" data-act="modal-close">Cancel</button><button class="btn primary">Set</button></div>
  </form>`);
}
function setScene(locId, npcs) {
  const p = P(), changed = p.scene.locationId !== locId;
  p.scene.locationId = locId;
  if (npcs) p.scene.npcs = npcs;
  if (changed && locId) log(`Scene: ${locName(locId)}`, "scene");
}

function recapText(p, session) {
  const es = p.log.filter((e) => (e.session || 1) === session).slice().reverse();
  const pick = (k, strip) => es.filter((e) => e.kind === k).map((e) => (strip ? e.text.replace(strip, "") : e.text));
  const uniq = (a) => [...new Set(a)];
  const parts = [
    ["Places visited", uniq(pick("scene", /^Scene:\s*/))],
    ["Clues found", pick("clue", /^Clue:\s*/)],
    ["Void", pick("void", /^Void clue:\s*/)],
    ["Threats", pick("threat")],
    ["Theories", pick("theory", /^Theory:\s*/)],
    ["Notes", pick("note")],
  ].filter(([, xs]) => xs.length);
  return { session, parts, text: `Session ${session}\n\n` + parts.map(([h, xs]) => `${h}:\n${xs.map((x) => "• " + x).join("\n")}`).join("\n\n") };
}
function openRecap(session) {
  const p = P(); session = session || p.session;
  const r = recapText(p, session);
  const sessions = [...new Set(p.log.map((e) => e.session || 1))].sort((a, b) => a - b);
  popStack = [];
  showModalHtml(`<div class="modal-inner">
    <div class="modal-head"><h2>Session ${session} Recap</h2><button type="button" class="icon-btn" data-act="modal-close">✕</button></div>
    <div class="modal-body">
      ${sessions.length > 1 ? `<div class="seg-ctl" style="margin-bottom:8px">${sessions.map((s) => `<button class="${s === session ? "on" : ""}" data-act="recap" data-v="${s}">${s}</button>`).join("")}</div>` : ""}
      ${r.parts.map(([h, xs]) => `<div class="section-label">${esc(h)}</div><ul class="list">${xs.map((x) => `<li><div class="body small">${L(x)}</div></li>`).join("")}</ul>`).join("") || `<p class="small">Nothing logged yet.</p>`}
    </div>
    <div class="modal-foot">
      <button type="button" class="btn ghost" data-act="reset-play">Reset case</button>
      <span class="spacer"></span>
      <button type="button" class="btn" data-act="recap-copy" data-v="${session}">Copy</button>
      <button type="button" class="btn primary" data-act="modal-close">Done</button>
    </div>
  </div>`);
}

/* ---------------- Moves Sheet & Search ---------------- */
function openSheet(html) { closeSearch(); $("#sheet").innerHTML = html; document.body.classList.add("sheet-open"); $("#sheet").setAttribute("aria-hidden", "false"); }
function closeSearch() { document.body.classList.remove("search-open"); $("#qres")?.setAttribute("aria-hidden", "true"); }
function closeSheet() { document.body.classList.remove("sheet-open"); $("#sheet").setAttribute("aria-hidden", "true"); closeSearch(); }

function openMovesSheet() {
  const sys = SYS();
  openSheet(`<div class="sheet-head"><h2>Moves</h2><button class="icon-btn" data-act="close-overlays">✕</button></div>
    <div class="sheet-body">
      ${sys.moves.map((mv, i) => `<details class="move" ${i < 2 ? "open" : ""}><summary>${esc(mv.name)}</summary>
        ${mv.trigger ? `<div class="trigger">${esc(mv.trigger)}</div>` : ""}<div class="pre small">${L(mv.text)}</div>
        ${mv.gm ? `<div class="gm"><b>Keeper:</b> ${L(mv.gm)}</div>` : ""}</details>`).join("")}
      <div class="section-label">Keeper moves</div>
      <div class="pre small">${esc(byId(sys.rules, "r-gmmoves")?.text || "")}</div>
      <div class="section-label">Theorise odds</div>
      ${oddsHtml(Object.keys(P()?.found || {}).length - (M()?.complexity || 0))}
    </div>`);
}

function focusSearch() {
  const q = $("#q");
  if (!q) return;
  q.focus(); q.select();
  if (q.value.trim().length >= 2) runSearch(q.value);
}
function runSearch(raw) {
  const q = raw.trim().toLowerCase();
  const box = $("#qres"), clr = $("#qclear");
  if (clr) clr.classList.toggle("hidden", !raw.length);
  if (!box) return;
  if (q.length < 2) { closeSearch(); box.innerHTML = ""; return; }
  document.body.classList.remove("sheet-open");
  $("#sheet")?.setAttribute("aria-hidden", "true");
  document.body.classList.add("search-open");
  box.setAttribute("aria-hidden", "false");
  const m = M(), sys = SYS(), res = [];
  const hit = (...xs) => xs.flat().filter(Boolean).join(" ").toLowerCase().includes(q);
  allNpcs().forEach((n) => hit(n.name, n.role, n.look, n.sound, n.life, n.personality, n.wants, n.hides, n.quote, n.prompts) && res.push(["Person", n.name, `${n.look || ""} ${n.sound || ""}`, "npc", n.id]));
  allLocs().forEach((l) => hit(l.name, l.desc, l.details, (l.areas || []).map((a) => a.name + " " + a.desc)) && res.push(["Location", l.name, l.desc, "loc", l.id]));
  m?.clues.forEach((c) => hit(c.id, c.text, c.notes) && res.push([c.type === "void" ? "Void clue" : "Clue", c.text, c.notes, "clue", c.id]));
  m?.solutions.forEach((s) => hit(s.title, s.motive, s.method) && res.push(["Solution", s.title, s.motive, "solution", s.id]));
  m?.threats.forEach((t) => hit(t.name, t.desc, t.steps) && res.push(["Threat", t.name, t.desc, "threat", t.id]));
  sys.moves.forEach((mv) => hit(mv.name, mv.trigger, mv.text, mv.gm) && res.push(["Move", mv.name, mv.trigger, "move", mv.id]));
  sys.rules.forEach((r) => hit(r.title, r.text) && res.push(["Rule", r.title, r.text, "rule", r.id]));
  const mk = (s) => esc(s || "").replace(new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig"), (x) => `<mark>${x}</mark>`);
  box.innerHTML = res.slice(0, 50).map(([k, t, sub, kind, id]) =>
    `<div class="res" data-act="pop" data-kind="${kind}" data-id="${esc(id)}"><div class="k">${k}</div>${mk(t)}<div class="xs">${mk(trunc(sub, 85))}</div></div>`
  ).join("") || `<div class="small">No matches.</div>`;
}

/* ---------------- Contextual Clue & Complication Suggestions ---------------- */
let sugState = null;

function entityTerms(kind, id) {
  const ent = kind === "npc" ? npcById(id) : locById(id);
  if (!ent) return [];
  return [ent.name, ...(ent.aliases || [])].filter(Boolean).map((s) => s.toLowerCase());
}

function textMentions(text, terms) {
  const low = String(text || "").toLowerCase();
  return terms.some((t) => low.includes(t));
}

function seenNpcSet() {
  const p = P();
  return new Set(Object.keys(p?.seen || {}).filter((k) => p.seen[k]));
}

function mentionsSeenNpc(text, seenSet) {
  if (!seenSet.size) return false;
  for (const id of seenSet) {
    if (textMentions(text, entityTerms("npc", id))) return true;
  }
  return false;
}

function clueInvolvesSeen(c, seenSet) {
  if (!seenSet.size) return false;
  return (c.points || []).some((pid) => seenSet.has(pid)) || mentionsSeenNpc(c.notes, seenSet) || mentionsSeenNpc(c.text, seenSet);
}

function cluePoolFor(kind, id) {
  const m = M(), p = P(), seenSet = seenNpcSet();
  const unfound = m.clues.filter((c) => !p.found[c.id]);
  const pool = unfound.length ? unfound : m.clues;
  const terms = entityTerms(kind, id);
  const direct = [];
  const related = [];
  const other = [];

  if (kind === "loc") {
    for (const c of pool) {
      if ((c.where || []).includes(id) || textMentions(c.notes, terms)) direct.push(c);
      else if (c.type !== "void") related.push(c);
      else other.push(c);
    }
  } else {
    const linkedNpcs = new Set(m.relationships.filter((r) => r.a === id || r.b === id).map((r) => (r.a === id ? r.b : r.a)));
    for (const c of pool) {
      if ((c.points || []).includes(id) || textMentions(c.notes, terms)) direct.push(c);
      else if ((c.points || []).some((pid) => linkedNpcs.has(pid))) related.push(c);
      else other.push(c);
    }
  }
  const sortSeen = (arr) => [...arr].sort((a, b) => (clueInvolvesSeen(b, seenSet) ? 1 : 0) - (clueInvolvesSeen(a, seenSet) ? 1 : 0));
  const tag = (c, base) => ({ c, fit: clueInvolvesSeen(c, seenSet) ? `${base} · seen` : base });
  return [
    ...sortSeen(direct).map((c) => tag(c, "Direct lead")),
    ...sortSeen(related).map((c) => tag(c, "Related lead")),
    ...sortSeen(other).map((c) => tag(c, "Open lead")),
  ];
}

function compPoolFor(kind, id) {
  const m = M(), st = SET(), seenSet = seenNpcSet();
  const terms = entityTerms(kind, id);
  const direct = [];
  const general = [];
  const seenTexts = new Set();
  const push = (bucket, text, tag) => {
    if (!text || seenTexts.has(text)) return;
    seenTexts.add(text);
    const hasSeen = mentionsSeenNpc(text, seenSet);
    bucket.push({ text, tag: hasSeen ? `${tag} · seen` : tag, hasSeen });
  };

  if (kind === "npc") {
    const n = npcById(id);
    for (const pr of n?.prompts || []) push(direct, pr, n.name);
  } else {
    const l = locById(id);
    for (const tl of l?.townLife || []) push(direct, tl, "Town life");
  }
  for (const c of m.complications || []) {
    if (textMentions(c, terms)) push(direct, c, "Complication");
    else push(general, c, "Complication");
  }
  for (const h of st.happenings || []) {
    if (textMentions(h, terms)) push(direct, h, "Town life");
    else push(general, h, "Town life");
  }
  const sortSeen = (arr) => [...arr].sort((a, b) => (b.hasSeen ? 1 : 0) - (a.hasSeen ? 1 : 0));
  return [...sortSeen(direct), ...sortSeen(general)];
}

function openClueSuggestion(kind, id, next = false) {
  const label = kind === "npc" ? npcName(id) : locName(id);
  if (!next || !sugState || sugState.mode !== "clue" || sugState.kind !== kind || sugState.id !== id) {
    const pool = cluePoolFor(kind, id);
    if (!pool.length) return toast("No clues available");
    sugState = { mode: "clue", kind, id, pool, idx: 0 };
  } else {
    sugState.idx = (sugState.idx + 1) % sugState.pool.length;
  }
  const { c, fit } = sugState.pool[sugState.idx];
  const isFound = !!P().found[c.id];
  const locId = kind === "loc" ? id : P().scene.locationId;
  showModalHtml(`<div class="modal-inner">
    ${popHead(`Clue for ${label}`, `${fit} · ${c.id} (${sugState.idx + 1}/${sugState.pool.length})`)}
    <div class="modal-body">
      <div class="quote big">${c.type === "void" ? `<span class="badge void">Void</span> ` : ""}${L(c.text, c.id)}</div>
      ${block("Notes", L(c.notes, c.id))}
      <div class="chips" style="margin-top:8px">${(c.where || []).map(locChip).join("")}${(c.points || []).map(npcChip).join("")}</div>
    </div>
    <div class="modal-foot">
      <button type="button" class="btn" data-act="suggest-clue-next">Another</button>
      <button type="button" class="btn" data-act="pop" data-kind="clue" data-id="${esc(c.id)}">Details</button>
      <span class="spacer"></span>
      ${isFound
        ? `<span class="badge found">Found</span>`
        : `<button type="button" class="btn primary" data-act="suggest-found" data-id="${esc(c.id)}" data-where="${esc(locId || "")}">Mark found</button>`}
    </div>
  </div>`);
}

function openCompSuggestion(kind, id, next = false) {
  const label = kind === "npc" ? npcName(id) : locName(id);
  if (!next || !sugState || sugState.mode !== "comp" || sugState.kind !== kind || sugState.id !== id) {
    const pool = compPoolFor(kind, id);
    if (!pool.length) return toast("No complications available");
    sugState = { mode: "comp", kind, id, pool, idx: 0 };
  } else {
    sugState.idx = (sugState.idx + 1) % sugState.pool.length;
  }
  const item = sugState.pool[sugState.idx];
  showModalHtml(`<div class="modal-inner">
    ${popHead(`Complication for ${label}`, `${item.tag} (${sugState.idx + 1}/${sugState.pool.length})`)}
    <div class="modal-body">
      <div class="quote big">${L(item.text)}</div>
    </div>
    <div class="modal-foot">
      <button type="button" class="btn" data-act="suggest-comp-next">Another</button>
      <span class="spacer"></span>
      <button type="button" class="btn primary" data-act="complication-log" data-v="${esc(item.text)}">Log</button>
    </div>
  </div>`);
}

function pickPrioritizingSeen(list) {
  const seenSet = seenNpcSet();
  const seenMatches = seenSet.size ? list.filter((x) => mentionsSeenNpc(x, seenSet)) : [];
  const pool = seenMatches.length ? seenMatches : list;
  return pool[Math.floor(Math.random() * pool.length)];
}

/* ---------------- Actions ---------------- */
function markClue(id, on, extra = {}) {
  const p = P(), c = byId(M().clues, id); if (!c) return;
  if (on) {
    const was = !!p.found[id];
    p.found[id] = { ...(p.found[id] || {}), at: p.found[id]?.at || nowIso(), where: p.found[id]?.where || p.scene.locationId || "", ...extra };
    if (!was) log(`${c.type === "void" ? "Void clue" : "Clue"}: ${c.text}${extra.by ? " – " + extra.by : ""}`, c.type === "void" ? "void" : "clue");
  } else if (p.found[id]) { delete p.found[id]; }
}

const A = {
  "go": (el) => { location.hash = el.dataset.to; },
  "close-overlays": () => closeSheet(),
  "theme": () => { STATE.ui.theme = STATE.ui.theme === "dark" ? "light" : "dark"; applyTheme(); save(); },
  "search-clear": () => { const q = $("#q"); if (q) { q.value = ""; q.focus(); } runSearch(""); },
  "moves-sheet": () => openMovesSheet(),
  "modal-close": () => closeModal(),
  "pop": (el) => openPop(el.dataset.kind, el.dataset.id, { push: modal().open }),
  "pop-back": () => popBack(),

  "seen-toggle": (el) => {
    const p = P(), id = el.dataset.id;
    if (p.seen[id]) delete p.seen[id]; else p.seen[id] = true;
    commit();
    if (modal().open) renderPop(true);
  },

  "suggest-clue": (el) => openClueSuggestion(el.dataset.kind, el.dataset.id, false),
  "suggest-clue-next": () => sugState && openClueSuggestion(sugState.kind, sugState.id, true),
  "suggest-comp": (el) => openCompSuggestion(el.dataset.kind, el.dataset.id, false),
  "suggest-comp-next": () => sugState && openCompSuggestion(sugState.kind, sugState.id, true),
  "suggest-found": (el) => { markClue(el.dataset.id, true, el.dataset.where ? { where: el.dataset.where } : {}); closeModal(); commit(); toast("Marked found"); },

  "clue-filter": (el) => { STATE.ui.clueFilter = el.dataset.v; commit(); },
  "clue-toggle": (el) => { const id = el.dataset.id; markClue(id, !P().found[id]); commit(); if (modal().open) renderPop(true); },
  "tick": (el) => {
    const t = byId(M().threats, el.dataset.id), p = P();
    const v = Math.min(t.segments, (p.ticks[t.id] || 0) + 1);
    if (v !== (p.ticks[t.id] || 0)) { p.ticks[t.id] = v; log(`${t.name} ${v}/${t.segments}${t.steps?.[v - 1] ? ": " + t.steps[v - 1] : ""}`, "threat"); }
    commit();
    if (modal().open) renderPop(true);
  },
  "untick": (el) => {
    const p = P();
    p.ticks[el.dataset.id] = Math.max(0, (p.ticks[el.dataset.id] || 0) - 1);
    commit();
    if (modal().open) renderPop(true);
  },
  "paint-ask": (el) => { const p = P(); p.asked[el.dataset.i] = !p.asked[el.dataset.i]; commit(); },
  "new-session": () => {
    const p = P();
    if (!confirm(`Open session ${p.session + 1}?`)) return;
    p.session++; p.asked = {};
    log(`Session ${p.session}`, "session");
    commit();
  },
  "log-del": (el) => { const p = P(); p.log = p.log.filter((e) => e.id !== el.dataset.id); commit(); },
  "complication": () => {
    const c = M().complications || []; if (!c.length) return;
    const pick = pickPrioritizingSeen(c);
    popStack = [];
    showModalHtml(`<div class="modal-inner"><div class="modal-head"><h2>Complication</h2><button class="icon-btn" data-act="modal-close">✕</button></div>
      <div class="modal-body"><div class="quote big">${L(pick)}</div></div>
      <div class="modal-foot"><button class="btn" data-act="complication">Another</button><button class="btn primary" data-act="complication-log" data-v="${esc(pick)}">Log</button></div></div>`);
  },
  "happening": () => {
    const c = SET().happenings || []; if (!c.length) return;
    const pick = pickPrioritizingSeen(c);
    popStack = [];
    showModalHtml(`<div class="modal-inner"><div class="modal-head"><h2>This Week in Town</h2><button class="icon-btn" data-act="modal-close">✕</button></div>
      <div class="modal-body"><div class="quote big">${L(pick)}</div></div>
      <div class="modal-foot"><button class="btn" data-act="happening">Another</button><button class="btn primary" data-act="complication-log" data-v="${esc(pick)}">Log</button></div></div>`);
  },
  "complication-log": (el) => { log(el.dataset.v, "note"); closeModal(); commit(); },
  "scene-edit": () => openScene(),
  "scene-drop": (el) => { const p = P(); p.scene.npcs = p.scene.npcs.filter((x) => x !== el.dataset.id); commit(); },
  "scene-here": (el) => { setScene(el.dataset.id); commit(); toast(`Scene: ${locName(el.dataset.id)}`); },
  "stage-toggle": (el) => {
    const p = P(), id = el.dataset.id;
    p.scene.npcs = p.scene.npcs.includes(id) ? p.scene.npcs.filter((x) => x !== id) : [...p.scene.npcs, id];
    commit();
    if (modal().open) renderPop(true);
  },
  "theorize": () => openTheorize(),
  "theory-clear": () => { STATE.ui.theory = { culprit: "", text: "", clues: [] }; save(); openTheorize(); },
  "recap": (el) => openRecap(+el.dataset.v || 0),
  "recap-copy": (el) => { const t = recapText(P(), +el.dataset.v).text; navigator.clipboard?.writeText(t).then(() => toast("Copied"), () => toast("Couldn't copy")); },
  "reset-play": () => { if (!confirm("Reset found clues, clocks, casebook, and scene?")) return; delete STATE.play[M().id]; closeModal(); commit(); toast("Reset"); },
  "cast-filter": (el) => { STATE.ui.castFilter = el.dataset.v; commit(); },
  "web-sel": (el) => { STATE.ui.webSel = el.dataset.id && STATE.ui.webSel !== el.dataset.id ? el.dataset.id : ""; commit(); },
  "map-pin": (el, ev) => { if (mapSuppressClick) return; ev.stopPropagation(); selectMapPinInPlace(el.dataset.id); openPop("loc", el.dataset.id, { push: false }); },
  "map-idx": (el) => { const l = locById(el.dataset.id); STATE.ui.mapSel = el.dataset.id; focusMapLoc(l); commit(); },
  "map-zoom-in": () => zoomMapAt(1.45),
  "map-zoom-out": () => zoomMapAt(1 / 1.45),
  "map-zoom-reset": () => { mapCam.z = 1; mapCam.x = 0; mapCam.y = 0; applyMapCam(); },
  "zone": (el) => { STATE.ui.zoneSel = +el.dataset.i; if (modal().open) renderPop(true); $("#area-" + el.dataset.i)?.scrollIntoView({ behavior: "smooth", block: "center" }); },
};

/* ---------------- Event wiring ---------------- */
document.addEventListener("click", (ev) => {
  const el = ev.target.closest("[data-act]");
  if (!el) return;
  const act = el.dataset.act;
  if (["web-secrets", "web-labels", "theory-field", "theory-clue"].includes(act)) return;
  if (A[act]) {
    ev.preventDefault();
    ev.stopPropagation();
    A[act](el, ev);
  }
});
document.addEventListener("change", (ev) => {
  const el = ev.target, act = el.dataset.act;
  if (act === "web-secrets") { STATE.ui.webSecrets = el.checked; commit(); }
  if (act === "web-labels") { STATE.ui.webLabels = el.checked; commit(); }
  if (act === "theory-clue") {
    const t = STATE.ui.theory;
    t.clues = el.checked ? [...new Set([...t.clues, el.value])] : t.clues.filter((x) => x !== el.value);
    save(); openTheorize(true);
  }
  if (act === "theory-field" && el.tagName === "SELECT") { STATE.ui.theory[el.name] = el.value; save(); openTheorize(true); }
});
document.addEventListener("input", (ev) => {
  const el = ev.target;
  if (el.id === "q") runSearch(el.value);
  if (el.dataset.act === "theory-field" && el.tagName === "TEXTAREA") { STATE.ui.theory.text = el.value; save(); }
});
document.addEventListener("submit", (ev) => {
  const form = ev.target, kind = form.dataset.form;
  if (!kind) return;
  ev.preventDefault();
  if (kind === "log") {
    const v = form.elements.text.value.trim();
    if (v) { log(v, "note"); commit(); setTimeout(() => $('[data-form="log"] input')?.focus(), 0); }
    return;
  }
  if (kind === "clue") {
    const id = form.dataset.id, on = form.elements.found.checked;
    const extra = { by: form.elements.by.value.trim(), where: form.elements.where.value, note: form.elements.note.value.trim() };
    if (on) { markClue(id, true, extra); Object.assign(P().found[id], extra); } else markClue(id, false);
    closeModal(); commit(); return;
  }
  if (kind === "scene") {
    setScene(form.elements.loc.value, $$('[data-multi="npcs"]:checked', form).map((i) => i.value));
    closeModal(); commit(); return;
  }
  if (kind === "theory") {
    const t = STATE.ui.theory, m = M(), n = t.clues.filter((id) => P().found[id]).length, mod = n - m.complexity;
    const roll = parseInt(form.elements.roll.value, 10);
    const rec = { id: uid("th"), at: nowIso(), culprit: t.culprit, text: t.text, clues: [...t.clues], mod, roll: isNaN(roll) ? null : roll };
    P().theories.push(rec);
    log(`Theory: ${t.culprit ? npcName(t.culprit) + " – " : ""}${t.text || "(no summary)"} · ${n} clues (${mod >= 0 ? "+" : ""}${mod})${rec.roll != null ? ` · rolled ${roll}: ${bandFor(roll)}` : ""}`, "theory");
    closeModal(); commit(); toast("Filed"); return;
  }
});
modal().addEventListener("click", (ev) => { if (ev.target === modal()) closeModal(); });
modal().addEventListener("close", () => { modal().innerHTML = ""; popStack = []; });
$("#q")?.addEventListener("focus", (ev) => { if (ev.target.value.trim().length >= 2) runSearch(ev.target.value); });
document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape") { closeSheet(); if (document.activeElement?.id === "q") document.activeElement.blur(); }
  if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k") { ev.preventDefault(); focusSearch(); }
});
window.addEventListener("hashchange", () => { closeSheet(); render(); });

function applyTheme() {
  if (STATE.ui.theme) document.documentElement.dataset.theme = STATE.ui.theme;
  else delete document.documentElement.dataset.theme;
}

/* ---------------- Boot ---------------- */
async function boot() {
  STATE = loadPlay();
  applyTheme();
  try {
    DATA = await window.BRINDLE_MD.load();
    if (!byId(DATA.mysteries, STATE.ui.activeMysteryId)) STATE.ui.activeMysteryId = DATA.mysteries[0]?.id;
    XREF = window.BRINDLE_MD.buildXref(M(), SET());
    render();
    save();
  } catch (e) {
    console.error(e);
    $("#main").innerHTML = `<div class="card"><h2>Failed to load scenario</h2><p class="pre">${esc(e.message || e)}</p></div>`;
  }
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

boot();
window.KD = { get data() { return DATA; }, get state() { return STATE; } };
})();
