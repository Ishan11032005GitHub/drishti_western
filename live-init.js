/* Wires the Drishti live voice (VOX engine, Charon voice) into the Western chat.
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

  var tools = {
    get_transits: async function (a) {
      var b = needChart();
      if (!validDate(a.date)) throw new Error("Date must be YYYY-MM-DD.");
      var time = /^\d{2}:\d{2}$/.test(a.time || "") ? a.time : "12:00";
      var utc = new Date(a.date + "T" + time + ":00"); // caller's local time -> UTC
      if (isNaN(utc.getTime())) throw new Error("Invalid date or time.");
      var iso = utc.toISOString();
      var j = await post(Object.assign({}, b, { date: iso.slice(0, 10), time: iso.slice(11, 16), utcOffset: 0 }));
      return { date: a.date, time: time, tropical: true, positions: transitLines(j.snapshot) };
    },
    get_transit_timeline: async function (a) {
      var b = needChart();
      if (!validDate(a.startDate) || !validDate(a.endDate)) throw new Error("Dates must be YYYY-MM-DD.");
      var planets = (Array.isArray(a.planets) ? a.planets : []).map(function (p) { p = String(p); return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase(); }).filter(function (p) { return ALL.indexOf(p) >= 0; });
      var j = await post(Object.assign({}, b, { date: a.startDate, time: "12:00", utcOffset: 0, startDate: a.startDate, endDate: a.endDate, focusPlanets: planets.length ? planets : SLOW, natalPlacements: natal().placements }));
      var events = (j.timeline && j.timeline.events) || [];
      return { range: a.startDate + " to " + a.endDate, planets: planets.length ? planets : SLOW, eventCount: events.length, events: events.slice(0, 40).map(eventLine), tip: "For exact aspects to natal planets on a date, call get_transits for that date." };
    }
  };

  if (window.DrishtiLive) {
    window.DrishtiLive.init({
      mode: "western", apiBase: "", button: "#voiceAgentToggle",
      getContext: context, getChatHistory: chatHistory, tools: tools,
      getUserName: function () { try { return String((birthPayload && birthPayload.name) || "").trim(); } catch (e) { return ""; } },
      getLanguage: function () { return ""; },
      onTurn: function (role, text) {
        try {
          addMessage(text, role === "user" ? "user" : "guide");
          // Keep voice turns in the text consultation's memory too (the app's global `history` array).
          var item = { role: role === "user" ? "user" : "assistant", text: text };
          if (Array.isArray(history)) history.push(item);
          if (session && Array.isArray(session.history)) session.history.push(item);
        } catch (e) {}
      }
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
