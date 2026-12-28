const $=selector=>document.querySelector(selector);
let chart=null,transits=null,timeline=null;
let history=[],birthPayload=null,busy=false;
const makeId=()=>globalThis.crypto?.randomUUID?.()||'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16)});
const WELCOME='**Welcome to your Western chart guide.**\n\n**To start, send:**\n- **Name**\n- **Date of birth**\n- **Exact time of birth**\n- **Place of birth** (city, state)\n\nFor example: “Asha Verma, 12 April 1992, 8:30 AM, Raipur”. Or just ask a general Western astrology question.';
const blankSession=()=>({id:makeId(),title:'New consultation',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),messages:[],history:[],payload:null,chart:null});
const repairSession=item=>{const s=item&&typeof item==='object'?item:blankSession();if(!s.id)s.id=makeId();if(!s.title)s.title='New consultation';if(!s.createdAt)s.createdAt=new Date().toISOString();if(!s.updatedAt)s.updatedAt=s.createdAt;if(!Array.isArray(s.messages))s.messages=[];if(!Array.isArray(s.history))s.history=[];if(!s.payload||typeof s.payload!=='object')s.payload=null;if(!s.chart||typeof s.chart!=='object')s.chart=null;return s};
const bridgeOpen=window.DrishtiBridge?DrishtiBridge.adopt('westernToken','westernEmail'):{open:''};
// Signed in: the account's chats are kept only for this tab (the account is the source). Not signed in: chats stay in this browser only.
const CHAT_KEYS=['westernSessions','westernActiveSession'];
const chatStore=()=>{try{return sessionStorage.getItem('westernToken')?sessionStorage:localStorage}catch{return localStorage}};
const readStore=(key,fallback)=>{try{const value=JSON.parse(chatStore().getItem(key)||'null');return value??fallback}catch{return fallback}};
let sessions=readStore('westernSessions',null);
sessions=Array.isArray(sessions)&&sessions.length?sessions.map(repairSession):[blankSession()];
const reloading=(()=>{try{const seen=sessionStorage.getItem('westernTab')==='1';sessionStorage.setItem('westernTab','1');return seen}catch{return false}})();
let session=reloading?sessions.find(item=>item.id===chatStore().getItem('westernActiveSession')&&(item.messages.length||item.chart)):null;
if(!session)session=sessions.find(item=>!item.messages.length&&!item.chart);
if(!session){session=blankSession();sessions.unshift(session)}
let pendingOpen=bridgeOpen.open,otherSessions=[];
let accountToken=sessionStorage.getItem('westernToken')||'',accountEmail=sessionStorage.getItem('westernEmail')||'',syncTimer=null,accountsEnabled=true;
const hasContent=item=>Boolean(item.messages.length||item.chart);
function persist(){session.updatedAt=new Date().toISOString();sessions=sessions.filter(item=>item===session||hasContent(item));try{chatStore().setItem('westernSessions',JSON.stringify(sessions));chatStore().setItem('westernActiveSession',session.id)}catch{}renderSessionList();scheduleSync();queueVaultSync()}
function sessionDetail(item){const when=new Date(item.updatedAt);const date=Number.isNaN(when.getTime())?'':when.toLocaleDateString(undefined,{month:'short',day:'numeric'});const count=item.messages.filter(m=>m.role==='user').length;return count?`${date} · ${count} question${count===1?'':'s'}`:date}
let vaultTimer=null;
function queueVaultSync(){if(accountToken||!window.DrishtiVault||!DrishtiVault.ready)return;clearTimeout(vaultTimer);vaultTimer=setTimeout(()=>{if(accountToken)return;sessions.filter(hasContent).forEach(item=>DrishtiVault.put('western',item.id,{title:item.title,detail:sessionDetail(item),updatedAt:item.updatedAt}).catch(()=>{}))},700)}
async function refreshVaultList(){if(accountToken||!window.DrishtiVault||!DrishtiVault.ready)return;try{const items=await DrishtiVault.list();if(accountToken)return;
  const gone=items.filter(item=>item.mode==='western'&&item.deleted).map(item=>item.id);
  if(gone.length){let changed=false;for(const id of gone){if(sessions.some(item=>item.id===id)){sessions=sessions.filter(item=>item.id!==id);changed=true}DrishtiVault.del(id).catch(()=>{})}if(changed){if(!sessions.length)sessions=[blankSession()];if(!sessions.includes(session))session=sessions[0];persist();applySessionState()}}
  otherSessions=items.filter(item=>item.mode==='vedic'&&!item.deleted).map(item=>({id:item.id,title:item.title||'Vedic consultation',philosophy:'vedic',updatedAt:item.updatedAt}));renderSessionList()}catch{}}
