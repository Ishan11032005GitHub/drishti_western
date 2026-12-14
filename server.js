const http=require('http');
const fs=require('fs');
const path=require('path');
const {URL}=require('url');
const {calculateNatal,calculateTransit}=require('./src/astrology/chart-engine');
const {findTransitTimeline}=require('./src/astrology/transit-timeline');
const {createConsultation}=require('./src/ai/consultation-engine');
const {catalogForPrompt}=require('./src/jeevaniti-catalog');

for(const envFile of ['.env.local','.env']){
  const file=path.resolve(__dirname,envFile);
  if(!fs.existsSync(file))continue;
  for(const line of fs.readFileSync(file,'utf8').split(/\r?\n/)){
    const match=line.match(/^([A-Z0-9_]+)=(.*)$/);if(!match||process.env[match[1]])continue;
    process.env[match[1]]=match[2].replace(/^['"]|['"]$/g,'');
  }
}
const port=Number(process.env.PORT||8082);
const root=__dirname;
function json(res,status,data){const body=JSON.stringify(data);res.writeHead(status,{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body),'Cache-Control':'no-store'});res.end(body)}
function readJson(req){
  return new Promise((resolve,reject)=>{
    let body='';req.on('data',chunk=>{body+=chunk;if(body.length>262144){reject(Object.assign(new Error('Request exceeds 256 KB'),{statusCode:413}))}});req.on('end',()=>{try{resolve(body?JSON.parse(body):{})}catch{reject(Object.assign(new Error('Malformed JSON'),{statusCode:400}))}});
  });
}
function staticFile(url){
  const pathname=url.pathname==='/'?'index.html':url.pathname.replace(/^\/+/,'');
  const allowed=new Set(['index.html','app.js','styles.css','consultation-policy.js','knowledge.js','favicon.svg','auth.js','auth-config.js','live-voice.js','live-voice.css','enhancements.js','enhancements.css','birth-parser.js']);
  return allowed.has(pathname)?path.join(root,pathname):null;
}

const geoCache=new Map();
function tzOffset(dob,time,timeZone){
  try{
    const[y,m,d]=dob.split('-').map(Number),[h,mi]=String(time||'12:00').split(':').map(Number),anchor=Date.UTC(y,m-1,d,h,mi);
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(anchor)).map(x=>[x.type,x.value]));
    const off=(Date.UTC(+parts.year,+parts.month-1,+parts.day,+parts.hour,+parts.minute)-anchor)/3600000;
    return Number.isFinite(off)?off:null;
  }catch{return null}
}
async function geocode(query){
  const key=query.toLowerCase();if(geoCache.has(key))return geoCache.get(key);
  const url=new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.searchParams.set('name',query);url.searchParams.set('count','10');url.searchParams.set('language','en');url.searchParams.set('format','json');
  const response=await fetch(url,{signal:AbortSignal.timeout(8000)});
  if(!response.ok)return null;
  const results=(await response.json()).results||[];
  geoCache.set(key,results);return results;
}
// Any typed birthplace (e.g. "Gonda, Uttar Pradesh") is geocoded so charts never fail on a short city list.
async function withResolvedPlace(raw){
  if(!raw||(raw.latitude!==undefined&&raw.latitude!==''&&raw.longitude!==undefined&&raw.longitude!==''))return{input:raw,resolvedPlace:null};
  const place=String(raw.place||'').trim();if(place.length<2)return{input:raw,resolvedPlace:null};
  const words=place.toLowerCase().split(/[\s,]+/).filter(Boolean);
  for(const q of[place,place.split(',')[0].trim(),place.split(/\s+/)[0]].filter((v,i,a)=>v.length>=2&&a.indexOf(v)===i)){
    let results;try{results=await geocode(q)}catch{return{input:raw,resolvedPlace:null}}
    if(!results?.length)continue;
    const match=results.find(r=>words.slice(1).some(w=>[r.admin1,r.admin2,r.country].filter(Boolean).join(' ').toLowerCase().includes(w)))||results.find(r=>r.country_code==='IN')||results[0];
    const offset=raw.utcOffset!==undefined?null:tzOffset(raw.dob||raw.date,raw.time,match.timezone);
    const label=[match.name,match.admin1,match.country].filter(Boolean).join(', ');
    return{input:{...raw,latitude:match.latitude,longitude:match.longitude,...(offset!==null?{utcOffset:offset}:{})},resolvedPlace:{label,latitude:match.latitude,longitude:match.longitude,timeZone:match.timezone}};
  }
  return{input:raw,resolvedPlace:null};
}
async function handle(req,res,url){
  if(req.url.startsWith('/api/')){
    try{
      if(req.method==='POST'&&url.pathname==='/api/realtime/token'){const r=await require('./src/live-token').mintLiveToken(process.env.GEMINI_API_KEY,req.socket.remoteAddress);return json(res,r.status,r.body)}
      if(req.method==='GET'&&url.pathname==='\/api\/health')return json(res,200,{ok:true,status:'healthy',calculation:'tropical-western',features:{natal:true,aspects:true,transits:true,semantic:Boolean(process.env.GEMINI_API_KEY),persistence:Boolean(process.env.DATABASE_URL)}});
      if(req.method==='GET'&&url.pathname==='\/api\/features')return json(res,200,{natal:true,aspects:true,transits:true,divisionalCharts:false,vedicRules:false,semantic:Boolean(process.env.GEMINI_API_KEY),productionAccounts:Boolean(process.env.DATABASE_URL)});
      if(req.method==='POST'&&url.pathname==='\/api\/chart'){const{input,resolvedPlace}=await withResolvedPlace(await readJson(req));return json(res,200,{ok:true,chart:await calculateNatal(input,{rootDir:root}),resolvedPlace})}
      if(req.method==='POST'&&url.pathname==='\/api\/transits'){
        const raw=(await withResolvedPlace(await readJson(req))).input,snapshot=await calculateTransit(raw,{rootDir:root});
        let timeline=null;
        if(raw.startDate&&raw.endDate){
          timeline=await findTransitTimeline({startDate:raw.startDate,endDate:raw.endDate,utcOffset:Number(raw.utcOffset||0),place:raw.place,latitude:raw.latitude,longitude:raw.longitude,focusPlanets:raw.focusPlanets||[],natalPlacements:raw.natalPlacements||{},rootDir:root});
        }
        return json(res,200,{ok:true,snapshot,timeline});
      }
      if(req.method==='POST'&&url.pathname==='\/api\/consultation'){
        const raw=await readJson(req);
        try{const answer=await createConsultation({...raw,jeevaniti:catalogForPrompt(),geminiApiKey:process.env.GEMINI_API_KEY,geminiModel:process.env.GEMINI_MODEL||'gemini-2.0-flash',aiTimeoutMs:Number(process.env.AI_TIMEOUT_MS||30000)});return json(res,200,{ok:true,...answer})}
        catch(error){console.error('Consultation AI unavailable:',error.message);return json(res,200,{ok:true,answer:'I could not verify a semantic response right now. I can still explain the calculated placements and traditional possibilities shown in your chart.',source:'safe-fallback',confidence:'low'})}
      }
      return json(res,404,{ok:false,error:'Not found'});
    }catch(error){console.error(error);return json(res,error.statusCode||422,{ok:false,error:error.message})}
  }
  const file=staticFile(url);
  if(!file||!fs.existsSync(file))return json(res,404,{ok:false,error:'Not found'});
  const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});
  fs.createReadStream(file).pipe(res);
}
const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost');handle(req,res,url)});
server.on('error',error=>{if(error.code==='EADDRINUSE'){console.error(`Port ${port} is already in use.`);process.exitCode=1}else throw error});
server.listen(port,()=>console.log(`Jeevaniti Western AI listening on http://localhost:${port}`));
