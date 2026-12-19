const env = require('../../config/env');
const logger = require('../../config/logger');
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
  // Administrative levels vary between countries and cities. Requiring a
  // particular level (for example level 8 for every city) silently returns
  // no area for many valid locations, so constrain by name and country only.
  const target = parent ? `area["name"="${areaName}"]["boundary"="administrative"](area.country)->.searchArea;` : `area["name"="${areaName}"]["boundary"="administrative"]->.searchArea;`;
  return `[out:json][timeout:15];${parent}${target}(node${filter}(area.searchArea);way${filter}(area.searchArea);relation${filter}(area.searchArea););out center tags ${safeLimit};`;
}
async function discover({ category, city, region, country, limit }) {
  const query=buildQuery({category,city,region,country,limit});
  const endpoints=[...new Set([env.OVERPASS_URL,'https://overpass.private.coffee/api/interpreter'])];
  let lastError;
  for(let index=0;index<endpoints.length;index++){
    const endpoint=endpoints[index],controller=new AbortController(),timer=setTimeout(()=>controller.abort(),Math.min(env.OVERPASS_TIMEOUT_MS,15000));
    try{
      const response=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded','user-agent':USER_AGENT},body:new URLSearchParams({data:query}),signal:controller.signal});
      if(!response.ok){const retryable=[429,502,503,504].includes(response.status);lastError=new Error(retryable?'Business listings are temporarily busy. Please retry in a moment.':'Business listings are temporarily unavailable. Please try again.');lastError.status=retryable?503:502;if(retryable&&index<endpoints.length-1){logger.warn({endpoint,status:response.status},'Business listing source busy; trying backup');continue;}throw lastError;}
      const data=await response.json();
      return (data.elements||[]).filter(x=>x.tags?.name).map(x=>({source:'openstreetmap',sourceId:`${x.type}/${x.id}`,name:x.tags.name,category,country,region,city,location:[x.tags['addr:street'],x.tags['addr:city']||city,x.tags['addr:country']||country].filter(Boolean).join(', '),websiteUrl:x.tags.website||null,websiteAvailability:x.tags.website?'available':'missing',phone:x.tags.phone||x.tags['contact:phone']||null,email:x.tags.email||x.tags['contact:email']||null,coordinates:x.lat?{lat:x.lat,lon:x.lon}:x.center||null,attribution:'© OpenStreetMap contributors',sourceUrl:`https://www.openstreetmap.org/${x.type}/${x.id}`,discoveredAt:new Date()}));
    }catch(error){
      if(error===lastError)throw error;
      if(error.name==='AbortError'){lastError=new Error('This search is taking longer than expected. Try a nearby city or retry in a moment.');lastError.status=504;}
      else{lastError=new Error('Business listings could not be reached. Please retry in a moment.');lastError.status=502;lastError.cause=error;}
      if(index<endpoints.length-1){logger.warn({endpoint,err:error},'Business listing source failed; trying backup');continue;}
      throw lastError;
    }finally{clearTimeout(timer);}
  }
  throw lastError||new Error('Business listings are temporarily unavailable. Please try again.');
}
module.exports={discover,categories,buildQuery};
