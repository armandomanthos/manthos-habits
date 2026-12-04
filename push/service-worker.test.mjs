import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

test('service worker shows only the intended reminder and opens the app scope', async () => {
  const handlers = {}, notifications = [], opened = [];
  const scope = 'https://armandomanthos.github.io/manthos-habits/';
  const self = {
    registration:{ scope,showNotification:async (...args)=>notifications.push(args) },
    clients:{ matchAll:async ()=>[],openWindow:async url=>opened.push(url) },
    addEventListener:(type,fn)=>{handlers[type]=fn;}
  };
  runInNewContext(await readFile(new URL('../service-worker.js',import.meta.url),'utf8'),{self,URL});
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
  assert.equal(notifications[0][1].data.path,scope);
  let closed = false;
  await emit('notificationclick',{notification:{close:()=>{closed=true;}}});
  assert.equal(closed,true);
  assert.deepEqual(opened,[scope]);
  self.clients.matchAll=async()=>[{url:scope+'?opened=true',focus:async()=>opened.push('existing')}];
  await emit('notificationclick',{notification:{close(){}}});
  assert.deepEqual(opened,[scope,'existing']);
});
