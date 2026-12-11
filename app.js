const $=selector=>document.querySelector(selector);
let chart=null,transits=null,timeline=null;
let history=[],birthPayload=null,busy=false;
function addMessage(text,role='guide'){
  const row=document.createElement('div');row.className=`message ${role}`;
  if(role!=='user'){const avatar=document.createElement('div');avatar.className='avatar-small';avatar.textContent='W';row.appendChild(avatar)}const bubble=document.createElement('div');bubble.className='bubble';bubble.textContent=text;row.appendChild(bubble);if(role==='user')$('#quickPrompts').hidden=true;
  $('#messages').appendChild(row);$('#messages').scrollTop=$('#messages').scrollHeight;
}
async function request(path,body){
  const response=await fetch(path,{signal:AbortSignal.timeout(45000),method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await response.json();if(!response.ok)throw new Error(data.error||'Request failed');return data;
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
$('#birthForm').addEventListener('submit',async event=>{
  event.preventDefault();
  const placeInput=$('#birthPlace').value.trim(),payload={dob:$('#dob').value,time:$('#birthTime').value,...placeFromInput(placeInput)};
  $('#calculationStatus').textContent='Calculating chart…';
  try{
    const result=await request('/api/chart',payload);chart=result.chart;birthPayload=payload;transits=null;timeline=null;renderFacts();drawChart();$('#birthDetailsDialog').close();
    $('#calculationStatus').textContent=`Calculated ${chart.ascendant.sign} Ascendant · ${chart.placements.Moon.sign} Moon`;
    addMessage(`Calculated your tropical natal chart: ${chart.ascendant.sign} Ascendant, ${chart.placements.Sun.sign} Sun and ${chart.placements.Moon.sign} Moon. Ask me what any part means for you.`);
  }catch(error){$('#calculationStatus').textContent=error.message}
});
$('#chatForm').addEventListener('submit',async event=>{
  event.preventMessageDefault?.();event.preventDefault();
  const input=$('#messageInput'),text=input.value.trim();if(!text||busy)return;busy=true;
  addMessage(text,'user');input.value='';input.style.height='auto';
  try{
    if (/\b(transit|transits|current sky)\b/i.test(text) && chart && birthPayload){
      const now=new Date();const result=await request('/api/transits',{...birthPayload,date:now.toISOString().slice(0,10),time:now.toISOString().slice(11,16),utcOffset:0});
      transits=result.snapshot;timeline=result.timeline;
      for(const p of Object.values(transits.placements)){
        const houses=chart.houses||[];const norm=x=>(x+360)%360;
        const h=houses.find((h,i)=>norm(p.longitude-h.longitude)<norm(houses[(i+1)%12].longitude-h.longitude));
        p.natalHouse=h?.house??null;
      }
    }
    const response=await request('/api/consultation',{message:text,chart,transits,timeline,history:history.slice(-12)});addMessage(response.answer);history.push({role:'user',text},{role:'assistant',text:response.answer});
  }catch(error){addMessage(`I could not verify a response right now: ${error.message}`)}finally{busy=false}
});
$('#messageInput').addEventListener('input',event=>{event.target.style.height='auto';event.target.style.height=`${Math.min(event.target.scrollHeight,120)}px`});
document.querySelectorAll('[data-question]').forEach(button=>button.addEventListener('click',()=>{$('#messageInput').value=button.dataset.question;$('#chatForm').dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}))}));
$('#themeToggle').addEventListener('click',()=>{const button=$('#themeToggle'),next=document.documentElement.dataset.theme!=='dark';document.documentElement.dataset.theme=next?'dark':'';button.setAttribute('aria-pressed',String(next));button.setAttribute('aria-label',next?'Switch to light theme':'Switch to dark theme');localStorage.setItem('westernTheme',next?'dark':'light')});
const savedTheme=localStorage.getItem('westernTheme');if(savedTheme==='dark'){document.documentElement.dataset.theme='dark';$('#themeToggle').setAttribute('aria-pressed','true')}
$('#chartViewButton').addEventListener('click',()=>{$('#chartDialog').showModal()});
$('#closeChart').addEventListener('click',()=>{$('#chartDialog').close()});

$('#openBirthForm').addEventListener('click',()=>{$('#consultation').classList.remove('history-open');$('#birthDetailsDialog').showModal()});$('#chatChartButton').addEventListener('click',()=>$('#birthDetailsDialog').showModal());$('#closeBirthDetails').addEventListener('click',()=>$('#birthDetailsDialog').close());$('#historyToggle').addEventListener('click',()=>{const open=$('#consultation').classList.toggle('history-open');$('#historyToggle').setAttribute('aria-expanded',String(open))});
