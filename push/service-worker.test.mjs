import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

test('service worker shows only the intended reminder and opens the app scope', async () => {
  const handlers = {}, notifications = [], opened = [], routed = [];
  let local = null;
  const caches = {open:async()=>({match:async()=>local && {json:async()=>local}})};
  const scope = 'https://armandomanthos.github.io/manthos-habits/';
  const self = {
    registration:{ scope,showNotification:async (...args)=>notifications.push(args) },
    clients:{ matchAll:async ()=>[],openWindow:async url=>opened.push(url) },
    addEventListener:(type,fn)=>{handlers[type]=fn;}
  };
  runInNewContext(await readFile(new URL('../service-worker.js',import.meta.url),'utf8'),{self,URL,caches});
  async function emit(type, payload) {
    let pending;
    handlers[type]({...payload,waitUntil:p=>{pending=p;}});
    await pending;
  }
  await emit('push',{data:{json:()=>({kind:'test',title:'ignored',path:'https://else.invalid/'})}});
  await emit('push',{data:{json:()=>{throw new Error('invalid data');}}});
  assert.equal(notifications[0][0],'Manthos Habit Tracker');
  assert.match(notifications[0][1].body,/testmelding/);
  assert.match(notifications[1][1].body,/vink je actie af/);
  local = {title:'De Krijger · Tijd voor je actie',action:'20 minuten trainen'};
  await emit('push',{data:{json:()=>({title:'Ignored',action:'Ignored'})}});
  assert.equal(notifications[2][0],local.title);
  assert.match(notifications[2][1].body,/20 minuten trainen/);
  local = null;
  await emit('push',{});
  assert.equal(notifications[3][0],'Manthos Habit Tracker');
  let closed = false;
  await emit('notificationclick',{notification:{close:()=>{closed=true;}}});
  assert.equal(closed,true);
  assert.deepEqual(opened,[scope+'#vandaag']);
  self.clients.matchAll=async()=>[{url:scope+'?opened=true',focus:async()=>opened.push('existing'),postMessage:msg=>routed.push(msg.kind)}];
  await emit('notificationclick',{notification:{close(){}}});
  assert.deepEqual(opened,[scope+'#vandaag','existing']);
  assert.deepEqual(routed,['manthos-open-today']);
});