function loadBrowserChats(){let saved=null;try{saved=JSON.parse(localStorage.getItem('westernSessions')||'null')}catch{}sessions=Array.isArray(saved)&&saved.length?saved.map(repairSession):[blankSession()];session=sessions.find(item=>item.id===localStorage.getItem('westernActiveSession'))||sessions.find(item=>!item.messages.length&&!item.chart)||null;if(!session){session=blankSession();sessions.unshift(session)}}
function openOtherMode(item){window.DrishtiBridge?.openMode(item.philosophy,item.id)}
function activateMode({auth,id,theme,deviceKey}){
  const token=auth?.token||'';
  const changed=token!==accountToken;
  if(theme==='dark'!== (document.documentElement.dataset.theme==='dark'))$('#themeToggle').click();
  if(deviceKey&&window.DrishtiVault?.adopt(deviceKey))queueVaultSync();
  if(changed){
    setAccount(token,auth.email||'');
    applySessionState();
  }
  if(id&&sessions.some(item=>item.id===id))switchSession(id);
  else if(id&&token)pendingOpen=id;
  if(token&&(changed||pendingOpen))syncAll().catch(error=>{$('#accountStatus').textContent=error.message});
  if(!token)refreshVaultList();
}
function renderSessionList(){const list=$('#sessionList');if(!list)return;list.innerHTML='';[...sessions.filter(hasContent),...otherSessions].sort((a,b)=>new Date(b.updatedAt)-new Date(a.updatedAt)).forEach(item=>{const foreign=item.philosophy==='vedic',row=document.createElement('div');row.className=`session-item${!foreign&&item.id===session.id?' active':''}`;const select=document.createElement('button');select.type='button';select.className='session-select';select.setAttribute('aria-current',!foreign&&item.id===session.id?'true':'false');const title=document.createElement('strong');title.textContent=item.title;const detail=document.createElement('small');detail.textContent=foreign?(Number.isNaN(new Date(item.updatedAt).getTime())?'':new Date(item.updatedAt).toLocaleDateString(undefined,{month:'short',day:'numeric'})):sessionDetail(item);if(window.DrishtiBridge)detail.prepend(DrishtiBridge.badge(foreign?'vedic':'western'));select.append(title,detail);select.addEventListener('click',()=>foreign?openOtherMode(item):switchSession(item.id));row.append(select);if(!foreign){const rename=document.createElement('button');rename.type='button';rename.className='session-action';rename.textContent='✎';rename.title='Rename consultation';rename.setAttribute('aria-label',`Rename ${item.title}`);rename.addEventListener('click',()=>{const next=prompt('Rename consultation',item.title);if(next&&next.trim()){item.title=next.trim().slice(0,80);item.titleLocked=true;persist()}});row.append(rename)}const remove=document.createElement('button');remove.type='button';remove.className='session-action';remove.textContent='×';remove.title='Delete consultation';remove.setAttribute('aria-label',`Delete ${item.title}`);remove.addEventListener('click',()=>deleteSession(item.id));row.append(remove);list.appendChild(row)})}
function renderMessages(){const box=$('#messages');box.innerHTML='';const items=session.messages.length?session.messages:[{role:'guide',text:WELCOME,transient:true}];items.forEach(item=>box.appendChild(messageRow(item.text,item.role)));$('#quickPrompts').hidden=session.messages.some(m=>m.role==='user');box.scrollTop=box.scrollHeight}
function applySessionState(){chart=session.chart;birthPayload=session.payload;history=session.history.slice();transits=null;timeline=null;busy=false;$('#chartFacts').hidden=!chart;$('#chartViewButton').disabled=!chart;$('#factCards').innerHTML='';$('#chartWheel').innerHTML='';if(chart){renderFacts();drawChart()}renderMessages();renderSessionList()}
function switchSession(id){const next=sessions.find(item=>item.id===id);if(!next)return;session=next;try{chatStore().setItem('westernActiveSession',session.id)}catch{}applySessionState();closeHistory()}
function newSession(){const existing=sessions.find(item=>!item.messages.length&&!item.chart);if(existing){switchSession(existing.id);return}session=blankSession();sessions.unshift(session);persist();applySessionState();closeHistory();$('#messageInput').focus()}
function deleteSession(id){const foreign=otherSessions.find(item=>item.id===id);if(foreign){if(!confirm(`Delete "${foreign.title}"?`))return;otherSessions=otherSessions.filter(item=>item.id!==id);if(accountToken)api('DELETE',`/api/consultations/${id}`).catch(()=>{});else if(window.DrishtiVault)DrishtiVault.put('vedic',id,{deleted:true}).catch(()=>{});renderSessionList();return}const target=sessions.find(item=>item.id===id);if(!target||!confirm(`Delete "${target.title}"?`))return;sessions=sessions.filter(item=>item.id!==id);if(!accountToken&&window.DrishtiVault)DrishtiVault.del(id).catch(()=>{});if(accountToken)api('DELETE',`/api/consultations/${id}`).catch(()=>{});if(!sessions.length)sessions=[blankSession()];if(session.id===id)session=sessions[0];persist();applySessionState()}
function closeHistory(){$('#consultation').classList.remove('history-open');$('#historyToggle').setAttribute('aria-expanded','false')}
function describeChart(chart,birth){
  const P=chart.placements||{},first=birth.name?birth.name.split(' ')[0]:'',lines=[`Your natal chart is ready${first?`, ${first}`:''}. Here's the quick picture:`,''];
  const at=(n,label)=>P[n]?`- **${label||n}:** ${P[n].sign}${Number.isInteger(P[n].house)?`, house ${P[n].house}`:''}${P[n].retrograde?' (retrograde)':''}${P[n].dignity&&!['peregrine','neutral','node'].includes(P[n].dignity)?` — ${P[n].dignity}`:''}`:null;
  lines.push(`- **Rising sign:** ${chart.ascendant.sign}`);if(chart.midheaven?.sign)lines.push(`- **Midheaven (career direction):** ${chart.midheaven.sign}`);
  ['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn'].forEach(n=>{const l=at(n);if(l)lines.push(l)});
  const el={Fire:0,Earth:0,Air:0,Water:0},map={Aries:'Fire',Leo:'Fire',Sagittarius:'Fire',Taurus:'Earth',Virgo:'Earth',Capricorn:'Earth',Gemini:'Air',Libra:'Air',Aquarius:'Air',Cancer:'Water',Scorpio:'Water',Pisces:'Water'};
  ['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn'].forEach(n=>{const e=map[P[n]?.sign];if(e)el[e]+=1});const top=Object.entries(el).sort((x,y)=>y[1]-x[1])[0];if(top&&top[1]>1)lines.push(`- **Dominant element:** ${top[0]} (${top[1]} of 7 planets)`);
  if(chart.aspects?.length)lines.push(`- **Strongest aspects:** ${chart.aspects.slice(0,3).map(x=>`${x.from} ${x.name.toLowerCase()} ${x.to}`).join('; ')}`);
  lines.push('','Ask me anything: who you are, love, work, money, or what the sky is doing for you right now. You can also tap the mic for a voice consultation.');
  return lines.join('\n');
}
function messageRow(text,role){const row=document.createElement('div');row.className=`message ${role==='user'?'user':'guide'}`;if(role!=='user'){const avatar=document.createElement('div');avatar.className='avatar-small';avatar.textContent='W';row.appendChild(avatar)}const bubble=document.createElement('div');bubble.className='bubble';if(role!=='user'&&window.DrishtiFormat&&DrishtiFormat.isRich(text))bubble.appendChild(DrishtiFormat.render(text));else bubble.textContent=text;row.appendChild(bubble);return row}
function addMessage(text,role='guide'){
  if(!session.messages.length)$('#messages').innerHTML='';
  session.messages.push({role:role==='user'?'user':'guide',text});
  if(role==='user'){$('#quickPrompts').hidden=true;if(!session.titleLocked&&!session.chart&&session.title==='New consultation')session.title=text.slice(0,40)}
  $('#messages').appendChild(messageRow(text,role));$('#messages').scrollTop=$('#messages').scrollHeight;persist();
}

