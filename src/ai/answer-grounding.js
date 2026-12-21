'use strict';
const {SIGNS,HOUSES}=require('./knowledge');
const PLANETS=['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune','Pluto'];
const SIGN_NAMES=Object.keys(SIGNS);
const ord=n=>`${n}${[,'st','nd','rd'][n%100>>3^1&&n%10]||'th'}`;
// Returns a list of contradictions between the answer text and the calculated chart.
const TRANSIT_WORDS=/\b(?:transit(?:ing|s)?|currently|right now|these days|this (?:week|month|year)|at the moment|moving through|passing through|travel(?:l)?ing through|now in|is now)\b/i;
// Claims about where a planet is NOW are checked against the current-sky calculation (sign and natal house).
function checkTransits(sentence,payload,issues){
  const t=payload.transits?.placements||{};
  for(const planet of PLANETS){
    const p=t[planet];if(!p||!new RegExp(`\\b${planet}\\b`,'i').test(sentence))continue;
    let m;const sre=new RegExp(`\\b${planet}\\b[^.\\n]{0,30}?\\b(?:in|through|into)\\s+(?:the\\s+sign\\s+of\\s+)?(${SIGN_NAMES.join('|')})\\b`,'gi');
    while((m=sre.exec(sentence))){if(m[1].toLowerCase()!==String(p.sign).toLowerCase())issues.push(`Transiting ${planet} is in ${p.sign}, not ${m[1]}.`)}
    const hre=new RegExp(`\\b${planet}\\b[^.\\n]{0,45}?\\b(\\d{1,2})(?:st|nd|rd|th)\\s+house`,'gi');
    while((m=hre.exec(sentence))){if(Number.isInteger(p.natalHouse)&&+m[1]!==p.natalHouse)issues.push(`Transiting ${planet} is in your ${ord(p.natalHouse)} house now, not the ${ord(+m[1])}.`)}
  }
}
function verifyAnswer(answer,payload){
  const issues=[],all=String(answer||''),placements=payload.chart?.placements||{};
  if(!all.trim())return['The answer was empty.'];
  const sentences=all.match(/[^.!?\n]+(?:[.!?]+|$)/g)||[];
  for(const sentence of sentences){if(TRANSIT_WORDS.test(sentence)&&!/\bnatal(?:ly)?\b|\bborn\b|\bbirth\b/i.test(sentence))checkTransits(sentence,payload,issues)}
  const text=sentences.filter(sentence=>!TRANSIT_WORDS.test(sentence)||/\bnatal(?:ly)?\b|\bborn\b|\bbirth\b/i.test(sentence)).join(' ');
  for(const planet of PLANETS){
    const p=placements[planet];if(!p)continue;
    const re=new RegExp(`\\b${planet}\\b(?:\\s+(?:is|sits|was|being|placed))?\\s+in\\s+(?:the\\s+)?(${SIGN_NAMES.join('|')})\\b`,'gi');
    let m;while((m=re.exec(text))){if(m[1].toLowerCase()!==String(p.sign).toLowerCase())issues.push(`${planet} is in ${p.sign}, not ${m[1]}.`)}
    const hre=new RegExp(`\\b${planet}\\b[^.\\n]{0,40}?\\b(\\d{1,2})(?:st|nd|rd|th)\\s+house`,'gi');
    while((m=hre.exec(text))){if(Number.isInteger(p.house)&&+m[1]!==p.house)issues.push(`${planet} is in house ${p.house}, not ${m[1]}.`)}
  }
  const asc=payload.chart?.ascendant?.sign;
  if(asc){const m=new RegExp(`\\b(${SIGN_NAMES.join('|')})\\s+(?:rising|ascendant)\\b`,'i').exec(text);if(m&&m[1].toLowerCase()!==asc.toLowerCase())issues.push(`The rising sign is ${asc}, not ${m[1]}.`)}
  if(/\b(?:you will definitely|guaranteed|certainly will die|will die)\b/i.test(text))issues.push('Do not state guarantees or predictions of death.');
  return[...new Set(issues)];
}
const own=(chart,planet)=>{const p=chart.placements?.[planet];return p?`${planet} in ${p.sign}${Number.isInteger(p.house)?` (house ${p.house})`:''}`:null};
const feel=(chart,planet)=>{const p=chart.placements?.[planet];return p&&SIGNS[p.sign]?SIGNS[p.sign].themes:''};
function ruler(chart,house){return Object.entries(chart.placements||{}).filter(([,p])=>p.house===house).map(([n])=>n)}
function topicAnswer(payload){
  const chart=payload.chart,message=String(payload.message||'');
  if(!chart?.placements)return null;
  const t=payload.transits?.placements||{};
  const transit=(n)=>t[n]?`${n} is in ${t[n].sign}${Number.isInteger(t[n].natalHouse)?`, moving through your ${ord(t[n].natalHouse)} house (${HOUSES[t[n].natalHouse]||'a key area'})`:''}`:null;
  const close=(q)=>`\n\nRemember, this is a tendency, not a verdict — what you do with it matters more. ${q}`;
  if(/\b(love|relationship|partner|marriage|marry|married|dating|boyfriend|girlfriend|romance|crush|breakup)\b/i.test(message)){
    const v=own(chart,'Venus'),mo=own(chart,'Moon'),h7=ruler(chart,7),lines=[];
    lines.push(`Here's how love tends to look in your chart.`);
    if(v)lines.push(`- **Venus (how you love):** ${v}${feel(chart,'Venus')?` — you lean toward ${feel(chart,'Venus')}`:''}`);
    if(mo)lines.push(`- **Moon (what makes you feel safe):** ${mo}${feel(chart,'Moon')?` — ${feel(chart,'Moon')}`:''}`);
    lines.push(h7.length?`- **7th house (partnerships):** holds ${h7.join(', ')}, so one-to-one bonds are a big theme for you`:`- **7th house (partnerships):** empty, so it reads through the sign on its cusp rather than any planet`);
    const tr=transit('Venus')||transit('Jupiter');if(tr)lines.push('',`**Right now:** ${tr}.`);
    return lines.join('\n')+close('Are you looking for a partner, or working on a relationship you are already in?');
  }
  if(/\b(career|job|work|profession|promotion|business|money|finance|salary|wealth|income|study|studies|exam)\b/i.test(message)){
    const sa=own(chart,'Saturn'),su=own(chart,'Sun'),ju=own(chart,'Jupiter'),me=own(chart,'Mercury'),h10=ruler(chart,10),h2=ruler(chart,2),lines=[`Here's what stands out for work and money.`];
    if(su)lines.push(`- **Sun (identity and drive):** ${su}`);
    if(me)lines.push(`- **Mercury (thinking and skills):** ${me}`);
    if(sa)lines.push(`- **Saturn (discipline, long-term effort):** ${sa}`);
    if(ju)lines.push(`- **Jupiter (growth and luck):** ${ju}`);
    lines.push(h10.length?`- **10th house (career):** holds ${h10.join(', ')}`:`- **10th house (career):** no planets, so read it through its sign`);
    if(h2.length)lines.push(`- **2nd house (money):** holds ${h2.join(', ')}`);
    const trs=['Saturn','Jupiter'].map(transit).filter(Boolean);if(trs.length)lines.push('','**Transits right now**',...trs.map(x=>`- ${x}`));
    return lines.join('\n')+close('Do you want to talk about changing direction, or growing where you are?');
  }
  if(/\b(transit|now|currently|this year|next year|future|upcoming|when will|timing|2026|2027|today|this month)\b/i.test(message)){
    const rows=['Saturn','Jupiter','Mars','Uranus','Pluto'].map(transit).filter(Boolean);
    if(!rows.length)return null;
    return `**Transits right now**\n${rows.map(x=>`- ${x}`).join('\n')}\n\nSlow planets like Saturn and Jupiter set the tone for months, so read these as a backdrop, not a countdown.`+close('Which area of life do you want to watch most closely?');
  }
  return null;
}
module.exports={verifyAnswer,topicAnswer};
