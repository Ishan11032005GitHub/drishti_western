const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('path');
const {calculateTransit}=require('../src/astrology/chart-engine');
const {findTransitTimeline}=require('../src/astrology/transit-timeline');

test('transit snapshot contains tropical placements and houses',async()=>{
  const transit=await calculateTransit({date:'2026-12-09',time:'12:00',place:'London',utcOffset:0},{rootDir:path.resolve(__dirname,'..')});
  assert.equal(transit.type,'western-transit-snapshot');
  assert.equal(transit.placements.Sun.sign,'Sagittarius');
  assert.equal(transit.houses.length,12);
});

test('transit timeline validates and bounds date ranges',async()=>{
  await assert.rejects(()=>findTransitTimeline({startDate:'bad',endDate:'2026-12-31',rootDir:path.resolve(__dirname,'..')}),/YYYY-MM-DD/);
  await assert.rejects(()=>findTransitTimeline({startDate:'2020-01-01',endDate:'2026-01-01',rootDir:path.resolve(__dirname,'..')}),/five years/);
});

test('transit timeline returns a bounded calculated event list',async()=>{
  const timeline=await findTransitTimeline({
    startDate:'2026-12-01',endDate:'2027-01-31',utcOffset:0,
    place:'London',focusPlanets:['Mars','Jupiter'],natalPlacements:{},rootDir:path.resolve(__dirname,'..')
  });
  assert.equal(timeline.schemaVersion,'western-transit-timeline-1.0.0');
  assert.deepEqual(timeline.focusPlanets,['Mars','Jupiter']);
  assert.ok(Array.isArray(timeline.events));
});
