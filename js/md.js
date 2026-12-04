/* Markdown loader, parser, and automatic cross-reference linker. */
(() => {
"use strict";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const csv = (s) => String(s || "").split(",").map((x) => x.trim()).filter(Boolean);
const num = (s) => { const n = parseFloat(s); return Number.isFinite(n) ? n : undefined; };

function parseFrontmatter(raw) {
  const text = String(raw || "").replace(/\r\n?/g, "\n");
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (kv) meta[kv[1].trim()] = kv[2].trim();
  }
  return { meta, body: m[2] };
}

function splitSections(body, level = 2) {
  const prefix = "#".repeat(level) + " ";
  const lines = String(body || "").split("\n");
  const out = [];
  let cur = null;
  for (const line of lines) {
    if (line.startsWith(prefix) && !line.startsWith(prefix + "#")) {
      if (cur) out.push(cur);
      cur = { title: line.slice(prefix.length).trim(), lines: [] };
    } else if (cur) {
      cur.lines.push(line);
    }
  }
  if (cur) out.push(cur);
  return out.map((s) => ({ title: s.title, body: s.lines.join("\n").trim() }));
}

function extractMetaAndBody(text) {
  const meta = {};
  const rest = [];
  let inMeta = true;
  for (const line of String(text || "").split("\n")) {
    const m = line.match(/^-\s+\*\*([^*]+?):\*\*\s*(.*)$/);
    if (inMeta && m) {
      meta[m[1].trim().toLowerCase()] = m[2].trim();
    } else if (inMeta && !line.trim()) {
      // allow blank lines between or after meta block
    } else {
      inMeta = false;
      rest.push(line);
    }
  }
  return { meta, body: rest.join("\n").trim() };
}

function parseBullets(text) {
  return String(text || "")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => /^(-|\*|\d+\.)\s+/.test(l))
    .map((l) => l.replace(/^(-|\*|\d+\.)\s+/, "").trim());
}

function parseKeyedBullets(text) {
  return parseBullets(text).map((item) => {
    const m = item.match(/^\*\*([^*]+?):\*\*\s*(.*)$/);
    return m ? { key: m[1].trim(), value: m[2].trim() } : { key: "", value: item };
  });
}

function parseLeadingProse(text, subLevel = 3) {
  const prefix = "#".repeat(subLevel) + " ";
  const lines = [];
  for (const line of String(text || "").split("\n")) {
    if (line.startsWith(prefix) && !line.startsWith(prefix + "#")) break;
    lines.push(line);
  }
  return lines.join("\n").trim();
}

function parseSystem(md) {
  const { meta, body } = parseFrontmatter(md);
  const sections = Object.fromEntries(splitSections(body, 2).map((s) => [s.title.toLowerCase(), s.body]));

  const moves = splitSections(sections["moves"] || "", 3).map((s) => {
    const { meta: m, body: b } = extractMetaAndBody(s.body);
    const subs = Object.fromEntries(splitSections(b, 4).map((x) => [x.title.toLowerCase(), x.body]));
    return {
      id: m.id || "mv-" + s.title.toLowerCase().replace(/\W+/g, "-"),
      name: s.title,
      category: m.category || "Core",
      trigger: m.trigger || "",
      text: parseLeadingProse(b, 4),
      gm: subs["keeper's note"] || "",
    };
  });

  const endOfSession = parseBullets(sections["end of session"] || "");

  const rules = splitSections(sections["rules"] || "", 3).map((s) => {
    const { meta: m, body: b } = extractMetaAndBody(s.body);
    return {
      id: m.id || "r-" + s.title.toLowerCase().replace(/\W+/g, "-"),
      title: s.title,
      text: b,
    };
  });

  return {
    id: meta.id || "sys-bb",
    name: meta.name || "Brindlewood Bay",
    gmTitle: meta.gmTitle || "Keeper",
    pcTitle: meta.pcTitle || "Maven",
    moves,
    endOfSession,
    rules,
  };
}

function parseLocations(md) {
  return splitSections(md, 2).map((s) => {
    const { meta: m, body: b } = extractMetaAndBody(s.body);
    const subs = Object.fromEntries(splitSections(b, 3).map((x) => [x.title.toLowerCase(), x.body]));
    const areas = parseKeyedBullets(subs["areas"] || "").map((a) => ({ name: a.key, desc: a.value }));
    return {
      id: m.id || "loc-" + s.title.toLowerCase().replace(/\W+/g, "-"),
      name: s.title,
      mapNum: m.mapnum != null ? parseInt(m.mapnum, 10) : undefined,
      kind: m.kind || "",
      map: m.map || "",
      mapX: num(m.mapx),
      mapY: num(m.mapy),
      aliases: csv(m.aliases),
      exact: m.exact === "true",
      desc: parseLeadingProse(b, 3),
      details: subs["keeper's eye"] || "",
      paint: parseBullets(subs["paint the scene"] || ""),
      townLife: parseBullets(subs["town life"] || ""),
      areas,
    };
  });
}

