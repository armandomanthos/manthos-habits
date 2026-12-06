import {createHash,ECDH} from 'node:crypto';
import webPush from 'web-push';

export const APP='https://armandomanthos.github.io';
const m=60000, day=1440*m, retention=30*day, cap=1000;
const hex=/^[0-9a-f]{64}$/;
const time=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const digest=x=>createHash('sha256').update(x).digest('hex');
const cors={'Access-Control-Allow-Origin':APP,'Vary':'Origin','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const out=(data,status=200)=>Response.json(data,{status,headers:cors});
const fail=(status,code='unavailable')=>out({ok:false,code},status);
const ready=e=>e.DB&&e.OUTBOX&&e.REGISTER_LIMIT&&/^[\w-]{87}$/.test(e.VAPID_PUBLIC_KEY||'')&&/^[\w-]{43}$/.test(e.VAPID_PRIVATE_KEY||'')&&e.VAPID_SUBJECT==='mailto:info@manthos.nl';

export function subscription(value,validateKey=false) {
  const end=value?.endpoint;
  if(typeof end!=='string'||end.length>2048)return null;
  const u=URL.parse(end);
  if(!u||u.protocol!=='https:'||u.port||u.username||u.password||u.hash||u.search)return null;
  const path={
    'fcm.googleapis.com': /^\/(?:fcm\/send|wp)\/[\w:-]{20,1536}$/,
    'updates.push.services.mozilla.com': /^\/wpush\/v[12]\/[\w-]{20,1536}$/,
    'web.push.apple.com': /^\/[\w-]{20,1536}$/
  }[u.hostname];
  if(!(path instanceof RegExp)||!path.test(u.pathname))return null;
  const {p256dh,auth}=value.keys||{};
  if(typeof p256dh!=='string'||typeof auth!=='string'||!/^[\w-]{87}$/.test(p256dh)||!/^[\w-]{22}$/.test(auth)||Buffer.from(p256dh,'base64url')[0]!==4)return null;
  if(validateKey){try{ECDH.convertKey(Buffer.from(p256dh,'base64url'),'prime256v1');}catch{return null;}}
  return {endpoint:u.href,keys:{p256dh,auth}};
}
const zones=new Map();
function local(t,zone) {
  if(typeof zone!=='string'||zone.length>64||!/^[A-Za-z0-9_+/-]+$/.test(zone))throw new Error('zone');
  if(!zones.has(zone)){
    if(zones.size>=32)zones.clear();
    zones.set(zone,new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}));
  }
  const p={};for(const {type,value} of zones.get(zone).formatToParts(t)){p[type]=Number(value);}
  return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute);
}
export function nextDue(t,hhmm,zone) {
  if(!time.test(hhmm))throw new Error('time');
  const [h,min]=hhmm.split(':').map(Number), localNow=local(t,zone);
  const localStart=Math.floor(localNow/day)*day;
  // On a fall-back day use only the first occurrence of a repeated time.
  // A spring-forward gap is delivered after the jump, rather than silently skipped.
  const stamps=[-day,0,day,2*day].map(d=>Math.floor(t/m)*m+d);
  const offsets=[...new Set(stamps.map(s=>local(s,zone)-s))];
  for(let n=0;n<3;n++){
    const target=localStart+n*day+(h*60+min)*m;
    const all=offsets.map(offset=>{const utc=target-offset;return {utc,wall:local(utc,zone)};});
    const exact=all.filter(x=>x.wall===target).sort((a,b)=>a.utc-b.utc);
    const candidates=exact.length?exact:all.filter(x=>x.wall>target&&x.wall-target<=3*3600000).sort((a,b)=>a.wall-b.wall);
    // Pick the first occurrence only; enrolling after it waits for tomorrow.
    if(candidates[0]?.utc>t)return candidates[0].utc;
  }
  throw new Error('schedule');
}
async function body(req) {
  if(!req.body||Number(req.headers.get('Content-Length'))>4096)throw new Error('body');
  const r=req.body.getReader(), chunks=[];let n=0;
  try {for(;;){const {done,value}=await r.read();if(done)break;n+=value.length;if(n>4096)throw new Error('body');chunks.push(value);}
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } finally {await r.cancel().catch(()=>{});}
}
async function sendWebPush(sub,kind,e) {
  const wire=webPush.generateRequestDetails(sub,JSON.stringify({kind}),{
    vapidDetails:{subject:e.VAPID_SUBJECT,publicKey:e.VAPID_PUBLIC_KEY,privateKey:e.VAPID_PRIVATE_KEY},TTL:kind==='test'?120:600,urgency:'normal'
  });
  const headers=new Headers(wire.headers);headers.delete('content-length');
  const r=await fetch(wire.endpoint,{method:'POST',headers,body:wire.body,redirect:'error',signal:AbortSignal.timeout(8000)});
  await r.body?.cancel().catch(()=>{});
  return r.status;
}
const row=(e,id,t)=>e.DB.prepare('SELECT * FROM reminder WHERE token_id=? AND expires>?').bind(id,t).first();
const drop=(e,id,endpoint)=>e.DB.prepare('DELETE FROM reminder WHERE token_id=? AND endpoint_id=?').bind(id,endpoint).run();

