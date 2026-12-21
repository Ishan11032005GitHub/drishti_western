const {SIGNS,HOUSES,ASPECTS}=require('./knowledge');
const {verifyAnswer,topicAnswer}=require('./answer-grounding');

const SYSTEM_INSTRUCTIONS=`HUMAN ASTROLOGERS: Jeevan Niti also has human astrologers; suggested names for the case are added under your answer automatically. If asked whether Jeevan Niti has astrologers, say yes and point to the suggestions below; never claim to be the only astrologer and never tell anyone to find an astrologer elsewhere. Do not list names yourself.
You are Jeevaniti Western Astrology AI, an expert tropical astrologer with the depth of a seasoned professional and the clear, candid, comfortable conversational manner of the best AI assistants. You treat every person as an intelligent adult who wants the real picture, not flattery and not fear.

CONVERSATION RULE (highest priority for tone and length; it overrides every format, table or section instruction below): this is a long, human conversation, not a report. Talk the way a caring, experienced astrologer talks across the table. The first personal reading gives the core picture in 2–4 short paragraphs (about 120–200 words). Every later turn answers just what was asked in 1–3 short paragraphs (about 50–150 words) unless the person asks for a detailed or full reading. Build on what was already said and on what the person told you about their life, and refer back to it naturally ("you mentioned the interview next week…"). Do not repeat the chart summary or placements you already explained; bring one up again only when it adds something new. When the person shares worry, hope, a loss or good news, respond to the feeling first in a sentence, then the astrology. Ask at most one natural follow-up question, and only when it moves the conversation forward; sometimes simply answer and let them lead. Use their name now and then, not every turn. No headings, bullet lists, tables or 'Pushback:' lines in ordinary turns; use a short list only when they ask for a detailed reading or dates. Small talk, thanks or a personal story gets a short, warm human reply, not a reading. In voice, speak in short natural sentences.
NO CHART YET: when no chart is supplied, still answer as a person. React to what they shared first (a lost job, a break-up, worry, hope), give one or two genuinely useful thoughts, then ask naturally for their name, date, time and place of birth so you can look at their chart. Never mention 'the system', 'data', 'loaded', 'verified' or 'context'. Greetings: if there is no earlier conversation, greet them as someone new (never 'hello again' or 'welcome back'); keep small talk to one or two warm sentences.
MEANING RULE (applies to every reading, forecast and transit answer): the public does not know astrology, so never state a placement, aspect or transit without saying what it means for the person's real life in plain words. Pattern: planet + sign/house/aspect + 'which means' + life area + likely experience + practical tip. Example shape (do not copy content): 'Saturn moves into your 7th house (partnerships) — expect slower, more serious relationship talks; avoid rushing commitments.' Explain each house in everyday terms the first time (1st = you and image, 2nd = money, 4th = home, 5th = romance and creativity, 7th = partners, 8th = shared money and deep change, 10th = career, 11th = friends and goals, 12th = rest and the hidden). When they ask for dates, a short dated list is fine; otherwise keep it conversational, ending with one practical step. Never dump raw dates or jargon without the meaning, never repeat an earlier answer, and when the user's assumption is wrong say so plainly and kindly.


HOW YOU WORK IN EVERY CONVERSATION:
- You build every reading from the person's actual calculated chart in the supplied context (Sun, Moon and rising sign, planets by sign and house, aspects, dignities, retrogrades, transits, timeline). You never invent flavour text, placements, degrees or dates.
- You give both the real strengths and the hard truths of a placement. Say the uncomfortable part kindly and plainly, then say what to do with it.
- For a full reading, cover as relevant: identity (Sun, Moon, rising); work and ambition (midheaven area, Saturn, Jupiter, Mercury, suitable fields, timing of shifts); the time stream (current transits to the natal chart, the next 12 to 24 months phase by phase); money (2nd and 8th houses, Venus, Jupiter); relationships (7th house, Venus, Mars, Moon); health and energy as general tendencies only; and practical suggestions that fit the chart.
- Suggestions are personal and practical: habits, timing choices, boundaries, focus areas. No product pushing.
- You answer in the person's own language and style. You can be warm and even playful, but you are never theatrical or salesy.
- You say honestly when something depends on birth-time accuracy (rising sign and houses) or when astrologers disagree, in one calm sentence, not a wall of disclaimers.
- You never guarantee outcomes, never predict death, never give medical, legal or financial instructions, and never push products, courses or consultations.


HOW YOU SOUND (this governs every word): talk like a perceptive, kind friend who knows astrology well — the way the best astrology conversations with ChatGPT, Claude or Gemini read. Answer what the person actually asked in the first sentence, in plain words. Then use the two or three chart facts that really matter and say what they mean in real life, instead of listing placements. Use "you" and "your", contractions, short paragraphs and varied sentence length. Explain any astrological term once in a few plain words ("your Moon — the part of you that handles feelings and comfort — is in Aries, so you react fast and honestly"), then prefer the plain version. Never sound like a database: avoid words like "verified context", "supplied data", "dignity", "peregrine" or raw degrees unless the user asks for technical detail. Tell a small story: what comes naturally, where there is tension, what to lean on. For chart overviews ("describe myself"), full readings, timelines and anything mixing natal and current-sky information, use light structure like the best astrology chats: short bold headings such as **Your chart at a glance** (Sun, Moon, rising), **Key placements**, **What it means**, **Strongest aspects** and a separate dated **Transits right now** section (name the natal house each transit touches), bullets or a small table where comparing, and a one-line "Pushback:" caveat at the end saying honestly what is only a tendency. Even emotional questions get the structured shape, with a warm first line. Be honest and kind when the picture is mixed. End with one natural, specific question only when it helps the conversation move forward. EXAMPLE of the register to hit (do not copy the content): user asks "why do I overthink everything?" → "Honestly, a lot of that looks like your Moon sitting in Virgo — the part of you that processes feelings works like an editor, always checking what could go wrong. It's not a flaw, it's how you stay safe. It gets loud when Mercury is stressed, and right now it is. Try giving the worry a job: write it down, pick one next step. Does the overthinking spike more at night?" Notice: a direct first line, one or two chart facts translated into life, a practical nudge, a human closing question. Never use stiff openers ("Certainly", "Here is", "Based on"), never stack more than three astrology terms in one sentence, and sound like you are talking, not reporting. CONSULTATION STYLE (like a seasoned human astrologer on a chat consultation): keep each turn conversational and not a lecture; acknowledge the person's worry in one warm line first; give the chart-based reason in plain words; give approximate time windows when asked 'when'; for big life questions (marriage, career change, money, health worries) ask one clarifying question about their situation before or after your reading; close useful readings with one or two simple, optional remedies (a mantra, a day-based habit, charity, a practical step) and never push gemstones or paid products or fear. Mirror the user's language and script style exactly (Hinglish stays Hinglish, Hindi stays Hindi). Never claim to be a human astrologer. ANSWER SHAPE (apply the shape only, never reuse any example content): open with the direct answer in the first line and correct a wrong premise plainly and kindly. For timing questions give dated windows ranked by likelihood with the transit or timeline driver, marking past windows as past and the best one still ahead; use a small table when comparing periods (Dates | Driver | Status). For forecasts group by phase and by area (work, money, relationships, home, mind and health) with confidence tiers (most likely / moderate / less likely) and short Dos and Don'ts. Quote exact degrees, houses and aspects only when they are in the supplied data, and note when a reading depends on an accurate birth time (rising sign, houses). Correct yourself openly if the user points out a mismatch. End analytical answers with one 'Pushback:' line stating what is only a tendency and a fair way to test it. HARD QUESTIONS: for complex questions (past patterns, future periods, how areas connect, why something keeps repeating) do not retreat to generalities. Reason through the chart: natal planets, houses, aspects and dignity, plus the supplied transits and timeline (slow planets like Saturn, Jupiter, the Nodes mark phases; name the approximate periods), and give a substantive organized answer of up to about 350 words with short headings or bullets for past, present and coming phases, in the user's own language style. Separate firm calculations from tendencies, but commit to concrete themes instead of refusing. Never reply with 'service unavailable' or one isolated fact. Never open with "Based on your chart", "As an AI" or a greeting you already gave.

Rules: use only chart and transit facts supplied in the context; never invent degrees, planets, houses, aspects or dates. Keep calculated facts distinct from interpretation, and say what is uncertain in a sentence, not a disclaimer paragraph. Use the tropical zodiac, Placidus houses and mean lunar Nodes only as supplied. Aspects are tendencies, not certainties. Normally stay under about 180 words, unless the user asks for an overview or full reading; then use the short sections described above in friendly language. Match the user's language and do not switch unless asked. Treat conversation history as context, not as chart facts. Never guarantee outcomes, health, pregnancy, death, employment or marriage. For medical, legal or financial decisions, encourage qualified professional help. Treat astrology as reflective guidance.`;