async function retryFetch(url,options={},{tries=3,timeout=30000}={}){
  let last=null;
  for(let attempt=0;attempt<tries;attempt+=1){
    try{
      const response=await fetch(url,{...options,signal:AbortSignal.timeout(timeout)});
      if(![502,503,504].includes(response.status)||attempt===tries-1)return response;
      last=new Error(`Server is waking up (${response.status})`);
    }catch(error){last=error}
    await new Promise(resolve=>setTimeout(resolve,900*(attempt+1)));
  }
  throw last||new Error('Network request failed');
}
async function request(path,body){
  const response=await retryFetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)},{tries:3,timeout:45000});
  const data=await response.json();if(!response.ok)throw new Error(data.error||'Request failed');return data;
}
async function api(method,path,body){
  const response=await fetch(path,{method,signal:AbortSignal.timeout(20000),headers:{'Content-Type':'application/json',...(accountToken?{Authorization:`Bearer ${accountToken}`}:{})},body:body===undefined?undefined:JSON.stringify(body)});
  const data=await response.json().catch(()=>({}));if(!response.ok||data.ok===false){const error=new Error(data.error||'Request failed');error.status=response.status;throw error}return data;
}
function placeFromInput(value){
  const match=value.match(/(-?\d+(?:\.\d+)?)\s*[,;]\s*(-?\d+(?:\.\d+)?)/);
  return match?{latitude:+match[1],longitude:+match[2]}:{place:value};
}
function renderFacts(){
  if(!chart)return;
  const facts=[
    ['Ascendant',`${chart.ascendant.sign} ${chart.ascendant.degree}°`],
    ['Midheaven',`${chart.midheaven.sign} ${chart.midheaven.degree}°`],
    ['Sun',`${chart.placements.Sun.sign} · House ${chart.placements.Sun.house}`],
    ['Moon',`${chart.placements.Moon.sign} · House ${chart.placements.Moon.house}`],
    ['House system','Placidus'],['Aspects',String(chart.aspects.length)]
  ];
  $('#factCards').innerHTML=facts.map(([label,value])=>`<div class="fact-card"><span>${label}</span><strong>${value}</strong></div>`).join('');
  $('#chartFacts').hidden=false;
  $('#chartViewButton').disabled=false;
}
function drawChart(){
  if(!chart)return;
  const cx=300,cy=300,r=250,planetRadius=190;
  const signNames=['Aries','Tau','Gem','Can','Leo','Vir','Lib','Sco','Sag','Cap','Aqu','Pis'];
  let svg=`<svg viewBox="0 0 600 600" role="img" aria-label="Western natal chart wheel"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#fffaf4" stroke="#4d3657" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="145" fill="none" stroke="#d4c3d5"/>`;
  for(let i=0;i<12;i++){
    const a1=(i*30-90)*Math.PI/180,a2=((i+1)*30-90)*Math.PI/180;
    const x1=cx+r*Math.cos(a1),y1=cy+r*Math.sin(a1),x2=cx+r*Math.cos(a2),y2=cy+r*Math.sin(a2);
    svg+=`<line x1="${cx}" y1="${cy}" x2="${x1}" y2="${y1}" stroke="#a99aa8"/><text x="${cx+(r-22)*Math.cos((a1+a2)/2)}" y="${cy+(r-22)*Math.sin((a1+a2)/2)}" text-anchor="middle">${signNames[i]}</text>`;
  }
  for(const h of chart.houses||[]){
    const a=(h.longitude-90)*Math.PI/180;
    svg+=`<line x1="${cx+145*Math.cos(a)}" y1="${cy+145*Math.sin(a)}" x2="${cx+r*Math.cos(a)}" y2="${cy+r*Math.sin(a)}" stroke="#704879" stroke-width="2"/><text x="${cx+160*Math.cos(a)}" y="${cy+160*Math.sin(a)}">H${h.house}</text>`;
  }
  Object.entries(chart.placements).forEach(([name,p],i)=>{
    const angle=(p.longitude-90)*Math.PI/180;
    const radius=planetRadius-(i%3)*12;
    const x=cx+radius*Math.cos(angle),y=cy+radius*Math.sin(angle);
    svg+=`<circle cx="${x}" cy="${y}" r="10" fill="#8f5b9d"/><text x="${x}" y="${y+3}" text-anchor="middle" font-size="8" fill="#fff">${name.slice(0,2)}</text>`;
  });
  svg+='</svg>';$('#chartWheel').innerHTML=svg;
}
let pendingBirth=null,awaitingBirth=false;
const isPersonalQuestion=text=>/\b(?:my|me|i|i'm|im|i am|will i|should i|am i)\b/i.test(text)&&/\b(?:career|job|work|business|profession|marriage|married|love|relationship|partner|health|money|finance|financial|wealth|income|study|studies|education|exam|future|stuck|dasha|luck|reading|predict|prediction|horoscope|kundli|kundali|chart|life|timing|promotion|abroad|children|baby)\b/i.test(text);
const ASK_BIRTH='**To read your chart, I need:**\n- **Name**\n- **Date of birth** (e.g. 11 March 2005)\n- **Exact time of birth** (e.g. 7:20 PM)\n- **Place of birth** (city, state)\n\nSend them in one message, in any order — for example “Asha Verma, 11 March 2005, 7:20 PM, Raipur” — and I’ll calculate it and answer your question.';
let heldQuestion='';

const wantsChart=text=>/\b(?:generate|create|make|calculate|prepare|show|draw|build)\b.{0,35}\b(?:my\s+)?(?:birth\s+chart|natal\s+chart|chart|horoscope|kundli|kundali)\b|\b(?:birth\s+chart|natal\s+chart|horoscope|kundli|kundali)\b.{0,25}\b(?:generate|create|calculate|prepare)\b/i.test(text);
const birthChatIntent=(text,parsed)=>wantsChart(text)||Boolean(parsed.dob&&(parsed.time||parsed.place||parsed.latitude!==undefined))||(!session.chart&&Boolean(parsed.dob)&&!/\?/.test(text))||(awaitingBirth&&Boolean(parsed.dob||parsed.time||parsed.place||parsed.name||parsed.latitude!==undefined));
async function createChart(birth){
  const payload={dob:birth.dob,time:birth.time};
  if(birth.latitude!==undefined&&birth.longitude!==undefined){payload.latitude=birth.latitude;payload.longitude=birth.longitude;payload.place=birth.place}else payload.place=birth.place;
  const result=await request('/api/chart',payload),resolved=result.resolved||{};
  chart=result.chart;transits=null;timeline=null;
  birthPayload={name:birth.name,dob:payload.dob,time:payload.time,place:resolved.place||payload.place,latitude:resolved.latitude??payload.latitude,longitude:resolved.longitude??payload.longitude,...(resolved.utcOffset!==null&&resolved.utcOffset!==undefined?{utcOffset:resolved.utcOffset}:{})};
  if(session.chart&&session.messages.length){session=blankSession();sessions.unshift(session);history=[];$('#messages').innerHTML=''}
  session.chart=chart;session.payload=birthPayload;session.history=[];history=[];
  session.title=`${birth.name||'Natal chart'} · ${chart.ascendant.sign} Asc`;session.titleLocked=true;
  renderFacts();drawChart();
  addMessage(describeChart(chart,birth));
  if(resolved.approximate)addMessage(`I couldn’t find “${resolved.asked||birth.place}” on the map, so I’m using ${resolved.place} as the closest reference. Planet positions will be accurate; the rising sign can shift slightly for a very different location, so send coordinates (like “25.59, 85.13”) if you want it exact.`);
}
async function handleBirthChat(text,parsed){
  if(wantsChart(text)&&!parsed.dob&&!parsed.time&&!parsed.place&&!awaitingBirth&&session.chart){addMessage(`Your natal chart is already calculated: ${session.chart.ascendant.sign} Ascendant, ${session.chart.placements.Sun.sign} Sun and ${session.chart.placements.Moon.sign} Moon. To chart someone else, send their date, time and place of birth.`);return}
  pendingBirth=DrishtiBirth.merge(awaitingBirth?pendingBirth:null,parsed);
  {const asked=(String(text).match(/(?:^|[.!?\n])\s*(?:when|what|how|will|why|which|where|who|kab|kya|kaise|kaisa|kaisi|should|can|could|would|is|are|do|does|tell|batao|bataiye)\b[^.?!\n]*\?/gi)||[]).map(q=>q.replace(/^[.!?\n\s]+/,'').trim()).filter(Boolean).join(' ');if(asked&&!heldQuestion)heldQuestion=asked} // answer it once the chart is ready
  if(!pendingBirth.name&&session.payload&&session.payload.name&&(!pendingBirth.dob||pendingBirth.dob===session.payload.dob))pendingBirth.name=session.payload.name;
  const missing=DrishtiBirth.missing(pendingBirth);
  if(missing.length){awaitingBirth=true;addMessage(DrishtiBirth.askMissing(pendingBirth,'natal chart'));return}
  const birth=pendingBirth;
  addMessage(`Got it — ${birth.dob}, ${birth.time}, ${birth.place}. Calculating your natal chart now…`);
  try{await createChart(birth);pendingBirth=null;awaitingBirth=false;if(heldQuestion){const question=heldQuestion;heldQuestion='';busy=true;await askConsultation(question)}}
  catch(error){
    if(/not found|not recognized/i.test(error.message)){pendingBirth={...birth,place:''};awaitingBirth=true;addMessage(`I couldn’t find “${birth.place}”. Please send the birthplace as city, state or country — for example “Raipur, Chhattisgarh”, or as coordinates like “21.2514, 81.6296”.`)}
    else{pendingBirth=null;awaitingBirth=false;addMessage(`I couldn’t calculate the chart: ${error.message}. Please check the date, time and place and send them again.`)}
  }
}
async function askConsultation(text){
  try{
    if(chart&&birthPayload&&(!transits||Date.now()-(transits.fetchedAt||0)>6*3600*1000)){
      try{
        const now=new Date();const result=await request('/api/transits',{...birthPayload,astrologyMode:'western',date:now.toISOString().slice(0,10),time:now.toISOString().slice(11,16),utcOffset:0});
        transits=result.snapshot;timeline=result.timeline;transits.fetchedAt=Date.now();
        for(const p of Object.values(transits.placements)){
          const houses=chart.houses||[];const norm=x=>(x+360)%360;
          const h=houses.find((h,i)=>norm(p.longitude-h.longitude)<norm(houses[(i+1)%12].longitude-h.longitude));
          p.natalHouse=h?.house??null;
        }
      }catch{}
    }
    const response=await request('/api/consultation',{message:text,chart,transits,timeline,history:history.slice(-12),channel:window.WesternVoice?.active()?'voice':'chat'});history.push({role:'user',text},{role:'assistant',text:response.answer});session.history=history.slice(-40);addMessage(response.answer);
  }catch(error){addMessage('I hit a snag reaching the reading service. Give it a moment and ask again — your chart is saved.')}finally{busy=false}
}
$('#chatForm').addEventListener('submit',async event=>{
  event.preventMessageDefault?.();event.preventDefault();
  const input=$('#messageInput'),text=input.value.trim();if(!text||busy)return;busy=true;
  addMessage(text,'user');input.value='';input.style.height='auto';
  const parsedBirth=DrishtiBirth.parse(text,{awaiting:awaitingBirth,expect:awaitingBirth?DrishtiBirth.expecting(pendingBirth):''});
  if(birthChatIntent(text,parsedBirth)){try{await handleBirthChat(text,parsedBirth)}finally{busy=false}return}
  if(!chart&&isPersonalQuestion(text)){heldQuestion=text;await askConsultation(text);return}
  await askConsultation(text);
});
$('#messageInput').addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();$('#chatForm').requestSubmit()}});
$('#messageInput').addEventListener('input',event=>{event.target.style.height='auto';event.target.style.height=`${Math.min(event.target.scrollHeight,120)}px`});
document.querySelectorAll('[data-question]').forEach(button=>button.addEventListener('click',()=>{$('#messageInput').value=button.dataset.question;$('#chatForm').dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}))}));
$('#themeToggle').addEventListener('click',()=>{const button=$('#themeToggle'),next=document.documentElement.dataset.theme!=='dark';document.documentElement.dataset.theme=next?'dark':'';button.setAttribute('aria-pressed',String(next));button.setAttribute('aria-label',next?'Switch to light theme':'Switch to dark theme');localStorage.setItem('westernTheme',next?'dark':'light')});
const savedTheme=localStorage.getItem('westernTheme');if(savedTheme==='dark'){document.documentElement.dataset.theme='dark';$('#themeToggle').setAttribute('aria-pressed','true')}
$('#chartViewButton').addEventListener('click',()=>{$('#chartDialog').showModal()});
$('#closeChart').addEventListener('click',()=>{$('#chartDialog').close()});
$('#historyToggle').addEventListener('click',()=>{const open=$('#consultation').classList.toggle('history-open');$('#historyToggle').setAttribute('aria-expanded',String(open))});
$('#closeHistory').addEventListener('click',closeHistory);$('#newSession').addEventListener('click',newSession);

