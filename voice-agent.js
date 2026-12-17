// Hands-free voice consultation for the Western guide (browser speech recognition + speech synthesis).
(function(){
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  const $=s=>document.querySelector(s);
  const button=$('#voiceAgentToggle'),overlay=$('#voiceAgentOverlay');
  if(!button||!overlay)return;
  if(!Recognition||!window.speechSynthesis){button.disabled=true;button.title='Voice needs a browser with speech recognition (Chrome, Edge or Safari).';return}
  let on=false,speaking=false,recognition=null,listening=false,lastSpoken=0,restart=null,buffer='';
  const status=$('#voiceOverlayStatus'),transcript=$('#voiceTranscript'),messages=$('#messages');
  const setState=(state,text)=>{overlay.dataset.state=state;if(text!==undefined)status.textContent=text};
  window.WesternVoice={active:()=>on};
  function plain(text){return String(text||'').replace(/\*\*/g,'').replace(/^#+\s*/gm,'').replace(/^\s*[-•]\s+/gm,'').replace(/\|/g,' ').replace(/Pushback:/g,'One honest note:').replace(/\s+/g,' ').trim()}
  function pickVoice(){const voices=speechSynthesis.getVoices(),lang=(navigator.language||'en-US').toLowerCase(),fem=/swara|neerja|heera|kalpana|lekha|aditi|raveena|aria|jenny|sonia|libby|emma|ava|samantha|zira|female|woman/i,same=v=>v.lang.toLowerCase().startsWith(lang.slice(0,2));return voices.find(v=>fem.test(v.name)&&/natural|neural|google|enhanced|online/i.test(v.name)&&same(v))||voices.find(v=>fem.test(v.name)&&same(v))||voices.find(v=>/natural|neural|google|enhanced/i.test(v.name)&&same(v))||voices.find(v=>v.lang.toLowerCase().startsWith(lang.slice(0,2)))||null}
  function speak(text){
    const clean=plain(text);if(!clean)return listen();
    speechSynthesis.cancel();speaking=true;setState('speaking','Speaking…');
    const parts=clean.match(/[^.!?]+[.!?]*/g)||[clean];let i=0;
    const next=()=>{if(!on)return;if(i>=parts.length){speaking=false;return listen()}const u=new SpeechSynthesisUtterance(parts[i++].trim());const v=pickVoice();if(v){u.voice=v;u.lang=v.lang}u.rate=1;u.onend=next;u.onerror=()=>{speaking=false;listen()};speechSynthesis.speak(u)};
    next();
  }
  function listen(){
    if(!on||speaking||listening)return;
    recognition=new Recognition();recognition.lang=navigator.language||'en-US';recognition.interimResults=true;recognition.continuous=false;buffer='';
    recognition.onstart=()=>{listening=true;setState('listening','Listening…');transcript.textContent=''};
    recognition.onresult=event=>{let finalText='',interim='';for(const r of event.results){(r.isFinal?finalText+=r[0].transcript:interim+=r[0].transcript)}buffer=finalText||interim;transcript.textContent=buffer;if(finalText.trim()){const text=finalText.trim();recognition.onend=null;listening=false;try{recognition.stop()}catch{}submit(text)}};
    recognition.onerror=event=>{listening=false;if(event.error==='not-allowed'||event.error==='service-not-allowed'){setState('idle','Microphone permission is blocked. Allow it in your browser and try again.');on=false;button.classList.remove('active')}};
    recognition.onend=()=>{listening=false;if(on&&!speaking){clearTimeout(restart);restart=setTimeout(listen,250)}};
    try{recognition.start()}catch{listening=false}
  }
  function submit(text){
    setState('thinking','Thinking…');lastSpoken=messages.children.length;
    const input=$('#messageInput');input.value=text;$('#chatForm').requestSubmit();
  }
  // Speak the next guide reply that appears while voice mode is on.
  new MutationObserver(()=>{
    if(!on||speaking)return;
    const rows=[...messages.querySelectorAll('.message.guide')];const last=rows[rows.length-1];
    if(!last||messages.children.length<=lastSpoken||last.dataset.spoken)return;
    const bubble=last.querySelector('.bubble');if(!bubble||!bubble.textContent.trim())return;
    clearTimeout(window.__voiceSettle);window.__voiceSettle=setTimeout(()=>{if(!on||last.dataset.spoken)return;last.dataset.spoken='1';speak(bubble.innerText)},500);
  }).observe(messages,{childList:true,subtree:true,characterData:true});
  function start(){on=true;button.classList.add('active');overlay.hidden=false;document.body.classList.add('voice-open');lastSpoken=messages.children.length;
    navigator.mediaDevices?.getUserMedia?.({audio:true}).then(s=>{s.getTracks().forEach(t=>t.stop());listen()}).catch(()=>{setState('idle','Microphone permission is blocked. Allow it in your browser and try again.');on=false;button.classList.remove('active')});
    if(!navigator.mediaDevices)listen();setState('listening','Listening…')}
  function stop(){on=false;speaking=false;listening=false;clearTimeout(restart);speechSynthesis.cancel();try{recognition&&recognition.abort()}catch{}button.classList.remove('active');overlay.hidden=true;document.body.classList.remove('voice-open')}
  button.addEventListener('click',()=>on?stop():start());$('#voiceAgentExit').addEventListener('click',stop);
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&on)stop()});
})();