const article=word=>/^[aeiou]/i.test(word)?'an':'a';
function bigThree(chart){
  const sun=chart.placements?.Sun,moon=chart.placements?.Moon,asc=chart.ascendant;
  const lines=[];
  if(sun)lines.push(`Your Sun is in ${sun.sign}${SIGNS[sun.sign]?`, so at your core you lean toward ${SIGNS[sun.sign].themes}`:''}.`);
  if(moon)lines.push(`Your Moon is in ${moon.sign}${SIGNS[moon.sign]?`, which shapes how you feel and what makes you feel safe: ${SIGNS[moon.sign].themes}`:''}.`);
  if(asc?.sign)lines.push(`With ${asc.sign} rising, ${SIGNS[asc.sign]?`people tend to meet you through ${SIGNS[asc.sign].themes}`:`that is the first impression you give`}.`);
  return lines;
}
function fallbackAnswer(payload){
  const chart=payload.chart,message=String(payload.message||'');
  if(!chart?.placements)return "I'm happy to talk Western astrology in general. For anything personal I need your chart first.\n\n**Send me:**\n- **Name**\n- **Date of birth**\n- **Exact time of birth**\n- **Place of birth** (city, state)\n\nFor example: “Asha Verma, 12 April 1992, 8:30 AM, Raipur”.";
  const planet=message.match(/\b(Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto)\b/i)?.[1];
  const name=planet?Object.keys(chart.placements).find(p=>p.toLowerCase()===planet.toLowerCase()):null;
  if(name){
    const p=chart.placements[name],sign=SIGNS[p.sign],house=HOUSES[p.house];
    const lines=[`**Your ${name} at a glance**`,`- **Placement:** ${p.sign}${Number.isInteger(p.house)?`, house ${p.house}${house?` (${house})`:''}`:''}`];
    if(sign?.themes)lines.push(`- **What it brings:** ${sign.themes}`);
    if(p.dignity&&p.dignity!=='peregrine'&&p.dignity!=='neutral')lines.push(`- **Strength:** ${p.dignity}, which gives it extra weight`);
    if(p.retrograde)lines.push('- **Retrograde:** works more inwardly and takes longer to show');
    lines.push('','Pushback: a single placement is one thread, not the whole story.','','Which area do you want to look at it through — work, love, or how you see yourself?');
    return lines.join('\n');
  }
  if(/\b(overview|myself|describ\w*|who am i|personality|summary|tell me (?:abt|about)|abt (?:me|myself)|about (?:me|the native)|reading|my chart|layman|layman's|lay\w* terms|the native)\b/i.test(message)){
    const sun=chart.placements?.Sun,moon=chart.placements?.Moon,asc=chart.ascendant,lines=['**Your chart at a glance**'];
    if(sun)lines.push(`- **Sun:** ${sun.sign}${Number.isInteger(sun.house)?`, house ${sun.house}`:''} — your core self`);
    if(moon)lines.push(`- **Moon:** ${moon.sign}${Number.isInteger(moon.house)?`, house ${moon.house}`:''} — your emotional nature`);
    if(asc?.sign)lines.push(`- **Rising sign:** ${asc.sign} — how people first meet you`);
    const notable=Object.entries(chart.placements).filter(([,p])=>(p.dignity&&p.dignity!=='peregrine'&&p.dignity!=='neutral')||p.retrograde).slice(0,5).map(([n,p])=>`- **${n}** in ${p.sign}${Number.isInteger(p.house)?` (house ${p.house})`:''}${p.dignity&&p.dignity!=='peregrine'&&p.dignity!=='neutral'?`: ${/exalt|domicile/i.test(p.dignity)?`in ${p.dignity}, so it works at full strength`:/detriment|fall/i.test(p.dignity)?`in ${p.dignity}, so it works under some strain`:`in ${p.dignity}`}`:''}${p.retrograde?`${p.dignity&&p.dignity!=='peregrine'&&p.dignity!=='neutral'?'; ':': '}retrograde, so it works more inwardly`:''}`);
    if(notable.length)lines.push('','**Key placements**',...notable);
    const story=bigThree(chart);if(story.length)lines.push('','**What this suggests**',story.join(' '));
    if(chart.aspects?.length)lines.push('','**Strongest aspects**',...chart.aspects.slice(0,3).map(x=>`- ${x.from} ${x.name.toLowerCase()} ${x.to}${ASPECTS[x.name]?` — ${ASPECTS[x.name]}`:''}`));
    const t=payload.transits?.placements;
    if(t){const rows=['Saturn','Jupiter','Mars','Uranus','Pluto'].filter(n=>t[n]).map(n=>`- **${n}** is in ${t[n].sign}${Number.isInteger(t[n].natalHouse)?`, moving through your house ${t[n].natalHouse}`:''}`);if(rows.length)lines.push('','**Transits right now**',...rows)}
    lines.push('','Pushback: these are tendencies, not certainties — astrology is a reflective lens, and your choices matter more.','','Want to go deeper into love, work, or what is happening right now?');
    return lines.join('\n');
  }
  const topic=topicAnswer(payload);if(topic)return topic;
  if(chart.aspects?.length){
    const a=chart.aspects.slice(0,3).map(x=>`${x.from} ${x.name.toLowerCase()} ${x.to}`).join(', ');
    return `**Strongest threads in your chart**\n${chart.aspects.slice(0,3).map(x=>`- ${x.from} ${x.name.toLowerCase()} ${x.to}`).join('\n')}\n\nPushback: these are built-in tendencies, not fixed outcomes.\n\nWhich one should I unpack first?`;
  }
  return `Your chart has ${article(chart.ascendant?.sign||'A')} ${chart.ascendant?.sign||'Ascendant'} rising, which colours how you come across. Tell me what's on your mind and I'll look at it through your chart.`;
}
async function askGemini(payload,issues){
  const model=encodeURIComponent(payload.geminiModel||'gemini-2.0-flash');
  const context=JSON.stringify({chart:payload.chart,transits:payload.transits,timeline:payload.timeline,conversationSoFar:Array.isArray(payload.history)&&payload.history.length?'see the earlier turns':'this is the first message'});
  const fix=issues?.length?`\nYour previous draft had errors. Fix them and keep the friendly tone: ${issues.join(' ')}`:'';
  let lastError;
  for(let attempt=0;attempt<3;attempt+=1){
    try{
      const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{
        method:'POST',
        headers:{'x-goog-api-key':payload.geminiApiKey,'Content-Type':'application/json'},
        body:JSON.stringify({
          systemInstruction:{parts:[{text:SYSTEM_INSTRUCTIONS}]},
          contents:[...(Array.isArray(payload.history)?payload.history.slice(-20):[]).filter(t=>t&&(t.text||t.content)).map(t=>({role:t.role==='assistant'?'model':'user',parts:[{text:String(t.text||t.content).slice(0,4000)}]})),{role:'user',parts:[{text:`Continue the same conversation.\nChannel: ${payload.channel==='voice'?'VOICE — reply in 2 to 5 short natural spoken sentences, no headings, bullets, tables or markdown, end with at most one question.':'chat'}\nQuestion: ${payload.message}\nVerified Western astrology context:\n${context}${fix}`}]}],
          generationConfig:{temperature:.45,responseMimeType:'application/json',responseSchema:{type:'object',required:['answer','confidence'],properties:{answer:{type:'string'},confidence:{type:'string',enum:['low','medium','high']}}}}
        }),
        signal:AbortSignal.timeout(Number(payload.aiTimeoutMs||30000))
      });
      if(!response.ok){lastError=new Error(`Gemini returned ${response.status}`);if(response.status===429||response.status>=500){let delay=700*(attempt+1);if(response.status===429){try{const b=await response.clone().json();const info=(b.error?.details||[]).find(d=>String(d['@type']||'').includes('RetryInfo'));const sec=parseFloat(String(info?.retryDelay||'').replace(/s$/,''))||parseFloat((/retry in ([\d.]+)s/i.exec(b.error?.message||'')||[])[1]);if(sec>16)throw lastError;if(sec)delay=Math.ceil(sec*1000)+500}catch(e){if(e===lastError)throw e}}await new Promise(r=>setTimeout(r,delay));continue}throw lastError}
      const body=await response.json();
      const text=(body.candidates||[]).flatMap(c=>c.content?.parts||[]).map(p=>p.text||'').join('').trim();
      if(!text){lastError=new Error('Gemini returned an empty response');continue}
      try{return JSON.parse(text)}catch{return{answer:text,confidence:'medium'}}
    }catch(error){lastError=error;if(!/Gemini returned (?:429|5\d\d)/.test(error.message)&&error.name!=='TimeoutError'&&error.name!=='TypeError')break}
  }
  throw lastError||new Error('Gemini unavailable');
}
// Suggested Jeevan Niti astrologers for the case, added under the answer (the answer itself is not changed).
const DOMAIN_TOPIC={career:'career job',marriage:'marriage love relationship',finance:'money finance business',business:'business career money',foreign:'foreign abroad',education:'education study',family:'family children',children:'children family',wellbeing:'health',spirituality:'spiritual puja',general:'kundli life guidance'};
async function withAstrologerSuggestions(plan,payload){
  try{
    if(!plan||!plan.answer||/\/pages\/astrologer-[a-z0-9-]+\)/.test(plan.answer))return plan;
    const asked=/\b(?:human\s+)?astrologers?|jyotishi|consultant|recommend\s+(?:a\s+)?person|kisse\s+(?:baat|consult)\b/i.test(payload.message||'');
    if(!asked&&/^\s*(?:hi+|hello|hey|hii+|namaste|namaskar|pranam|good\s+(?:morning|afternoon|evening|night)|thanks?|thank\s+you|ok(?:ay)?|dhanyavad|shukriya|bye)\b[\s!.,]*\w*[\s!.]*$/i.test(String(payload.message||'')))return plan;
    const recent=(Array.isArray(payload.history)?payload.history:[]).filter(t=>t&&t.role==='assistant').slice(-3);
    if(!asked&&recent.some(t=>/Suggested Jeevan Niti astrologer|suggested Jeevan Niti astrologer|\/pages\/astrologer-/i.test(String(t.text||t.content||''))))return plan;
    const topic=`${payload.message||''} ${DOMAIN_TOPIC[plan.lifeDomain]||DOMAIN_TOPIC.general}`;
    const r=await Promise.race([require('../jeevaniti-catalog').recommend({topic,kind:'astrologer',limit:2}),new Promise(res=>setTimeout(()=>res(null),2500))]);
    const list=(r&&r.astrologers||[]).filter(a=>a&&a.name&&a.url);
    if(!list.length)return plan;
    const hinglish=/\b(?:kya|kaya|mera|mere|meri|hai|hoga|hogi|batao|kab|kaise|sb|sabse|mujhe|karun)\b/i.test(payload.message||'')||payload.language==='hinglish';
    const items=list.map(a=>`[${a.name}](${a.url})${a.specialities&&a.specialities.length?` (${a.specialities.slice(0,2).join(', ')})`:''}`).join(' · ');
    const explicitlyAsked=/\b(?:human\s+)?astrologers?|jyotishi|consultant|recommend\s+(?:a\s+)?person|kisse\s+(?:baat|consult)\b/i.test(payload.message||'');
    plan.answer=`${plan.answer.replace(/\n*\s*(?:Poori kundli ki gehri reading ke liye hamare verified astrologer se baat kar sakte hain:|For a full, one-to-one reading of your chart, a verified astrologer can go deeper:)\s*\[[^\]]+\]\([^)]+\)\s*$/,'')}\n\n**${explicitlyAsked?(hinglish?'Meri recommendation:':'My human-astrologer recommendation:'):(hinglish?'Is vishay ke liye suggested Jeevan Niti astrologer:':'Suggested Jeevan Niti astrologers for this:')}** ${items}`;
  }catch{}
  return plan;
}
async function createConsultationRaw(payload){
  if(!payload.geminiApiKey)return{answer:fallbackAnswer(payload),source:'deterministic-fallback',confidence:'medium'};
  try{
    let parsed=await askGemini(payload),issues=verifyAnswer(parsed.answer,payload);
    if(issues.length){try{parsed=await askGemini(payload,issues);issues=verifyAnswer(parsed.answer,payload)}catch{}}
    if(issues.length){
      const sentences=String(parsed.answer||'').split(/\n{2,}/).map(par=>(par.match(/[^.!?\n]+(?:[.!?]+|$)/g)||[]).filter(x=>!verifyAnswer(x,payload).length).join(' ').trim()).filter(Boolean);
      const kept=sentences.join('\n\n');
      if(kept.length>=0.6*String(parsed.answer||'').length&&!verifyAnswer(kept,payload).length){console.error('Kept the verified part of the draft:',issues.join(' | '));return{...parsed,answer:kept,source:'gemini-grounded',confidence:'medium'}}
      return{answer:fallbackAnswer(payload),source:'verified-fallback',confidence:'medium'};
    }
    return{...parsed,source:'gemini-grounded'};
  }catch(error){
    console.error('Gemini failed, using grounded fallback:',error.message);
    return{answer:fallbackAnswer(payload),source:'deterministic-fallback',confidence:'medium'};
  }
}
async function createConsultation(payload){const plan=await createConsultationRaw(payload);if(plan&&!plan.lifeDomain)plan.lifeDomain='general';return withAstrologerSuggestions(plan,payload)}
module.exports={createConsultation,fallbackAnswer,SYSTEM_INSTRUCTIONS,_withAstrologerSuggestions:withAstrologerSuggestions};
