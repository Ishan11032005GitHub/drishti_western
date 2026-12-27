/* Wires the Drishti live voice and video into the Western chat.
   Supplies the caller's own data (birth profile, tropical natal chart, aspects, saved transits, chat)
   and live transit tools backed by /api/transits. Also adds touch-keyboard Enter handling. */
(function () {
  "use strict";
  var SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
  var SLOW = ["Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"];
  var ALL = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"];
  var ASPECTS = [["conjunct", 0, 3], ["opposite", 180, 3], ["square", 90, 3], ["trine", 120, 3], ["sextile", 60, 2]];

  function natal() { try { return chart; } catch (e) { return null; } }
  function deg(p) { return typeof p.degree === "number" ? p.degree.toFixed(1) + "°" : ""; }
  // Natal (Placidus) house that a transiting longitude falls in.
  function natalHouse(lon) {
    var c = natal(); if (!c || !Array.isArray(c.houses) || c.houses.length !== 12) return null;
    for (var i = 0; i < 12; i++) {
      var a = c.houses[i].longitude, b = c.houses[(i + 1) % 12].longitude, span = (b - a + 360) % 360, off = (lon - a + 360) % 360;
      if (off < span) return c.houses[i].house;
    }
    return null;
  }
  // Major aspects from a transiting planet to natal planets (tight orbs).
  function natalAspects(name, lon) {
    var c = natal(), out = []; if (!c) return out;
    Object.keys(c.placements || {}).forEach(function (n) {
      var d = Math.abs(((lon - c.placements[n].longitude + 540) % 360) - 180);
      ASPECTS.forEach(function (a) {
        var orb = Math.abs(d - a[1]), limit = name === "Moon" ? 1 : a[2];
        if (orb <= limit) out.push(a[0] + " natal " + n + " (orb " + orb.toFixed(1) + "°)");
      });
    });
    return out;
  }
  function transitLines(t) {
    return Object.keys((t && t.placements) || {}).map(function (n) {
      var p = t.placements[n], h = natalHouse(p.longitude), asp = natalAspects(n, p.longitude);
      return n + " " + p.sign + " " + deg(p) + (p.retrograde ? " retrograde" : "") + (h ? ", in natal house " + h : "") + (asp.length ? ", " + asp.join(", ") : "");
    });
  }

  function context() {
    var c = natal(); if (!c) return "";
    var lines = [], b = null;
    try { b = birthPayload; } catch (e) {}
    if (b) lines.push("Native: " + [b.name, "born " + b.dob + " " + b.time, b.place].filter(Boolean).join(", "));
    lines.push("Rising " + c.ascendant.sign + " " + deg(c.ascendant) + (c.midheaven ? "; Midheaven " + c.midheaven.sign + " " + deg(c.midheaven) : ""));
    lines.push("Natal planets: " + Object.keys(c.placements || {}).map(function (n) { var p = c.placements[n]; return n + " " + p.sign + " " + deg(p) + " H" + p.house + (p.retrograde ? " R" : "") + (p.dignity && p.dignity !== "peregrine" ? " (" + p.dignity + ")" : ""); }).join("; "));
    if (Array.isArray(c.houses)) lines.push("House cusps: " + c.houses.map(function (h) { return h.house + " " + h.sign; }).join(", "));
    if (Array.isArray(c.aspects) && c.aspects.length) lines.push("Natal aspects: " + c.aspects.slice(0, 16).map(function (a) { return a.from + " " + a.name + " " + a.to + " (orb " + Number(a.orbUsed).toFixed(1) + "°)"; }).join("; "));
    try {
      if (transits && transits.placements) lines.push("Saved transit snapshot (" + (transits.targetUtc || "today") + "): " + transitLines(transits).join("; "));
      if (timeline && timeline.events && timeline.events.length) lines.push("Saved transit timeline: " + timeline.events.slice(0, 15).map(eventLine).join("; "));
    } catch (e) {}
    return lines.join("\n").slice(0, 12000);
  }
  function eventLine(e) {
    var when = String(e.at || "").slice(0, 10);
    if (e.type === "sign-ingress") {
      var i = SIGNS.indexOf(e.to), h = i >= 0 ? natalHouse(i * 30 + (e.direction === "retrograde" ? 29.9 : 0.1)) : null;
      return when + ": " + e.planet + " enters " + e.to + (e.direction === "retrograde" ? " (retrograde)" : "") + (h ? ", natal house " + h : "");
    }
    if (e.type === "station") return when + ": " + e.planet + " stations " + e.direction + " in " + e.sign;
    return when + ": " + (e.planet || "") + " " + String(e.type || "event").replace(/-/g, " ");
  }

  function chatHistory() {
    try { return (session.history || []).slice(-12).map(function (m) { return (m.role === "user" ? "Caller: " : "Drishti: ") + String(m.text || "").replace(/\s+/g, " ").slice(0, 400); }).join("\n"); } catch (e) { return ""; }
  }
  function needChart() { var b = null; try { b = birthPayload; } catch (e) {} if (!natal() || !b) throw new Error("No birth chart yet. Ask for date, time and place of birth."); return b; }
  function validDate(v) { return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v); }
  async function post(body) {
    var r = await fetch("/api/transits", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    var j = await r.json().catch(function () { return {}; });
    if (!r.ok || !j.ok) throw new Error(j.error || "Calculation failed (" + r.status + ")");
    return j;
  }

  // Reference payload for the general sky when there is no birth chart: positions are real, houses are not personal.
  var SKY_BASE = { name: "Sky", dob: "2000-01-01", place: "New Delhi, India", latitude: 28.6139, longitude: 77.209, timeZone: "UTC" };
  function skyLines(t) { return Object.keys((t && t.placements) || {}).map(function (n) { var p = t.placements[n]; return n + " " + p.sign + " " + deg(p) + (p.retrograde ? " retrograde" : ""); }); }
  var sky = { text: "", at: 0 };
  async function refreshSky() {
    if (sky.text && Date.now() - sky.at < 20 * 60000) return sky.text;
    var iso = new Date().toISOString();
    var j = await post(Object.assign({}, SKY_BASE, { astrologyMode: "western", time: iso.slice(11, 16), date: iso.slice(0, 10), utcOffset: 0 }));
    sky = { text: "Calculated " + iso.slice(0, 16).replace("T", " ") + " UTC (Swiss Ephemeris, tropical): " + skyLines(j.snapshot).join("; ") + ".", at: Date.now() };
    return sky.text;
  }

  var draft = null;
  function birthContext() {
    var b = draft ? draft.profile : birthPayload || {};
    var missing = ["dob", "time", "place"].filter(function (key) { return !b[key]; });
    return { astrologyMode: "western", name: b.name, dateOfBirth: b.dob, birthTime: b.time,
      birthplace: b.place, timezone: b.timezone, missingRequired: missing,
      completeBirthDetails: !missing.length, chartAvailable: !draft && !!natal(),
      status: draft ? (missing.length ? "missing_details" : "confirmation_required") : "current",
      confirmationId: draft && draft.id, needsConfirmation: !!draft };
  }

  async function calculateChart(profile, call) {
    var response = await fetch("/api/chart", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profile) });
    var result = await response.json();
    if (!call.isCurrent() || (draft && draft.profile !== profile)) throw new Error("The consultation changed.");
    if (!response.ok || !result.ok) throw new Error(result.error || "Chart calculation failed.");
    if (result.resolved.approximate) throw new Error("Please clarify the exact city and country of birth.");
    chart = session.chart = result.chart;
    birthPayload = session.payload = Object.assign({}, profile, result.resolved);
    transits = timeline = null;
    draft = null;
    renderFacts();
    drawChart();
    persist();
    return Object.assign({ status: "saved" }, tools.get_natal_chart());
  }

  var tools = {
    get_birth_context: birthContext,
    get_natal_chart: function (_, call) {
      if (draft) return birthContext();
      if (natal()) return { calculated: true, astrologyMode: "western", chart: context() };
      if (birthContext().completeBirthDetails) return calculateChart(birthPayload, call);
      return birthContext();
    },
    save_spoken_birth_details: async function (a, call) {
      if (!call.isCurrent()) throw new Error("The consultation changed.");
      if (a.action === "cancel") { draft = null; return birthContext(); }
      if (a.subject === "other") throw new Error("Start a separate chat for another person.");
      if (a.action === "confirm") {
        if (!draft || draft.id !== a.confirmationId || call.turn <= draft.turn || !birthContext().completeBirthDetails)
          throw new Error("Read back the complete staged details and obtain confirmation in a later turn.");
        return calculateChart(draft.profile, call);
      }
      if (a.action !== "stage") throw new Error("Stage the birth details first.");
      if (natal() && !a.correction && !draft) throw new Error("Confirm that the caller wants to correct the active profile.");
      var b = Object.assign({}, draft ? draft.profile : birthPayload || {});
      if (a.name) b.name = a.name.trim();
      if (a.dateOfBirth) b.dob = a.dateOfBirth;
      if (a.birthTime) b.time = a.birthTime;
      if (a.birthplace) b.place = a.birthplace.trim();
      if (b.dob && (!validDate(b.dob) || new Date(b.dob).toISOString().slice(0, 10) !== b.dob))
        throw new Error("Please clarify the birth date.");
      if (b.time && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(b.time)) throw new Error("Please clarify the local birth time.");
      draft = { id: crypto.randomUUID(), turn: call.turn, profile: { name: b.name, dob: b.dob, time: b.time, place: b.place } };
      return birthContext();
    },
    get_transits: async function (a) {
      if (draft) return birthContext();
      var b; try { b = needChart(); } catch (err) { b = null; }
      if (!validDate(a.date)) throw new Error("Date must be YYYY-MM-DD.");
      var time = /^\d{2}:\d{2}$/.test(a.time || "") ? a.time : "12:00";
      var utc = new Date(a.date + "T" + time + ":00"); // caller's local time -> UTC
      if (isNaN(utc.getTime())) throw new Error("Invalid date or time.");
      var iso = utc.toISOString();
      var j = await post(Object.assign({}, b || SKY_BASE, { astrologyMode: "western", date: iso.slice(0, 10), time: iso.slice(11, 16), utcOffset: 0 }));
      if (!b) return { calculated: true, personal: false, astrologyMode: "western", zodiac: "tropical", date: a.date, time: time, positions: skyLines(j.snapshot), note: "General sky only: no birth chart yet. State these signs exactly; make no personal prediction until they give date, time and place of birth." };
      return { calculated: true, astrologyMode: "western", zodiac: "tropical", houseSystem: "Placidus", date: a.date, time: time, calculatedAtUtc: j.calculatedAtUtc, tropical: true, positions: transitLines(j.snapshot) };
    },
    get_transit_timeline: async function (a) {
      if (draft) return birthContext();
      var b = needChart();
      if (!validDate(a.startDate) || !validDate(a.endDate)) throw new Error("Dates must be YYYY-MM-DD.");
      var planets = (Array.isArray(a.planets) ? a.planets : []).map(function (p) { p = String(p); return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase(); }).filter(function (p) { return ALL.indexOf(p) >= 0; });
      var j = await post(Object.assign({}, b, { astrologyMode: "western", date: a.startDate, time: "12:00", utcOffset: 0, startDate: a.startDate, endDate: a.endDate, focusPlanets: planets.length ? planets : SLOW, natalPlacements: natal().placements }));
      var events = (j.timeline && j.timeline.events) || [];
      return { calculated: true, astrologyMode: "western", zodiac: "tropical", houseSystem: "Placidus", range: a.startDate + " to " + a.endDate, planets: planets.length ? planets : SLOW, eventCount: events.length, events: events.slice(0, 40).map(eventLine), tip: "For exact aspects to natal planets on a date, call get_transits for that date." };
    }
  };

  if (window.DrishtiLive) {
    window.DrishtiLive.init({
      mode: "western", apiBase: "", button: "#voiceAgentToggle",
      getConversationId: function () { return session.id; }, getBirthContext: birthContext,
      onStart: function () { draft = null; }, onEnd: function () { draft = null; },
      getContext: context, getChatHistory: chatHistory, tools: tools, getSky: function () { return sky.text; }, refreshSky: refreshSky,
      getUserName: function () { try { return String((birthPayload && birthPayload.name) || "").trim(); } catch (e) { return ""; } },
      getLanguage: function () { return ""; },
      onTurn: function () { /* calls are not transcribed or stored */ }
    });
  }

  var box = document.querySelector("#messageInput");
  if (box) {
    var touch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    box.setAttribute("enterkeyhint", touch ? "enter" : "send");
    box.addEventListener("keydown", function (e) {
      if (e.isComposing || e.keyCode === 229) { if (e.key === "Enter") e.stopImmediatePropagation(); return; }
      if (e.key !== "Enter") { if (/^Arrow/.test(e.key)) e.stopImmediatePropagation(); return; }
      if (touch || e.shiftKey) e.stopImmediatePropagation();
    }, true);
  }
})();
