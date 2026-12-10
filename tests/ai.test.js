const test=require('node:test');
const assert=require('node:assert/strict');
const {fallbackAnswer}=require('../src/ai/consultation-engine');

test('fallback answer uses only supplied chart facts',()=>{
  const payload={message:'Explain my Sun',chart:{placements:{Sun:{sign:'Leo',house:5,degree:12,dignity:'domicile'}},aspects:[]}};
  const answer=fallbackAnswer(payload);
  assert.match(answer,/Sun is in Leo/);
  assert.match(answer,/house 5/);
  assert.match(answer,/domicile/);
});

test('fallback answer fails honestly without chart',()=>{
  assert.match(fallbackAnswer({message:'Hello',chart:null}),/do not have a verified chart/);
});
