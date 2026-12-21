const test=require('node:test');
const assert=require('node:assert/strict');
process.env.JEEVANITI_SITE='https://jeevaniti.invalid';
const engine=require('../src/ai/consultation-engine'),{fallbackAnswer}=engine;

test('fallback answer uses only supplied chart facts',()=>{
  const payload={message:'Explain my Sun',chart:{placements:{Sun:{sign:'Leo',house:5,degree:12,dignity:'domicile'}},aspects:[]}};
  const answer=fallbackAnswer(payload);
  assert.match(answer,/Sun[^\n]*\n- \*\*Placement:\*\* Leo/);
  assert.match(answer,/house 5/);
  assert.match(answer,/domicile/);
});

test('human astrologer requests always receive a named recommendation',async()=>{
  const plan=await engine._withAstrologerSuggestions({answer:'Yes, we have human astrologers.',lifeDomain:'general',needsClarification:true},{message:'Recommend a human astrologer'});
  assert.match(plan.answer,/\*\*My human-astrologer recommendation:\*\* \[[^\]]+\]\(https:\/\/jeevaniti\.invalid\/pages\/astrologer-/);
});

test('fallback answer fails honestly without chart',()=>{
  assert.match(fallbackAnswer({message:'Hello',chart:null}),/need your chart first/);
});

test('verifyAnswer flags contradictions and topic fallbacks are grounded',()=>{
  const {verifyAnswer,topicAnswer}=require('../src/ai/answer-grounding');
  const chart={ascendant:{sign:'Libra'},placements:{Sun:{sign:'Pisces',house:6},Venus:{sign:'Pisces',house:6},Moon:{sign:'Aries',house:7},Saturn:{sign:'Leo',house:11}}};
  assert.ok(verifyAnswer('Your Sun is in Aries and Scorpio rising.',{chart}).length>=2);
  assert.equal(verifyAnswer('Your Sun in Pisces is gentle.',{chart}).length,0);
  const love=topicAnswer({chart,message:'what about my love life?'});
  assert.match(love,/Venus/);assert.match(love,/Remember, this is a tendency/);
});
