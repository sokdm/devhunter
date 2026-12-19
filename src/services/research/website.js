const dns = require('node:dns/promises');
const net = require('node:net');
const { URL } = require('node:url');
const https = require('node:https');
const http = require('node:http');
const { Readable } = require('node:stream');
const env = require('../../config/env');

function isPublicIp(ip) {
  if (net.isIPv4(ip)) { const [a,b]=ip.split('.').map(Number); return !(a===10||a===127||a===0||a>=224||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&b===168)||(a===100&&b>=64&&b<=127)); }
  if (net.isIPv6(ip)) { const s=ip.toLowerCase(); if(s==='::1'||s==='::'||s==='0:0:0:0:0:0:0:1'||s==='0:0:0:0:0:0:0:0')return false; return !(s.startsWith('fc')||s.startsWith('fd')||s.startsWith('fe80:')||s.startsWith('ff')||s.startsWith('::ffff:127.')||s.startsWith('::ffff:10.')||s.startsWith('::ffff:192.168.')||s.startsWith('::ffff:169.254.')||/^::ffff:172\.(1[6-9]|2\d|3[01])\./.test(s)); }
  return false;
}
async function validateUrl(value) {
  let url; try { url=new URL(value); } catch { const e=new Error('A valid website URL is required');e.status=400;throw e; }
  if (!['http:','https:'].includes(url.protocol)||url.username||url.password) { const e=new Error('Only public HTTP and HTTPS URLs are allowed');e.status=400;throw e; }
  const records=await dns.lookup(url.hostname,{all:true,verbatim:true});
  if (!records.length||records.some(r=>!isPublicIp(r.address))) { const e=new Error('Website resolves to a restricted network address');e.status=400;throw e; }
  return { url, pinnedIp: records[0].address };
}
async function inspectWebsite(inputUrl) {
  if (!env.WEBSITE_RESEARCH_ENABLED) { const e=new Error('Website inspection is disabled. Set WEBSITE_RESEARCH_ENABLED=true after reviewing outbound network safeguards.');e.status=503;throw e; }
  const started=Date.now(); let current=inputUrl;
  for(let redirects=0;redirects<=4;redirects++) {
    const {url,pinnedIp}=await validateUrl(current);
    const response=await pinnedRequest(url,pinnedIp);
    if([301,302,303,307,308].includes(response.status)) { const location=response.headers.get('location'); if(!location)break; current=new URL(location,url).href; continue; }
    if(!response.ok) return {url:url.href,availability:'http_error',httpStatus:response.status,evidence:[],durationMs:Date.now()-started};
    const contentType=response.headers.get('content-type')||''; if(!contentType.includes('text/html')) return {url:url.href,availability:'available_non_html',httpStatus:response.status,contentType,evidence:[],durationMs:Date.now()-started};
    const reader=response.body.getReader(); const chunks=[]; let size=0;
    while(size<env.WEBSITE_MAX_BYTES) { const {done,value}=await reader.read(); if(done)break; const part=value.subarray(0,env.WEBSITE_MAX_BYTES-size);chunks.push(part);size+=part.length;if(part.length<value.length)break; }
    await reader.cancel().catch(()=>{}); const html=Buffer.concat(chunks).toString('utf8');
    return analyzeHtml(url.href,html,response.status,Date.now()-started);
  }
  const e=new Error('Website exceeded the redirect limit');e.status=400;throw e;
}
function pinnedRequest(url,ip) { return new Promise((resolve,reject)=>{const mod=url.protocol==='https:'?https:http;const req=mod.request(url,{method:'GET',headers:{'user-agent':env.USER_AGENT,'accept':'text/html,application/xhtml+xml'},servername:url.hostname,lookup:(hostname,opts,cb)=>{if(typeof opts==='function')cb=opts;cb(null,ip,net.isIPv6(ip)?6:4);}},res=>{resolve({status:res.statusCode,ok:res.statusCode>=200&&res.statusCode<300,headers:{get:name=>res.headers[name.toLowerCase()]||null},body:Readable.toWeb(res)});});req.setTimeout(env.WEBSITE_TIMEOUT_MS,()=>req.destroy(new Error('Website inspection timed out')));req.on('error',reject);req.end();}); }
function text(html) { return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim(); }
function analyzeHtml(url,html,httpStatus,durationMs) {
  const links=[...html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi)].map(m=>m[1]);
  const lower=html.toLowerCase(); const visibleText=text(html);
  const title=html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g,'').trim()||null;
  const metaDescription=html.match(/<meta\b[^>]*name=["']description["'][^>]*content=["']([^"']*)["'][^>]*>/i)?.[1]||null;
  const mobile=/name=["']viewport["']/i.test(html);
  const headings=[...html.matchAll(/<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/gi)].slice(0,30).map(m=>text(m[1]));
  const mailto=html.match(/mailto:([^"'?\s]+)/i)?.[1]||null; const phone=html.match(/(?:tel:)([^"'?\s]+)/i)?.[1]||null;
  const forms=(html.match(/<form\b/gi)||[]).length; const ecommerce=/cart|checkout|add.to.cart|shopify|woocommerce/i.test(lower); const booking=/book now|booking|reservation|reserve a room/i.test(visibleText);
  const cta=/<button\b|<a\b[^>]*class=["'][^"']*(?:button|btn|cta)/i.test(html);
  const evidence=[]; if(!title)evidence.push({type:'seo',claim:'No HTML title element was found',verified:true,url}); if(!metaDescription)evidence.push({type:'seo',claim:'No meta description was found',verified:true,url}); if(!mobile)evidence.push({type:'mobile',claim:'No viewport meta tag was found',verified:true,url}); if(!headings.length)evidence.push({type:'structure',claim:'No H1–H3 headings were found',verified:true,url});
  return {url,availability:'available',httpStatus,contentType:'text/html',title,metaDescription,hasViewportMeta:mobile,headings,linkCount:links.length,contactSignals:{email:mailto,phone},features:{forms,ecommerceSignals:ecommerce,bookingSignals:booking,callToActionSignals:cta},performance:{fetchDurationMs:durationMs,bytesRead:Buffer.byteLength(html)},evidence,textExcerpt:visibleText.slice(0,5000)};
}
module.exports={inspectWebsite,analyzeHtml,validateUrl,isPublicIp};
