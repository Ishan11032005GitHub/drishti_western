'use strict';
const {offsetForLocalTime,resolvePlace}=require('../astrology/chart-engine');
const {stateCapital}=require('../astrology/state-capitals');
const {searchOffline}=require('../astrology/offline-cities');
const {fallbackSearch}=require('../astrology/geo-fallback');
const locationCache=new Map();let locationQueue=Promise.resolve(),lastLocationRequest=0;
function searchLocations(query,fetchImpl=fetch){
  const key=query.trim().toLowerCase();
  if(locationCache.has(key))return Promise.resolve(locationCache.get(key));
  locationQueue=locationQueue.catch(()=>{}).then(async()=>{
    const wait=Math.max(0,1000-(Date.now()-lastLocationRequest));if(wait)await new Promise(resolve=>setTimeout(resolve,wait));lastLocationRequest=Date.now();
    const endpoint=new URL('https://geocoding-api.open-meteo.com/v1/search');
    endpoint.searchParams.set('name',query);endpoint.searchParams.set('count','10');endpoint.searchParams.set('language','en');endpoint.searchParams.set('format','json');
    let data={results:[]};
    try{
      const response=await fetchImpl(endpoint,{signal:AbortSignal.timeout(10000),headers:{'User-Agent':'Drishti-Western/1.0','Accept-Language':'en'}});
      if(!response.ok)throw Object.assign(new Error('City search is temporarily unavailable.'),{statusCode:502});
      data=await response.json();
    }catch(error){
      const extra=fetchImpl===fetch?(searchOffline(query).length?searchOffline(query):await fallbackSearch(query)):[];
      if(extra.length){locationCache.set(key,extra);return extra}
      throw error;
    }
    const seen=new Set();
    const locations=(data.results||[]).map(item=>({label:[item.name,item.admin1,item.country].filter((part,index,all)=>part&&all.indexOf(part)===index).join(', '),latitude:Number(item.latitude),longitude:Number(item.longitude),timeZone:item.timezone||'',countryCode:item.country_code||''}))
      .filter(item=>Number.isFinite(item.latitude)&&Number.isFinite(item.longitude)&&!seen.has(item.label)&&seen.add(item.label));
    if(!locations.length&&fetchImpl===fetch){const extra=searchOffline(query).length?searchOffline(query):await fallbackSearch(query);if(extra.length)return extra}
    locationCache.set(key,locations);if(locationCache.size>500)locationCache.delete(locationCache.keys().next().value);
    return locations;
  });
  return locationQueue;
}
async function timezoneForCoordinates(latitude,longitude){
  const response=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&current=temperature_2m&timezone=auto`,{signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new Error(`timezone lookup ${response.status}`);const data=await response.json();return data.timezone||'';
}
async function prepareBirth(raw,search=searchLocations,zoneFor=timezoneForCoordinates){
  const data={...raw},hasCoords=data.latitude!==undefined&&data.longitude!==undefined&&data.latitude!==''&&data.longitude!=='';
  if(!hasCoords&&data.place){
    let known=null;try{known=resolvePlace(data.place)}catch{known=null}
    if(known){data.latitude=known.latitude;data.longitude=known.longitude;data.timezone=data.timezone||known.timezone}
    else{
      const parts=String(data.place).split(',').map(part=>part.trim()).filter(Boolean).filter((part,index,all)=>all.length===1||!/^india$/i.test(part));
      const candidates=parts.length?parts:[String(data.place).trim()];
      let found=null,lookupFailed=false;
      for(let index=0;index<candidates.length&&!found;index+=1){
        const query=candidates[index],rest=candidates.slice(index+1).join(' ').toLowerCase(),capital=stateCapital(query);
        let list=[];
        if(capital)list=[{...capital,timeZone:capital.timeZone}];
        else{
          try{try{list=await search(query)}catch{await new Promise(resolve=>setTimeout(resolve,400));list=await search(query)}}
          catch(error){lookupFailed=true;continue}
        }
        list=[...list].sort((a,b)=>(b.countryCode==='IN')-(a.countryCode==='IN'));
        const match=(rest&&list.find(item=>rest.split(/\s+/).every(word=>item.label.toLowerCase().includes(word))))||list[0];
        if(match)found={match,approximate:index>0||Boolean(match.approximate)};
      }
      if(!found&&lookupFailed)throw Object.assign(new Error('I could not look up that city right now. Please try again in a moment.'),{statusCode:502});
      if(!found)throw Object.assign(new Error(`Birthplace “${data.place}” was not found. Try city, state or country.`),{statusCode:422});
      const {match}=found;
      data.latitude=match.latitude;data.longitude=match.longitude;data.timezone=match.timeZone;data.place=match.label;
      if(found.approximate)data.placeApproximate=true;
    }
  }
  if(hasCoords&&data.utcOffset===undefined&&!data.timezone){
    let zone='';try{zone=await zoneFor(Number(data.latitude),Number(data.longitude))}catch{zone=''}
    const lat=Number(data.latitude),lon=Number(data.longitude);
    if(!zone&&lat>=6&&lat<=36&&lon>=68&&lon<=97.5)zone='Asia/Kolkata';
    if(!zone)throw Object.assign(new Error('I could not work out the timezone for those coordinates, so I will not guess it. Please send the birthplace as a city name instead.'),{statusCode:422});
    data.timezone=zone;
  }
  if(data.utcOffset===undefined&&data.timezone&&data.dob&&data.time)data.utcOffset=offsetForLocalTime(data.timezone,data.dob,data.time);
  return data;
}

module.exports={searchLocations,prepareBirth};
