const ZODIAC = Object.freeze(['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces']);
const PLANETS = Object.freeze(['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune','Pluto','North Node','South Node']);
const RULERS = Object.freeze({
  Aries:'Mars', Taurus:'Venus', Gemini:'Mercury', Cancer:'Moon', Leo:'Sun', Virgo:'Mercury',
  Libra:'Venus', Scorpio:'Mars', Sagittarius:'Jupiter', Capricorn:'Saturn', Aquarius:'Uranus', Pisces:'Neptune'
});
const CITIES = Object.freeze({
  raipur:[21.2514,81.6296,'Asia/Kolkata'],
  delhi:[28.6139,77.2090,'Asia/Kolkata'],
  mumbai:[19.0760,72.8777,'Asia/Kolkata'],
  kolkata:[22.5726,88.3639,'Asia/Kolkata'],
  bengaluru:[12.9716,77.5946,'Asia/Kolkata'],
  london:[51.5074,-0.1278,'Europe/London'],
  'new york':[40.7128,-74.0060,'America/New_York'],
  'los angeles':[34.0522,-118.2437,'America/Los_Angeles'],
  paris:[48.8566,2.3522,'Europe/Paris'],
  sydney:[-33.8688,151.2093,'Australia/Sydney']
});
module.exports={ZODIAC,PLANETS,RULERS,CITIES};
