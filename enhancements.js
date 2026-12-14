/* Western bot: per-account chat history, chat-entered birth details, rich replies,
   language lock and transit wheel for the native's own houses. Loaded after app.js. */
(function () {
  "use strict";
  const auth = window.DRISHTI_AUTH,
    Birth = window.DrishtiBirth,
    LOCAL_KEY = "westernSessions";
  const $$ = (s) => document.querySelector(s);

  /* ---------- rich text ---------- */
  const safeUrl = (raw) => {
    try {
      const u = new URL(raw);
      return /^https?:$/.test(u.protocol) && /(^|\.)jeevaniti\.com$/i.test(u.hostname) ? u.href : null;
    } catch { return null; }
  };
  function inline(parent, text) {
    const re = /\[([^\]]{1,120})\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>()]+[^\s<>().,!?;:'"])|\*\*([^*]{1,200})\*\*/g;
    let last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) parent.append(text.slice(last, m.index));
      if (m[4]) { const b = document.createElement("strong"); b.textContent = m[4]; parent.append(b); }
      else {
        const href = safeUrl(m[2] || m[3]), label = m[1] || m[3];
        if (href) { const a = document.createElement("a"); a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer"; a.className = "chat-link"; a.textContent = label; parent.append(a); }
        else parent.append(label);
      }
      last = re.lastIndex;
    }
    if (last < text.length) parent.append(text.slice(last));
  }
  function rich(text) {
    const frag = document.createDocumentFragment();
    let list = null, para = null;
    for (const raw of String(text || "").replace(/\r/g, "").split("\n")) {
      const line = raw.trim(), b = line.match(/^(?:[-*•]|(\d{1,2})[.)])\s+(.*)$/);
      if (!line) { list = para = null; continue; }
      if (b) {
        const tag = b[1] ? "ol" : "ul";
        if (!list || list.localName !== tag) { list = document.createElement(tag); list.className = "chat-list"; frag.append(list); }
        para = null; const li = document.createElement("li"); inline(li, b[2]); list.append(li); continue;
      }
      list = null;
      if (!para) { para = document.createElement("p"); para.className = "chat-paragraph"; frag.append(para); } else para.append(document.createElement("br"));
      inline(para, line.replace(/^#{1,6}\s+/, ""));
    }
    return frag;
  }
  function renderMessage(text, role) {
    const row = document.createElement("div");
    row.className = `message ${role === "user" ? "user" : "guide"}`;
    const bubble = document.createElement("div");
    bubble.className = "bubble";
    if (role === "user") bubble.textContent = text;
    else { const body = document.createElement("div"); body.className = "rich-text"; body.append(rich(text)); bubble.append(body); }
    row.append(bubble);
    $$("#messages").append(row);
    $$("#messages").scrollTop = $$("#messages").scrollHeight;
  }

  /* ---------- sessions (cloud when signed in, local otherwise) ---------- */
  const cloud = Boolean(auth && auth.token);
  let sessions = [], active = null, turns = [], languageLocked = "", languageSticky = "", chartError = "";
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === "x" ? r : (r & 3) | 8).toString(16); }));
  const readLocal = () => { try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]"); } catch { return []; } };
  const writeLocal = () => { if (cloud) return; try { localStorage.setItem(LOCAL_KEY, JSON.stringify(sessions.map((s) => ({ ...s, turns: s.turns || [] })).slice(0, 40))); } catch {} };
  const profileNow = () => ({ name: $$("#fullName").value.trim(), dob: $$("#dob").value, time: $$("#birthTime").value, place: $$("#birthPlace").value.trim() });
  const titleFor = (p, fallback) => (p.name || p.dob ? [p.name, p.dob].filter(Boolean).join(" · ") : fallback || "New chat");

  function renderList() {
    const box = $$("#sessionList");
    box.innerHTML = "";
    if (!sessions.length) { box.innerHTML = '<p class="session-empty">Your chats will appear here.</p>'; return; }
    sessions.forEach((s) => {
      const row = document.createElement("div");
      row.className = "session-item" + (s.id === active?.id ? " active" : "");
      const open = document.createElement("button"); open.type = "button"; open.className = "open"; open.textContent = s.title || "New chat";
      open.addEventListener("click", () => openSession(s.id));
      const del = document.createElement("button"); del.type = "button"; del.className = "del"; del.textContent = "✕"; del.setAttribute("aria-label", "Delete chat");
      del.addEventListener("click", () => removeSession(s.id));
      row.append(open, del); box.append(row);
    });
  }
  async function saveSession(s) {
    if (!cloud) return writeLocal();
    try { await auth.request("/api/consultations", { method: "POST", body: JSON.stringify({ id: s.id, title: s.title, app: "western", memory: { profile: s.profile || {} } }) }); } catch (e) { console.warn("History sync failed", e.message); }
  }
  function ensureSession() {
    if (active) return active;
    active = { id: uuid(), title: "New chat", profile: {}, turns: [], created: false };
    sessions.unshift(active);
    return active;
  }
  async function record(role, content) {
    const s = ensureSession();
    turns.push({ role, content });
    s.turns = turns.slice(-60);
    const p = profileNow();
    s.profile = p;
    if (s.title === "New chat" && role === "user") s.title = content.replace(/\s+/g, " ").slice(0, 48);
    if (p.dob && p.time && p.place) s.title = titleFor(p, s.title);
    renderList();
    if (!cloud) return writeLocal();
    if (!s.created) { s.created = true; await saveSession(s); }
    else if (role === "user" && p.dob) saveSession(s);
    try { await auth.request(`/api/consultations/${s.id}/messages`, { method: "POST", body: JSON.stringify({ role: role === "assistant" ? "assistant" : "user", content }) }); } catch {}
  }
  function resetChatView() {
    $$("#messages").innerHTML = "";
    turns = [];
    renderMessage("Welcome. Ask a Western astrology question, or type your birth date, time and place and I'll prepare your chart.", "guide");
    $$("#quickPrompts").hidden = false;
  }
  function newChat() {
    active = null; resetChatView(); renderList();
  }
  async function openSession(id) {
    const s = sessions.find((x) => x.id === id); if (!s) return;
    active = s; resetChatView(); $$("#messages").innerHTML = ""; $$("#quickPrompts").hidden = true;
    let list = s.turns;
    if (cloud) { try { list = (await auth.request(`/api/consultations/${id}/messages`)).messages.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.content })); } catch { list = []; } }
    turns = list || [];
    turns.forEach((t) => renderMessage(t.content, t.role === "user" ? "user" : "guide"));
    const p = s.profile || s.memory?.profile || {};
    if (p.dob && p.time && p.place) { fillForm(p); await generateChart(false); } else clearChart();
    renderList();
  }
  async function removeSession(id) {
    sessions = sessions.filter((s) => s.id !== id);
    if (cloud) { try { await auth.request(`/api/consultations/${id}`, { method: "DELETE" }); } catch {} } else writeLocal();
    if (active?.id === id) newChat(); else renderList();
  }
  function clearChart() { chart = null; transits = null; $$("#chartFacts").hidden = true; $$("#chartViewButton").disabled = true; }
  function fillForm(p) { $$("#fullName").value = p.name || ""; $$("#dob").value = p.dob || ""; $$("#birthTime").value = p.time || ""; $$("#birthPlace").value = p.place || ""; }
  async function loadHistory() {
    if (cloud) {
      try { sessions = (await auth.request("/api/consultations?app=western")).consultations.map((c) => ({ id: c.id, title: c.title, profile: c.memory?.profile || {}, created: true })); } catch { sessions = []; }
    } else sessions = readLocal().map((s) => ({ ...s, created: true }));
    renderList();
  }

  /* ---------- chart + native transit wheel ---------- */
  const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
  const GLYPH = { Sun: "☉", Moon: "☽", Mercury: "☿", Venus: "♀", Mars: "♂", Jupiter: "♃", Saturn: "♄", Uranus: "♅", Neptune: "♆", Pluto: "♇", "North Node": "☊", "South Node": "☋" };
  const houseOf = (lon, cusps) => { for (let i = 0; i < 12; i++) { const a = cusps[i], b = cusps[(i + 1) % 12], span = (b - a + 360) % 360, d = (lon - a + 360) % 360; if (d < span) return i + 1; } return 1; };
  function transitWheel(natal, snap) {
    const cx = 300, cy = 300, ascLon = natal.cusps[0], ang = (lon) => ((180 - (lon - ascLon)) * Math.PI) / 180;
    const pt = (lon, r) => [cx + r * Math.cos(ang(lon)), cy - r * Math.sin(ang(lon))];
    let svg = `<svg viewBox="0 0 600 600" role="img" aria-label="Transit wheel on your natal houses"><circle cx="300" cy="300" r="270" fill="none" stroke="currentColor" opacity=".5"/><circle cx="300" cy="300" r="200" fill="none" stroke="currentColor" opacity=".4"/><circle cx="300" cy="300" r="120" fill="none" stroke="currentColor" opacity=".3"/>`;
    for (let i = 0; i < 12; i++) {
      const [x1, y1] = pt(natal.cusps[i], 120), [x2, y2] = pt(natal.cusps[i], 270), [tx, ty] = pt(natal.cusps[i] + (((natal.cusps[(i + 1) % 12] - natal.cusps[i] + 360) % 360) / 2), 160);
      svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" opacity=".45"/><text x="${tx}" y="${ty}" text-anchor="middle" font-size="14" fill="currentColor" opacity=".7">${i + 1}</text>`;
    }
    const place = (set, r, fill, tag) => Object.entries(set).forEach(([n, p], i) => {
      const [x, y] = pt(p.longitude, r - (i % 2) * 18);
      svg += `<circle cx="${x}" cy="${y}" r="13" fill="${fill}"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" fill="#fff">${GLYPH[n] || n.slice(0, 2)}</text>`;
    });
    place(natal.placements, 100, "#8f5b9d");
    place(snap.placements, 232, "#c9822b");
    svg += `<text x="300" y="305" text-anchor="middle" font-size="13" fill="currentColor">${natal.ascendant.sign} rising</text></svg>`;
    return svg;
  }
  async function loadTransits() {
    if (!chart) return;
    const now = new Date(), c = chart.coordinates || {};
    try {
      const r = await request("/api/transits", { date: now.toISOString().slice(0, 10), time: now.toISOString().slice(11, 16), utcOffset: 0, latitude: c.latitude, longitude: c.longitude });
      transits = r.snapshot;
      const natal = chart;
      const lines = Object.entries(transits.placements).filter(([n]) => !/Node/.test(n)).map(([n, p]) => `${n} in ${p.sign}, your house ${houseOf(p.longitude, natal.cusps)}${p.retrograde ? " (R)" : ""}`);
      $$("#transitTitle").textContent = `Today's transits on your ${natal.ascendant.sign} rising chart`;
      $$("#transitNote").textContent = "Inner ring: your natal planets. Outer ring: planets in the sky now. Numbers are your natal houses.";
      $$("#transitWheel").innerHTML = transitWheel(natal, transits) + `<ul class="chat-list">${lines.map((l) => `<li>${l}</li>`).join("")}</ul>`;
      $$("#transitBlock").hidden = false;
    } catch (e) { $$("#transitBlock").hidden = true; }
  }
  async function generateChart(announce) {
    const p = profileNow();
    if (!(p.dob && p.time && p.place)) return null;
    $$("#calculationStatus").textContent = "Calculating chart…";
    try {
      const m = /(-?\d+(?:\.\d+)?)\s*[,;]\s*(-?\d+(?:\.\d+)?)/.exec(p.place);
      const result = await request("/api/chart", { dob: p.dob, time: p.time, ...(m ? { latitude: +m[1], longitude: +m[2] } : { place: p.place }) });
      chart = result.chart; chartError = "";
      renderFacts(); drawChart();
      $$("#calculationStatus").textContent = `Calculated ${chart.ascendant.sign} Ascendant · ${chart.placements.Moon.sign} Moon`;
      if (announce) { const hi = /Hinglish|Hindi/.test(languageLocked || languageSticky); const t = hi ? `Aapka chart ready hai.\n- **Ascendant:** ${chart.ascendant.sign}\n- **Sun:** ${chart.placements.Sun.sign}\n- **Moon:** ${chart.placements.Moon.sign}` : `Your chart is ready.\n- **Ascendant:** ${chart.ascendant.sign}\n- **Sun:** ${chart.placements.Sun.sign}\n- **Moon:** ${chart.placements.Moon.sign}`; renderMessage(t, "guide"); record("assistant", t); }
      loadTransits();
      return chart;
    } catch (e) {
      chart = null; chartError = e.message; $$("#calculationStatus").textContent = e.message;
      if (announce) { const hi = /Hinglish|Hindi/.test(languageLocked || languageSticky); const t = hi ? "Chart in details se nahi ban paya. Ek baar check karein:\n- **Janm tareekh**\n- **Janm samay**\n- **Janm sthan** (chhote sheher ke liye district/state bhi likhein)" : "I couldn't prepare the chart with these details. Please check:\n- **Birth date**\n- **Birth time**\n- **Birthplace** (add district or state for small towns)"; renderMessage(t, "guide"); record("assistant", t); }
      return null;
    }
  }
  // Form submit uses the same path (and starts a chat tied to the native).
  $$("#birthForm").addEventListener("submit", async (e) => { e.preventDefault(); e.stopImmediatePropagation(); await generateChart(true); const s = ensureSession(); s.profile = profileNow(); s.title = titleFor(s.profile, s.title); renderList(); if (cloud) { s.created = true; saveSession(s); } else writeLocal(); }, true);

  /* ---------- chat ---------- */
  const LANGS = [[/(?:hindi|हिंदी|हिन्दी)\s*(?:me|mein|mai|में)?\s*(?:bolo|bol|batao|likho|baat|jawab|reply|answer)|\b(?:in|reply in|speak in|switch to)\s+hindi\b/i, "Hindi (Devanagari script)"], [/hinglish|roman\s*hindi/i, "Hinglish (Hindi in Roman letters)"], [/english\s*(?:me|mein|mai|में)?\s*(?:bolo|bol|batao|likho|baat|jawab|reply|answer)|\b(?:in|reply in|speak in|switch to)\s+english\b/i, "English"]];
  const HINGLISH = /\b(?:hai|hain|kya|kaise|kab|mera|meri|mujhe|aap|nahi|nhi|kar|karo|bolo|batao|chahiye|kuch|bahut|shaadi|naukri|mein|me)\b/gi;
  function replyLanguage(text) {
    for (const [re, label] of LANGS) if (re.test(text)) languageLocked = label;
    if (!languageLocked) {
      if (/[\u0900-\u097F]/.test(text)) languageSticky = "Hindi (Devanagari script)";
      else if ((text.match(HINGLISH) || []).length >= 2) languageSticky = "Hinglish (Hindi in Roman letters)";
    }
    return languageLocked || languageSticky || "English";
  }
  const missing = () => { const p = profileNow(), out = []; if (!p.dob) out.push("birth date"); if (!p.time) out.push("birth time"); if (!p.place) out.push("birthplace"); return out; };
  const chartStatus = () => chart ? { state: "ready" } : (!missing().length && chartError) ? { state: "calculation-failed", reason: chartError } : { state: "missing-details", missing: missing(), known: Object.entries({ name: profileNow().name, "birth date": profileNow().dob, "birth time": profileNow().time, birthplace: profileNow().place }).filter(([, v]) => v).map(([k]) => k) };
  function merge(found) {
    let changed = false;
    if (found.dob && $$("#dob").value !== found.dob) { $$("#dob").value = found.dob; changed = true; }
    if (found.time && $$("#birthTime").value !== found.time) { $$("#birthTime").value = found.time; changed = true; }
    if (found.place && $$("#birthPlace").value.trim().toLowerCase() !== found.place.toLowerCase()) { $$("#birthPlace").value = found.place; changed = true; }
    if (found.name && !$$("#fullName").value) $$("#fullName").value = found.name;
    if (changed) chart = null;
    return changed;
  }
  $$("#chatForm").addEventListener("submit", async (event) => {
    event.preventDefault(); event.stopImmediatePropagation();
    const input = $$("#messageInput"), text = input.value.trim();
    if (!text) return;
    input.value = ""; input.style.height = "auto"; $$("#quickPrompts").hidden = true;
    renderMessage(text, "user"); record("user", text);
    const changed = merge(Birth.extract(text));
    if (!chart && !missing().length && (changed || !chartError)) await generateChart(true);
    const history = turns.slice(-17, -1).filter((t) => !/calculation (?:service|module)|backend/i.test(t.content));
    try {
      const response = await request("/api/consultation", { message: text, chart, transits, timeline, history, replyLanguage: replyLanguage(text), chartStatus: chartStatus() });
      if (!chart && response.birthDetails) {
        const found = Birth.normalize(response.birthDetails);
        if (merge(found) && !missing().length) await generateChart(true);
      }
      renderMessage(response.answer, "guide"); record("assistant", response.answer);
    } catch (error) {
      const t = "I'm having trouble replying right now. Please try again in a moment."; renderMessage(t, "guide"); record("assistant", t);
    }
  }, true);

  const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
  $$("#messageInput").setAttribute("enterkeyhint", coarse ? "enter" : "send");
  $$("#messageInput").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.keyCode !== 229 && !coarse) { e.preventDefault(); $$("#chatForm").requestSubmit(); } });


  /* ---------- Live voice (Gemini Live, VOX-style) ---------- */
  if (window.DrishtiLive) {
    window.DrishtiLive.init({
      mode: "western", apiBase: "", composerSelector: "#chatForm",
      getContext: () => { try { if (!chart) return ""; return JSON.stringify({ native: profileNow(), ascendant: chart.ascendant, placements: chart.placements, aspects: (chart.aspects || []).slice(0, 8) }).slice(0, 7000); } catch { return ""; } },
      getChatHistory: () => turns.slice(-10).map((t) => `${t.role === "user" ? "User" : "Astrologer"}: ${t.content.slice(0, 400)}`).join("\n"),
      getLanguage: () => languageLocked || languageSticky || "",
      onTurn: (role, text) => { if (role === "user") replyLanguage(text); renderMessage(text, role === "user" ? "user" : "guide"); record(role === "user" ? "user" : "assistant", text); const m = Birth.extract(text); if (role === "user" && merge(m) && !missing().length) generateChart(true); }
    });
  }

  /* ---------- start ---------- */
  $$("#newChat").addEventListener("click", newChat);
  $$("#messages").innerHTML = "";
  resetChatView();
  loadHistory(); // every visit opens a fresh chat; earlier chats stay in the list
})();
