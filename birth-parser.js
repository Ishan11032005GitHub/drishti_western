(function(){
  "use strict";
  const MONTHS = {
    jan: 1, january: 1, janvari: 1, janwari: 1,
    feb: 2, february: 2, farvari: 2, farwari: 2, febuary: 2,
    mar: 3, march: 3, marc: 3,
    apr: 4, april: 4, aprail: 4, aprel: 4,
    may: 5, mai: 5, mayi: 5,
    jun: 6, june: 6, joon: 6, jun_: 6,
    jul: 7, july: 7, julai: 7, julaai: 7,
    aug: 8, august: 8, agast: 8, agust: 8,
    sep: 9, sept: 9, september: 9, sitambar: 9, situmbar: 9,
    oct: 10, october: 10, aktubar: 10, oktober: 10,
    nov: 11, november: 11, navambar: 11, novembar: 11,
    dec: 12, december: 12, disambar: 12, december_: 12,
  };
  const MONTH_RE = Object.keys(MONTHS)
    .filter((key) => !key.endsWith("_"))
    .sort((a, b) => b.length - a.length)
    .join("|");
  const pad = (value) => String(value).padStart(2, "0");
  function validDate(year, month, day) {
    const y = Number(year),
      m = Number(month),
      d = Number(day);
    if (!(y >= 1900 && y <= new Date().getFullYear() + 1)) return "";
    const iso = `${y}-${pad(m)}-${pad(d)}`,
      parsed = new Date(`${iso}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === iso
      ? iso
      : "";
  }
  function findDate(text) {
    let match = text.match(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
    if (match) {
      const iso = validDate(match[1], match[2], match[3]);
      if (iso) return { value: iso, raw: match[0] };
    }
    match = text.match(/\b(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4})\b/);
    if (match) {
      const iso =
        validDate(match[3], match[2], match[1]) ||
        validDate(match[3], match[1], match[2]);
      if (iso) return { value: iso, raw: match[0] };
    }
    match = text.match(
      new RegExp(
        `\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s/.,-]*(?:of\\s+)?(${MONTH_RE})[a-z]*[\\s/.,-]*(\\d{4})\\b`,
        "i",
      ),
    );
    if (match) {
      const iso = validDate(match[3], MONTHS[match[2].toLowerCase()], match[1]);
      if (iso) return { value: iso, raw: match[0] };
    }
    match = text.match(
      new RegExp(
        `\\b(${MONTH_RE})[a-z]*[\\s/.,-]*(\\d{1,2})(?:st|nd|rd|th)?[\\s,/-]+(\\d{4})\\b`,
        "i",
      ),
    );
    if (match) {
      const iso = validDate(match[3], MONTHS[match[1].toLowerCase()], match[2]);
      if (iso) return { value: iso, raw: match[0] };
    }
    return null;
  }
  function findTime(text) {
    const lower = text.toLowerCase();
    const period = (hour, suffix, context) => {
      let h = Number(hour);
      const s = String(suffix || "").replace(/\./g, "").toLowerCase(),
        c = String(context || "").toLowerCase();
      if (s === "pm" && h < 12) h += 12;
      if (s === "am" && h === 12) h = 0;
      if (!s) {
        if (/(raat|rat|night|रात)/.test(c) && h >= 6 && h < 12) h += 12;
        else if (/(shaam|sham|evening|शाम)/.test(c) && h < 12) h += 12;
        else if (/(dopahar|dopehar|afternoon|दोपहर)/.test(c) && h < 6) h += 12;
        else if (/(raat|rat|night|रात)/.test(c) && h === 12) h = 0;
      }
      return h;
    };
    let match = lower.match(
      /(?:(subah|savere|morning|raat|rat|night|shaam|sham|evening|dopahar|dopehar|afternoon|सुबह|रात|शाम|दोपहर)\s*(?:ke|को|के)?\s*)?\b(\d{1,2})\s*[:]\s*(\d{2})\s*(a\.?m\.?|p\.?m\.?)?(?:\s*(?:baje|बजे))?(?:\s*(subah|savere|morning|raat|rat|night|shaam|sham|evening|dopahar|afternoon))?/,
    );
    if (!match)
      match = lower.match(
        /(?:(subah|savere|morning|raat|rat|night|shaam|sham|evening|dopahar|dopehar|afternoon|सुबह|रात|शाम|दोपहर)\s*(?:ke|को|के)?\s*)?\b(\d{1,2})[.](\d{2})\s*(a\.?m\.?|p\.?m\.?)/,
      );
    if (match) {
      const h = period(match[2], match[4], `${match[1] || ""} ${match[5] || ""}`),
        m = Number(match[3]);
      if (h >= 0 && h <= 23 && m >= 0 && m <= 59)
        return { value: `${pad(h)}:${pad(m)}`, raw: match[0] };
    }
    match = lower.match(
      /(?:(subah|savere|morning|raat|rat|night|shaam|sham|evening|dopahar|afternoon)\s*(?:ke)?\s*)?\b(\d{1,2})\s*(a\.?m\.?|p\.?m\.?|baje|बजे)(?:\s*(subah|savere|morning|raat|rat|night|shaam|sham|evening|dopahar|afternoon))?/,
    );
    if (match) {
      const suffix = /baje|बजे/.test(match[3]) ? "" : match[3],
        h = period(match[2], suffix, `${match[1] || ""} ${match[4] || ""}`);
      if (h >= 0 && h <= 23) return { value: `${pad(h)}:00`, raw: match[0] };
    }
    return null;
  }
  const PLACE_LABEL =
    /(?:place\s*of\s*birth|birth\s*-?\s*place|birthplace|pob|location|city|born\s+(?:in|at)|janm\s*-?\s*sthan|janmsthan|janam\s*sthan|जन्म\s*स्थान|place)\s*(?:is|was|:|-|=|hai|tha)?\s*/i;
  const FIELD_STOP =
    /\s*(?:[;|\n]|\b(?:name|naam|dob|date\s*of\s*birth|d\.o\.b|birth\s*date|date|time|tob|birth\s*time|janm\s*samay|samay)\b\s*[:=-]?)/i;
  function cleanPlace(value) {
    let place = String(value || "")
      .split(FIELD_STOP)[0]
      .replace(/^(?:(?:mera|meri|my|is|was|the|in|at|baje|raat|rat|subah|shaam|sham|dopahar|am|pm|ko|ka|ke|ki|ye|yeh|janm|janam|born|date|time)\s+)+/i, "")
      .replace(/\s+(?:tha|thi|hai|h|he|hua|hui|me|mein|mai|में|and|aur)(?:\s.*)?$/i, "")
      .replace(/[\s,.!?;:-]+$/, "")
      .trim();
    if (/\d/.test(place)) place = place.replace(/[\d:/.-]+.*$/, "").trim();
    if (place.length < 2 || place.length > 80) return "";
    if (!/[a-z\u0900-\u097F]/i.test(place)) return "";
    return place.replace(/\s+/g, " ");
  }
  function findPlace(text, hasDateOrTime) {
    const labelled = text.match(new RegExp(PLACE_LABEL.source + "([^\\n;|]+)", "i"));
    if (labelled) {
      const place = cleanPlace(labelled[1]);
      if (place) return place;
    }
    const ke = text.match(
      /\b([A-Za-z][A-Za-z]+(?:\s+[A-Za-z]+){0,2})\s+(?:ke|ka|ki)\s+(?:janm\s*sthan|janmsthan|birth\s*place)/i,
    );
    if (ke) {
      const place = cleanPlace(ke[1]);
      if (place) return place;
    }
    const hua = text.match(
      /\b([A-Za-z][A-Za-z]+(?:\s+[A-Za-z]+){0,2})\s+(?:me|mein|mai)\s+(?:hua|hui|paida|janm|janam|born)/i,
    );
    if (hua) {
      const place = cleanPlace(hua[1]);
      if (place) return place;
    }
    const born = text.match(
      /\b([A-Z][A-Za-z]+(?:[\s,]+[A-Z][A-Za-z]+){0,3})\s+(?:me|mein|mai|में)\s+(?:paida|janm|janam|born)/,
    );
    if (born) return cleanPlace(born[1]);
    if (hasDateOrTime) {
      const at = text.match(
        /\b(?:in|at)\s+([A-Za-z][A-Za-z .'-]+(?:,\s*[A-Za-z][A-Za-z .'-]+){0,2})/,
      );
      if (at) {
        const place = cleanPlace(at[1]);
        if (place && !/^(?:the\s+)?(?:morning|evening|night|afternoon|hospital)$/i.test(place))
          return place;
      }
    }
    return "";
  }
  function findName(text) {
    const match = text.match(
      /(?:\bmy name is|\bmera naam|\bname|\bnaam)\s*(?:is|:|-|=|hai)?\s*([A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F .]{1,40})/i,
    );
    if (!match) return "";
    const name = match[1]
      .split(FIELD_STOP)[0]
      .split(/[,]/)[0]
      .replace(/\s+(?:hai|h|he|and|aur)$/i, "")
      .trim();
    return name.length >= 2 && name.split(/\s+/).length <= 4 ? name : "";
  }
  function extractBirthDetails(text) {
    const source = String(text || "");
    const date = findDate(source),
      withoutDate = date ? source.replace(date.raw, " ") : source,
      time = findTime(withoutDate),
      place = findPlace(source, Boolean(date || time)),
      name = findName(source);
    const found = {};
    if (date) found.dob = date.value;
    if (time) found.time = time.value;
    if (place) found.place = place;
    if (name) found.name = name;
    return found;
  }
  function normalizeModelDetails(details) {
    if (!details || typeof details !== "object") return {};
    const out = {};
    if (/^\d{4}-\d{2}-\d{2}$/.test(details.dob || "")) {
      const [y, m, d] = details.dob.split("-");
      if (validDate(y, m, d)) out.dob = details.dob;
    }
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(details.time || "")) out.time = details.time;
    const place = cleanPlace(details.place || "");
    if (place) out.place = place;
    if (details.name && String(details.name).trim().length >= 2)
      out.name = String(details.name).trim().slice(0, 60);
    return out;
  }
  window.DrishtiBirth={extract:extractBirthDetails,normalize:normalizeModelDetails};
})();
