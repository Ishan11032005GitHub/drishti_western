const test=require('node:test'),assert=require('node:assert');
const eng=require('../src/ai/consultation-engine');
function fakeGemini(answers){const seen=[];let i=0;global.fetch=async(url,o)=>{if(!String(url).includes('generativelanguage'))return new Response('{"astrologers":[]}',{status:200});const body=JSON.parse(o.body);seen.push(body);const a=answers[Math.min(i++,answers.length-1)];if(a.status)return new Response(JSON.stringify(a.body),{status:a.status});return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({answer:a,confidence:'medium'})}]}}]}),{status:200})};return seen}
test('earlier turns go to the model as a real conversation, and it is told to talk like a person',async()=>{
  const seen=fakeGemini(['I am sorry about the job, Rohit. Tell me your birth details and I will look.']);
  const r=await eng.createConsultation({geminiApiKey:'k',message:'Any advice?',chart:null,history:[{role:'user',text:'I lost my job'},{role:'assistant',text:'I am sorry to hear that.'}]});
  assert.match(r.answer,/sorry about the job/);
  const c=seen[0].contents;assert.equal(c.length,3);assert.equal(c[0].role,'user');assert.equal(c[1].role,'model');
  assert.match(seen[0].systemInstruction.parts[0].text,/CONVERSATION RULE/);assert.doesNotMatch(seen[0].systemInstruction.parts[0].text,/end with one 'Pushback:' line/);
});
test('waits out a short per-minute quota pause instead of giving up',async()=>{
  fakeGemini([{status:429,body:{error:{message:'Quota exceeded. Please retry in 0.4s.',details:[{'@type':'type.googleapis.com/google.rpc.RetryInfo',retryDelay:'0.4s'}]}}},'Hello! Lovely to meet you.']);
  const r=await eng.createConsultation({geminiApiKey:'k',message:'Hi',chart:null,history:[]});
  assert.equal(r.answer,'Hello! Lovely to meet you.');
});
test('a wrong planet sentence is dropped, the rest of the human answer is kept',async()=>{
  const chart={placements:{Sun:{sign:'Pisces',house:6},Moon:{sign:'Aries',house:6}},ascendant:{sign:'Libra'}};
  fakeGemini(['That sounds like a heavy week, and it makes sense you feel drained. Your Moon in Aries means you feel things fast and honestly. Rest a little before deciding anything. Your Sun is in Leo so you shine. Talk to someone you trust this weekend.']);
  const r=await eng.createConsultation({geminiApiKey:'k',message:'I feel drained',chart,history:[]});
  assert.match(r.answer,/heavy week/);assert.doesNotMatch(r.answer,/Sun is in Leo/);
});
test('no booking cards under greetings',async()=>{
  const r=await eng._withAstrologerSuggestions({answer:'Hello! What is on your mind?',lifeDomain:'general'},{message:'Hi'});
  assert.equal(r.answer,'Hello! What is on your mind?');
});
test('claims about where a planet is now are checked against the current sky',()=>{
  const {verifyAnswer}=require('../src/ai/answer-grounding');
  const p={chart:{placements:{Mars:{sign:'Aries',house:8}},ascendant:{sign:'Leo'}},transits:{placements:{Mars:{sign:'Virgo',natalHouse:1}}}};
  assert.equal(verifyAnswer('Right now, transiting Mars sits in your 8th house.',p).length,1);
  assert.equal(verifyAnswer('Your natal Mars is in Aries in your 8th house.',p).length,0);
});
test('astrologers are suggested only after a real conversation, from everything discussed',async()=>{
  const chart={ascendant:{sign:'Leo'},placements:{Sun:{sign:'Gemini',house:10}}};
  const talk=[['I lost my job last month','I am sorry.'],['When will I get a new job?','Steady work is coming.'],['Bank interview next week','Prepare well.'],['Wife worried about money','That makes sense.'],['Delay buying a house?','Wait a few months.']].flatMap(([u,a])=>[{role:'user',text:u},{role:'assistant',text:a}]);
  const early=await eng._withAstrologerSuggestions({answer:'Sorry to hear that.',lifeDomain:'general'},{message:'I lost my job',history:[],chart:null});
  assert.equal(early.answer,'Sorry to hear that.');
  const later=await eng._withAstrologerSuggestions({answer:'Keep steady.',lifeDomain:'general'},{message:'Any remedy?',history:talk,chart});
  assert.match(later.answer,/clear picture of [^.]+\. The natural next step is a one-on-one session with a Jeevan Niti astrologer/);assert.doesNotMatch(later.answer,/\b(?:cannot|can't|unable|limited)\b/i);
});

test('at the right moment the model writes the recommendation itself, with confidence; cards follow',async()=>{
  const chart={ascendant:{sign:'Leo'},placements:{Sun:{sign:'Gemini',house:10}}};
  const talk=[['I lost my job','Sorry.'],['New job when?','Soon.'],['Bank interview','Prepare.'],['Wife worried about money','Understandable.'],['Thanks','Welcome.']].flatMap(([u,a])=>[{role:'user',text:u},{role:'assistant',text:a}]);
  const seen=fakeGemini(['Your 10th house Sun keeps you visible at work. For firm timing on the move, a one-on-one session with a Jeevan Niti astrologer can go deeper into your progressions and set the best dates.']);
  const r=await eng.createConsultation({geminiApiKey:'k',message:'What should I focus on now?',chart,history:talk});
  assert.match(JSON.stringify(seen[0].contents),/CONSULTATION MOMENT/);
  assert.match(r.answer,/\*\*Jeevan Niti astrologers for this:\*\* \[/);
});
