'use strict';
const {offsetForLocalTime,resolvePlace}=require('../astrology/chart-engine');
const locationCache=new Map();let locationQueue=Promise.resolve(),lastLocationRequest=0;
function searchLocations(query,fetchImpl=fetch){
  const key=query.trim().toLowerCase();
  if(locationCache.has(key))return Promise.resolve(locationCache.get(key));
  locationQueue=locationQueue.catch(()=>{}).then(async()=>{
    const wait=Math.max(0,1000-(Date.now()-lastLocationRequest));if(wait)await new Promise(resolve=>setTimeout(resolve,wait));lastLocationRequest=Date.now();
    const endpoint=new URL('https://geocoding-api.open-meteo.com/v1/search');
    endpoint.searchParams.set('name',query);endpoint.searchParams.set('count','10');endpoint.searchParams.set('language','en');endpoint.searchParams.set('format','json');
    const response=await fetchImpl(endpoint,{signal:AbortSignal.timeout(10000),headers:{'User-Agent':'Drishti-Western/1.0','Accept-Language':'en'}});
    if(!response.ok)throw Object.assign(new Error('City search is temporarily unavailable.'),{statusCode:502});
    const data=await response.json(),seen=new Set();
    const locations=(data.results||[]).map(item=>({label:[item.name,item.admin1,item.country].filter((part,index,all)=>part&&all.indexOf(part)===index).join(', '),latitude:Number(item.latitude),longitude:Number(item.longitude),timeZone:item.timezone||'',countryCode:item.country_code||''}))
      .filter(item=>Number.isFinite(item.latitude)&&Number.isFinite(item.longitude)&&!seen.has(item.label)&&seen.add(item.label));
    locationCache.set(key,locations);if(locationCache.size>500)locationCache.delete(locationCache.keys().next().value);
    return locations;
  });
  return locationQueue;
}
async function prepareBirth(raw,search=searchLocations){
  const data={...raw},hasCoords=data.latitude!==undefined&&data.longitude!==undefined&&data.latitude!==''&&data.longitude!=='';
  if(!hasCoords&&data.place){
    let known=null;try{known=resolvePlace(data.place)}catch{known=null}
    if(known){data.latitude=known.latitude;data.longitude=known.longitude;data.timezone=data.timezone||known.timezone}
    else{
      const parts=String(data.place).split(',').map(part=>part.trim()).filter(Boolean),rest=parts.slice(1).join(' ').toLowerCase();
      let list=[];try{list=await search(parts[0]||data.place)}catch(error){throw Object.assign(new Error('I could not look up that city right now. Please try again in a moment.'),{statusCode:502})}
      list=[...list].sort((a,b)=>(b.countryCode==='IN')-(a.countryCode==='IN'));
      const match=(rest&&list.find(item=>rest.split(/\s+/).every(word=>item.label.toLowerCase().includes(word))))||list[0];
      if(!match)throw Object.assign(new Error(`Birthplace “${data.place}” was not found. Try city, state or country.`),{statusCode:422});
      data.latitude=match.latitude;data.longitude=match.longitude;data.timezone=match.timeZone;data.place=match.label;
    }
  }
  if(data.utcOffset===undefined&&data.timezone&&data.dob&&data.time)data.utcOffset=offsetForLocalTime(data.timezone,data.dob,data.time);
  return data;
}

module.exports={searchLocations,prepareBirth};
