const path=require('path');
const {ZODIAC}=require('./constants');
const norm=x=>((x%360)+360)%360;

async function findTransitTimeline({startDate,endDate,utcOffset=0,place,latitude,longitude,focusPlanets=[],natalPlacements={},rootDir=path.resolve(__dirname,'../..')}) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(startDate)||!/^\d{4}-\d{2}-\d{2}$/.test(endDate)) throw new Error('Start and end dates must use YYYY-MM-DD.');
  const start=new Date(`${startDate}T00:00:00Z`),end=new Date(`${endDate}T00:00:00Z`);
  if(Number.isNaN(start.getTime())||Number.isNaN(end.getTime())||end<=start) throw new Error('Transit date range is invalid.');
  if((end-start)>5*365.2425*86400000) throw new Error('Transit date range cannot exceed five years.');
  const {Astrosk,SE}=await import('astrosk-wasm');
  const swe=await Astrosk.init();
  await swe.setEphePath(path.join(rootDir,'node_modules','astrosk-wasm','deps','ephe'));
  const ids={Sun:SE.SUN,Moon:SE.MOON,Mercury:SE.MERCURY,Venus:SE.VENUS,Mars:SE.MARS,Jupiter:SE.JUPITER,Saturn:SE.SATURN,Uranus:SE.URANUS,Neptune:SE.NEPTUNE,Pluto:SE.PLUTO};
  const selected=[...new Set(focusPlanets)].filter(p=>ids[p]);
  const planets=selected.length?selected:Object.keys(ids);
  const flags=SE.FLG.SWIEPH|SE.FLG.NONUT|SE.FLG.SPEED|SE.FLG.TRUEPOS;
  const jdAt=ms=>{const d=new Date(ms);return swe.julday(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate(),d.getUTCHours()+d.getUTCMinutes()/60)};
  const position=(planet,ms)=>{
    const r=swe.calcUt(jdAt(ms),ids[planet],flags);
    return{longitude:norm(r.longitude),speed:+r.longitudeSpeed.toFixed(8)};
  };
  const events=[],step=86400000;
  const refine=(planet,leftMs,rightMs,predicate)=>{
    let lo=leftMs,hi=rightMs;
    for(let i=0;i<28;i++){const mid=lo+(hi-lo)/2;if(predicate(planet,mid))hi=mid;else lo=mid}
    return lo+(hi-lo)/2;
  };
  for(const planet of planets){
    let previous=position(planet,start.getTime()),previousSign=Math.floor(previous.longitude/30);
    for(let ms=start.getTime()+step;ms<=end.getTime();ms+=step){
      const current=position(planet,ms),sign=Math.floor(current.longitude/30);
      if(sign!==previousSign){
        const at=refine(planet,ms-step,ms,(p,probe)=>{
          const probePos=position(p,probe);
          return Math.floor(probePos.longitude/30)!==previousSign;
        });
        events.push({type:'sign-ingress',planet,from:ZODIAC[previousSign],to:ZODIAC[sign],at:new Date(at+utcOffset*3600000).toISOString(),direction:((sign-previousSign+12)%12===1)?'direct':'retrograde'});
        previousSign=sign;
      }
      if(previous.speed*current.speed<0){
        const at=refine(planet,ms-step,ms,(p,probe)=>{
          const left=position(p,ms-step).speed,right=position(p,probe).speed;
          return left*right<=0;
        });
        const speed=position(planet,at).speed;
        events.push({type:'station',planet,direction:speed<0?'retrograde':'direct',at:new Date(at+utcOffset*3600000).toISOString(),sign:ZODIAC[Math.floor(position(planet,at).longitude/30)]});
      }
      previous=current;
    }
  }
  for(const planet of planets){
    const natal=natalPlacements[planet];
    if(!natal)continue;
    let previousDistance=180;
    for(let ms=start.getTime();ms<=end.getTime();ms+=43200000){
      const longitude=position(planet,ms).longitude;
      const distance=Math.min(norm(longitude-natal.longitude),360-norm(longitude-natal.longitude));
      if(previousDistance>0.25&&distance<=0.25){
        const at=refine(planet,ms-43200000,ms,(p,probe)=>{
          const l=position(p,probe).longitude;
          return Math.min(norm(l-natal.longitude),360-norm(l-natal.longitude))<=0.25;
        });
        events.push({type:'natal-conjunction',planet,natalPlanet:planet,at:new Date(at+utcOffset*3600000).toISOString(),sign:ZODIAC[Math.floor(position(planet,at).longitude/30)]});
      }
      previousDistance=distance;
    }
  }
  events.sort((a,b)=>a.at.localeCompare(b.at)||a.planet.localeCompare(b.planet));
  return{schemaVersion:'western-transit-timeline-1.0.0',startDate,endDate,utcOffset,focusPlanets:planets,eventCount:events.length,events};
}
module.exports={findTransitTimeline};
