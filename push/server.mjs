import http from 'node:http';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';

const minute = 60_000, day = 86_400_000;
const maxAge = 180 * day;
const allowedHosts = new Set([
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
  'wns2-par02p.notify.windows.com'
]);
const blocked = code => Object.assign(new Error('request refused'), {code});
const keyChars = /^[A-Za-z0-9_-]+$/;
const formatters = new Map();

export function parseSubscription(value) {
  if (!value || typeof value.endpoint !== 'string' || value.endpoint.length > 2048) throw blocked(400);
  const endpoint = URL.parse(value.endpoint);
  const host = endpoint?.hostname || '';
  // Stock browser infrastructure only; never perform requests to user-chosen hosts, IPs, ports or redirects.
  if (!endpoint || endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.port || endpoint.hash ||
      (!allowedHosts.has(host) && !host.endsWith('.push.apple.com') && !/^wns[0-9]+-[a-z0-9]+\.notify\.windows\.com$/.test(host)) ||
      endpoint.pathname.length < 3) throw blocked(400);
  const {p256dh, auth} = value.keys || {};
  if (typeof p256dh !== 'string' || p256dh.length !== 87 || !keyChars.test(p256dh) ||
      typeof auth !== 'string' || auth.length !== 22 || !keyChars.test(auth) ||
      Buffer.from(p256dh, 'base64url')[0] !== 4) throw blocked(400);
  return {endpoint:endpoint.href, keys:{p256dh,auth}};
}
function tokenHash(token) {
  if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) throw blocked(400);
  return createHash('sha256').update(token).digest('hex');
}
function getFormatter(zone) {
  if (typeof zone !== 'string' || zone.length > 64 || !/^[A-Za-z0-9_+/-]+$/.test(zone)) throw blocked(400);
  if (!formatters.has(zone)) {
    if (formatters.size > 600) formatters.clear();
    try { formatters.set(zone,new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})); }
    catch { throw blocked(400); }
  }
  return formatters.get(zone);
}
export function localClock(at, zone) {
  const part = Object.fromEntries(getFormatter(zone).formatToParts(at).map(({type,value}) => [type,value]));
  return { date: part.year + '-' + part.month + '-' + part.day, minute: Number(part.hour)*60 + Number(part.minute) };
}
function isDue(row, now) {
  const local = localClock(now,row.zone);
  const [hh, mm] = row.time.split(':').map(Number);
  const elapsed = local.minute - hh*60-mm;
  return elapsed >= 0 && elapsed < 20 && local.date !== row.last_day ? local.date : null;
}
async function smallBody(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') throw blocked(415);
  if (Number(req.headers['content-length']) > 4096) throw blocked(413);
  let length = 0, pieces = [];
  for await (const chunk of req) {
    length += chunk.length;
    if (length > 4096) throw blocked(413);
    pieces.push(chunk);
  }
  try {
    const value = JSON.parse(Buffer.concat(pieces).toString('utf8'));
    if (!value || Array.isArray(value) || typeof value !== 'object') throw new Error();
    return value;
  } catch { throw blocked(400); }
}

