const env = require('../../config/env');
const USER_AGENT = env.USER_AGENT;
const categories = {
  hotel: '[tourism~"^(hotel|motel|hostel|guest_house)$"]', restaurant: '[amenity~"^(restaurant|cafe|fast_food)$"]', school: '[amenity~"^(school|college|university)$"]', hospital: '[amenity~"^(hospital|clinic)$"]', real_estate: '[office="estate_agent"]', retail: '[shop]', travel_agency: '[shop="travel_agency"]', law_firm: '[office="lawyer"]', construction: '[office="construction"]', professional_services: '[office~"^(accountant|architect|consulting|lawyer)$"]', other: '[name]'
};
function escapeOverpass(value='') { return String(value).replace(/[\\"\[\]{}|^$]/g, ' ').replace(/\s+/g,' ').trim().slice(0,120); }
function buildQuery({ category='other', city, region, country, limit=50 }) {
  const filter = categories[category]; if (!filter) { const e=new Error('Unsupported business category'); e.status=400; throw e; }
  const place = city || region || country;
  const areaName = escapeOverpass(place||'');
  if (!areaName) { const e=new Error('Provide at least a country, region, or city'); e.status=400; throw e; }
  const safeLimit=Math.min(100,Math.max(1,Number(limit)||50));
  const parent = country && (city || region) ? `area["name"="${escapeOverpass(country)}"]["boundary"="administrative"]["admin_level"="2"]->.country;` : '';
  const level = city ? '8' : region ? '4' : '2';
  const target = parent ? `area["name"="${areaName}"]["boundary"="administrative"]["admin_level"="${level}"](area.country)->.searchArea;` : `area["name"="${areaName}"]["boundary"="administrative"]["admin_level"="${level}"]->.searchArea;`;
  return `[out:json][timeout:15];${parent}${target}(node${filter}(area.searchArea);way${filter}(area.searchArea);relation${filter}(area.searchArea););out center tags ${safeLimit};`;
}
async function discover({ category, city, region, country, limit }) {
  const controller=new AbortController(); const timer=setTimeout(()=>controller.abort(),env.OVERPASS_TIMEOUT_MS);
  try {
    const response=await fetch(env.OVERPASS_URL,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded','user-agent':USER_AGENT},body:new URLSearchParams({data:buildQuery({category,city,region,country,limit})}),signal:controller.signal});
    if(!response.ok) { const e=new Error('Business listings are temporarily unavailable. Please try again in a moment.');e.status=502;throw e; }
    const data=await response.json();
    return (data.elements||[]).filter(x=>x.tags?.name).map(x=>({source:'openstreetmap',sourceId:`${x.type}/${x.id}`,name:x.tags.name,category,country,region,city,location:[x.tags['addr:street'],x.tags['addr:city']||city,x.tags['addr:country']||country].filter(Boolean).join(', '),websiteUrl:x.tags.website||null,websiteAvailability:x.tags.website?'available':'missing',phone:x.tags.phone||x.tags['contact:phone']||null,email:x.tags.email||x.tags['contact:email']||null,coordinates:x.lat?{lat:x.lat,lon:x.lon}:x.center||null,attribution:'© OpenStreetMap contributors',sourceUrl:`https://www.openstreetmap.org/${x.type}/${x.id}`,discoveredAt:new Date()}));
  } catch(error) { if(error.name==='AbortError'){const timeout=new Error('This search is taking longer than expected. Try a nearby city or retry in a moment.');timeout.status=504;throw timeout;} throw error; } finally { clearTimeout(timer); }
}
module.exports={discover,categories,buildQuery};
