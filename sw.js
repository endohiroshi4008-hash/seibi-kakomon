// 端末にサイトを保存して、2回目以降は通信を待たずに開く。版（V）が変わったら古い保存分を消す
// 名前に中身のハッシュが付いたファイル（app.*.js、d/ の問題データ）は、中身が同じなら前の版の保存分をそのまま使う（取り直さない）
const V='110f69c872',C='seibi-'+V,RT='seibi-rt';
const PRE=["./", "app.83ab481ad7.js", "d/m.692756254f.json", "d/r0.948d6caa38.json", "d/r1.ff4c3a4d2b.json", "d/r2.264a58a3e4.json", "d/r3.b3c57300f7.json", "d/r4.c16dfdd48e.json", "d/r5.d39f1a3165.json", "d/r6.354cc3efc3.json", "d/r7.f38360b860.json", "d/log.a311712b64.json"];
const IMM=p=>/\/d\/[^/]+\.[0-9a-f]{10}\.json$|\/app\.[0-9a-f]{10}\.js$/.test(p);
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>Promise.all(PRE.map(u=>{
 const im=IMM(new URL(u,location).pathname),q=new Request(u,{cache:im?'force-cache':'reload'});
 return (im?caches.match(u):Promise.resolve(null)).then(m=>m||fetch(q).then(r=>{if(!r.ok)throw new Error(u);return r})).then(r=>c.put(u,r))}))))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('seibi-')&&k!==C&&k!==RT).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==location.origin)return;
 if(u.pathname.endsWith('/version.json')||u.pathname.endsWith('/sw.js'))return;
 if(r.mode==='navigate'){e.respondWith(caches.open(C).then(c=>c.match('./')).then(m=>m||fetch(r)));return}
 // 図・フォント・よみがな索引は版をまたいで保存（URLに中身のハッシュが付いている）。それ以外は今の版の保存場所へ
 const k=/\/(figs|fonts)\/|\/d\/y\./.test(u.pathname)?RT:C;
 e.respondWith(caches.open(k).then(c=>c.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok&&(u.search||IMM(u.pathname)))c.put(r,res.clone());return res}))))});