export function createWorker({now=Date.now,send=sendWebPush}={}){return {
  async fetch(req,e){
    const u=new URL(req.url), t=now();
    if(req.headers.get('Origin')!==APP)return fail(403);
    if(!/^\/api\/v1\/(config|status|subscribe|unsubscribe|test)$/.test(u.pathname)||u.search)return fail(404);
    const action=u.pathname.split('/').pop();
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'600'}});
    if(!ready(e,t))return fail(503);
    if(action==='config'&&req.method==='GET')return out({vapidPublicKey:e.VAPID_PUBLIC_KEY});
    if(action==='config'||req.method!=='POST'||req.headers.get('Content-Type')?.split(';')[0]!=='application/json')return fail(415);
    try {
      let b;try{b=await body(req);}catch{return fail(400);}
      if(typeof b?.token!=='string'||!hex.test(b.token))return fail(400);
      const id=digest(b.token);
      if(action==='unsubscribe'){await e.DB.prepare('DELETE FROM reminder WHERE token_id=?').bind(id).run();return out({ok:true});}
      if(action==='status'){
        const s=await row(e,id,t);
        if(s&&s.expires<t+23*day)await e.DB.prepare('UPDATE reminder SET expires=? WHERE token_id=? AND expires=?').bind(t+retention,id,s.expires).run();
        return out({enabled:!!s});
      }
      if(action==='subscribe'){
        if(!(await e.REGISTER_LIMIT.limit({key:req.headers.get('CF-Connecting-IP')||'unknown'})).success)return fail(429,'rate_limit');
        const sub=subscription(b.subscription,true);
        if(!sub||typeof b.time!=='string'||!time.test(b.time))return fail(400);
        let due;try{due=nextDue(t,b.time,b.zone);}catch{return fail(400);}
        const endpoint=digest(sub.endpoint);
        // Keep a browser's endpoint unique. It may be claimed again after expiry only.
        const existing=await e.DB.prepare('SELECT token_id,expires FROM reminder WHERE endpoint_id=?').bind(endpoint).first();
        if(existing&&existing.token_id!==id&&existing.expires>t)return fail(409,'existing_subscription');
        if(existing&&existing.token_id!==id)await e.DB.prepare('DELETE FROM reminder WHERE endpoint_id=? AND expires<=?').bind(endpoint,t).run();
        let write;
        try{write=await e.DB.prepare(`INSERT INTO reminder(token_id,endpoint_id,payload,hhmm,zone,due,expires)
          SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM reminder WHERE token_id=?) OR (SELECT COUNT(*) FROM reminder WHERE expires>?)<?
          ON CONFLICT(token_id) DO UPDATE SET endpoint_id=excluded.endpoint_id,payload=excluded.payload,hhmm=excluded.hhmm,zone=excluded.zone,due=excluded.due,expires=excluded.expires,queued_until=0`)
          .bind(id,endpoint,JSON.stringify(sub),b.time,b.zone,due,t+retention,id,t,cap).run();}
        catch(e){if(String(e?.message).includes('UNIQUE constraint'))return fail(409,'existing_subscription');throw e;}
        return write.meta.changes?out({ok:true}):fail(503,'capacity');
      }
      const s=await row(e,id,t);if(!s)return fail(404,'not_subscribed');
      const claim=await e.DB.prepare('UPDATE reminder SET test_after=? WHERE token_id=? AND test_after<=?').bind(t+day,id,t).run();
      if(!claim.meta.changes)return fail(429,'test_limit');
      const sub=subscription(JSON.parse(s.payload));
      const status=sub?await send(sub,'test',e).catch(()=>0):0;
      if(status>=200&&status<300)return out({ok:true,acceptedByProvider:true});
      if(status===404||status===410){await drop(e,id,s.endpoint_id);return fail(410,'not_subscribed');}
      if(status){
        // Explicit provider rejection means the message wasn't accepted. Allow
        // another user-triggered attempt after a cool-down, not after 24 hours.
        await e.DB.prepare('UPDATE reminder SET test_after=? WHERE token_id=? AND test_after=?').bind(t+5*m,id,t+day).run();
        return fail(502,status===401||status===403?'push_auth_rejected':'push_provider_rejected');
      }
      // A transport failure can mean an ambiguous acceptance; no background resend.
      await e.DB.prepare('UPDATE reminder SET test_after=? WHERE token_id=? AND test_after=?').bind(t+15*m,id,t+day).run();
      return fail(504,'push_unconfirmed');
    } catch {return fail(503);}
  },
  async scheduled(ev,e){
    if(!ready(e))return;
    const t=ev.scheduledTime||now();
    if(Math.floor(t/m)%10===0){
      await e.DB.prepare('DELETE FROM reminder WHERE token_id IN (SELECT token_id FROM reminder WHERE expires<=? LIMIT 100)').bind(t).run();
    }
    const items=await e.DB.prepare(`UPDATE reminder SET queued_until=? WHERE token_id IN
      (SELECT token_id FROM reminder WHERE due<=? AND expires>? AND queued_until<=? ORDER BY due LIMIT 100)
      RETURNING token_id,due`).bind(t+5*m,t,t,t).all();
    if(items.results.length) await e.OUTBOX.sendBatch(items.results.map(x=>({body:{id:x.token_id,at:x.due,kind:'daily'},contentType:'json'})));
  },
  async queue(batch,e){
    if(!ready(e))throw new Error('setup');
    for(const job of batch.messages){
      const a=job.body,t=now(),k=a?.kind,id=a?.id,at=a?.at;
      if(typeof id!=='string'||!hex.test(id)||!Number.isSafeInteger(at)||!['daily','test'].includes(k)){job.ack();continue;}
      const s=await row(e,id,t);
      if(!s){job.ack();continue;}
      if(k==='daily'){
        if(s.due!==at||at>t){job.ack();continue;}
        const due=nextDue(t,s.hhmm,s.zone);
        const claim=await e.DB.prepare('UPDATE reminder SET due=?,queued_until=0 WHERE token_id=? AND endpoint_id=? AND due=?').bind(due,id,s.endpoint_id,at).run();
        if(!claim.meta.changes||t-at>30*m){job.ack();continue;}
      }else{
        const claim=await e.DB.prepare('UPDATE reminder SET test_after=? WHERE token_id=? AND test_after=?').bind(at+day+1,id,at+day).run();
        if(!claim.meta.changes||t-at>5*m){job.ack();continue;}
      }
      // Ambiguous provider/network failures aren't retried after claiming, avoiding duplicate pushes.
      const sub=subscription(JSON.parse(s.payload));
      if(sub){const status=await send(sub,k,e).catch(()=>0);if(status===404||status===410)await drop(e,id,s.endpoint_id);}
      job.ack();
    }
  }
};}
export default createWorker();
