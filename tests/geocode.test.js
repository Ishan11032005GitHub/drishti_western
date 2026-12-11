const test=require('node:test');
const assert=require('node:assert/strict');
const {prepareBirth}=require('../src/platform/geocode');
const fakeSearch=async name=>name==='Testpur'?[{label:'Testpur, Chhattisgarh, India',latitude:21.2514,longitude:81.6296,timeZone:'Asia/Kolkata',countryCode:'IN'}]:[];

test('unknown cities are geocoded and the local timezone offset is applied',async()=>{
  const data=await prepareBirth({dob:'1992-04-12',time:'08:30',place:'Testpur'},fakeSearch);
  assert.equal(data.place,'Testpur, Chhattisgarh, India');assert.equal(data.latitude,21.2514);assert.equal(data.utcOffset,5.5);
});
test('coordinates are left alone and a missing city gives a clear error',async()=>{
  const data=await prepareBirth({dob:'1992-04-12',time:'08:30',latitude:21.25,longitude:81.63},fakeSearch,async()=>'Asia/Kolkata');
  assert.equal(data.latitude,21.25);assert.equal(data.utcOffset,5.5);
  await assert.rejects(prepareBirth({dob:'1992-04-12',time:'08:30',latitude:1,longitude:2},fakeSearch,async()=>{throw new Error('offline')}),/timezone/);
  const india=await prepareBirth({dob:'1992-04-12',time:'08:30',latitude:21.25,longitude:81.63},fakeSearch,async()=>{throw new Error('offline')});
  assert.equal(india.utcOffset,5.5);
  await assert.rejects(prepareBirth({dob:'1992-04-12',time:'08:30',place:'Nowhereville'},fakeSearch),/not found/);
});
test('cities already in the built-in list need no network lookup',async()=>{
  const data=await prepareBirth({dob:'1992-04-12',time:'08:30',place:'Raipur'},async()=>{throw new Error('should not be called')});
  assert.equal(data.place,'Raipur');assert.ok(Number.isFinite(data.latitude));assert.equal(data.utcOffset,5.5);
});
