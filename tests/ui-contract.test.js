const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs');
const path=require('path');
const root=path.resolve(__dirname,'..');

test('Western UI uses a separate brand and chat-driven chart entry',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.match(html,/aria-label="Futurifly Western home">Futurifly</);
  assert.match(html,/class="jv-title"><span>Western</);
  assert.doesNotMatch(html,/id="birthForm"|id="sidebarChartButton"/);
  assert.match(html,/birth-parser\.js/);
  assert.match(html,/class="mode-tab active"[^>]*>Western</);
  assert.match(html,/id="chartWheel"/);
  assert.doesNotMatch(html,/id="utcOffset"/);
  assert.doesNotMatch(html,/House system<input/);
});

test('frontend calls independent Western APIs',()=>{
  const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
  assert.match(app,/\/api\/chart/);
  assert.match(app,/\/api\/consultation/);
  assert.doesNotMatch(app,/\/api\/vedic|D[0-9]+|Mahedasha|Mahadasha/);
});

test('deployment and source-control files exist',()=>{
  assert.ok(fs.existsSync(path.join(root,'.env.example')));
  assert.ok(fs.existsSync(path.join(root,'.gitignore')));
  assert.ok(fs.existsSync(path.join(root,'IMPLEMENTATION_STATUS.md')));
});