function parseNpcs(md) {
  return splitSections(md, 2).map((s) => {
    const { meta: m, body: b } = extractMetaAndBody(s.body);
    const subs = Object.fromEntries(splitSections(b, 3).map((x) => [x.title.toLowerCase(), x.body]));
    return {
      id: m.id || "npc-" + s.title.toLowerCase().replace(/\W+/g, "-"),
      name: s.title,
      role: m.role || "",
      aliases: csv(m.aliases),
      exact: m.exact === "true",
      look: m.look || "",
      sound: m.sound || "",
      quote: m.quote || "",
      personality: m.personality || "",
      life: m.life || "",
      guarded: m.guarded || "",
      wants: m.wants || "",
      hides: m.hides || "",
      prompts: parseBullets(subs["ways to play"] || ""),
    };
  });
}

function parseClues(md) {
  return splitSections(md, 2).map((s) => {
    const { meta: m, body: b } = extractMetaAndBody(s.body);
    return {
      id: s.title.trim(),
      type: m.type || "clue",
      where: csv(m.where),
      points: csv(m.points),
      text: m.text || parseLeadingProse(b, 3),
      notes: m.notes || "",
    };
  });
}

function parseThreats(md) {
  return splitSections(md, 2).map((s) => {
    const { meta: m, body: b } = extractMetaAndBody(s.body);
    const subs = Object.fromEntries(splitSections(b, 3).map((x) => [x.title.toLowerCase(), x.body]));
    return {
      id: m.id || "t-" + s.title.toLowerCase().replace(/\W+/g, "-"),
      name: s.title,
      segments: parseInt(m.segments, 10) || 4,
      desc: parseLeadingProse(b, 3),
      steps: parseBullets(subs["steps"] || ""),
    };
  });
}

function parseSolutions(md) {
  return splitSections(md, 2).map((s) => {
    const { meta: m } = extractMetaAndBody(s.body);
    return {
      id: m.id || "s-" + s.title.toLowerCase().replace(/\W+/g, "-"),
      title: s.title,
      culprit: m.culprit || "",
      clues: csv(m.clues),
      motive: m.motive || "",
      method: m.method || "",
    };
  });
}

function parseSetting(md, locsMd, folkMd) {
  const { meta, body } = parseFrontmatter(md);
  const sections = Object.fromEntries(splitSections(body, 2).map((s) => [s.title.toLowerCase(), s.body]));
  return {
    id: meta.id || "set-bb",
    systemId: meta.systemId || "sys-bb",
    name: meta.name || "Brindlewood Bay",
    intro: sections["overview"] || "",
    tone: sections["tone"] || "",
    happenings: parseBullets(sections["this week in town"] || ""),
    locations: parseLocations(locsMd),
    npcs: parseNpcs(folkMd),
  };
}

function parseMystery(md, locsMd, castMd, cluesMd, threatsMd, solutionsMd) {
  const { meta, body } = parseFrontmatter(md);
  const sections = Object.fromEntries(splitSections(body, 2).map((s) => [s.title.toLowerCase(), s.body]));

  const paint = parseKeyedBullets(sections["paint the scene"] || "").map((x) => ({
    locationId: x.key === "anywhere" ? "" : x.key,
    q: x.value,
  }));

  const timeline = parseKeyedBullets(sections["that night"] || "").map((x) => ({
    time: x.key,
    text: x.value,
  }));

  const relationships = parseBullets(sections["relationships"] || []).map((line, i) => {
    const parts = line.split("|").map((p) => p.trim());
    if (parts.length >= 5) {
      const flags = csv(parts[3]).map((f) => f.toLowerCase());
      return {
        id: `rel${i + 1}`, a: parts[0], b: parts[1], kind: parts[2] || "other",
        secret: flags.includes("secret"),
        important: flags.includes("important"),
        label: parts.slice(4).join(" | "),
      };
    }
    return { id: `rel${i + 1}`, a: parts[0], b: parts[1], kind: parts[2] || "other", secret: false, important: false, label: parts.slice(3).join(" | ") };
  });

  return {
    id: meta.id || "mys-dad",
    settingId: meta.settingId || "set-bb",
    title: meta.title || "Mystery",
    complexity: parseInt(meta.complexity, 10) || 6,
    victimId: meta.victimId || "",
    openingLocationId: meta.openingLocationId || "",
    suspects: csv(meta.suspects),
    featuredTownsfolk: csv(meta.featuredTownsfolk),
    presenting: sections["opening"] || "",
    hook: sections["hook"] || "",
    establishing: sections["establishing question"] || "",
    backstory: sections["backstory"] || "",
    timeline,
    study: sections["albert's study"] || "",
    voidThread: sections["the void thread"] || "",
    paint,
    complications: parseBullets(sections["complications"] || ""),
    relationships,
    locations: parseLocations(locsMd),
    npcs: parseNpcs(castMd),
    clues: parseClues(cluesMd),
    threats: parseThreats(threatsMd),
    solutions: parseSolutions(solutionsMd),
  };
}

