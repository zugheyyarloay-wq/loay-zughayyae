/* خادم SmartBroker: يعمل بـ Node 22.13 أو أحدث، بلا أي مكتبات خارجية.
   التشغيل: node server.js   ثم افتح http://localhost:3000 */
'use strict';
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const { randomBytes, scrypt, timingSafeEqual, createHash } = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const PORT = Number(process.env.PORT || 3000);
const SITE = path.resolve(process.env.SITE_DIR || path.join(__dirname, 'public'));
const DATA = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const PROXY = process.env.TRUST_PROXY === '1';      // فعّله فقط خلف وسيط HTTPS موثوق
const Core = require(path.join(SITE, 'js', 'core.js'));
fs.mkdirSync(DATA, { recursive: true, mode: 0o700 });

/* ---------- قاعدة البيانات ---------- */
const db = new DatabaseSync(path.join(DATA, 'smartbroker.db'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=4000;
CREATE TABLE IF NOT EXISTS customers(id TEXT PRIMARY KEY, email TEXT, phone TEXT, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS parcels(id TEXT PRIMARY KEY, customer TEXT NOT NULL, ref TEXT, stage INTEGER, updated INTEGER, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS notes(id TEXT PRIMARY KEY, customer TEXT NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS staff(id TEXT PRIMARY KEY, email TEXT, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS settings(id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS logs(id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, kind TEXT NOT NULL, who TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS parcels_customer ON parcels(customer); CREATE INDEX IF NOT EXISTS parcels_ref ON parcels(ref);
CREATE INDEX IF NOT EXISTS notes_customer ON notes(customer); CREATE INDEX IF NOT EXISTS customers_email ON customers(email); CREATE INDEX IF NOT EXISTS customers_phone ON customers(phone);
CREATE UNIQUE INDEX IF NOT EXISTS staff_email ON staff(email);`);
const COLS = { customers: ['email', 'phone'], parcels: ['customer', 'ref', ['stage', 'at'], 'updated'], notes: ['customer'], staff: ['email'], settings: [], logs: [] };
const cache = new Map(), q = (sql) => { let s = cache.get(sql); if (!s) cache.set(sql, s = db.prepare(sql)); return s; };
const table = (c) => { if (!COLS[c]) throw new Error('unknown collection'); return c; };
const store = {
  all: async (c) => q(`SELECT data FROM ${table(c)}`).all().map((r) => JSON.parse(r.data)),
  where: async (c, f, v) => { if (!COLS[table(c)].includes(f)) throw new Error('unindexed field'); return q(`SELECT data FROM ${c} WHERE ${f} = ?`).all(v).map((r) => JSON.parse(r.data)); },
  get: async (c, id) => { const r = q(`SELECT data FROM ${table(c)} WHERE id = ?`).get(id); return r ? JSON.parse(r.data) : null; },
  put: async (c, id, o) => { const cols = COLS[table(c)].map((k) => (Array.isArray(k) ? k : [k, k])), names = ['id', ...cols.map((k) => k[0]), 'data']; q(`INSERT INTO ${c}(${names}) VALUES(${names.map(() => '?')}) ON CONFLICT(id) DO UPDATE SET ${names.slice(1).map((n) => `${n}=excluded.${n}`)}`).run(id, ...cols.map((k) => o[k[1]] ?? null), JSON.stringify(o)); }
};
/* كل عملية كتابة تتم وحدها وداخل معاملة: إما تكتمل كلها أو لا يُحفظ شيء */
let chain = Promise.resolve();
const alone = (fn) => { const r = chain.then(async () => { db.exec('BEGIN IMMEDIATE'); try { const v = await fn(); db.exec('COMMIT'); return v; } catch (e) { db.exec('ROLLBACK'); throw e; } }); chain = r.catch(() => {}); return r; };

/* ---------- كلمات المرور والجلسات ---------- */
const derive = (pw, salt) => new Promise((ok, no) => scrypt(String(pw ?? '').slice(0, 200), salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))));
const hash = async (pw) => { const s = randomBytes(16); return `${s.toString('hex')}:${(await derive(pw, s)).toString('hex')}`; };
const DUMMY = `${'0'.repeat(32)}:${'0'.repeat(64)}`;
const verify = async (pw, saved) => { const [s, k] = (saved || DUMMY).split(':'), got = await derive(pw, Buffer.from(s, 'hex')); return timingSafeEqual(got, Buffer.from(k, 'hex')) && !!saved; };
const sha = (t) => createHash('sha256').update(t).digest('hex');
const LIFE = { staff: 12 * 36e5, customer: 30 * 864e5 };
const cookies = (req) => Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((c) => c.length === 2));
const actorOf = (req, kind) => { const t = cookies(req)[`sb_${kind}`]; if (!t) return null; const s = q('SELECT * FROM sessions WHERE token = ? AND kind = ? AND expires > ?').get(sha(t), kind, Date.now()); return s ? { kind, id: s.who } : null; };
const https = (req) => !!req.socket.encrypted || (PROXY && req.headers['x-forwarded-proto'] === 'https');
const cookie = (req, kind, value, age) => `sb_${kind}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${https(req) ? '; Secure' : ''}`;
const SETUP_KEY = process.env.SETUP_KEY || randomBytes(5).toString('hex');

/* حدّ لمحاولات الدخول: 8 محاولات فاشلة لكل عنوان وحساب خلال 15 دقيقة */
const tries = new Map(), WINDOW = 9e5;
const IP_HEADER = (process.env.IP_HEADER || '').toLowerCase();   // مثل cf-connecting-ip على Render
const ip = (req) => (PROXY && IP_HEADER && String(req.headers[IP_HEADER] || '')) || (PROXY && String(req.headers['x-forwarded-for'] || '').split(',').pop().trim()) || req.socket.remoteAddress;
const blocked = (keys) => keys.some(([k, max]) => (tries.get(k) || []).filter((t) => t > Date.now() - WINDOW).length >= max);
const missed = (keys) => keys.forEach(([k]) => tries.set(k, [...(tries.get(k) || []).filter((t) => t > Date.now() - WINDOW), Date.now()]));
setInterval(() => { for (const [k, v] of tries) if (!v.some((t) => t > Date.now() - WINDOW)) tries.delete(k); q('DELETE FROM sessions WHERE expires < ?').run(Date.now()); }, 6e5).unref();

/* ---------- التحديث المباشر ---------- */
const lines = new Set();
const announce = () => { for (const l of lines) l.res.write('data: 1\n\n'); };
setInterval(() => { for (const l of lines) { if (!actorOf(l.req, l.kind)) { l.res.end(); lines.delete(l); } else l.res.write(': \n\n'); } }, 25000).unref();

/* ---------- الطلبات ---------- */
const HEAD = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'" };
const send = (req, res, status, body, extra = {}) => { let b = Buffer.from(JSON.stringify(body)); const h = { ...HEAD, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra }; if (b.length > 1500 && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) { b = zlib.gzipSync(b); h['Content-Encoding'] = 'gzip'; } h['Content-Length'] = b.length; res.writeHead(status, h); res.end(b); };
const readBody = (req) => new Promise((ok, no) => { let n = 0; const a = []; req.on('data', (c) => { n += c.length; if (n > 65536) { no(new Core.Fail('الطلب كبير جدًا.', 413)); req.destroy(); } else a.push(c); }); req.on('end', () => { try { ok(a.length ? JSON.parse(Buffer.concat(a).toString('utf8')) : {}); } catch { no(new Core.Fail('طلب غير صالح.')); } }); req.on('error', no); });
const sameSite = (req) => { const o = req.headers.origin; if (!o) return req.headers['sec-fetch-site'] === undefined || req.headers['sec-fetch-site'] === 'same-origin'; try { return new URL(o).host === req.headers.host; } catch { return false; } };

const api = async (req, res, op) => {
  if (op === 'ping') return send(req, res, 200, { server: true });
  if (op === 'live') {
    const kind = new URL(req.url, 'http://x').searchParams.get('as') === 'staff' ? 'staff' : 'customer'; if (!actorOf(req, kind)) return send(req, res, 401, { error: 'سجّل الدخول من جديد.' });
    res.writeHead(200, { ...HEAD, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' }); res.write(': \n\n'); const l = { req, res, kind }; lines.add(l); req.on('close', () => lines.delete(l)); return;
  }
  if (req.method !== 'POST' || !/^application\/json/.test(req.headers['content-type'] || '') || !sameSite(req)) return send(req, res, 400, { error: 'طلب غير صالح.' });
  const data = await readBody(req), kind = op.startsWith('ad.') || op === 'out.staff' ? 'staff' : 'customer';
  if (op.startsWith('out.')) { const t = cookies(req)[`sb_${kind}`]; if (t) q('DELETE FROM sessions WHERE token = ?').run(sha(t)); return send(req, res, 200, {}, { 'Set-Cookie': cookie(req, kind, '', 0) }); }
  const base = { store, hash, verify, actor: actorOf(req, kind) };
  if (op.startsWith('auth.')) {
    const a = ip(req), keys = [[`${op}|${a}|${String(data.login || '').toLowerCase()}`, 8], [`${op}|${a}`, 40]];
    if (blocked(keys)) return send(req, res, 429, { error: 'محاولات كثيرة. انتظر 15 دقيقة ثم حاول من جديد.' });
    if (op === 'auth.setup') { const k = Buffer.from(sha(String(data.key || ''))), w = Buffer.from(sha(SETUP_KEY)); if (!timingSafeEqual(k, w)) { missed(keys); throw new Core.Fail('مفتاح الإعداد غير صحيح. تجده في شاشة تشغيل الخادم.', 403, 'key'); } }
    if (op === 'auth.register') missed([keys[1]]);
    let who; try { who = await alone(() => Core.run(base, op, data)); } catch (e) { if (e.status === 401) missed(keys); throw e; }
    const token = randomBytes(32).toString('base64url'); q('INSERT INTO sessions VALUES(?,?,?,?)').run(sha(token), who.kind, who.id, Date.now() + LIFE[who.kind]);
    if (op !== 'auth.staff' && op !== 'auth.customer') announce();
    return send(req, res, 200, { ok: true }, { 'Set-Cookie': cookie(req, who.kind, token, LIFE[who.kind] / 1000) });
  }
  const out = await alone(() => Core.run(base, op, data));   // القراءة تنتظر دورها أيضًا فلا ترى عملية غير مكتملة
  if (Core.READS.includes(op)) return send(req, res, 200, out);
  if (out.drop) { q('DELETE FROM sessions WHERE kind = ? AND who = ?').run(out.drop.kind, out.drop.id); delete out.drop; }
  if (op === 'me.password' || op === 'ad.password') q('DELETE FROM sessions WHERE kind = ? AND who = ? AND token != ?').run(kind, base.actor.id, sha(cookies(req)[`sb_${kind}`]));
  announce(); send(req, res, 200, out);
};

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webp': 'image/webp', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml' };
const file = (req, res, url) => {
  let name; try { name = decodeURIComponent(url); } catch { name = '/'; } if (name.endsWith('/')) name += 'index.html'; if (!path.extname(name)) name += '.html';
  const f = path.join(SITE, path.normalize(name)), type = TYPES[path.extname(f)];
  fs.stat(f, (e, st) => {
    if (!f.startsWith(SITE + path.sep) || !type || e || !st.isFile() || !['GET', 'HEAD'].includes(req.method)) { res.writeHead(404, { ...HEAD, 'Content-Type': 'text/html; charset=utf-8' }); return res.end('<!DOCTYPE html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>الصفحة غير موجودة</title><body style="font:20px Tahoma;padding:48px"><h1>هذه الصفحة غير موجودة</h1><a href="/">العودة إلى الموقع</a>'); }
    const tag = `"${st.size}-${Math.round(st.mtimeMs)}"`, h = { ...HEAD, 'Content-Type': type, ETag: tag, 'Cache-Control': /\.(html|js|css)$/.test(f) ? 'no-cache' : 'public, max-age=604800', 'Accept-Ranges': 'bytes' };
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, h); return res.end(); }
    const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || ''); let o = {}, code = 200; if (m && +m[1] < st.size) { o = { start: +m[1], end: m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1 }; code = 206; h['Content-Range'] = `bytes ${o.start}-${o.end}/${st.size}`; }
    h['Content-Length'] = code === 206 ? o.end - o.start + 1 : st.size; res.writeHead(code, h); if (req.method === 'HEAD') return res.end(); fs.createReadStream(f, o).on('error', () => res.destroy()).pipe(res);
  });
};
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (!url.startsWith('/api/')) return file(req, res, url);
  api(req, res, url.slice(5)).catch((e) => { if (!(e instanceof Core.Fail)) console.error(new Date().toISOString(), url, e); if (!res.headersSent) send(req, res, e instanceof Core.Fail ? e.status : 500, e instanceof Core.Fail ? { error: e.message, field: e.field } : { error: 'حدث خطأ في الخادم. حاول من جديد.' }); });
});
server.listen(PORT, () => {
  console.log(`SmartBroker يعمل على http://localhost:${server.address().port}`);
  if (!q('SELECT 1 FROM staff LIMIT 1').get()) console.log(`أول تشغيل: افتح /admin-login.html وأنشئ حساب المدير بهذا المفتاح: ${SETUP_KEY}`);
});
const stop = () => { for (const l of lines) l.res.end(); server.close(() => { db.close(); process.exit(0); }); setTimeout(() => process.exit(0), 3000).unref(); };
process.on('SIGTERM', stop); process.on('SIGINT', stop);
