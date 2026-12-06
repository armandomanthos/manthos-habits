import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createECDH,randomBytes} from 'node:crypto';
import webPush from 'web-push';
import {APP,createWorker,nextDue,subscription} from './worker.mjs';

const m=60000, day=1440*m;
const ts=s=>Date.parse(s);
const fixture=()=>{const c=createECDH('prime256v1');c.generateKeys();
return {endpoint:'https://fcm.googleapis.com/fcm/send/'+randomBytes(24).toString('base64url'),keys:{p256dh:c.getPublicKey().toString('base64url'),auth:randomBytes(16).toString('base64url')}};};
function setup(){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
 const bind=(query,args=[])=>({bind:(...params)=>bind(query,params),all:async()=>({results:sqlite.prepare(query).all(...args)}),first:async()=>sqlite.prepare(query).get(...args),run:async()=>({meta:sqlite.prepare(query).run(...args)})});
 const messages=[], sends=[], keys=webPush.generateVAPIDKeys();
 let t=ts('2026-12-06T15:00:00Z'),response=201,allow=true;
 const e={DB:{prepare:q=>bind(q)},OUTBOX:{send:async x=>messages.push(x),sendBatch:async list=>messages.push(...list.map(x=>x.body))},REGISTER_LIMIT:{limit:async()=>({success:allow})},VAPID_SUBJECT:'mailto:info@manthos.nl',VAPID_PUBLIC_KEY:keys.publicKey,VAPID_PRIVATE_KEY:keys.privateKey};
 const w=createWorker({now:()=>t,send:async(s,k)=>{sends.push([s,k]);return response;}});
 const invoke=(op,data,origin=APP,method=data?'POST':'GET')=>w.fetch(new Request('https://worker.test/api/v1/'+op,{method,headers:{Origin:origin,...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined}),e);
 const cron=()=>w.scheduled({scheduledTime:t},e);
 const drain=async (double=false)=>{let item;while((item=messages.shift())){const b={messages:[{body:item,ack(){}}]};if(double) await Promise.all([w.queue(b,e),w.queue(b,e)]);else await w.queue(b,e);}};
 return {sqlite,invoke,cron,drain,messages,sends,keys,change:x=>{t+=x;},allow:x=>{allow=x},status:x=>{response=x}};
}
const a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64);
const input=(token,sub=fixture(),time='16:05',zone='Europe/Amsterdam')=>({token,subscription:sub,time,zone});
test('times and DST keep local daily time without duplicates',()=>{
 assert.equal(nextDue(ts('2026-12-06T15:00:00Z'),'16:05','Europe/Amsterdam'),ts('2026-12-06T15:05:00Z'));
 assert.equal(nextDue(ts('2027-03-27T18:00:00Z'),'02:30','Europe/Amsterdam'),ts('2027-03-28T01:30:00Z'));
 assert.equal(nextDue(ts('2027-10-30T18:00:00Z'),'02:30','Europe/Amsterdam'),ts('2027-10-31T00:30:00Z'));
 assert.equal(nextDue(ts('2027-10-31T00:31:00Z'),'02:30','Europe/Amsterdam'),ts('2027-11-01T01:30:00Z'));
 assert.throws(()=>nextDue(Date.now(),'25:30','Europe/Amsterdam'));
});
test('authority, subscriptions, ownership and endpoint restrictions',async()=>{
 const x=setup(), sub=fixture();
 assert.equal((await x.invoke('config',null,'https://other.invalid')).status,403);
 assert.equal((await x.invoke('subscribe',null,APP,'OPTIONS')).status,204);
 assert.equal((await x.invoke('config')).headers.get('Access-Control-Allow-Origin'),APP);
 assert.equal((await x.invoke('subscribe',input(a,sub))).status,200);
 assert.equal((await x.invoke('subscribe',input(b,sub))).status,409);
 assert.equal((await x.invoke('subscribe',input(b,fixture(),'19:00','Not/AZone'))).status,400);
 assert.equal((await x.invoke('subscribe',input(b,{...sub,endpoint:'https://fcm.googleapis.com/not-a-push-endpoint'}))).status,400);
 assert.equal(subscription({...sub,endpoint:'https://q.example.com/fcm/send/some-token'}),null);
 assert.equal((await x.invoke('subscribe',input(b))).status,200);
 assert.deepEqual(await (await x.invoke('status',{token:c})).json(),{enabled:false});
 assert.equal((await x.invoke('unsubscribe',{token:c})).status,200);
 assert.deepEqual(await (await x.invoke('status',{token:a})).json(),{enabled:true});
 x.allow(false);assert.equal((await x.invoke('subscribe',input(c))).status,429);
 assert.equal(x.sqlite.prepare('select count(*) n from reminder').get().n,2);
});
test('daily due jobs are per device; leases, date rollover, cancellation and duplicates',async()=>{
 const x=setup();
 await x.invoke('subscribe',input(a));await x.invoke('subscribe',input(b));await x.invoke('subscribe',input(c,fixture(),'16:06'));
 await x.cron();assert.equal(x.messages.length,0);
 x.change(5*m); await x.cron(); await x.cron(); assert.equal(x.messages.length,2);
 await x.invoke('unsubscribe',{token:b}); await x.drain(true);assert.equal(x.sends.length,1);
 x.change(m);await x.cron();await x.drain();assert.equal(x.sends.length,2);
 x.change(day-m);await x.cron();await x.drain();assert.equal(x.sends.length,3);
});
test('test reports real provider acceptance; failures get a cool-down',async()=>{
 const x=setup();
 await x.invoke('subscribe',input(a));
 assert.deepEqual(await (await x.invoke('test',{token:a})).json(),{ok:true,acceptedByProvider:true});
 assert.equal((await x.invoke('test',{token:a})).status,429);
 assert.equal(x.sends.length,1); assert.equal(x.messages.length,0);
 x.change(day+m);x.status(403);
 assert.deepEqual(await (await x.invoke('test',{token:a})).json(),{ok:false,code:'push_auth_rejected'});
 assert.equal(x.sends.length,2);
 assert.equal((await x.invoke('test',{token:a})).status,429);
 x.change(5*m);x.status(410);
 assert.equal((await x.invoke('test',{token:a})).status,410);
 assert.deepEqual(await (await x.invoke('status',{token:a})).json(),{enabled:false});
 await x.invoke('subscribe',input(b));
 x.change(31*day);assert.deepEqual(await (await x.invoke('status',{token:b})).json(),{enabled:false});
});
test('day quota applies atomically; existing users can update times',async()=>{
 const x=setup();const inert=ts('2026-12-06T20:00:00Z');
 const add=x.sqlite.prepare('insert into reminder(token_id,endpoint_id,payload,hhmm,zone,due,expires) values(?,?,?,?,?,?,?)');
 for(let i=0;i<999;i++)add.run('token'+i,'endpoint'+i,'{}','20:00','Etc/UTC',inert,inert+day);
 const sub=fixture();
 assert.equal((await x.invoke('subscribe',input(a,sub))).status,200);
 assert.equal((await x.invoke('subscribe',input(b))).status,503);
 assert.equal((await x.invoke('subscribe',input(a,sub,'21:00'))).status,200);
 assert.equal(x.sqlite.prepare('select count(*) n from reminder').get().n,1000);
});
