const http=require('http');
const fs=require('fs');
const path=require('path');
const {URL}=require('url');
const {calculateNatal,calculateTransit}=require('./src/astrology/chart-engine');
const {findTransitTimeline}=require('./src/astrology/transit-timeline');
const {createConsultation,fallbackAnswer}=require('./src/ai/consultation-engine');
const {createAccounts}=require('./src/platform/accounts');
const {searchLocations,prepareBirth}=require('./src/platform/geocode');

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
    let body='';req.on('data',chunk=>{body+=chunk;if(body.length>65536){reject(Object.assign(new Error('Request exceeds 64 KB'),{statusCode:413}))}});req.on('end',()=>{try{resolve(body?JSON.parse(body):{})}catch{reject(Object.assign(new Error('Malformed JSON'),{statusCode:400}))}});
  });
}
function staticFile(url){
  const pathname=url.pathname==='/'?'index.html':url.pathname.replace(/^\/+/,'');
  const allowed=new Set(['index.html','app.js','styles.css','consultation-policy.js','knowledge.js','favicon.svg','birth-parser.js','mode-bridge.js','device-vault.js','chat-format.js','voice-agent.js','live-voice.js','video-call.js','talking-face.js','astrologer-intent.js','faces/james.jpg','faces/claire.jpg','faces/landmarks.json','faces/lip-text.js','faces/mesh-face.js','faces/face-articulator.js','faces/mesh-portrait.js','live-voice.css','live-init.js','jeevaniti-theme.css','jeevaniti-ui.js']);
  return allowed.has(pathname)?path.join(root,pathname):null;
}
const accountsReady=createAccounts({readJson,json}).catch(error=>{console.error('Accounts unavailable:',error.message);return null});
async function handle(req,res,url){
  if(req.url.startsWith('/api/')){
    try{
      const accounts=await accountsReady;if(accounts&&await accounts(req,res,url))return;
      if(req.method==='GET'&&url.pathname==='/api/jeevaniti/astrologer'){try{const a=await require('./src/jeevaniti-catalog').findAstrologer(String(url.searchParams.get('name')||'').slice(0,120));return json(res,200,{ok:true,astrologer:a?{name:a.name,url:a.url,specialities:a.specialities}:null})}catch{return json(res,502,{ok:false,error:'Directory unavailable.'})}}
      if(req.method==='GET'&&url.pathname==='/api/jeevaniti/recommend'){try{return json(res,200,{ok:true,astrologers:(await require('./src/jeevaniti-catalog').recommend({topic:String(url.searchParams.get('topic')||'').slice(0,200),kind:'astrologer',limit:2})).astrologers})}catch{return json(res,502,{ok:false,error:'List unavailable.'})}}
      if(req.method==='POST'&&url.pathname==='/api/realtime/token'){const r=await require('./src/live-token').mintLiveToken(process.env.GEMINI_API_KEY,req.socket.remoteAddress,(await readJson(req))?.voice);return json(res,r.status,r.body)}
      if(req.method==='GET'&&url.pathname==='\/api\/health')return json(res,200,{ok:true,status:'healthy',calculation:'tropical-western',features:{natal:true,aspects:true,transits:true,semantic:Boolean(process.env.GEMINI_API_KEY),persistence:Boolean(process.env.DATABASE_URL)},database:accounts?await accounts.health():{enabled:false,database:'not configured'}});
      if(req.method==='GET'&&url.pathname==='\/api\/features')return json(res,200,{natal:true,aspects:true,transits:true,divisionalCharts:false,vedicRules:false,semantic:Boolean(process.env.GEMINI_API_KEY),productionAccounts:Boolean(process.env.DATABASE_URL)});
      if(req.method==='GET'&&url.pathname==='/api/locations'){const query=String(url.searchParams.get('q')||'').trim();if(query.length<2)return json(res,200,{ok:true,locations:[]});if(query.length>100)return json(res,422,{ok:false,error:'City search is too long.'});return json(res,200,{ok:true,locations:await searchLocations(query)})}
      if(req.method==='POST'&&url.pathname==='\/api\/chart'){const body=await readJson(req),asked=String(body.place||'').split(',')[0].trim(),raw=await prepareBirth(body);const chart=await calculateNatal(raw,{rootDir:root});return json(res,200,{ok:true,chart,resolved:{place:raw.place,latitude:raw.latitude,longitude:raw.longitude,timezone:raw.timezone||null,utcOffset:raw.utcOffset??null,approximate:Boolean(raw.placeApproximate),asked:raw.placeApproximate?asked:undefined}})}
      if(req.method==='POST'&&url.pathname==='\/api\/transits'){
        const input=await readJson(req);
        if(input.astrologyMode&&input.astrologyMode!=='western')throw Object.assign(new Error('This endpoint calculates Western tropical transits only; use the Vedic service for sidereal calculations.'),{statusCode:409});
        const raw=await prepareBirth(input),snapshot=await calculateTransit(raw,{rootDir:root});
        let timeline=null;
        if(raw.startDate&&raw.endDate){
          timeline=await findTransitTimeline({startDate:raw.startDate,endDate:raw.endDate,utcOffset:Number(raw.utcOffset||0),place:raw.place,latitude:raw.latitude,longitude:raw.longitude,focusPlanets:raw.focusPlanets||[],natalPlacements:raw.natalPlacements||{},rootDir:root});
        }
        return json(res,200,{ok:true,astrologyMode:'western',zodiac:'tropical',houseSystem:'Placidus',calculatedAtUtc:new Date().toISOString(),snapshot,timeline});
      }
      if(req.method==='POST'&&url.pathname==='\/api\/consultation'){
        const raw=await readJson(req);
        try{const answer=await createConsultation({...raw,geminiApiKey:process.env.GEMINI_API_KEY,geminiModel:process.env.GEMINI_MODEL||'gemini-2.0-flash',aiTimeoutMs:Number(process.env.AI_TIMEOUT_MS||30000)});return json(res,200,{ok:true,...answer})}
        catch(error){console.error('Consultation AI unavailable:',error.message);return json(res,200,{ok:true,answer:fallbackAnswer(raw),source:'deterministic-fallback',confidence:'medium'})}
      }
      return json(res,404,{ok:false,error:'Not found'});
    }catch(error){console.error(error);return json(res,error.statusCode||422,{ok:false,error:error.message})}
  }
  const file=staticFile(url);
  if(!file||!fs.existsSync(file))return json(res,404,{ok:false,error:'Not found'});
  const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache','Content-Security-Policy':"frame-ancestors 'self' https://drishti-western.onrender.com https://drishti-2oe9.onrender.com https://jeevaniti.com https://www.jeevaniti.com https://*.myshopify.com https://*.shopifypreview.com"});
  fs.createReadStream(file).pipe(res);
}
const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost');handle(req,res,url)});
server.on('error',error=>{if(error.code==='EADDRINUSE'){console.error(`Port ${port} is already in use.`);process.exitCode=1}else throw error});
server.listen(port,()=>console.log(`Jeevaniti Western AI listening on http://localhost:${port}`));
