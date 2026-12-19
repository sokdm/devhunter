const env=require('../../config/env');
const services=['website development','web application development','website redesign','e-commerce development','mobile app development','custom software development'];
async function analyzeBusiness({business,website}) {
  if(!env.OPENROUTER_API_KEY||!env.OPENROUTER_MODEL){const e=new Error('AI research is unavailable right now. Please contact your workspace administrator.');e.status=503;throw e;}
  const response=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{authorization:`Bearer ${env.OPENROUTER_API_KEY}`,'content-type':'application/json','http-referer':env.APP_URL,'x-title':'DevHunter AI'},body:JSON.stringify({model:env.OPENROUTER_MODEL,temperature:0.1,response_format:{type:'json_object'},messages:[{role:'system',content:`Analyze only supplied evidence. Never invent facts. Output JSON with keys businessOverview, websiteOverview, verifiedProblems (array with claim,evidenceUrl,evidence,confidence), potentialImprovements (array with suggestion,reason,assumption), recommendedServices (array restricted to ${services.join(', ')}), outreachApproach, confidence (0..1), evidence (array of {url,claim}). Verified problems must be directly supported by website evidence; put hypotheses in potentialImprovements and label assumptions.`},{role:'user',content:JSON.stringify({business,website})}]})});
  if(!response.ok){const e=new Error(`The AI service returned HTTP ${response.status}`);e.status=502;throw e;}
  const payload=await response.json(); const content=payload.choices?.[0]?.message?.content;
  let report; try{report=JSON.parse(content);}catch{const e=new Error('The AI service returned an invalid research response');e.status=502;throw e;}
  if(!Array.isArray(report.verifiedProblems)||!Array.isArray(report.potentialImprovements)||!Array.isArray(report.recommendedServices)){const e=new Error('AI report is missing required structured fields');e.status=502;throw e;}
  report.recommendedServices=report.recommendedServices.filter(x=>services.includes(x));
  return report;
}
module.exports={analyzeBusiness,services};
