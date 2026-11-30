const ORIGIN = 'https://endohiroshi4008-hash.github.io';
const CORS = {
  'Access-Control-Allow-Origin': ORIGIN,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400'
};
const INIT = [
  'CREATE TABLE IF NOT EXISTS devices (id TEXT PRIMARY KEY, first_seen INTEGER, last_seen INTEGER, visits INTEGER DEFAULT 0, total_sec INTEGER DEFAULT 0, app INTEGER DEFAULT 0, scr TEXT, br TEXT)',
  'CREATE TABLE IF NOT EXISTS visits (rid INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT, start_t INTEGER, end_t INTEGER, sec INTEGER DEFAULT 0, app INTEGER DEFAULT 0)',
  'CREATE INDEX IF NOT EXISTS visits_id ON visits (id, start_t)',
  'CREATE INDEX IF NOT EXISTS visits_t ON visits (start_t)'
];
const GAP = 300000; // 前回の操作から5分以内に開き直したもの（再読み込み・ほかのアプリから戻ったなど）は、新しい訪問として数えない
let ready = false;
const init = async (db) => { if (!ready) { for (const s of INIT) await db.prepare(s).run(); try { await db.prepare('ALTER TABLE devices ADD COLUMN name TEXT').run(); } catch (e) {} try { await db.prepare('ALTER TABLE devices ADD COLUMN ex INTEGER DEFAULT 0').run(); } catch (e) {} ready = true; } };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const jst = (t) => t ? new Date(t).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' }) : '-';
const day = (t) => new Date(t).toLocaleDateString('ja-JP', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric', weekday: 'short' });
const dur = (s) => { s = s || 0; const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? h + '時間' + m + '分' : m ? m + '分' : s + '秒'; };
const jd = (t) => new Date(t).toLocaleDateString('ja-JP', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric', weekday: 'short' });
const barRows = (items, max, fmt) => '<div class="bars">' + items.map((x) => '<div class="br"><i>' + esc(x[0]) + '</i><u style="width:' + Math.round(100 * x[1] / (max || 1) * 0.6) + '%"></u><b>' + esc(fmt(x)) + '</b></div>').join('') + '</div>';
const hourBars = (vs) => { const hs = new Array(24).fill(0); for (const v of vs) hs[Math.floor(((v.start_t + 32400000) % 86400000) / 3600000)]++; const m = Math.max(1, ...hs); return '<div class="bars"><div class="hr">' + hs.map((n, h) => '<u title="' + h + '時 ' + n + '回" style="height:' + Math.round(100 * n / m) + '%"></u>').join('') + '</div><div class="hl">' + hs.map((n, h) => '<span>' + (h % 6 === 0 ? h : '') + '</span>').join('') + '</div></div>'; };
const nm = (r) => r.name ? esc(r.name) : '';
const nameBox = (r) => '<input class="nm" value="' + nm(r) + '" placeholder="名前" maxlength="30" data-d="' + r.id + '" onclick="event.stopPropagation()" onchange="svN(this)">';
const kind = (r) => esc(r.br) + (r.app ? '（ホーム画面）' : '');
const CSS = 'body{font:14px/1.5 sans-serif;margin:0;padding:14px;background:#f4f6f8;color:#16263a}h1{font-size:18px;margin:0 0 10px}h2{font-size:15px;margin:16px 0 8px}a{color:#0b6e8a}.g{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}.c{background:#fff;border-radius:10px;padding:10px 12px;color:inherit;text-decoration:none;display:block}.c b{display:block;font-size:22px}.c span{font-size:12px;color:#5a6b7d}a.c span::after{content:" ›"}table{width:100%;border-collapse:collapse;background:#fff;border-radius:10px;overflow:hidden;font-size:12.5px}th,td{padding:8px 6px;border-bottom:1px solid #e3e8ee;text-align:left;white-space:nowrap}th{background:#e9eef3}tr.l{cursor:pointer}tr.l:active{background:#eef4f7}.w{overflow-x:auto}input.nm{font:inherit;width:7.5em;padding:4px 6px;border:1px solid #c9d3dd;border-radius:6px;background:#fff}input.nm.ok{border-color:#2a9d6a}input.ng{border-color:#d33}.bk{display:inline-block;margin-bottom:10px}.m{font-size:12px;color:#5a6b7d;margin:6px 0 0}tr[hidden]{display:none}.bars{background:#fff;border-radius:10px;padding:8px 10px}.br{display:flex;align-items:center;gap:6px;font-size:12px;margin:3px 0}.br i{flex:0 0 5.2em;font-style:normal;color:#5a6b7d}.br u{display:block;height:12px;background:#2f8fb0;border-radius:3px;min-width:1px}.br b{font-weight:normal;color:#16263a;white-space:nowrap}.hr{display:flex;align-items:flex-end;gap:2px;height:64px}.hr u{flex:1;background:#2f8fb0;border-radius:2px 2px 0 0;min-height:1px}.hl{display:flex;gap:2px;font-size:10px;color:#5a6b7d}.hl span{flex:1;text-align:center}tr.x td{color:#9aa7b4}.tb{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:0 0 8px}.tb button{font:inherit;font-size:12.5px;padding:5px 10px;border:1px solid #c9d3dd;border-radius:14px;background:#fff;color:#16263a}.tb button.on{background:#16263a;color:#fff;border-color:#16263a}.tb label{font-size:12.5px;margin-left:4px}input.sr{font:inherit;width:100%;box-sizing:border-box;padding:7px 9px;border:1px solid #c9d3dd;border-radius:8px;margin:0 0 8px}';
const JS = '<script>function svN(e){var u=new URL(location.href);fetch("/admin/name?k="+encodeURIComponent(u.searchParams.get("k")||""),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({d:e.dataset.d,name:e.value})}).then(function(r){e.className="nm "+(r.ok?"ok":"ng")}).catch(function(){e.className="nm ng"})}var SK="l",SQ="",SR=0;function ap(){var t=document.querySelector("table.dv");if(!t)return;var rs=[].slice.call(t.querySelectorAll("tr.l"));rs.sort(function(a,b){return (+b.dataset[SK])-(+a.dataset[SK])});rs.forEach(function(r){t.appendChild(r)});var lim=Date.now()-30*864e5;rs.forEach(function(r){var i=r.querySelector("input"),q=SQ.toLowerCase();var m=!q||(r.textContent+" "+(i?i.value:"")).toLowerCase().indexOf(q)>=0;r.hidden=!m||(SR&&+r.dataset.l<lim)});[].forEach.call(document.querySelectorAll(".tb button"),function(b){b.className=b.dataset.s==SK?"on":""})}function fl(q){SQ=q;ap()}function so(k){SK=k;ap()}function rc(c){SR=c.checked?1:0;ap()}function svX(e){var u=new URL(location.href);fetch("/admin/name?k="+encodeURIComponent(u.searchParams.get("k")||""),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({d:e.dataset.d,ex:e.checked?1:0})}).then(function(r){e.parentNode.style.color=r.ok?"#2a9d6a":"#d33"}).catch(function(){e.parentNode.style.color="#d33"})}</script>';
const page = (title, body) => new Response('<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>' + title + '</title><style>' + CSS + '</style></head><body>' + body + JS + '</body></html>', { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
const card = (x) => (x[2] ? '<a class="c" href="' + x[2] + '">' : '<div class="c">') + '<span>' + x[0] + '</span><b>' + esc(x[1]) + '</b>' + (x[2] ? '</a>' : '</div>');
const visitTable = (vs, withKind, K) => '<div class="w"><table><tr><th>開始</th><th>最後の操作</th><th>使用時間</th>' + (withKind ? '<th>端末</th>' : '') + '</tr>'
  + vs.map((v) => '<tr' + (withKind ? ' class="l" onclick="location.href=\'?k=' + K + '&d=' + v.id + '\'"' : '') + '><td>' + jst(v.start_t) + '</td><td>' + jst(v.end_t || v.start_t) + '</td><td>' + dur(v.sec) + '</td>' + (withKind ? '<td>' + (v.name ? nm(v) + '（' + kind(v) + '）' : kind(v)) + ' ›</td>' : '') + '</tr>').join('')
  + '</table></div>' + (vs.length ? '' : '<p class="m">まだ記録がありません（訪問ごとの記録は、この機能を入れた後の訪問から残ります）。</p>');

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/hit') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
      if (req.method !== 'POST' || req.headers.get('Origin') !== ORIGIN) return new Response(null, { status: 403 });
      let b;
      try { const t = await req.text(); if (t.length > 1000) throw 0; b = JSON.parse(t); } catch (e) { return new Response(null, { status: 400, headers: CORS }); }
      const id = String(b.id || '');
      if (!/^[A-Za-z0-9_-]{16,64}$/.test(id)) return new Response(null, { status: 400, headers: CORS });
      const now = Date.now();
      await init(env.DB);
      if (b.ev === 'leave') {
        const sec = Math.max(0, Math.min(21600, Math.round(+b.sec || 0)));
        await env.DB.prepare('UPDATE devices SET total_sec = total_sec + ?2, last_seen = ?3 WHERE id = ?1').bind(id, sec, now).run();
        await env.DB.prepare('UPDATE visits SET sec = sec + ?2, end_t = ?3 WHERE rid = (SELECT MAX(rid) FROM visits WHERE id = ?1)').bind(id, sec, now).run();
      } else {
        const app = b.app ? 1 : 0, scr = String(b.scr || '').slice(0, 20), br = String(b.br || '').slice(0, 40);
        const prev = await env.DB.prepare('SELECT last_seen FROM devices WHERE id = ?1').bind(id).first();
        const isNew = !prev || now - prev.last_seen > GAP;
        if (!prev) {
          await env.DB.prepare('INSERT INTO devices (id, first_seen, last_seen, visits, total_sec, app, scr, br) VALUES (?1, ?2, ?2, 1, 0, ?3, ?4, ?5)').bind(id, now, app, scr, br).run();
        } else {
          await env.DB.prepare('UPDATE devices SET visits = visits + ?2, last_seen = ?3, app = ?4, scr = COALESCE(?5, scr), br = COALESCE(?6, br) WHERE id = ?1').bind(id, isNew ? 1 : 0, now, app, scr || null, br || null).run();
        }
        if (isNew) {
          await env.DB.prepare('INSERT INTO visits (id, start_t, end_t, sec, app) VALUES (?1, ?2, ?2, 0, ?3)').bind(id, now, app).run();
          if (Math.random() < 0.02) await env.DB.prepare('DELETE FROM visits WHERE start_t < ?1').bind(now - 400 * 86400000).run(); // 約13か月より古い訪問の記録は消して、軽さを保つ
        } else {
          await env.DB.prepare('UPDATE visits SET end_t = ?2 WHERE rid = (SELECT MAX(rid) FROM visits WHERE id = ?1)').bind(id, now).run();
        }
      }
      return new Response(null, { status: 204, headers: CORS });
    }
    if (url.pathname === '/admin/name' && req.method === 'POST') {
      const k = url.searchParams.get('k') || '';
      if (!env.ADMIN_KEY || !same(k, env.ADMIN_KEY)) return new Response('Not found', { status: 404 });
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return new Response(null, { status: 400 }); }
      const d = String(b.d || ''), name = String(b.name || '').trim().slice(0, 30);
      if (!/^[A-Za-z0-9_-]{16,64}$/.test(d)) return new Response(null, { status: 400 });
      await init(env.DB);
      if ('ex' in b) await env.DB.prepare('UPDATE devices SET ex = ?2 WHERE id = ?1').bind(d, b.ex ? 1 : 0).run();
      else await env.DB.prepare('UPDATE devices SET name = ?2 WHERE id = ?1').bind(d, name || null).run();
      return new Response(null, { status: 204 });
    }
    if (url.pathname === '/admin') {
      const k = url.searchParams.get('k') || '';
      if (!env.ADMIN_KEY || !same(k, env.ADMIN_KEY)) return new Response('Not found', { status: 404 });
      await init(env.DB);
      const K = encodeURIComponent(k), back = '<a class="bk" href="?k=' + K + '">‹ 一覧に戻る</a>';
      const d = url.searchParams.get('d');
      if (d && /^[A-Za-z0-9_-]{16,64}$/.test(d)) {
        // 端末ごとの詳細
        const r = await env.DB.prepare('SELECT * FROM devices WHERE id = ?1').bind(d).first();
        if (!r) return page('端末の詳細', back + '<p>見つかりません。</p>');
        const vs = (await env.DB.prepare('SELECT * FROM visits WHERE id = ?1 ORDER BY start_t DESC LIMIT 300').bind(d).all()).results || [];
        const days = {};
        for (const v of vs) { const x = day(v.start_t); (days[x] = days[x] || { n: 0, s: 0 }).n++; days[x].s += v.sec || 0; }
        return page('端末の詳細', back + '<h1>端末の詳細</h1><div class="g">'
          + '<p>名前：' + nameBox(r) + '</p><p><label><input type="checkbox" ' + (r.ex ? 'checked ' : '') + 'data-d="' + r.id + '" onchange="svX(this)"> 集計に含めない（自分の端末・テスト用など）</label></p>' + [['種類', r.br || '-'], ['開き方', r.app ? 'ホーム画面' : 'ブラウザー'], ['画面の大きさ', r.scr || '-'], ['訪問回数', r.visits], ['使用時間の合計', dur(r.total_sec)], ['1回あたり', dur(Math.round((r.total_sec || 0) / Math.max(1, r.visits)))], ['初回', jst(r.first_seen)], ['最終', jst(r.last_seen)]].map(card).join('')
          + '</div><h2>日ごと</h2><div class="w"><table><tr><th>日付</th><th>回数</th><th>使用時間</th></tr>'
          + Object.keys(days).map((x) => '<tr><td>' + x + '</td><td>' + days[x].n + '</td><td>' + dur(days[x].s) + '</td></tr>').join('')
          + '</table></div><h2>時間帯</h2>' + hourBars(vs) + '<h2>訪問ごと</h2>' + visitTable(vs, false, K)
          + '<p class="m">端末ID：' + esc(d.slice(0, 8)) + '…</p>');
      }
      if (url.searchParams.get('v') === 'all') {
        // すべての訪問（新しい順）
        const vs = (await env.DB.prepare('SELECT v.*, d.br, d.name FROM visits v LEFT JOIN devices d ON d.id = v.id WHERE COALESCE(d.ex, 0) = 0 ORDER BY v.start_t DESC LIMIT 500').all()).results || [];
        return page('訪問の一覧', back + '<h1>訪問の一覧</h1>' + visitTable(vs, true, K));
      }
      if (url.searchParams.get('csv') === '1') {
        const all = (await env.DB.prepare('SELECT * FROM devices ORDER BY last_seen DESC LIMIT 2000').all()).results || [];
        const q = (x) => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"';
        const f = (t) => t ? new Date(t + 32400000).toISOString().slice(0, 16).replace('T', ' ') : '';
        const csv = '\ufeff名前,種類,開き方,画面,初回,最終,訪問回数,使用秒数,集計対象,端末ID\r\n' + all.map((r) => [q(r.name), q(r.br), r.app ? 'ホーム画面' : 'ブラウザー', q(r.scr), f(r.first_seen), f(r.last_seen), r.visits, r.total_sec, r.ex ? '除外' : '対象', r.id.slice(0, 8)].join(',')).join('\r\n');
        return new Response(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="devices.csv"', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
      }
      const now = Date.now(), D = 86400000;
      const c = await env.DB.prepare('SELECT COUNT(*) AS n, SUM(last_seen > ?1) AS d1, SUM(last_seen > ?2) AS d7, SUM(last_seen > ?3) AS d30, SUM(visits) AS v, SUM(total_sec) AS s FROM devices WHERE COALESCE(ex, 0) = 0').bind(now - D, now - 7 * D, now - 30 * D).first();
      const rows = (await env.DB.prepare('SELECT * FROM devices ORDER BY last_seen DESC LIMIT 500').all()).results || [];
      // 直近14日の推移（日本時間の日付ごと）と、時間帯の分布（直近30日）。訪問の記録から集計する
      const J = 32400000, today = Math.floor((now + J) / D);
      const dq = (await env.DB.prepare('SELECT CAST((start_t + ?2) / ?3 AS INTEGER) AS d, COUNT(*) AS n, COUNT(DISTINCT id) AS u, SUM(sec) AS s FROM visits WHERE start_t > ?1 AND id NOT IN (SELECT id FROM devices WHERE ex = 1) GROUP BY d').bind((today - 13) * D - J, J, D).all()).results || [];
      const dm = {}; for (const r of dq) dm[r.d] = r;
      const trend = []; for (let i = 13; i >= 0; i--) { const r = dm[today - i] || { n: 0, u: 0, s: 0 }; trend.push([jd((today - i) * D), r.n, r.u, r.s]); }
      const hq = (await env.DB.prepare('SELECT CAST(((start_t + ?2) % ?3) / 3600000 AS INTEGER) AS h, COUNT(*) AS n FROM visits WHERE start_t > ?1 AND id NOT IN (SELECT id FROM devices WHERE ex = 1) GROUP BY h').bind(now - 30 * D, J, D).all()).results || [];
      const hs = new Array(24).fill(0); for (const r of hq) hs[r.h] = r.n;
      const hmax = Math.max(1, ...hs), hsum = hs.reduce((a, b) => a + b, 0);
      const inc = rows.filter((r) => !r.ex);
      const appN = inc.filter((r) => r.app).length;
      const act = inc.filter((r) => r.visits >= 2).length;
      const ret = (await env.DB.prepare('SELECT COUNT(*) AS n FROM (SELECT v.id FROM visits v JOIN devices d ON d.id = v.id WHERE COALESCE(d.ex, 0) = 0 GROUP BY v.id HAVING COUNT(DISTINCT CAST((v.start_t + ?1) / ?2 AS INTEGER)) >= 2)').bind(J, D).first()).n || 0;
      const grp = (key, n) => { const m = {}; for (const r of inc) { const k = r[key] || '不明'; m[k] = (m[k] || 0) + 1; } return Object.keys(m).map((k) => [k, m[k]]).sort((a, b) => b[1] - a[1]).slice(0, n); };
      return page('端末の集計', '<h1>端末の集計</h1><div class="g">'
        + [['端末の総数', c.n || 0], ['24時間以内', c.d1 || 0], ['7日以内', c.d7 || 0], ['30日以内', c.d30 || 0], ['訪問回数の合計', c.v || 0, '?k=' + K + '&v=all'], ['使用時間の合計', dur(c.s)]].map(card).join('')
        + '</div><h2>直近14日（日ごと）</h2>' + barRows(trend, Math.max(1, ...trend.map((x) => x[1])), (x) => x[1] + '回・' + x[2] + '台・' + dur(x[3]))
        + '<h2>よく使われる時間帯（直近30日）</h2><div class="bars"><div class="hr">' + hs.map((n, h) => '<u title="' + h + '時 ' + n + '回" style="height:' + Math.round(100 * n / hmax) + '%"></u>').join('') + '</div><div class="hl">' + hs.map((n, h) => '<span>' + (h % 6 === 0 ? h : '') + '</span>').join('') + '</div>'
        + '<p class="m">' + (hsum ? '最も多いのは ' + hs.indexOf(hmax) + '時台（' + hmax + '回／全' + hsum + '回）' : 'まだ記録がありません') + '</p></div>'
        + '<h2>使われ方</h2><div class="g">' + [['ホーム画面から', appN + '台'], ['ブラウザーから', (inc.length - appN) + '台'], ['2回以上来た端末', act + '台'], ['別の日にも来た端末', ret + '台'], ['1回だけの端末', (inc.length - act) + '台']].map(card).join('')
        + '</div><h2>種類の内訳</h2>' + barRows(grp('br', 6), inc.length, (x) => x[1] + '台') + '<h2>画面の大きさ</h2>' + barRows(grp('scr', 6), inc.length, (x) => x[1] + '台') + '<div class="g" style="margin-top:10px">'
        + '</div><h2>端末の一覧</h2><input class="sr" type="search" placeholder="名前・種類で絞り込み" oninput="fl(this.value)"><div class="tb"><button data-s="l" onclick="so(\'l\')" class="on">最近順</button><button data-s="n" onclick="so(\'n\')">回数順</button><button data-s="s" onclick="so(\'s\')">時間順</button><label><input type="checkbox" onchange="rc(this)"> 30日以内のみ</label></div><div class="w"><table class="dv"><tr><th>最終</th><th>初回</th><th>回数</th><th>累計時間</th><th>種類</th><th>名前</th><th></th></tr>'
        + rows.map((r) => '<tr class="l' + (r.ex ? ' x' : '') + '" data-l="' + (r.last_seen || 0) + '" data-n="' + (r.visits || 0) + '" data-s="' + (r.total_sec || 0) + '" onclick="location.href=\'?k=' + K + '&d=' + r.id + '\'"><td>' + jst(r.last_seen) + '</td><td>' + jst(r.first_seen) + '</td><td>' + r.visits + '</td><td>' + dur(r.total_sec) + '</td><td>' + kind(r) + '</td><td>' + nameBox(r) + '</td><td>' + (r.ex ? '除外 ' : '') + '›</td></tr>').join('')
        + '</table></div><p class="m"><a href="?k=' + K + '&csv=1">一覧をCSVで保存</a><br>名前の欄に入力すると保存されます（自分だけが見られます）。行を押すと、その端末の詳細を表示します。前回の操作から5分以内に開き直したもの（再読み込み、ほかのアプリから戻った場合など）は、訪問回数に数えません。</p>');
    }
    return new Response('Not found', { status: 404 });
  }
};
