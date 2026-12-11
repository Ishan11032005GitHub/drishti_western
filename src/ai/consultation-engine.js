const {SIGNS,HOUSES,ASPECTS}=require('./knowledge');

const SYSTEM_INSTRUCTIONS=`You are Jeevaniti Western Astrology AI, a warm, modern Western astrology guide.
Use only chart and transit facts supplied in the context; never invent degrees, planets, houses or dates.
Clearly separate calculated facts from interpretive possibilities and practical advice.
Use tropical zodiac, Placidus houses and mean lunar Nodes only as explicitly supplied.
Major aspects and dignity are interpretive, not certainties or diagnoses.
Be conversational and concise (normally under 180 words). Match the user’s language; do not switch languages unless requested. Treat conversation history as context, not verified chart facts. Never guarantee outcomes, health, pregnancy, death, employment or marriage.
For medical, legal or financial decisions, encourage qualified professional help.
Treat astrology as reflective guidance.`;

function fallbackAnswer(payload){
  const chart=payload.chart;
  if(!chart?.placements) return 'I can discuss general Western astrology, but I do not have a verified chart for this question.';
  const planet=String(payload.message||'').match(/\b(Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto)\b/i)?.[1];
  const name=planet?Object.keys(chart.placements).find(p=>p.toLowerCase()===planet.toLowerCase()):null;
  if(name){
    const p=chart.placements[name],sign=SIGNS[p.sign];
    return `${name} is in ${p.sign} in house ${p.house} at ${p.degree} degrees. ${sign?.themes ? `The placement emphasizes ${sign.themes}.` : ''} It is ${p.dignity==='peregrine'?'not in one of its traditional dignities':`in ${p.dignity}`}. The exact meaning is strongest when we connect it to its ruling planet and major aspects.`;
  }
  if(chart.aspects?.length){
    const a=chart.aspects.slice(0,3).map(x=>`${x.from} ${x.name.toLowerCase()} ${x.to}`).join('; ');
    return `Your strongest natal themes begin with these major aspects: ${a}. Each pattern is a tension or talent, not a fixed outcome.`;
  }
  return `Your chart has ${HOUSES[chart.ascendant?.house||1]} emphasized through the Ascendant in ${chart.ascendant?.sign}. I would keep the interpretation grounded in the chart, not in a single sign.`;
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
