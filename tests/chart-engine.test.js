const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('path');
const {calculateNatal,calculateTransit,zodiacAspect,dignityFor}=require('../src/astrology/chart-engine');

test('natal chart calculates tropical placements and major aspects',async()=>{
  const chart=await calculateNatal({dob:'2005-03-11',time:'19:20',place:'Raipur',utcOffset:5.5},{rootDir:path.resolve(__dirname,'..')});
  assert.equal(chart.schemaVersion,'western-chart-1.0.0');
  assert.equal(chart.conventions.zodiac,'Tropical');
  assert.equal(chart.conventions.houseSystem,'Placidus');
  assert.equal(Object.keys(chart.placements).length,12);
  assert.ok(chart.placements.Sun.sign);
  assert.ok(chart.ascendant.sign);
  assert.ok(chart.aspects.every(a=>['Conjunction','Sextile','Square','Trine','Opposition'].includes(a.name)));
});

test('natal chart infers UTC offset from a known birthplace timezone',async()=>{
  const chart=await calculateNatal({dob:'2005-03-11',time:'19:20',place:'Raipur'},{rootDir:path.resolve(__dirname,'..')});
  assert.equal(chart.utc,'2005-03-11T13:50:00.000Z');
  assert.equal(chart.conventions.houseSystem,'Placidus');
});

test('birthplace coordinates override city lookup',async()=>{
  const chart=await calculateNatal({dob:'2000-01-01',time:'12:00',place:'Unknown',latitude:28.6139,longitude:77.2090,utcOffset:5.5},{rootDir:path.resolve(__dirname,'..')});
  assert.equal(chart.coordinates.latitude,28.6139);
  assert.equal(chart.coordinates.longitude,77.2090);
  assert.equal(chart.coordinates.source,'provided coordinates');
});

test('invalid profiles return clear validation errors',async()=>{
  await assert.rejects(()=>calculateNatal({dob:'bad',time:'19:20',place:'Raipur'},{rootDir:path.resolve(__dirname,'..')}),/YYYY-MM-DD/);
});

test('aspect and dignity helpers cover exact boundaries',()=>{
  assert.equal(zodiacAspect(0,180).name,'Opposition');
  assert.equal(zodiacAspect(10,70).name,'Sextile');
  assert.equal(dignityFor('Sun','Leo'),'domicile');
  assert.equal(dignityFor('Mars','Cancer'),'fall');
});
