import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createReminderService, localClock, parseSubscription } from './server.mjs';

const origin='https://armandomanthos.github.io';
const token='a'.repeat(64), another='b'.repeat(64);
const subscription={
  endpoint:'https://fcm.googleapis.com/fcm/send/testing',
  keys:{ p256dh:Buffer.concat([Buffer.from([4]),Buffer.alloc(64)]).toString('base64url'), auth:Buffer.alloc(16).toString('base64url') }
};
const slot={time:'19:00',zone:'Europe/Amsterdam'};
test('safe endpoints only and Wall Clock accounts for DST',()=>{
  assert.equal(parseSubscription(subscription).endpoint,subscription.endpoint);
  for (const endpoint of ['https://localhost/push/abc','http://fcm.googleapis.com/fcm/send/to','https://fcm.googleapis.com.attacker.invalid/a','https://a@fcm.googleapis.com/fcm','https://fcm.googleapis.com:8181/fcm','https://127.0.0.1/push/token']) {
    assert.throws(()=>parseSubscription({...subscription,endpoint}), {code:400});
  }
  assert.deepEqual(localClock(Date.parse('2026-03-29T17:00:00Z'),slot.zone),{date:'2026-03-29',minute:1140});
  assert.deepEqual(localClock(Date.parse('2026-10-25T18:00:00Z'),slot.zone),{date:'2026-10-25',minute:1140});
});
test('opt-in, token-scoped access, test delivery, daily scheduling, and unsubscribe',async t=>{
  let at=Date.parse('2026-12-04T17:59:50Z');
  const notifications=[];
  const svc=createReminderService({origin,publicKey:'test-only-key',now:()=>at,
    send:async (sub,kind)=>notifications.push([sub.endpoint,kind])});
  svc.server.listen(0,'127.0.0.1');
  await once(svc.server,'listening');
  t.after(async()=>{ await new Promise(resolve=>svc.server.close(resolve)); svc.close(); });
  const api='http://127.0.0.1:'+svc.server.address().port;
  const get=(path,site=origin)=>fetch(api+path,{headers:{Origin:site}});
  const post=(path,data,site=origin)=>fetch(api+path,{method:'POST',headers:{Origin:site,'Content-Type':'application/json'},body:JSON.stringify(data)});
  assert.equal((await get('/v1/config','https://else.invalid')).status,403);
  const config=await get('/v1/config');
  assert.equal(config.headers.get('access-control-allow-origin'),origin);
  assert.deepEqual(await config.json(),{vapidPublicKey:'test-only-key'});
  assert.deepEqual(await (await post('/v1/status',{token})).json(),{enabled:false});
  assert.equal((await post('/v1/subscribe',{token,subscription,...slot,time:'25:00'})).status,400);
  assert.equal((await post('/v1/subscribe',{token,subscription,...slot})).status,200);
  assert.deepEqual(await (await post('/v1/status',{token})).json(),{enabled:true});
  assert.equal((await post('/v1/subscribe',{token:another,subscription,...slot})).status,409);
  assert.equal((await post('/v1/test',{token:another})).status,404);
  assert.equal((await post('/v1/test',{token})).status,200);
  assert.equal((await post('/v1/test',{token})).status,429);
  await svc.dispatch();
  assert.deepEqual(notifications,[[subscription.endpoint,'test']]);
  at+=15_000;
  await svc.dispatch();
  await svc.dispatch();
  assert.deepEqual(notifications,[[subscription.endpoint,'test'],[subscription.endpoint,'daily']]);
  assert.equal((await post('/v1/unsubscribe',{token})).status,200);
  at+=86_400_000;
  await svc.dispatch();
  assert.equal(notifications.length,2);
  assert.deepEqual(await (await post('/v1/status',{token})).json(),{enabled:false});
});
test('a gone push endpoint is removed after delivery fails',async t=>{
  const svc=createReminderService({origin,publicKey:'test-only-key',
    send:async ()=>{ throw Object.assign(new Error('gone'),{statusCode:410}); }});
  svc.server.listen(0,'127.0.0.1'); await once(svc.server,'listening');
  t.after(async()=>{ await new Promise(resolve=>svc.server.close(resolve)); svc.close(); });
  const post=(path,data)=>fetch('http://127.0.0.1:'+svc.server.address().port+path,
    {method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(data)});
  assert.equal((await post('/v1/subscribe',{token,subscription,...slot})).status,200);
  assert.equal((await post('/v1/test',{token})).status,424);
  assert.deepEqual(await (await post('/v1/status',{token})).json(),{enabled:false});
});
