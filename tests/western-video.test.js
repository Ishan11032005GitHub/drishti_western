const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { mintLiveToken } = require('../src/live-token');
const meshFace = require('../faces/mesh-face');

test('both portraits follow the lip curve and keep the corners closed during speech', () => {
  for (const lm of Object.values(require('../faces/landmarks.json'))) {
    const mesh = meshFace.buildMesh(lm);
    const pos = new Float32Array(mesh.rest.length);
    meshFace.deform(mesh, meshFace.neutralControls(), pos);
    assert.deepEqual(pos, mesh.texture);
    assert.equal(meshFace.seamGap(mesh, pos).max, 0);
    const corner = mesh.seamRow * mesh.nx + mesh.seamCols[0];
    assert.ok(pos[2 * corner + 1] < lm.mouth.lipY);
    for (const jaw of [0.1, 0.42]) {
      meshFace.deform(mesh, meshFace.sanitize({ jaw, upRaise: jaw / 2, lowDown: jaw }, mesh.a), pos);
      assert.equal(meshFace.triangleStats(mesh, pos).inverted, 0);
      assert.ok(meshFace.seamGap(mesh, pos).max > 0);
      assert.equal(pos[2 * corner + 1], pos[2 * mesh.lowerId[mesh.seamCols[0]] + 1]);
    }
  }
});

function loadClient() {
  const browser = {
    window: {}, document: { readyState: 'loading', addEventListener() {}, querySelector() {} },
    Image: class { set src(url) { this.onload(); } },
    session: { id: 'test', history: [] }, chart: null, birthPayload: null, transits: null, timeline: null,
    crypto: require('node:crypto'), renderFacts() {}, drawChart() {}, persist() {}
  };
  vm.createContext(browser);
  for (const file of ['live-voice.js', 'video-call.js', 'live-init.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), browser);
  }
  return browser;
}

test('both Western video personas use their own voice and accent with the same chart tools', async t => {
  const { DrishtiVideo, DrishtiLive } = loadClient().window;
  const landmarks = require('../faces/landmarks.json');
  const originalFetch = global.fetch;
  t.after(() => { global.fetch = originalFetch; });
  let voice;
  global.fetch = async (_, options) => {
    voice = JSON.parse(options.body).bidiGenerateContentSetup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName;
    return { ok: true, json: async () => ({ name: 'test-token' }) };
  };
  assert.deepEqual(Array.from(DrishtiVideo.personas, p => p.gender), ['male', 'female']);
  for (const p of DrishtiVideo.personas) {
    const setup = DrishtiLive._test.setup(p);
    assert.equal(setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, p.voice);
    assert.ok(setup.systemInstruction.parts[0].text.includes(p.accent));
    assert.match(setup.systemInstruction.parts[0].text, /Western tropical astrology/);
    const names = setup.tools[0].functionDeclarations.map(f => f.name);
    for (const name of ['get_birth_context', 'save_spoken_birth_details', 'get_natal_chart', 'get_transits', 'get_transit_timeline']) assert.ok(names.includes(name));
    assert.ok(!names.includes('get_dasha'));
    assert.ok(DrishtiVideo.face(p, false).includes(p.id + '.jpg'));
    assert.ok(fs.existsSync(path.join(__dirname, '../faces', p.id + '.jpg')));
    assert.equal(landmarks[p.id].eyes.length, 2);
    assert.equal((await mintLiveToken('test', 'test', p.voice)).status, 200);
    assert.equal(voice, p.voice);
  }
  assert.equal((await mintLiveToken('test', 'test', 'invalid')).status, 400);
  assert.equal((await mintLiveToken('test', 'test')).status, 200);
  assert.equal(voice, 'Gacrux');
});

test('spoken birth details need a later confirmation and a current consultation', async () => {
  const browser = loadClient();
  const tools = browser.window.DrishtiLive._test.config().tools;
  const call = { turn: 1, isCurrent: () => true };
  const stage = await tools.save_spoken_birth_details({ action: 'stage', dateOfBirth: '1990-05-14', birthTime: '08:30', birthplace: 'London' }, call);
  const confirm = { action: 'confirm', confirmationId: stage.confirmationId };
  await assert.rejects(tools.save_spoken_birth_details(confirm, call), /later turn/);
  call.turn++;
  browser.fetch = async () => ({ ok: true, json: async () => ({ ok: true, resolved: { place: 'London' }, chart: { ascendant: { sign: 'Leo' }, placements: {} } }) });
  await assert.rejects(tools.save_spoken_birth_details(confirm, { ...call, isCurrent: () => false }), /changed/);
  assert.equal(browser.chart, null);
  const saved = await tools.save_spoken_birth_details(confirm, call);
  assert.equal(saved.status, 'saved');
  assert.match(saved.chart, /Rising Leo/);
  assert.equal(tools.get_birth_context().chartAvailable, true);
});
