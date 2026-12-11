const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs');
const path=require('path');
const {loadAccountConfig,createAccounts}=require('../src/platform/accounts');
const {hashPassword,verifyPassword,signToken,verifyToken,encryptJson,decryptJson}=require('../src/platform/crypto');
const root=path.resolve(__dirname,'..');

test('accounts stay disabled until database, token secret and encryption key are all valid',()=>{
  assert.equal(loadAccountConfig({}).enabled,false);
  assert.equal(loadAccountConfig({DATABASE_URL:'postgres://x',AUTH_TOKEN_SECRET:'short',FIELD_ENCRYPTION_KEY:'AA=='}).enabled,false);
  const key=Buffer.alloc(32,7).toString('base64');
  const config=loadAccountConfig({DATABASE_URL:'postgres://x',AUTH_TOKEN_SECRET:'s'.repeat(40),FIELD_ENCRYPTION_KEY:key});
  assert.equal(config.enabled,true);assert.deepEqual(config.problems,[]);
});

test('disabled accounts answer clearly instead of failing',async()=>{
  let sent;const json=(res,status,body)=>{sent={status,body}};
  const handle=await createAccounts({readJson:async()=>({}),json,env:{},logger:{warn(){},error(){}}});
  const url=new URL('http://x/api/auth/login');
  assert.equal(await handle({method:'POST',headers:{},socket:{}},{},url),true);
  assert.equal(sent.status,503);assert.match(sent.body.error,/not enabled/);
  assert.equal(await handle({method:'GET',headers:{}},{},new URL('http://x/api/chart')),false);
});

test('passwords, tokens and encrypted snapshots behave',()=>{
  const hash=hashPassword('correct-horse-battery');
  assert.ok(verifyPassword('correct-horse-battery',hash));assert.ok(!verifyPassword('wrong-password-1',hash));
  assert.throws(()=>hashPassword('short'));
  const token=signToken({sub:'u1'},'k'.repeat(40),60);assert.equal(verifyToken(token,'k'.repeat(40)).sub,'u1');
  assert.throws(()=>verifyToken(token,'z'.repeat(40)));
  const key=Buffer.alloc(32,3),sealed=encryptJson({dob:'1990-01-01'},key);
  assert.equal(JSON.stringify(sealed).includes('1990'),false);assert.deepEqual(decryptJson(sealed,key),{dob:'1990-01-01'});
});

test('Western UI exposes chat sessions and account sign-in like Vedic',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),app=fs.readFileSync(path.join(root,'app.js'),'utf8');
  for(const id of ['sessionList','newSession','accountButton','accountDialog','accountForm','registerAccount','logoutAccount'])assert.match(html,new RegExp(`id="${id}"`));
  assert.match(app,/function switchSession/);assert.match(app,/\/api\/auth\//);assert.match(app,/\/api\/consultations/);
  assert.ok(fs.existsSync(path.join(root,'migrations','002_philosophy.sql')));assert.match(fs.readFileSync(path.join(root,'migrations','002_philosophy.sql'),'utf8'),/philosophy IN \('vedic','western'\)/)
});

test('Western chat list is unified with Vedic through the shared database',()=>{
  const app=fs.readFileSync(path.join(root,'app.js'),'utf8'),acc=fs.readFileSync(path.join(root,'src','platform','accounts.js'),'utf8'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.match(html,/mode-bridge\.js/);assert.doesNotMatch(acc,/western_/);assert.match(acc,/philosophy/);assert.match(acc,/schema_migrations/);
  assert.match(app,/DrishtiBridge\.adopt\('westernToken'/);assert.match(app,/otherSessions/);assert.match(app,/item\.philosophy==='vedic'/);assert.match(app,/pendingOpen/);
  assert.ok(fs.existsSync(path.join(root,'migrations','001_production_platform.sql')));
});
