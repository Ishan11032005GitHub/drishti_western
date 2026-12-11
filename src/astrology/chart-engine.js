const path=require('path');
const {ZODIAC,RULERS,PLANETS,CITIES}=require('./constants');

let swissPromise;
const norm=x=>((x%360)+360)%360;
async function getSwiss(rootDir){
  if(!swissPromise) swissPromise=(async()=>{
    const {Astrosk,SE}=await import('astrosk-wasm');
    const swe=await Astrosk.init();
    await swe.setEphePath(path.join(rootDir,'node_modules','astrosk-wasm','deps','ephe'));
    return{swe,SE};
  })();
  return swissPromise;
}
function resolvePlace(place,lat,lon){
  if(lat!==undefined&&lon!==undefined&&lat!==''&&lon!==''&&Number.isFinite(+lat)&&Number.isFinite(+lon)){
    return{latitude:+lat,longitude:+lon,source:'provided coordinates'};
  }
  const key=Object.keys(CITIES).find(name=>String(place||'').toLowerCase().includes(name));
  if(!key) throw new Error('Birthplace not recognized. Enter latitude and longitude.');
  return{latitude:CITIES[key][0],longitude:CITIES[key][1],timezone:CITIES[key][2],source:`${key} city coordinates`};
}
function timezoneOffsetAt(timezone,instant){
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:timezone,timeZoneName:'longOffset'}).formatToParts(instant);
  const name=parts.find(part=>part.type==='timeZoneName')?.value||'GMT';
  const match=name.match(/^GMT([+-])(\d{2})(?::(\d{2}))?$/);
  if(!match)return 0;
  return(Number(match[2])+Number(match[3]||0)/60)*(match[1]=='-'?-1:1);
}
function offsetForLocalTime(timezone,dob,time){
  if(!timezone)return 0;
  const local=new Date(`${dob}T${time}:00Z`);
  let offset=timezoneOffsetAt(timezone,local);
  const utc=new Date(local.getTime()-offset*3600000);
  offset=timezoneOffsetAt(timezone,utc);
  return offset;
}
function validateBirth(raw){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(raw.dob||''))) throw new Error('Date of birth must use YYYY-MM-DD.');
  if(!/^\d{2}:\d{2}$/.test(String(raw.time||''))) throw new Error('Birth time must use HH:MM.');
  const date=new Date(`${raw.dob}T${raw.time}:00Z`);
  if(Number.isNaN(date.getTime())) throw new Error('Birth date/time is invalid.');
  const offset=Number(raw.utcOffset??0);
  if(!Number.isFinite(offset)||offset<-14||offset>14) throw new Error('UTC offset must be between -14 and 14.');
  return{...raw,utcOffset:offset};
}
function houseFor(longitude,asc){
  return ((Math.floor(norm(longitude)/30)-Math.floor(norm(asc)/30)+12)%12)+1;
}
function cuspsHouse(longitude,cusps){
  if(!Array.isArray(cusps)||cusps.length<13)return null;
  const l=norm(longitude);
  for(let house=1;house<=12;house++){
    const start=norm(cusps[house]),end=norm(cusps[house===12?1:house+1]);
    if(start<=end?l>=start&&l<end:l>=start||l<end)return house;
  }
  return 1;
}
function signData(longitude){
  const normalized=norm(longitude),index=Math.floor(normalized/30);
  return{longitude:+normalized.toFixed(6),sign:ZODIAC[index],signIndex:index,degree:+(normalized%30).toFixed(4)};
}
function dignityFor(planet,sign){
  const domiciles={
    Sun:['Leo'],Moon:['Cancer'],Mercury:['Gemini','Virgo'],Venus:['Taurus','Libra'],Mars:['Aries','Scorpio'],
    Jupiter:['Sagittarius','Pisces'],Saturn:['Capricorn','Aquarius'],Uranus:['Aquarius'],Neptune:['Pisces'],Pluto:['Scorpio']
  };
  const domicile=domiciles[planet]||[];
  const exaltation={Sun:'Aries',Moon:'Taurus',Mercury:'Virgo',Venus:'Pisces',Mars:'Capricorn',Jupiter:'Cancer',Saturn:'Libra'}[planet];
  const detriments=Object.fromEntries(Object.entries(domiciles).map(([p,signs])=>[p,signs.map(s=>ZODIAC[(ZODIAC.indexOf(s)+6)%12])]));
  if(exaltation===sign)return'exaltation';
  if(domicile.includes(sign))return'domicile';
  if(detriments[planet]?.includes(sign))return'detriment';
  const fall={Sun:'Libra',Moon:'Scorpio',Mercury:'Pisces',Venus:'Virgo',Mars:'Cancer',Jupiter:'Capricorn',Saturn:'Aries'}[planet];
  return fall===sign?'fall':'peregrine';
}
function zodiacAspect(a,b){
  const ASPECTS=[
    {name:'Conjunction',angle:0,orb:8},
    {name:'Sextile',angle:60,orb:6},
    {name:'Square',angle:90,orb:7},
    {name:'Trine',angle:120,orb:8},
    {name:'Opposition',angle:180,orb:8}
  ];
  let best=null,diff0=Math.abs(norm(a-b));
  const diff=Math.min(diff0,360-diff0);
  for(const aspect of ASPECTS){
    const delta=Math.abs(diff-aspect.angle);
    if(delta<=aspect.orb&&(!best||delta<best.delta))best={...aspect,orbUsed:+delta.toFixed(4),delta};
  }
  if(!best)return null;
  const {delta,...result}=best;
  return result;
}
async function calculateNatal(raw,options={}){
  const data=validateBirth(raw),place=resolvePlace(data.place,data.latitude,data.longitude);
  const utcOffset=raw.utcOffset===undefined?offsetForLocalTime(place.timezone,data.dob,data.time):data.utcOffset;
  const rootDir=options.rootDir||path.resolve(__dirname,'../..');
  const{swe,SE}=await getSwiss(rootDir);
  const local=new Date(`${data.dob}T${data.time}:00Z`);
  const utc=new Date(local.getTime()-utcOffset*3600000);
  const jd=swe.julday(utc.getUTCFullYear(),utc.getUTCMonth()+1,utc.getUTCDate(),utc.getUTCHours()+utc.getUTCMinutes()/60+utc.getUTCSeconds()/3600);
  const flags=SE.FLG.SWIEPH|SE.FLG.NONUT|SE.FLG.SPEED|SE.FLG.TRUEPOS;
  const houses=swe.housesEx(jd,SE.FLG.SWIEPH|SE.FLG.NONUT,place.latitude,place.longitude,'P');
  const cusps=houses.cusps;
  const asc=norm(houses.ascmc[0]);
  const ids={Sun:SE.SUN,Moon:SE.MOON,Mercury:SE.MERCURY,Venus:SE.VENUS,Mars:SE.MARS,Jupiter:SE.JUPITER,Saturn:SE.SATURN,Uranus:SE.URANUS,Neptune:SE.NEPTUNE,Pluto:SE.PLUTO};
  const placements={};
  for(const[name,id]of Object.entries(ids)){
    const result=swe.calcUt(jd,id,flags),base=signData(result.longitude);
    placements[name]={...base,house:cuspsHouse(base.longitude,cusps)||houseFor(base.longitude,asc),speed:+result.longitudeSpeed.toFixed(6),retrograde:+result.longitudeSpeed<0,dignity:dignityFor(name,base.sign)};
  }
  const northResult=swe.calcUt(jd,SE.MEAN_NODE,flags),north=northResult.longitude;
  for(const[name,longitude]of [['North Node',north],['South Node',norm(north+180)]]){
    const base=signData(longitude);
    placements[name]={...base,house:cuspsHouse(base.longitude,cusps)||houseFor(base.longitude,asc),speed:+(name==='North Node'?northResult.longitudeSpeed:-northResult.longitudeSpeed).toFixed(6),retrograde:true,dignity:'node'};
  }
  const aspects=[];
  const names=Object.keys(placements);
  for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++){
    const from=names[i],to=names[j],aspect=zodiacAspect(placements[from].longitude,placements[to].longitude);
    if(aspect){
      const faster=placements[from].speed-placements[to].speed;
      aspects.push({from,to,...aspect,applying:faster!==0&&Math.sign(faster)===Math.sign(norm(placements[to].longitude-placements[from].longitude)-180)});
    }
  }
  const ascSign=signData(asc),midheavenSign=signData(norm(houses.ascmc[1]));
  return{
    schemaVersion:'western-chart-1.0.0',rulesVersion:'tropical-placidus-1.0.0',
    engine:'Swiss Ephemeris WASM - tropical zodiac - Placidus houses',
    utc:utc.toISOString(),julianDay:+jd.toFixed(8),coordinates:place,
    conventions:{zodiac:'Tropical',houseSystem:'Placidus',nodes:'Mean Node',aspects:'Major Ptolemaic aspects'},
    ascendant:{...ascSign,house:1,sign:ascSign.sign,ruler:RULERS[ascSign.sign]},
    midheaven:{...midheavenSign,sign:midheavenSign.sign,ruler:RULERS[midheavenSign.sign]},
    placements,aspects,
    houses:Array.from({length:12},(_,i)=>({house:i+1,longitude:+norm(cusps[i+1]).toFixed(6),sign:signData(cusps[i+1]).sign})),
    PLANETS
  };
}
async function calculateTransit(raw,options={}){
  const data=validateBirth({dob:raw.date||raw.dob,time:raw.time||'12:00',utcOffset:raw.utcOffset??0,place:raw.place,latitude:raw.latitude,longitude:raw.longitude});
  const rootDir=options.rootDir||path.resolve(__dirname,'../..');
  const place=resolvePlace(data.place,data.latitude,data.longitude);
  const{swe,SE}=await getSwiss(rootDir);
  const local=new Date(`${data.dob}T${data.time}:00Z`);
  const utc=new Date(local.getTime()-data.utcOffset*3600000);
  const jd=swe.julday(utc.getUTCFullYear(),utc.getUTCMonth()+1,utc.getUTCDate(),utc.getUTCHours()+utc.getUTCMinutes()/60);
  const flags=SE.FLG.SWIEPH|SE.FLG.NONUT|SE.FLG.SPEED|SE.FLG.TRUEPOS;
  const houses=swe.housesEx(jd,SE.FLG.SWIEPH|SE.FLG.NONUT,place.latitude,place.longitude,'P');
  const cusps=houses.cusps;
  const ids={Sun:SE.SUN,Moon:SE.MOON,Mercury:SE.MERCURY,Venus:SE.VENUS,Mars:SE.MARS,Jupiter:SE.JUPITER,Saturn:SE.SATURN,Uranus:SE.URANUS,Neptune:SE.NEPTUNE,Pluto:SE.PLUTO};
  const placements={};
  for(const[name,id]of Object.entries(ids)){
    const result=swe.calcUt(jd,id,flags),base=signData(result.longitude);
    placements[name]={...base,house:cuspsHouse(base.longitude,cusps)||houseFor(base.longitude,norm(houses.ascmc[0])),speed:+result.longitudeSpeed.toFixed(6),retrograde:+result.longitudeSpeed<0};
  }
  const northResult=swe.calcUt(jd,SE.MEAN_NODE,flags),asc=norm(houses.ascmc[0]);
  for(const[name,longitude]of [['North Node',northResult.longitude],['South Node',norm(northResult.longitude+180)]]){
    const base=signData(longitude);
    placements[name]={...base,house:cuspsHouse(base.longitude,cusps)||houseFor(base.longitude,asc),speed:+(name==='North Node'?northResult.longitudeSpeed:-northResult.longitudeSpeed).toFixed(6),retrograde:true};
  }
  return{
    schemaVersion:'western-transit-1.0.0',type:'western-transit-snapshot',
    engine:'Swiss Ephemeris WASM - tropical zodiac - Placidus houses',
    targetUtc:utc.toISOString(),julianDay:+jd.toFixed(8),coordinates:place,
    ascendant:{...signData(asc),house:1,ruler:RULERS[signData(asc).sign]},
    placements,
    houses:Array.from({length:12},(_,i)=>({house:i+1,longitude:+norm(cusps[i+1]).toFixed(6),sign:signData(cusps[i+1]).sign}))
  };
}
module.exports={calculateNatal,calculateTransit,resolvePlace,offsetForLocalTime,validateBirth,signData,zodiacAspect,dignityFor,houseFor};
