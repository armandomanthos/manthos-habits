import {createHash,timingSafeEqual} from 'node:crypto';
import webPush from 'web-push';

const minute=60_000, day=86_400_000, time=/^([01]\d|2[0-3]):[0-5]\d$/;
const digest=x=>createHash('sha256').update(x).digest('hex');
const secure=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length<=256&&timingSafeEqual(Buffer.from(digest(a)),Buffer.from(digest(b)));
const out=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'}});
const fail=status=>out({ok:false},status);
const expiry=e=>Date.parse(e.PILOT_EXPIRES_AT||'');
const ready=(e,t)=>e.DB&&e.ASSETS&&/^[a-f0-9]{32,64}$/.test(e.PILOT_PIN||'')&&/^[\w-]{87}$/.test(e.VAPID_PUBLIC_KEY||'')&&/^[\w-]{43}$/.test(e.VAPID_PRIVATE_KEY||'')&&/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.VAPID_SUBJECT||'')&&expiry(e)>t&&expiry(e)<=t+3*day;

export function parseSub(data) {
  const end=data?.endpoint;
  if(typeof end!=='string'||end.length>2048)return null;
  const u=URL.parse(end);
  if(!u||u.protocol!=='https:'||u.port||u.username||u.password||u.hash||u.pathname.length<3||
      !/^(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)?push\.apple\.com|wns\d+-[a-z0-9]+\.notify\.windows\.com)$/.test(u.hostname))return null;
  const {p256dh,auth}=data.keys||{};
  if(typeof p256dh!=='string'||typeof auth!=='string'||!/^[A-Za-z0-9_-]{87}$/.test(p256dh)||!/^[A-Za-z0-9_-]{22}$/.test(auth)||Buffer.from(p256dh,'base64url')[0]!==4)return null;
  return {endpoint:u.href,keys:{p256dh,auth}};
}
const clocks=new Map();
export function clock(epoch,zone) {
  if(typeof zone!=='string'||zone.length>64||!/^[A-Za-z0-9_+/-]+$/.test(zone))throw new Error('zone');
  if(!clocks.has(zone)){
    if(clocks.size>16)clocks.clear();
    clocks.set(zone,new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}));
  }
  const p=Object.fromEntries(clocks.get(zone).formatToParts(epoch).map(v=>[v.type,v.value]));
  return {date:p.year+'-'+p.month+'-'+p.day,minute:Number(p.hour)*60+Number(p.minute)};
}
async function smallText(req,limit) {
  if(Number(req.headers.get('Content-Length'))>limit||!req.body)throw new Error('body');
  const r=req.body.getReader(), chunks=[];
  let bytes=0;
  try {
    for(;;){
      const {done,value}=await r.read();if(done)break;
      bytes+=value.byteLength;if(bytes>limit)throw new Error('body');chunks.push(value);
    }
    return new TextDecoder().decode(Buffer.concat(chunks));
  } finally { await r.cancel().catch(()=>{}); }
}
async function sendWebPush(sub,kind,e) {
  const wire=webPush.generateRequestDetails(sub,JSON.stringify({kind}),{
    vapidDetails:{subject:e.VAPID_SUBJECT,publicKey:e.VAPID_PUBLIC_KEY,privateKey:e.VAPID_PRIVATE_KEY},
    TTL:kind==='test'?120:600,urgency:'normal'
  });
  const headers=new Headers(wire.headers);headers.delete('content-length');
  const result=await fetch(wire.endpoint,{method:'POST',headers,body:wire.body,redirect:'error',signal:AbortSignal.timeout(9000)});
  return result.status;
}
const takeRow=e=>e.DB.prepare('SELECT * FROM pilot WHERE slot = 1').first();
async function deliver(row,kind,e,sender){
  try{
    const sub=parseSub(JSON.parse(row.subscription));if(!sub)return false;
    const status=await sender(sub,kind,e);
    if(status===404||status===410)await e.DB.prepare('DELETE FROM pilot WHERE slot=1 AND token_hash=? AND subscription=?').bind(row.token_hash,row.subscription).run();
    return status>=200&&status<300;
  }catch{return false;}
}
const loginPage=()=>new Response('<!doctype html><html lang="nl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Manthos meldingentest</title><body><main><h1>Besloten Manthos-meldingentest</h1><p>Vul je persoonlijke testcode in. Gebruik een testdoel, geen persoonlijke gegevens.</p><form method="post" action="/pilot-access"><label>Testcode <input name="pin" type="password" maxlength="64" required></label> <button>Open test</button></form></main>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'}});
export function createPilot({now=Date.now,sender=sendWebPush}={}) {
  return {
    async fetch(req,e){
      const u=new URL(req.url), t=now();
      if(!ready(e,t))return fail(503);
      const origin=req.headers.get('Origin');
      const cookie=(req.headers.get('Cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('__Host-mhPilot='));
      const proof=digest('manthos-test-cookie:'+e.PILOT_PIN);
      if(u.pathname==='/pilot-access'&&req.method==='POST'){
        if(origin!==u.origin)return fail(403);
        let pin;try{pin=new URLSearchParams(await smallText(req,256)).get('pin');}catch{return fail(400);}
        if(!secure(pin, e.PILOT_PIN))return fail(403);
        return new Response(null,{status:303,headers:{Location:'/', 'Cache-Control':'no-store','Set-Cookie':'__Host-mhPilot='+proof+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+Math.floor((expiry(e)-t)/1000)}});
      }
      if(!secure(cookie?.slice('__Host-mhPilot='.length),proof)){
        return u.pathname==='/'&&req.method==='GET'?loginPage():fail(403);
      }
      if(u.pathname==='/push-config.json'&&req.method==='GET')return out({apiBase:'/api/'});
      if(!u.pathname.startsWith('/api/')){
        if(req.method!=='GET'&&req.method!=='HEAD')return fail(405);
        const asset=await e.ASSETS.fetch(req), h=new Headers(asset.headers);h.set('X-Robots-Tag','noindex, nofollow');h.set('Cache-Control','private, no-store');h.set('Referrer-Policy','no-referrer');
        return new Response(asset.body,{status:asset.status,headers:h});
      }
      if(u.pathname==='/api/v1/config'&&req.method==='GET')return out({vapidPublicKey:e.VAPID_PUBLIC_KEY});
      if(req.method!=='POST'||origin!==u.origin||req.headers.get('Content-Type')?.split(';')[0]!=='application/json')return fail(403);
      let body;
      try{body=JSON.parse(await smallText(req,4096));if(typeof body?.token!=='string'||!/^[0-9a-f]{64}$/.test(body.token))return fail(400);}catch{return fail(400);}
      const id=digest(body.token), row=await takeRow(e);
      if(u.pathname==='/api/v1/status')return out({enabled:row?.token_hash===id});
      if(u.pathname==='/api/v1/subscribe'){
        if(row&&row.token_hash!==id)return fail(409);
        const sub=parseSub(body.subscription);
        if(!sub||typeof body.time!=='string'||!time.test(body.time))return fail(400);
        try{clock(t,body.zone);}catch{return fail(400);}
        const result=await e.DB.prepare('INSERT INTO pilot(slot,token_hash,subscription,time,zone) VALUES(1,?,?,?,?) ON CONFLICT(slot) DO UPDATE SET subscription=excluded.subscription,time=excluded.time,zone=excluded.zone WHERE pilot.token_hash=excluded.token_hash').bind(id,JSON.stringify(sub),body.time,body.zone).run();
        return result.meta.changes?out({ok:true}):fail(409);
      }
      if(row?.token_hash!==id)return fail(404);
      if(u.pathname==='/api/v1/unsubscribe'){
        await e.DB.prepare('DELETE FROM pilot WHERE slot=1 AND token_hash=?').bind(id).run();
        return out({ok:true});
      }
      if(u.pathname==='/api/v1/test'){
        const claimed=await e.DB.prepare('UPDATE pilot SET last_test=? WHERE slot=1 AND token_hash=? AND (last_test IS NULL OR last_test<=?)').bind(t,id,t-60*minute).run();
        if(!claimed.meta.changes)return fail(429);
        return await deliver(row,'test',e,sender)?out({ok:true}):fail(424);
      }
      return fail(404);
    },
    async scheduled(_,e){
      const t=now();
      if(!ready(e,t)){
        if(e.DB&&Number.isFinite(expiry(e))&&expiry(e)<=t)await e.DB.prepare('DELETE FROM pilot').run();
        return;
      }
      const row=await takeRow(e);
      if(!row)return;
      const local=clock(t,row.zone),[h,m]=row.time.split(':').map(Number), late=local.minute-h*60-m;
      if(late<0||late>=10||local.date===row.last_day)return;
      const claimed=await e.DB.prepare('UPDATE pilot SET last_day=? WHERE slot=1 AND token_hash=? AND subscription=? AND time=? AND zone=? AND (last_day IS NULL OR last_day<>?)').bind(local.date,row.token_hash,row.subscription,row.time,row.zone,local.date).run();
      if(claimed.meta.changes)await deliver(row,'daily',e,sender);
    }
  };
}
export default createPilot();
