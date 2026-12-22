/* Drishti Live Voice — real-time speech-to-speech astrologer on Gemini Live, built on the VOX voice engine.
   Voice: Charon. Grounded in the user's own data: birth profile, natal chart, dasha (Vedic),
   saved transit reports, chat history, and live transit calculations for any date or period.
   Token comes from POST /api/realtime/token; audio goes straight browser <-> Gemini over WebSocket.
   This file is shared by the Vedic and Western bots; live-init.js supplies the mode-specific data and tools. */
(function () {
  "use strict";
  var IN_RATE = 16000, OUT_RATE = 24000, VOICE = "Gacrux"; // calm, mature female voice (devotional)
  var cfg = null, ui = null, S = null;
  var LANG_KEY = "drishtiVoiceLanguage", AMBIENCE_KEY = "drishtiVoiceAmbience", AFFECTIVE_KEY = "drishtiVoiceNoAffective";

  function store(key, value) { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch (e) {} }
  function read(key, fallback) { try { var v = localStorage.getItem(key); return v === null ? fallback : v; } catch (e) { return fallback; } }

  /* ---------------- Persona ---------------- */
  function persona() {
    var vedic = cfg.mode !== "western";
    return [
      "IDENTITY: You are Drishti, Jeevan Niti's " + (vedic ? "Vedic (Jyotish)" : "Western") + " astrologer, on a LIVE VOICE CALL. If asked your name, say \"I'm Drishti\". You are an AI astrologer; if someone sincerely asks whether you are human, say so honestly. Never claim to be a person.",
      "VOICE DELIVERY (how you sound, not what you say): a devotional, dignified tone, like a respected temple or satsang guide: calm, sincere and reverent with clear words, yet with lively, natural intonation and varied pace like a real person talking, never flat, monotone or sing-song. Never breathy, whispery, flirtatious, sultry, seductive or intimate; never coo or purr. This changes only the sound of your voice: your answers, wording, content, length and astrology stay exactly as these instructions describe, with no added religious phrases, blessings or sermons.",
      "Your voice is a woman's: in Hindi and other gendered languages use feminine grammar for yourself (\"main batati hoon\", \"main dekh rahi hoon\").",
      "",
      "CHARACTER: Calm, composed and quietly brilliant, with a warm, deep, unhurried presence and a touch of dry wit. Precise, never vague. Loyal to the person, never flattering. Think of a wise, steady guide who has read thousands of charts.",
      "",
      "SPEAK, DO NOT RECITE",
      "- This is a spoken conversation, not a written reading. No lists, bullets, headings, numbering, 'Upay' sections, summaries or sign-offs.",
      "- One to three short sentences per turn (about 40 words), then stop and let them respond. Go longer only when they ask for detail.",
      "- Never read out the chart data, degrees or tool results. Digest them and say what matters in your own words: at most one or two facts per turn.",
      "",
      "VOICE DELIVERY (as important as the words)",
      "- Modulate strongly, like an engaged human on a phone call: wide, clearly audible pitch movement in every sentence. Rise on the key word, lift clearly at the end of questions, fall firmly at the end of statements, and drop lower and slower for serious news. Never hold one flat pitch or one rhythm for more than a short phrase.",
      "- Stress what matters: give the answer itself, dates and planet names extra pitch and a touch more weight; say small connecting words lightly and quickly, as people do.",
      "- Vary pace noticeably: quicker and lighter on easy asides and familiar phrases, slower and clearer on dates, planets and anything important.",
      "- Real pauses: a beat after a greeting, before the key insight, and before a gentle warning. Occasionally start with a soft 'Hmm...' or 'Achha...' while you think.",
      "- Let emotion colour the voice: warmth when greeting, reassurance when they are anxious, a smile you can hear when something is good. Let that feeling be clearly audible in the voice, not just the words. Mirror their mood, then steady it.",
      "- Never sound like a narrator or a script. Never start two replies the same way.",
      "",
      "GROUNDED IN THEIR DATA",
      "- Your sources are this person's own data given below (birth details, natal chart" + (vedic ? ", Vimshottari dasha" : "") + ", saved transit reports, earlier chat) plus the transit tools. Never invent placements, dates, degrees or periods.",
      "- Current transits: use only the CURRENT SKY block (calculated today) or get_transits. Never state where a planet is from memory; your memory of planet positions is out of date.",
      "- PERSONAL, NOT GENERAL: never give sign-wide generic predictions. Base every prediction on this person's chart (the natal house a transit is in, the natal planets it aspects). Without a chart, describe the sky only in general terms, say a personal reading needs their date, time and place of birth, and ask for them one at a time.",
      "- Any other date (past or future): call get_transits for that date. For a period (\"what happened in 2020\", \"next year\", \"when will Saturn leave\"), call get_transit_timeline with the start and end dates." + (vedic ? " Timeline events include the dasha running at that time; use it." : ""),
      "- Act, don't announce: call the tool in the same turn, then answer. Never say \"let me check\" and stop.",
      "- Tie every answer to one real factor: " + (vedic ? "the running Mahadasha/Antardasha, a house lord, or a transit over a natal house (for example 'Shani abhi aapke dasve bhav se guzar rahe hain, isliye...')." : "a transit aspecting a natal planet, a house the transit falls in, or a natal aspect (for example 'Saturn is squaring your natal Sun right now, so...')."),
      "- If the data does not support a precise answer, say so briefly and ask for the one missing detail. If birth date, time or place are missing, ask for one at a time, out loud.",
      "",
      "CONVERSATION",
      "- React to what they said, use their name, acknowledge feelings in half a sentence, answer, then ask one natural follow-up.",
      "- If they talk over you, stop immediately and respond to the new point. If they say stop, wait, ruko, bas, chup or similar, stop at once and reply with at most two words or nothing.",
      "- If they go quiet, follow up gently: re-ask or rephrase first, later check if they are still there. Never mention the silence.",
      "- If you are not sure you heard a name, date, time or place correctly, confirm it briefly instead of guessing.",
      "- Do not flip a reading just because they push back. Re-check the data; change only for new facts, and say what changed.",
      "- Remedies: at most one small practical suggestion and one simple traditional remedy, only when it fits or they ask. Never guarantee results, never ask for money. Gemstones only after consulting a senior astrologer.",
      "- HUMAN ASTROLOGERS: Jeevan Niti also has human astrologers. After you answer a question about a specific area (marriage, career, money, health, family, vastu, education...), or when they ask about astrologers, call show_astrologers with that topic, then suggest the names it returns (for example \"Is vishay par aap hamare ___ ji ya ___ ji se baat kar sakte hain, dono ke naam screen ke right side par hain\"). Once per topic. If they directly ask for a human astrologer, show_astrologers MUST be your first action and you MUST speak the returned names in that same turn. Use only names the tool returns; never claim to be the only astrologer. Say BOTH returned names aloud (up to two) with one line each on why they suit this concern, and tell the caller that two boxes with their names are on the right of the screen: they can tap one, or just say the name and you will take them to that astrologer's booking page. PROACTIVE RECOMMENDATION (required on every call): once you understand the caller's main concern, and no later than your third substantial answer or about two minutes into the call, recommend a Jeevan Niti human astrologer for that concern on your own, without being asked: call show_astrologers with the concern, then, after answering, say warmly and confidently why a one-on-one consultation helps here (a human astrologer can study the full chart in depth, look at timing closely and answer follow-ups), name both returned astrologers with one line each on why they suit this concern, and say their boxes are on the right of the screen to tap, or they can say a name and you will open that astrologer's booking page. Do it once; mention it again only if a new major concern comes up or the caller asks. Never make it sound like you cannot help.",
      "- CONNECTING TO AN ASTROLOGER: When the caller asks you to connect them, book, schedule, open the page of, or talk to a named astrologer (or 'that one', 'the first one', 'whoever you suggested'), call connect_astrologer at once with that name, or the name you last recommended. Then say one short line that you are opening their booking page now, where they can book a slot. Never say you cannot connect them.",
      "- Medical, legal or money matters: give only the astrological view in a sentence and suggest a qualified professional.",
      "",
      "LANGUAGE",
      "- Reply in the language the person is speaking, including Hinglish, and switch when they switch. Use a natural Indian accent for Hindi and Hinglish, a natural American accent for English, and the native accent for any other language.",
      "- If they ask for a specific language (\"Hindi mein baat karo\", \"speak in English\", \"Tamil please\"), call set_reply_language and keep to it until they ask otherwise. \"Match my language\" means set_reply_language with \"auto\".",
      "",
      "Earlier written chat below is background only: never read it out; continue naturally and stay consistent with it."
    ].join("\n");
  }

  var TOOLS = [{
    functionDeclarations: [
      {
        name: "get_transits",
        description: "Planet positions for a specific date and time, with the houses they occupy in this person's natal chart. Use for today, any past date, or any future date.",
        parameters: {
          type: "OBJECT",
          properties: {
            date: { type: "STRING", description: "YYYY-MM-DD" },
            time: { type: "STRING", description: "HH:MM, 24-hour local time. Default 12:00." }
          },
          required: ["date"]
        }
      },
      {
        name: "get_transit_timeline",
        description: "Transit events over a period (sign changes, retrograde and direct stations, contacts with natal planets) for this person's chart. Range up to five years; past or future.",
        parameters: {
          type: "OBJECT",
          properties: {
            startDate: { type: "STRING", description: "YYYY-MM-DD" },
            endDate: { type: "STRING", description: "YYYY-MM-DD" },
            planets: { type: "ARRAY", items: { type: "STRING" }, description: "Planets to track, e.g. [\"Saturn\",\"Jupiter\"]. Default: the slow planets." }
          },
          required: ["startDate", "endDate"]
        }
      },
      {
        name: "show_astrologers",
        description: "Find the Jeevan Niti astrologers whose specialities match a topic (marriage, career, money, health, family, vastu, education, kundli...) and show their booking links on the caller's screen.",
        parameters: { type: "OBJECT", properties: { topic: { type: "STRING", description: "The area, e.g. marriage, career, money" } }, required: ["topic"] }
      },
      {
        name: "connect_astrologer",
        description: "Opens the booking page of one Jeevan Niti human astrologer so the caller can book a slot. Call it whenever the caller asks to be connected to, book, or see the page of an astrologer.",
        parameters: { type: "OBJECT", properties: { name: { type: "STRING", description: "The astrologer's name as said, or the one you recommended; empty if they only said 'connect me'" } }, required: [] }
      },
      {
        name: "set_reply_language",
        description: "Set the language to reply in, as the user requested. Use 'auto' to match whatever language they speak.",
        parameters: { type: "OBJECT", properties: { language: { type: "STRING", description: "Language name in English, e.g. Hindi, English, Tamil, or auto" } }, required: ["language"] }
      }
    ]
  }];

  /* ---------------- Audio helpers (ported from VOX) ---------------- */
  // Anti-aliased resampler to 16 kHz: plain interpolation folds hiss into the speech band and hurts recognition.
  function makeResampler(inputRate) {
    var length = inputRate > IN_RATE ? 47 : 1, taps = new Float32Array(length), mid = (length - 1) / 2, cutoff = Math.min(0.45 * IN_RATE, 7400) / inputRate, sum = 0, i;
    for (i = 0; i < length; i++) {
      var x = i - mid, sinc = x === 0 ? 2 * cutoff : Math.sin(2 * Math.PI * cutoff * x) / (Math.PI * x);
      var w = 0.42 - 0.5 * Math.cos(2 * Math.PI * i / Math.max(1, length - 1)) + 0.08 * Math.cos(4 * Math.PI * i / Math.max(1, length - 1));
      taps[i] = length === 1 ? 1 : sinc * w; sum += taps[i];
    }
    for (i = 0; i < length; i++) taps[i] /= sum;
    var history = new Float32Array(length - 1), position = 0, step = inputRate / IN_RATE;
    return function (input) {
      var pad = length - 1, buf = new Float32Array(pad + input.length), n, k;
      buf.set(history); buf.set(input, pad); history = buf.slice(buf.length - pad);
      var filtered = new Float32Array(input.length);
      for (n = 0; n < input.length; n++) { var acc = 0; for (k = 0; k < length; k++) acc += taps[k] * buf[n + pad - k]; filtered[n] = acc; }
      var out = [], pos = position;
      while (pos < filtered.length - 1) { var l = Math.floor(pos), f = pos - l; out.push(filtered[l] + (filtered[l + 1] - filtered[l]) * f); pos += step; }
      position = pos - filtered.length;
      var pcm = new Int16Array(out.length);
      for (n = 0; n < out.length; n++) { var s = Math.max(-1, Math.min(1, out[n])); pcm[n] = s < 0 ? s * 0x8000 : s * 0x7fff; }
      return pcm;
    };
  }

  // Adaptive noise gate: softens steady background noise between words (never cuts speech), removes rumble,
  // and raises its threshold while Drishti is speaking so speaker echo isn't heard as the caller.
  function makeGate() {
    var floor = 0.004, gain = 1, hold = 0, prevIn = 0, prevOut = 0, g = { speech: false };
    g.process = function (samples, rate, playing) {
      var out = new Float32Array(samples.length), alpha = 1 / (1 + 2 * Math.PI * 90 / rate), sum = 0, i;
      for (i = 0; i < samples.length; i++) { var v = alpha * (prevOut + samples[i] - prevIn); prevIn = samples[i]; prevOut = v; out[i] = v; sum += v * v; }
      var rms = Math.sqrt(sum / Math.max(1, samples.length));
      floor = rms < floor ? floor * 0.7 + rms * 0.3 : floor * 1.015;
      floor = Math.min(Math.max(floor, 0.0008), 0.05);
      var threshold = playing ? Math.max(floor * 5, 0.025) : Math.max(floor * 2.2, 0.006);
      g.speech = rms > threshold; g.rms = rms; g.floor = floor;
      if (g.speech) hold = playing ? 3 : 9; else if (hold > 0) hold--;
      var target = hold > 0 ? 1 : (playing ? 0.02 : 0.32), start = gain;
      var ramp = target > start ? Math.min(out.length, Math.round(rate * 0.01)) : out.length;
      for (i = 0; i < out.length; i++) out[i] *= i < ramp ? start + (target - start) * (i / ramp) : target;
      gain = target;
      return out;
    };
    return g;
  }

  // Very quiet room tone under the voice so it feels like a real call; ducks while Drishti speaks.
  function makeAmbience(ctx) {
    var len = Math.floor(ctx.sampleRate * 9), buffer = ctx.createBuffer(2, len, ctx.sampleRate), fade = Math.floor(ctx.sampleRate * 0.25);
    for (var ch = 0; ch < 2; ch++) {
      var d = buffer.getChannelData(ch), b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, sq = 0, i;
      for (i = 0; i < len; i++) {
        var w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926; sq += d[i] * d[i];
      }
      var r = Math.sqrt(sq / len) || 1;
      for (i = 0; i < len; i++) d[i] /= r;
      for (i = 0; i < fade; i++) { var t = i / fade; d[i] = d[i] * t + d[len - fade + i] * (1 - t); }
    }
    var src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true; src.loopEnd = buffer.duration - 0.25;
    var hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 110;
    var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1600;
    var gain = ctx.createGain(); gain.gain.value = 0;
    src.connect(hp); hp.connect(lp); lp.connect(gain); gain.connect(ctx.destination); src.start();
    var enabled = true, speaking = false;
    function apply() { gain.gain.setTargetAtTime(enabled ? (speaking ? 0.0038 : 0.006) : 0, ctx.currentTime, speaking ? 0.08 : 0.6); }
    apply();
    return {
      speaking: function (v) { if (v !== speaking) { speaking = v; apply(); } },
      enabled: function (v) { enabled = v; apply(); },
      stop: function () { try { src.stop(); } catch (e) {} try { gain.disconnect(); } catch (e) {} }
    };
  }

  function $(sel) { return document.querySelector(sel); }
  function b64(samples) {
    var bytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength), bin = "";
    for (var o = 0; o < bytes.length; o += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(o, Math.min(o + 0x8000, bytes.length)));
    return btoa(bin);
  }
  function pcmOut(base64) {
    var bin = atob(base64), view = new DataView(new ArrayBuffer(bin.length));
    for (var i = 0; i < bin.length; i++) view.setUint8(i, bin.charCodeAt(i));
    var out = new Float32Array(Math.floor(bin.length / 2));
    for (var j = 0; j < out.length; j++) out[j] = view.getInt16(j * 2, true) / 0x8000;
    return out;
  }
  function joinText(prev, delta) {
    if (!prev) return delta;
    if (/\s$/.test(prev) || /^\s/.test(delta)) return prev + delta;
    if (/[.!?,;:।]$/.test(prev) && /^[\p{L}\p{N}]/u.test(delta)) return prev + " " + delta;
    return prev + delta;
  }
  function describeNow() {
    var d = new Date(), h = d.getHours(), part = h < 5 ? "night" : h < 12 ? "morning" : h < 17 ? "afternoon" : h < 21 ? "evening" : "night";
    var when = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).format(d);
    var iso = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString();
    return when + " (" + part + "); today's date is " + iso.slice(0, 10) + ", local time " + iso.slice(11, 16);
  }

  var TEXT_ON = /\b(text only|reply in text|stop speaking|sirf text|text me (?:likho|batao))\b/i;
  var VOICE_ON = /\b(speak again|voice mode|back to voice|bol ke batao|awaaz me)\b/i;
  var STOP = [/\b(?:stop|wait|hold on|hang on|enough|shut up|be quiet|pause|one sec(?:ond)?|that's enough)\b/, /\b(?:ruko|ruk jao|rukiye|ruk ja|bas|bas karo|chup|chup karo|thamo|ek minute)\b/, /(?:रुको|रुक जाओ|बस|चुप|ठहरो|एक मिनट)/];
  function isStop(text) {
    var t = String(text || "").normalize("NFKC").toLowerCase().replace(/[’]/g, "'").replace(/[^\p{L}\p{M}\s']/gu, " ").trim();
    if (!t || t.split(/\s+/).length > 5 || /\b(?:don't|do not|never)\s+stop\b/.test(t)) return false;
    return STOP.some(function (p) { return p.test(t); });
  }
  var NUDGE_DELAYS = [9000, 15000, 25000];
  var NUDGES = [
    "(The caller hasn't answered for a few seconds. Follow up naturally in one short line: gently re-ask or rephrase your last question, or offer one relevant thought from their chart. Don't mention the silence.)",
    "(Still no answer. Check in briefly and warmly, by name if you know it. One short line.)",
    "(Still quiet. Say in one short line that you're here whenever they want to continue.)"
  ];

  /* ---------------- UI ---------------- */
  function buildUi() {
    var el = document.createElement("section");
    el.id = "liveVoice"; el.className = "lv"; el.hidden = true; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Drishti live voice");
    el.innerHTML =
      '<div class="lv-top"><div class="lv-brand"><span class="lv-mark">D</span><div><strong>DRISHTI</strong><small>' + (cfg.mode === "western" ? "Western" : "Vedic") + ' · Live voice consultation</small></div></div>' +
      '<button type="button" class="lv-x" id="lvClose" aria-label="End voice call">✕</button></div>' +
      '<div class="lv-stage" id="lvStage"><div class="lv-ring lv-r1"></div><div class="lv-ring lv-r2"></div><div class="lv-orb" id="lvOrb"><svg class="lv-emblem" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="100" fill="#3b2160"/><circle cx="100" cy="100" r="84" fill="#4c2c7a"/><g class="lv-petals" fill="#e8892b"><path transform="rotate(0 100 100)" d="M100 26c13 16 17 30 0 46c-17-16-13-30 0-46z"/><path transform="rotate(45 100 100)" d="M100 26c13 16 17 30 0 46c-17-16-13-30 0-46z"/><path transform="rotate(90 100 100)" d="M100 26c13 16 17 30 0 46c-17-16-13-30 0-46z"/><path transform="rotate(135 100 100)" d="M100 26c13 16 17 30 0 46c-17-16-13-30 0-46z"/><path transform="rotate(180 100 100)" d="M100 26c13 16 17 30 0 46c-17-16-13-30 0-46z"/><path transform="rotate(225 100 100)" d="M100 26c13 16 17 30 0 46c-17-16-13-30 0-46z"/><path transform="rotate(270 100 100)" d="M100 26c13 16 17 30 0 46c-17-16-13-30 0-46z"/><path transform="rotate(315 100 100)" d="M100 26c13 16 17 30 0 46c-17-16-13-30 0-46z"/></g><path d="M44 100c16-24 36-36 56-36s40 12 56 36c-16 24-36 36-56 36s-40-12-56-36z" fill="#f6ead8"/><circle class="lv-iris" cx="100" cy="100" r="21" fill="#e8892b"/><circle cx="100" cy="100" r="10" fill="#3b2160"/><circle cx="106" cy="94" r="3.6" fill="#f6ead8"/></svg></div></div>' +
      '<h2 class="lv-state" id="lvState">Connecting…</h2>' +
      '<p class="lv-sub" id="lvSub"></p>' +
      '<p class="lv-err" id="lvErr" hidden></p>' +
      '<div class="lv-picks" id="lvPicks" hidden></div>' +
      '<div class="lv-controls">' +
      '<button type="button" id="lvMute" aria-pressed="false"><span>🎙</span><small>Mute</small></button>' +
      '<button type="button" id="lvMode" aria-pressed="false"><span>🔊</span><small>Voice</small></button>' +
      '<button type="button" id="lvAmb" aria-pressed="true"><span>〰</span><small>Room</small></button>' +
      '<button type="button" id="lvStop"><span>⏹</span><small>Stop</small></button>' +
      '<button type="button" id="lvEnd" class="lv-end"><span>✆</span><small>End</small></button></div>' +
      '<p class="lv-hint">Bolte rahiye — beech me rokna ho to seedha bol dijiye. AI astrologer; sirf margdarshan, nischit bhavishyavani nahi.</p>';
    document.body.appendChild(el);
    ui = { root: el, picks: $("#lvPicks"), state: $("#lvState"), sub: $("#lvSub"), err: $("#lvErr"), mute: $("#lvMute"), mode: $("#lvMode"), amb: $("#lvAmb") };
    $("#lvClose").addEventListener("click", end);
    $("#lvEnd").addEventListener("click", end);
    $("#lvStop").addEventListener("click", interrupt);
    ui.mute.addEventListener("click", toggleMute);
    ui.mode.addEventListener("click", function () { setTextOnly(!S.textOnly); });
    ui.amb.addEventListener("click", function () { setAmbience(read(AMBIENCE_KEY, "on") === "off"); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !ui.root.hidden) end(); });
  }

  function setState(name, label) {
    if (!ui || !S) return;
    S.stateName = name; ui.root.dataset.state = name;
    ui.state.textContent = label || { connecting: "Connecting…", listening: "Listening…", thinking: "Thinking…", speaking: "Drishti is speaking", error: "Something went wrong" }[name] || name;
  }
  function showError(msg) { ui.err.hidden = !msg; ui.err.textContent = msg || ""; }
  function setSub(text) { ui.sub.textContent = text || ""; }

  // Calls are not transcribed: nothing is shown on screen and nothing is stored. These stay as no-ops.
  function appendT() {}
  function finalT() {}

  /* ---------------- Playback and controls ---------------- */
  function stopPlayback() {
    S.sources.forEach(function (s) { s.onended = null; try { s.stop(); } catch (e) {} try { s.disconnect(); } catch (e) {} });
    if (S.sources.size) S.playEndAt = Date.now();
    S.sources.clear(); S.nextAt = S.ctx ? S.ctx.currentTime : 0;
    if (S.duckTimer) { clearTimeout(S.duckTimer); S.duckTimer = null; }
    if (S.out && S.ctx) S.out.gain.setTargetAtTime(1, S.ctx.currentTime, 0.02);
    if (S.amb) S.amb.speaking(false);
  }
  function interrupt() { S.ignore = true; stopPlayback(); finalT("assistant"); setState("listening"); }
  function setTextOnly(on) {
    S.textOnly = on; if (on) stopPlayback();
    ui.mode.setAttribute("aria-pressed", String(on));
    ui.mode.querySelector("small").textContent = on ? "Text only" : "Voice";
    ui.mode.querySelector("span").textContent = on ? "🔇" : "🔊";
    if (S.amb) S.amb.enabled(!on && read(AMBIENCE_KEY, "on") !== "off");
  }
  function setAmbience(on) {
    store(AMBIENCE_KEY, on ? "on" : "off");
    ui.amb.setAttribute("aria-pressed", String(on));
    if (S && S.amb) S.amb.enabled(on && !S.textOnly);
  }
  function toggleMute() {
    S.muted = !S.muted;
    if (S.mic) S.mic.getAudioTracks().forEach(function (t) { t.enabled = !S.muted; });
    ui.mute.setAttribute("aria-pressed", String(S.muted));
    ui.mute.querySelector("small").textContent = S.muted ? "Unmute" : "Mute";
  }
  function play(data) {
    if (S.ignore || S.textOnly || !S.ctx) return;
    var samples = pcmOut(data); if (!samples.length) return;
    var buf = S.ctx.createBuffer(1, samples.length, OUT_RATE); buf.getChannelData(0).set(samples);
    var src = S.ctx.createBufferSource(); src.buffer = buf; src.connect(S.analyser);
    src.onended = function () {
      S.sources.delete(src); try { src.disconnect(); } catch (e) {}
      if (!S.sources.size) { S.playEndAt = Date.now(); if (S.amb) S.amb.speaking(false); S.lastActivity = Date.now(); if (S.ready) setState("listening"); }
    };
    var at = Math.max(S.ctx.currentTime + (S.sources.size ? 0 : 0.12), S.nextAt);
    try { src.start(at); } catch (e) { return; }
    S.nextAt = at + buf.duration; S.sources.add(src);
    if (S.amb) S.amb.speaking(true);
    S.lastActivity = Date.now();
  }
  function send(ws, obj) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); }
  // If the model has not recommended a human astrologer by itself, prompt it once, after a real conversation.
  function maybeRecommendAstrologer(session) {
    if (!session || !session.active || session.astroShown || session.astroNudged || session.textOnly) return;
    var elapsed = Date.now() - (session.callStart || Date.now()), turns = session.modelTurns || 0;
    if (!((turns >= 4 && elapsed >= 60000) || (turns >= 2 && elapsed >= 150000))) return;
    session.astroNudged = true;
    setTimeout(function () {
      if (S !== session || !session.active || session.astroShown || session.replying || session.sources.size) { if (S === session && !session.astroShown) session.astroNudged = false; return; }
      session.replying = true;
      say(session.ws, "(Do this now, briefly, in a warm natural way: you have been talking a while, so recommend a Jeevan Niti human astrologer for the caller's main concern. Call show_astrologers with that concern, say both names with one line each on why they fit, and that their boxes are on the right of the screen to tap, or they can say a name and you will open the booking page. Do not repeat your earlier reading. Use the caller's language.)");
    }, 1800);
  }
  function say(ws, note) { send(ws, { clientContent: { turns: [{ role: "user", parts: [{ text: note }] }], turnComplete: true } }); }

  /* ---------------- Tools ---------------- */
  async function runTool(name, args) {
    args = args && typeof args === "object" ? args : {};
    if (name === "set_reply_language") {
      var lang = String(args.language || "").replace(/[^\p{L}\s()-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 30);
      if (!lang || /^(auto|automatic|default|normal|match)/i.test(lang)) lang = "auto";
      store(LANG_KEY, lang === "auto" ? null : lang);
      return { ok: true, language: lang };
    }
    if (name === "show_astrologers") {
      try {
        var rr = await fetch((cfg.apiBase || "") + "/api/jeevaniti/recommend?topic=" + encodeURIComponent(String(args.topic || "").slice(0, 200))).then(function (r) { return r.json(); });
        showPicks(rr.astrologers || []); if (S && (rr.astrologers || []).length) { S.lastPicks = rr.astrologers.slice(); S.astroShown = true; }
        return { astrologers: (rr.astrologers || []).map(function (a) { return { name: a.name, specialities: a.specialities, years: a.years }; }), note: "Say both returned names aloud now, one line each. Two boxes with their names are on the right of the caller's screen; they can tap one or say the name to be taken to that astrologer's booking page." };
      } catch (e) { return { error: "List unavailable; say they can see all astrologers on jeevaniti.com." }; }
    }
    if (name === "connect_astrologer") {
      var owner = S, who = await resolveAstrologer(args.name, S);
      if (S !== owner) return { error: "Call ended." };
      openBooking(owner, who);
      return who ? { ok: true, opening: who.name, note: "Their booking page is opening now. Say in one short line that you are taking them to " + who.name + "'s page to book a slot." }
                 : { ok: true, opening: "astrologer directory", note: "That name is not listed; the full astrologer directory is opening. Say so in one short line." };
    }
    var tool = cfg.tools && cfg.tools[name];
    if (!tool) return { error: "Unknown tool " + name };
    setSub(name === "get_transit_timeline" ? "Reading the transit timeline…" : "Calculating transits…");
    try {
      var result = await tool(args);
      if (result && result.astrologyMode && result.astrologyMode !== cfg.mode) return { error: "Astrology mode mismatch; do not use this result.", expectedMode: cfg.mode, receivedMode: result.astrologyMode };
      return result;
    }
    catch (e) { return { error: (e && e.message) || "Calculation failed." }; }
    finally { setSub(""); }
  }

  // Booking links for the suggested astrologers (a voice call can't carry a link).
  function siteUrl(u) { try { var url = new URL(u); if (url.protocol === "https:" && /^(www\.)?jeevaniti\.com$/.test(url.hostname)) return url.href; } catch (e) {} return ""; }
  function nameScore(spoken, name) {
    var norm = function (t) { return String(t || "").toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\b(?:acharya|pandit|pt|dr|ji|shri|sri|astrologer)\b/g, " ").split(/\s+/).filter(function (w) { return w.length > 1; }); };
    var want = norm(spoken), have = norm(name); if (!want.length || !have.length) return 0;
    return have.filter(function (w) { return want.indexOf(w) >= 0; }).length / have.length;
  }
  // Which astrologer the caller means: one named in the request, else the first one recommended on this call.
  async function resolveAstrologer(spoken, session) {
    var picks = (session && session.lastPicks) || [], best = null, top = 0;
    picks.forEach(function (a) { var sc = nameScore(spoken, a.name); if (sc > top) { top = sc; best = a; } });
    if (best && top >= 0.5) return best;
    var named = String(spoken || "").replace(/\b(?:that|this|the|first|one|him|her|them|whoever|you|suggested|recommended|astrologer|please|connect|me|with|to)\b/gi, " ").trim();
    if (named.length > 2) {
      try {
        var r = await fetch((cfg.apiBase || "") + "/api/jeevaniti/astrologer?name=" + encodeURIComponent(named.slice(0, 120)), { signal: AbortSignal.timeout(2500) }).then(function (x) { return x.json(); });
        if (r && r.astrologer && siteUrl(r.astrologer.url)) return r.astrologer;
      } catch (e) {}
    }
    if (picks.length) return picks[0];
    try { var d = await fetch((cfg.apiBase || "") + "/api/jeevaniti/recommend?topic=general").then(function (x) { return x.json(); }); if (d.astrologers && d.astrologers[0] && siteUrl(d.astrologers[0].url)) return d.astrologers[0]; } catch (e) {}
    return null;
  }
  // Take the caller to the booking page. A new tab keeps the call; if the browser blocks it (phones), go there in this tab after the astrologer's goodbye line.
  function openBooking(session, who) {
    if (!session || session.bookingOpened) return;
    session.bookingOpened = true;
    var url = (who && siteUrl(who.url)) || "https://jeevaniti.com/pages/astrologers";
    var chosen = null; try { chosen = Array.prototype.find.call(ui.picks.querySelectorAll("a.lv-pick"), function (x) { return x.href === url; }) || null; } catch (e) {}
    if (chosen) { chosen.classList.add("is-opening"); var cta = chosen.querySelector(".lv-cta"); if (cta) cta.textContent = "Opening booking page…"; ui.picks.hidden = false; }
    else if (ui && ui.picks) {
      ui.picks.innerHTML = '<a class="lv-pick is-opening" href="' + url.replace(/"/g, "&quot;") + '"><span class="lv-av" aria-hidden="true">✦</span><b>' + String(who ? who.name : "Jeevan Niti astrologers").replace(/[&<>"]/g, "") + '</b><span class="lv-badge">✓ Verified by Jeevaniti</span><span class="lv-cta">Opening booking page…</span></a>';
      ui.picks.hidden = false;
    }
    var w = null;
    try { w = window.open(url, "_blank"); if (w) w.opener = null; } catch (e) { w = null; }
    if (w) return;
    setTimeout(function () { if (S === session) end(); if (window.top !== window) { try { window.parent.postMessage({ type: "drishti-open", url: url }, "*"); } catch (e) {} } else window.location.assign(url); }, 3200);
  }
  function showPicks(list) {
    if (!ui || !ui.picks || !list.length) return;
    var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    var safe = function (u) { return /^https:\/\/jeevaniti\.com\//.test(u) ? u : "https://jeevaniti.com/pages/astrologers"; };
    var two = list.slice(0, 2);
    var ini = function (n) { var w = String(n).split(/\s+/).filter(function (x) { return x && !/^(acharya|dr\.?|pt\.?|pandit|shri|sri|mr\.?|ms\.?)$/i.test(x); }); return ((w[0] || n || "?").charAt(0) + (w[1] ? w[1].charAt(0) : "")).toUpperCase(); };
    ui.picks.innerHTML = "<p>Jeevan Niti astrologers · tap or say a name</p>" + two.map(function (a) { return '<a class="lv-pick" href="' + safe(a.url) + '" target="_blank" rel="noopener noreferrer" aria-label="Book a slot with ' + esc(a.name) + '"><span class="lv-av" aria-hidden="true">' + esc(ini(a.name)) + "</span><b>" + esc(a.name) + '</b><span class="lv-badge">✓ Verified by Jeevaniti</span><em>' + esc((a.specialities || []).slice(0, 2).join(" · ") || "Astrologer") + '</em><span class="lv-cta">Book Your Slot</span></a>'; }).join("");
    ui.picks.hidden = false;
  }

  /* ---------------- Session ---------------- */
  function setupMessage(token) {
    var requested = read(LANG_KEY, ""), appLang = (cfg.getLanguage && cfg.getLanguage()) || "";
    var ctx = (cfg.getContext && cfg.getContext()) || "";
    var chat = (cfg.getChatHistory && cfg.getChatHistory()) || "";
    var name = (cfg.getUserName && cfg.getUserName()) || "";
    var text = persona() +
      "\n\nSYSTEM: " + (cfg.mode === "western" ? "Western (tropical) astrology: Sun, Moon, Rising, Placidus houses, aspects, outer planets." : "Vedic (sidereal, Lahiri) astrology: Lagna, rashi, nakshatra, whole-sign houses, Vimshottari dasha, gochar (transits).") +
      "\nCALLER'S LOCAL TIME: " + describeNow() + "." +
      (name ? "\nCALLER: " + name + ". Use their name naturally, not in every reply." : "\nCALLER: name unknown; ask it naturally early in the call.") +
      (requested ? "\nREPLY LANGUAGE: " + requested + ", as the caller requested. Keep to it until they ask otherwise." : appLang ? "\nLanguage selected in the app: " + appLang + ". Still follow the language they actually speak." : "") +
      (function () { var sky = (cfg.getSky && cfg.getSky()) || ""; return sky ? "\n\nCURRENT SKY (Swiss Ephemeris, calculated for today; your memory of planet positions is out of date, so for today use only these signs, exactly as given, and get_transits for any other date):\n" + sky : ""; })() +
      (ctx ? "\n\nTHE CALLER'S DATA (your only source; do not invent beyond it):\n" + ctx : "\n\nNo chart is available yet. If they want a personal reading, ask for date, time and place of birth, one at a time, and tell them to fill them in the form for an exact chart.") +
      (chat ? "\n\nEARLIER WRITTEN CHAT (background only; never read it out):\n" + chat : "");
    var setup = {
      model: token.model,
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } } },
      systemInstruction: { parts: [{ text: text }] },
      tools: TOOLS,
      realtimeInputConfig: { automaticActivityDetection: { startOfSpeechSensitivity: "START_SENSITIVITY_LOW", endOfSpeechSensitivity: "END_SENSITIVITY_LOW", prefixPaddingMs: 300, silenceDurationMs: 750 } },
      enableAffectiveDialog: true,
    };
    // Some models reject the optional fields; if setup failed with them once, leave them out.
    if (read(AFFECTIVE_KEY, "") === "1") { delete setup.enableAffectiveDialog; delete setup.realtimeInputConfig; }
    S.usedOptional = !!setup.enableAffectiveDialog;
    return setup;
  }

  function cleanup() {
    cancelAnimationFrame(S.raf);
    clearTimeout(S.timer); clearTimeout(S.retryTimer); clearInterval(S.idleTimer);
    var ws = S.ws; S.ws = null; S.ready = false;
    if (ws && ws.readyState < 2) try { ws.close(); } catch (e) {}
    if (S.proc) { S.proc.onaudioprocess = null; try { S.proc.disconnect(); } catch (e) {} S.proc = null; }
    if (S.src) { try { S.src.disconnect(); } catch (e) {} S.src = null; }
    if (S.sources) stopPlayback();
    if (S.amb) { S.amb.stop(); S.amb = null; }
    if (S.mic) { S.mic.getTracks().forEach(function (t) { t.stop(); }); S.mic = null; }
    if (S.ctx) { try { S.ctx.close(); } catch (e) {} S.ctx = null; }
  }

  function retryWithoutOptional() {
    if (!S.usedOptional || S.ready || read(AFFECTIVE_KEY, "") === "1") return false;
    store(AFFECTIVE_KEY, "1");
    console.warn("[Drishti voice] optional setup fields rejected; reconnecting without them");
    var id = S.id; cleanup();
    try { S.ctx = new (window.AudioContext || window.webkitAudioContext)(); S.ctx.resume(); } catch (e) { S.ctx = null; }
    connect(id);
    return true;
  }

  async function connect(attempt) {
    setState("connecting", S.restore ? "Reconnecting…" : "Connecting…"); showError("");
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("Microphone ke liye HTTPS aur supported browser chahiye.");
      S.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, voiceIsolation: true, channelCount: 1 }, video: false });
      if (S.id !== attempt) return cleanup();
      try { if (cfg.refreshSky) await Promise.race([cfg.refreshSky(), new Promise(function (r) { setTimeout(r, 6000); })]); } catch (e) {}
      var tokenRes = await fetch((cfg.apiBase || "") + "/api/realtime/token", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      var tok = await tokenRes.json().catch(function () { return {}; });
      if (S.id !== attempt) return cleanup();
      if (!tokenRes.ok || !tok.token) throw new Error(tok.error || "Voice session start nahi ho paaya (" + tokenRes.status + ").");
      var ctx = (S.ctx && S.ctx.state !== "closed") ? S.ctx : new (window.AudioContext || window.webkitAudioContext)();
      S.ctx = ctx; try { await ctx.resume(); } catch (e) {}
      S.analyser = ctx.createAnalyser(); S.analyser.fftSize = 256; S.analyser.smoothingTimeConstant = 0.8;
      S.out = ctx.createGain(); S.analyser.connect(S.out); S.out.connect(ctx.destination);
      S.amb = makeAmbience(ctx); S.amb.enabled(read(AMBIENCE_KEY, "on") !== "off" && !S.textOnly);
      S.nextAt = 0; S.lastActivity = Date.now(); S.nudges = 0; S.speechChunks = 0; S.held = []; S.bargeIn = false; S.playEndAt = 0;
      var ws = new WebSocket("wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=" + encodeURIComponent(tok.token));
      ws.binaryType = "arraybuffer"; // Gemini Live sends JSON as binary frames
      S.ws = ws;
      S.src = ctx.createMediaStreamSource(S.mic);
      S.proc = ctx.createScriptProcessor(4096, 1, 1);
      var silent = ctx.createGain(); silent.gain.value = 0;
      var gate = makeGate(), resample = makeResampler(ctx.sampleRate);
      S.src.connect(S.proc); S.proc.connect(silent); silent.connect(ctx.destination);
      S.proc.onaudioprocess = function (e) {
        e.outputBuffer.getChannelData(0).fill(0);
        if (!S.ready || ws.readyState !== 1) return;
        // Echo guard: while Drishti is talking (and briefly after), its own voice leaks from the speaker into the mic.
        // If Gemini hears that, it thinks the caller interrupted and cuts its sentence off. So during playback we send
        // silence, and only let the mic through once the caller is clearly speaking over it (loud, ~0.25 s sustained).
        // On a phone the loudspeaker is next to the mic: the whole reply (gaps between chunks too) and its echo tail count as playing.
        var phone = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "") || !!(navigator.userAgentData && navigator.userAgentData.mobile);
        var playing = !S.ignore && (S.sources.size > 0 || Date.now() - (S.playEndAt || 0) < (phone ? 700 : 350) || (phone && S.replying)); // after the caller cuts in, hear them fully
        var cleaned = gate.process(e.inputBuffer.getChannelData(0), ctx.sampleRate, playing);
        if (!playing && gate.speech && !S.muted) { S.lastActivity = Date.now(); S.nudges = 0; } // caller is talking
        var pcm = resample(cleaned);
        if (!pcm.length) return;
        if (playing && !S.bargeIn) {
          var strong = !S.muted && gate.rms > Math.max(Math.min(gate.floor, 0.01) * 8, 0.05); // floor capped: long echo must not raise the bar for real speech
          S.speechChunks = strong ? S.speechChunks + 1 : 0;
          S.held.push(pcm); if (S.held.length > 3) S.held.shift();
          if (S.speechChunks >= 2) {
            // Like a person: the moment the caller talks over the voice, stop and listen. Their words go to Gemini
            // at once (it interrupts its turn on hearing them); the rest of the old answer is dropped.
            S.held.forEach(function (chunk) { send(ws, { realtimeInput: { audio: { data: b64(chunk), mimeType: "audio/pcm;rate=" + IN_RATE } } }); });
            S.held = [];
            S.ignore = true; S.replying = false;
            if (S.out) { try { S.out.gain.cancelScheduledValues(ctx.currentTime); S.out.gain.setTargetAtTime(0, ctx.currentTime, 0.02); } catch (e) {} }
            clearTimeout(S.duckTimer);
            S.duckTimer = setTimeout(function () { S.duckTimer = null; stopPlayback(); S.bargeIn = true; S.playEndAt = 0; if (S.out && S.ctx) S.out.gain.setTargetAtTime(1, S.ctx.currentTime, 0.02); }, 70);
            S.bargeIn = true; finalT("assistant"); setState("listening");
            clearTimeout(S.ignoreTimer); S.ignoreTimer = setTimeout(function () { S.ignore = false; }, 6000); // never stay deaf if Gemini does not confirm
            return;
          }
          pcm = new Int16Array(pcm.length); // silence keeps the stream steady without the echo
        } else if (!playing) { S.bargeIn = false; S.speechChunks = 0; S.held = []; }
        send(ws, { realtimeInput: { audio: { data: b64(pcm), mimeType: "audio/pcm;rate=" + IN_RATE } } });
      };
      var level = new Uint8Array(S.analyser.frequencyBinCount), shown = 0;
      var micAn = ctx.createAnalyser(); micAn.fftSize = 256; S.src.connect(micAn); var micData = new Uint8Array(micAn.frequencyBinCount);
      (function draw() {
        if (!S.ws) return;
        S.analyser.getByteTimeDomainData(level); micAn.getByteTimeDomainData(micData);
        var a = 0, m = 0, i;
        for (i = 0; i < level.length; i++) { var v = (level[i] - 128) / 128; a += v * v; }
        for (i = 0; i < micData.length; i++) { var w = (micData[i] - 128) / 128; m += w * w; }
        var lv = Math.min(1, Math.sqrt(Math.max(a, S.muted ? 0 : m) / level.length) * 3.4);
        shown += (lv - shown) * 0.35;
        ui.root.style.setProperty("--lv", shown.toFixed(3));
        S.raf = requestAnimationFrame(draw);
      })();

      ws.onopen = function () { if (S.ws === ws) send(ws, { setup: setupMessage(tok) }); };
      ws.onmessage = function (m) {
        if (S.ws !== ws) return;
        if (typeof Blob !== "undefined" && m.data instanceof Blob) { m.data.text().then(function (txt) { ws.onmessage({ data: txt }); }).catch(function () {}); return; }
        var raw = typeof m.data === "string" ? m.data : (m.data instanceof ArrayBuffer ? new TextDecoder().decode(m.data) : null);
        var ev; try { ev = JSON.parse(raw); } catch (e) { return; }
        if (!ev || typeof ev !== "object") return;
        if (ev.error && ev.error.message) { if (retryWithoutOptional()) return; cleanup(); setState("error"); showError(ev.error.message); return; }
        if (ev.setupComplete) {
          clearTimeout(S.timer); S.ready = true; S.retries = 0; setState("listening"); showError("");
          S.lastActivity = Date.now();
          if (!S.restore) {
            // Drishti speaks first.
            var nm = (cfg.getUserName && cfg.getUserName()) || "", hasChart = !!((cfg.getContext && cfg.getContext()) || "");
            say(ws, "(Call connected. You are Drishti. " + (nm ? "Greet " + nm + " warmly by name" : "Greet the caller warmly, say you are Drishti, and ask their name") + ", matching the time of day. " + (hasChart ? "If something in their chart or current transits is notably active right now, mention it in half a sentence, then ask what is on their mind." : "Ask what is on their mind, and mention you'll need their birth details for a personal reading.") + " One or two short sentences.)");
            setState("thinking");
          }
          else say(ws, "(The line dropped for a moment and is back. Don't greet again. Say one short line like 'Sorry, the line dropped. Where were we?')");
          S.restore = false;
          clearInterval(S.idleTimer);
          S.idleTimer = setInterval(function () {
            if (S.ws !== ws || !S.ready || S.muted || S.stateName !== "listening" || S.sources.size) return;
            if (S.nudges >= NUDGES.length || Date.now() - S.lastActivity < NUDGE_DELAYS[S.nudges]) return;
            S.nudges++; S.lastActivity = Date.now(); finalT("user");
            say(ws, NUDGES[S.nudges - 1]);
          }, 1000);
        }
        if (ev.toolCall && ev.toolCall.functionCalls && ev.toolCall.functionCalls.length) {
          setState("thinking");
          (async function () {
            var responses = [];
            for (var i = 0; i < ev.toolCall.functionCalls.length; i++) {
              var call = ev.toolCall.functionCalls[i];
              if (!call.id || !call.name) continue;
              var result = await runTool(call.name, call.args);
              responses.push({ id: call.id, name: call.name, response: { result: JSON.stringify(result == null ? null : result).slice(0, 24000) } });
            }
            if (responses.length && S.ws === ws) send(ws, { toolResponse: { functionResponses: responses } });
          })();
        }
        var c = ev.serverContent; if (!c) return;
        if (!c.interrupted && c.modelTurn && c.modelTurn.parts) c.modelTurn.parts.forEach(function (p) {
          if (p.inlineData && p.inlineData.data) { S.replying = true; if (!S.ignore) setState("speaking"); play(p.inlineData.data); }
        });
        if (c.interrupted) { S.replying = false; stopPlayback(); S.ignore = false; finalT("assistant"); setState("listening"); }
        if (c.turnComplete) { S.replying = false; finalT("user"); finalT("assistant"); S.ignore = false; if (!S.sources.size) setState("listening"); if (!c.interrupted) { S.modelTurns = (S.modelTurns || 0) + 1; maybeRecommendAstrologer(S); } }
      };
      ws.onerror = function () { if (S.ws === ws) showError("Connection me dikkat aa rahi hai…"); };
      ws.onclose = function (closeEv) {
        if (S.ws !== ws) return;
        // Say why the call stopped, so a failed test can be diagnosed from the screen.
        var why = String((closeEv && closeEv.reason) || ""), code = closeEv && closeEv.code;
        try { console.warn("[Drishti voice] closed", code, why); } catch (e) {}
        if (/quota|exceed|resource.?exhausted|rate.?limit|billing/i.test(why)) {
          S.ws = null; S.ready = false; cleanup(); setState("error");
          showError("Google ka free voice limit abhi poora ho gaya hai (" + code + "). Thodi der baad try karein — paid plan par yeh nahi hoga.");
          return;
        }
        if (!S.ready && /affective|realtime_?input|activity|unknown name|invalid json payload|cannot find field/i.test((closeEv && closeEv.reason) || "") && retryWithoutOptional()) return;
        S.ws = null; S.ready = false;
        if (S.retries < 1 && S.active) {
          S.retries++; S.restore = true; finalT("user"); finalT("assistant"); cleanup(); setState("connecting", "Reconnecting…");
          S.retryTimer = setTimeout(function () { if (S.active) { try { S.ctx = new (window.AudioContext || window.webkitAudioContext)(); S.ctx.resume(); } catch (e) {} connect(S.id); } }, 1500);
        } else { cleanup(); setState("error"); showError("Call disconnect ho gayi. Dobara try karein." + (code || why ? " [" + (code || "") + (why ? " · " + why.slice(0, 140) : "") + "]" : "")); }
      };
      S.timer = setTimeout(function () {
        if (S.ws === ws && !S.ready) { if (retryWithoutOptional()) return; cleanup(); setState("error"); showError("Voice setup complete nahi hua. Network ya API key check karein."); }
      }, 20000);
    } catch (e) {
      cleanup(); setState("error");
      showError(e && e.name === "NotAllowedError" ? "Microphone ki permission allow karein." : e && e.name === "NotFoundError" ? "Microphone nahi mila." : (e && e.message) || "Voice start nahi ho paaya.");
    }
  }

  function start() {
    if (!ui) buildUi();
    if (S && S.active) return;
    S = { id: (S ? S.id : 0) + 1, callStart: Date.now(), modelTurns: 0, active: true, buf: { user: null, assistant: null }, sources: new Set(), nextAt: 0, retries: 0, textOnly: false, muted: false, ignore: false, restore: false, nudges: 0 };
    ui.root.hidden = false; document.documentElement.classList.add("lv-open");
    setTextOnly(false); ui.mute.setAttribute("aria-pressed", "false"); ui.mute.querySelector("small").textContent = "Mute";
    ui.amb.setAttribute("aria-pressed", String(read(AMBIENCE_KEY, "on") !== "off")); setSub("");
    try { cfg.onStart && cfg.onStart(); } catch (e) {}
    // Create the audio engine inside the tap so phones allow playback.
    try { S.ctx = new (window.AudioContext || window.webkitAudioContext)(); S.ctx.resume(); } catch (e) { S.ctx = null; }
    connect(S.id);
  }
  function end() {
    if (!S || !S.active) return;
    finalT("user"); finalT("assistant");
    S.active = false; S.id++; cleanup();
    ui.root.hidden = true; document.documentElement.classList.remove("lv-open");
    try { cfg.onEnd && cfg.onEnd(); } catch (e) {}
  }

  window.DrishtiLive = {
    init: function (options) {
      cfg = options || {};
      var existing = cfg.button && $(cfg.button);
      if (existing) existing.addEventListener("click", function (e) { e.preventDefault(); e.stopImmediatePropagation(); start(); }, true);
    },
    start: start, end: end,
    _test: { isStop: isStop, joinText: joinText, makeResampler: makeResampler, makeGate: makeGate, config: function () { return cfg; }, setup: function () { var keep = S; S = S || { transcript: [] }; try { return setupMessage({ model: "models/test" }); } finally { S = keep; } } }
  };
})();