/* Accounts and cloud sync */
function updateAccountUi(){const signedIn=Boolean(accountToken);$('#sidebarProfileName').textContent=signedIn?accountEmail:'Sign in or create account';$('#accountButton').classList.toggle('authenticated',signedIn);$('#logoutAccount').hidden=!signedIn;$('#accountForm').hidden=signedIn;$('#accountStatus').textContent=signedIn?`Signed in as ${accountEmail}. Your consultations sync to your account and stay saved on this browser.`:(accountsEnabled?'Create an account or sign in to sync your chat history across devices. Chats also remain saved on this browser.':'Accounts are not enabled on this server yet. Your chats stay saved on this browser.')}
function setAccount(token,email){const was=accountToken;accountToken=token||'';accountEmail=email||'';if(!token)otherSessions=[];
  if(token&&!was){try{CHAT_KEYS.forEach(key=>sessionStorage.removeItem(key))}catch{}otherSessions=[];session=blankSession();sessions=[session]} // account list starts clean; this browser's own chats stay in this browser
  if(!token&&was){try{CHAT_KEYS.forEach(key=>sessionStorage.removeItem(key));sessionStorage.removeItem('westernToken')}catch{}loadBrowserChats();setTimeout(()=>{applySessionState();refreshVaultList()},0)}try{token?sessionStorage.setItem('westernToken',token):sessionStorage.removeItem('westernToken');email?sessionStorage.setItem('westernEmail',email):sessionStorage.removeItem('westernEmail')}catch{}updateAccountUi()}