export function createReminderService({origin,publicKey,send,dbPath=':memory:',now=Date.now,maxClients=5000}) {
  if (!origin || new URL(origin).origin !== origin || !publicKey || typeof send !== 'function') throw new Error('Invalid config');
  const db = new DatabaseSync(dbPath);
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS reminders(
      id TEXT PRIMARY KEY, endpoint TEXT UNIQUE NOT NULL, sub TEXT NOT NULL, time TEXT NOT NULL, zone TEXT NOT NULL,
      updated_at INTEGER NOT NULL, last_day TEXT, last_test INTEGER);
  `);
  const fetchRow = db.prepare('SELECT * FROM reminders WHERE id = ?');
  const remove = db.prepare('DELETE FROM reminders WHERE id = ?');
  const use = db.prepare('UPDATE reminders SET updated_at = ? WHERE id = ?');
  const update = db.prepare(`INSERT INTO reminders (id,endpoint,sub,time,zone,updated_at) VALUES(?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET endpoint=excluded.endpoint,sub=excluded.sub,time=excluded.time,
      zone=excluded.zone,updated_at=excluded.updated_at`);
  const total = db.prepare('SELECT count(*) AS count FROM reminders');
  const stale = db.prepare('DELETE FROM reminders WHERE updated_at < ?');
  const claimDay = db.prepare('UPDATE reminders SET last_day=? WHERE id=? AND (last_day IS NULL OR last_day<>?)');
  const claimTest = db.prepare('UPDATE reminders SET last_test=? WHERE id=? AND (last_test IS NULL OR last_test<=?)');
  const rates = new Map();
  function limit(ip, at) {
    if (rates.size > 10000) {
      for (const [k,v] of rates) if (at >= v.end) rates.delete(k);
      if (rates.size > 10000 && !rates.has(ip)) throw blocked(429);
    }
    const rate = rates.get(ip);
    if (!rate || at >= rate.end) rates.set(ip,{hits:1,end:at+minute});
    else if (++rate.hits > 60) throw blocked(429);
  }
  async function deliver(id, kind) {
    const row = fetchRow.get(id);
    if (!row) return false;
    try {
      await send(parseSubscription(JSON.parse(row.sub)), kind);
      return true;
    } catch (error) {
      if ([404,410].includes(error.statusCode)) {
        // Avoid removing a renewed subscription when a pending send to its old endpoint ends.
        db.prepare('DELETE FROM reminders WHERE id=? AND endpoint=?').run(id,row.endpoint);
      }
      return false;
    }
  }
  let dispatching = false;
  async function dispatch() {
    if (dispatching) return;
    dispatching = true;
    try {
      const current = now();
      stale.run(current-maxAge);
      const tasks = [];
      for (const row of db.prepare('SELECT id,time,zone,last_day FROM reminders').iterate()) {
        const date = isDue(row,current);
        if (date) tasks.push([row.id,date]);
      }
      // Avoid mass parallel connections while keeping normal delivery latency low.
      for (let i=0;i<tasks.length;i+=20) {
        await Promise.all(tasks.slice(i,i+20).map(async ([id,date]) => {
          if (claimDay.run(date,id,date).changes) await deliver(id,'daily');
        }));
      }
    } finally { dispatching = false; }
  }
  const server = http.createServer({requestTimeout:12_000,headersTimeout:8_000}, async (req,res) => {
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Vary','Origin');
    function answer(status, value) {
      if (res.destroyed || res.writableEnded) return;
      res.writeHead(status, {'Content-Type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(value));
    }
    try {
      const path = req.url;
      if (path === '/health' && req.method === 'GET') return answer(200,{ok:true});
      if (req.headers.origin !== origin) return answer(403,{ok:false});
      res.setHeader('Access-Control-Allow-Origin',origin);
      res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers','Content-Type');
      if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
      const at = now();
      limit(req.socket.remoteAddress,at);
      if (path === '/v1/config' && req.method === 'GET') return answer(200,{vapidPublicKey:publicKey});
      if (!['/v1/status','/v1/subscribe','/v1/unsubscribe','/v1/test'].includes(path) || req.method !== 'POST') return answer(404,{ok:false});
      const data = await smallBody(req), id = tokenHash(data.token);
      if (path === '/v1/unsubscribe') { remove.run(id); return answer(200,{ok:true}); }
      if (path === '/v1/status') {
        const row = fetchRow.get(id);
        if (row && row.updated_at >= at-maxAge) { use.run(at,id); return answer(200,{enabled:true}); }
        return answer(200,{enabled:false});
      }
      if (path === '/v1/subscribe') {
        if (typeof data.time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(data.time)) throw blocked(400);
        getFormatter(data.zone);
        const sub = parseSubscription(data.subscription);
        const existing = fetchRow.get(id);
        const sameEndpoint = db.prepare('SELECT id FROM reminders WHERE endpoint=?').get(sub.endpoint);
        if (sameEndpoint && sameEndpoint.id !== id) throw blocked(409);
        if (!existing && total.get().count >= maxClients) throw blocked(503);
        update.run(id,sub.endpoint,JSON.stringify(sub),data.time,data.zone,at);
        return answer(200,{ok:true});
      }
      if (!fetchRow.get(id)) throw blocked(404);
      if (!claimTest.run(at,id,at-60*minute).changes) throw blocked(429);
      return await deliver(id,'test') ? answer(200,{ok:true}) : answer(424,{ok:false});
    } catch (error) { answer(error.code >= 400 && error.code <= 599 ? error.code : 500,{ok:false}); }
  });
  return {server,dispatch,close(){ db.close(); }};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.umask(0o077);
  const {APP_ORIGIN,VAPID_PUBLIC_KEY,VAPID_PRIVATE_KEY,VAPID_SUBJECT,PUSH_DB,PORT=8080,HOST='127.0.0.1'} = process.env;
  if (!APP_ORIGIN || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !/^mailto:/.test(VAPID_SUBJECT || '') || !PUSH_DB)
    throw new Error('Configure APP_ORIGIN, both VAPID keys, VAPID_SUBJECT (mailto:…) and PUSH_DB first.');
  const {default:webPush} = await import('web-push');
  webPush.setVapidDetails(VAPID_SUBJECT,VAPID_PUBLIC_KEY,VAPID_PRIVATE_KEY);
  const service = createReminderService({
    origin:APP_ORIGIN,publicKey:VAPID_PUBLIC_KEY,dbPath:PUSH_DB,
    send:(sub,kind)=>webPush.sendNotification(sub,JSON.stringify({kind}),{TTL:kind==='test' ? 120 : 1800,timeout:10_000})
  });
  service.server.listen(Number(PORT),HOST,()=>console.log('Manthos reminder API online'));
  const timer = setInterval(()=>service.dispatch().catch(()=>console.error('Reminder scheduler error')),30_000);
  timer.unref();
}