async function fetchText(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Could not load ${path} (${res.status})`);
  return res.text();
}

async function load() {
  const manifestRes = await fetch("content/manifest.json");
  if (!manifestRes.ok) throw new Error(`Could not load content/manifest.json (${manifestRes.status})`);
  const manifest = await manifestRes.json();

  const [systems, settings, mysteries] = await Promise.all([
    Promise.all((manifest.systems || []).map(async (p) => parseSystem(await fetchText(p)))),
    Promise.all((manifest.settings || []).map(async (s) => {
      const [md, locs, folk] = await Promise.all([fetchText(s.file), fetchText(s.locations), fetchText(s.townsfolk)]);
      return parseSetting(md, locs, folk);
    })),
    Promise.all((manifest.mysteries || []).map(async (m) => {
      const [md, locs, cast, clues, threats, sols] = await Promise.all([
        fetchText(m.file),
        fetchText(m.locations),
        fetchText(m.cast),
        fetchText(m.clues),
        fetchText(m.threats),
        fetchText(m.solutions),
      ]);
      return parseMystery(md, locs, cast, clues, threats, sols);
    })),
  ]);

  return { systems, settings, mysteries };
}

/* ---------------- Cross-reference linker ---------------- */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function buildXref(mystery, setting) {
  const entries = [];
  const add = (term, kind, id, label, exact = false) => {
    const t = String(term || "").trim();
    if (!t || t.length < 2) return;
    entries.push({ term: t, lower: t.toLowerCase(), kind, id, label, exact });
  };

  const npcs = [...(mystery?.npcs || []), ...(setting?.npcs || [])];
  for (const n of npcs) {
    add(n.name, "npc", n.id, n.name, n.exact);
    for (const a of n.aliases || []) add(a, "npc", n.id, n.name, n.exact);
  }

  const locs = [...(mystery?.locations || []), ...(setting?.locations || [])];
  for (const l of locs) {
    add(l.name, "loc", l.id, l.name, l.exact);
    for (const a of l.aliases || []) add(a, "loc", l.id, l.name, l.exact);
  }

  for (const c of mystery?.clues || []) {
    add(c.id, "clue", c.id, c.text, false);
  }

  for (const t of mystery?.threats || []) {
    add(t.name, "threat", t.id, t.name, false);
  }

  // Deduplicate by term (keep first), sort longest first
  const seen = new Set();
  const unique = [];
  entries.sort((a, b) => b.term.length - a.term.length);
  for (const e of entries) {
    const key = e.exact ? "E:" + e.term : "I:" + e.lower;
    if (seen.has(key)) continue;
    seen.add(key);
    e.escTerm = esc(e.term);
    e.escLower = e.escTerm.toLowerCase();
    unique.push(e);
  }

  const mapExact = new Map();
  const mapLower = new Map();
  for (const e of unique) {
    if (e.exact) mapExact.set(e.escTerm, e);
    else mapLower.set(e.escLower, e);
  }

  const pattern = unique.map((e) => reEsc(e.escTerm)).join("|");
  const regex = pattern ? new RegExp(`(?<![A-Za-z0-9_])(${pattern})(?![A-Za-z0-9_])`, "gi") : null;

  return { regex, mapExact, mapLower };
}

function linkify(text, selfId, xref) {
  if (!text) return "";
  let html = esc(text);
  // Lightweight inline markdown emphasis
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, "<em>$1</em>");
  if (!xref || !xref.regex) return html;

  // Split by HTML tags so we only linkify text nodes
  const parts = html.split(/(<[^>]+>)/g);
  for (let i = 0; i < parts.length; i += 2) {
    parts[i] = parts[i].replace(xref.regex, (match) => {
      const ref = xref.mapExact.get(match) || xref.mapLower.get(match.toLowerCase());
      if (!ref) return match;
      if (ref.id === selfId) return match;
      return `<a href="#/${ref.kind}/${esc(ref.id)}" class="xref xref-${ref.kind}" data-act="pop" data-kind="${ref.kind}" data-id="${esc(ref.id)}" title="${esc(ref.label)}">${match}</a>`;
    });
  }
  return parts.join("");
}

window.BRINDLE_MD = { load, buildXref, linkify };
})();