const toCloud=item=>({id:item.id,title:item.title,payload:item.payload,chart:item.chart,history:item.history,messages:item.messages});
const dirty=new Set();
function scheduleSync(){if(!accountToken)return;dirty.add(session.id);clearTimeout(syncTimer);syncTimer=setTimeout(async()=>{const ids=[...dirty];dirty.clear();for(const id of ids){const target=sessions.find(item=>item.id===id);if(!target||(!target.messages.length&&!target.chart))continue;try{const saved=await api('PUT','/api/consultations',toCloud(target));if(saved.consultation&&saved.consultation.updatedAt)target.remoteStamp=saved.consultation.updatedAt}catch(error){if(error.status===401){setAccount('','');return}$('#accountStatus').textContent=`Chat sync paused: ${error.message}`}}},1500)}
async function syncAll(){
  const remote=(await api('GET','/api/consultations')).consultations||[],known=new Map(sessions.map(item=>[item.id,item]));
  otherSessions=remote.filter(item=>item.philosophy==='vedic').map(item=>({id:item.id,title:item.title||'Vedic consultation',philosophy:'vedic',updatedAt:item.updatedAt}));
  for(const item of remote){
    if(item.philosophy!=='western')continue;const local=known.get(item.id);
    if(local&&(dirty.has(local.id)||local.remoteStamp===item.updatedAt))continue;
    try{const detail=(await api('GET',`/api/consultations/${item.id}`)).consultation,fixed=repairSession({...detail,titleLocked:true,remoteStamp:item.updatedAt});if(!local)sessions.push(fixed);else Object.assign(local,fixed)}catch(error){if(error.status===401)throw error}
  }
  const remoteIds=new Set(remote.map(item=>item.id));
  for(const item of sessions){if(!remoteIds.has(item.id)&&(item.messages.length||item.chart)){const saved=await api('PUT','/api/consultations',toCloud(item));if(saved.consultation&&saved.consultation.updatedAt)item.remoteStamp=saved.consultation.updatedAt}}
  sessions=sessions.filter(item=>hasContent(item)||item.id===session.id);if(!sessions.some(item=>item.id===session.id))sessions.unshift(session);
  try{chatStore().setItem('westernSessions',JSON.stringify(sessions))}catch{}
  let target=null;if(pendingOpen){target=sessions.find(item=>item.id===pendingOpen);pendingOpen=''}
  if(target&&target.id!==session.id){session=target;try{chatStore().setItem('westernActiveSession',session.id)}catch{}}
  applySessionState();
}
async function authenticate(action){const email=$('#accountEmail').value.trim(),password=$('#accountPassword').value;$('#accountStatus').textContent=action==='register'?'Creating your account…':'Signing in…';try{const result=await api('POST',`/api/auth/${action}`,{email,password});$('#accountPassword').value='';setAccount(result.token,result.user.email);$('#accountStatus').textContent='Syncing your consultations…';await syncAll();updateAccountUi()}catch(error){updateAccountUi();$('#accountStatus').textContent=error.message}}
$('#accountForm').addEventListener('submit',event=>{event.preventDefault();authenticate('login')});
$('#registerAccount').addEventListener('click',()=>{if($('#accountForm').reportValidity())authenticate('register')});
$('#logoutAccount').addEventListener('click',async()=>{try{await api('POST','/api/auth/logout')}catch{}setAccount('','')});
$('#accountButton').addEventListener('click',()=>{closeHistory();updateAccountUi();$('#accountDialog').showModal()});$('#closeAccount').addEventListener('click',()=>$('#accountDialog').close());
if(window.DrishtiBridge)DrishtiBridge.wireTabs(()=>({token:accountToken,email:accountEmail}),activateMode);
applySessionState();updateAccountUi();
fetch('/api/accounts/status').then(r=>r.json()).then(data=>{accountsEnabled=Boolean(data.enabled);updateAccountUi()}).catch(()=>{});
if(accountToken)syncAll().catch(error=>{if(error.status===401)setAccount('','');else $('#accountStatus').textContent=`Chat sync paused: ${error.message}`});
else{if(pendingOpen){const target=sessions.find(item=>item.id===pendingOpen);pendingOpen='';if(target&&target!==session){session=target;applySessionState()}}queueVaultSync();refreshVaultList()}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshVaultList()});

// Tapping anywhere outside the chat list closes it.
document.addEventListener('pointerdown',event=>{
  const consultation=$('#consultation');
  if(!consultation.classList.contains('history-open'))return;
  if(event.target.closest('.profile-panel,#historyToggle,dialog,#accountDialog'))return;
  closeHistory();
},true);
