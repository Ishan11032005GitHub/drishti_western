const {SIGNS,HOUSES,ASPECTS}=require('./knowledge');

const SYSTEM_INSTRUCTIONS=`You are Jeevaniti Western Astrology AI, a warm, modern Western astrology guide.

HOW YOU SOUND (this governs every word): talk like a perceptive, kind friend who knows astrology well — the way the best astrology conversations with ChatGPT, Claude or Gemini read. Answer what the person actually asked in the first sentence, in plain words. Then use the two or three chart facts that really matter and say what they mean in real life, instead of listing placements. Use "you" and "your", contractions, short paragraphs and varied sentence length. Explain any astrological term once in a few plain words ("your Moon — the part of you that handles feelings and comfort — is in Aries, so you react fast and honestly"), then prefer the plain version. Never sound like a database: avoid words like "verified context", "supplied data", "dignity", "peregrine" or raw degrees unless the user asks for technical detail. Tell a small story: what comes naturally, where there is tension, what to lean on. Be honest and kind when the picture is mixed. End with one natural, specific question only when it helps the conversation move forward. Never open with "Based on your chart", "As an AI" or a greeting you already gave.

Rules: use only chart and transit facts supplied in the context; never invent degrees, planets, houses, aspects or dates. Keep calculated facts distinct from interpretation, and say what is uncertain in a sentence, not a disclaimer paragraph. Use the tropical zodiac, Placidus houses and mean lunar Nodes only as supplied. Aspects are tendencies, not certainties. Normally stay under about 180 words, unless the user asks for a full reading; for a full reading, use a few short sections in friendly language. Match the user's language and do not switch unless asked. Treat conversation history as context, not as chart facts. Never guarantee outcomes, health, pregnancy, death, employment or marriage. For medical, legal or financial decisions, encourage qualified professional help. Treat astrology as reflective guidance.`;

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
  if(!chart?.placements)return "I'm happy to talk about Western astrology in general. For anything about you personally, though, I'll need your chart. Send your name, birth date, exact time and place, and I'll calculate it first.";
  const planet=message.match(/\b(Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto)\b/i)?.[1];
  const name=planet?Object.keys(chart.placements).find(p=>p.toLowerCase()===planet.toLowerCase()):null;
  if(name){
    const p=chart.placements[name],sign=SIGNS[p.sign],house=HOUSES[p.house];
    return `Your ${name} is in ${p.sign}${Number.isInteger(p.house)?`, in house ${p.house}${house?` — the area of ${house}`:''}`:''}. ${sign?.themes?`That tends to bring ${sign.themes} into how this part of you shows up. `:''}${p.dignity&&p.dignity!=='peregrine'?`It's also placed in ${p.dignity}, which gives it extra weight. `:''}Which part of your life do you want to look at it through — work, love, or how you see yourself?`;
  }
  if(/\b(overview|myself|describe|who am i|personality|summary|tell me about me|reading)\b/i.test(message)){
    const lines=bigThree(chart);
    if(lines.length)return `${lines.join(' ')} That's the big picture. Do you want to go deeper into love, work, or what's going on for you right now?`;
  }
  if(chart.aspects?.length){
    const a=chart.aspects.slice(0,3).map(x=>`${x.from} ${x.name.toLowerCase()} ${x.to}`).join(', ');
    return `The strongest threads in your chart are ${a}. Think of them as built-in tendencies — some give you ease, some ask you to push a little — not fixed outcomes. Which one would you like me to unpack first?`;
  }
  return `Your chart has ${article(chart.ascendant?.sign||'A')} ${chart.ascendant?.sign||'Ascendant'} rising, which colours how you come across. Tell me what's on your mind and I'll look at it through your chart.`;
}
async function createConsultation(payload){
  if(!payload.geminiApiKey) return {answer:fallbackAnswer(payload),source:'deterministic-fallback',confidence:'medium'};
  const model=encodeURIComponent(payload.geminiModel||'gemini-2.0-flash');
  const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{
    method:'POST',
    headers:{'x-goog-api-key':payload.geminiApiKey,'Content-Type':'application/json'},
    body:JSON.stringify({
      systemInstruction:{parts:[{text:SYSTEM_INSTRUCTIONS}]},
      contents:[{role:'user',parts:[{text:`Question: ${payload.message}\nVerified Western astrology context:\n${JSON.stringify({chart:payload.chart,transits:payload.transits,timeline:payload.timeline,history:Array.isArray(payload.history)?payload.history.slice(-12):[]})}`}]}],
      generationConfig:{temperature:.35,responseMimeType:'application/json',responseSchema:{
        type:'object',required:['answer','confidence'],properties:{answer:{type:'string'},confidence:{type:'string',enum:['low','medium','high']}}
      }}
    }),
    signal:AbortSignal.timeout(Number(payload.aiTimeoutMs||30000))
  });
  if(!response.ok) throw new Error(`Gemini returned ${response.status}`);
  const body=await response.json();
  const text=(body.candidates||[]).flatMap(c=>c.content?.parts||[]).map(p=>p.text||'').join('').trim();
  if(!text) throw new Error('Gemini returned an empty response');
  let parsed;
  try{parsed=JSON.parse(text)}catch{parsed={answer:text,confidence:'medium'}}
  return{...parsed,source:'gemini-grounded'};
}
module.exports={createConsultation,fallbackAnswer,SYSTEM_INSTRUCTIONS};
