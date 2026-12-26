/* DIRAKIT OTOMATIS oleh Upgrade/skema3d-bos-26des/bangun.py dari gps.html (web Dashboard) — JANGAN diedit di sini. skema3d-bos-26des
 * Skema 3D (Pak Fanza: "kasi skema 3D biar bos ada mainan"): tambang, stockpile, pelabuhan; truk = posisi GPS yang sama dengan tab Unit.
 * Three.js r147 dari jsdelivr, dimuat saat tab dibuka. Tanpa nama driver / mekanik. Jam dan cuaca mengikuti aslinya. */
(function(){
"use strict";
var GV={sk3:null}, AKHIR=null;
var GV_SP={POOL:{nama:'POOL',rgb:'71,85,105'},BSR:{nama:'BSR',rgb:'124,92,220'},MIP:{nama:'MIP',rgb:'190,60,120'},'107':{nama:'107',rgb:'8,120,150'},ALR:{nama:'ALR',rgb:'176,98,16'},PORT:{nama:'PORT',rgb:'37,99,210'}};
var GV_JALAN={MUAT:{lbl:'Bermuatan',warna:'#22c55e'},KOSONG:{lbl:'Kosong',warna:'#cbd5e1'},'CEK ARAH':{lbl:'Cek arah',warna:'#ffb020'},'?':{lbl:'Belum jelas',warna:'#94a3b8'}};
var GV_RUAS=[['BSR','107',34],['MIP','107',29],['107','PORT',107],['107','POOL',2]], GV_RANK={BSR:0,MIP:0,POOL:0.5,'107':1,ALR:1,PORT:2};
function gvEsc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
function gvFmt(n,d){ return (Number(n)||0).toLocaleString('id-ID',{minimumFractionDigits:d||0,maximumFractionDigits:d||0}); }
function gvPendek(l){ var m=String(l).match(/(\d+)\s*$/); return m?m[1]:String(l); }
function gvKmH(u){ return u&&u.kmHari!=null?gvFmt(u.kmHari,u.kmHari<10?1:0):'–'; }
function gvKmXY_(lat,lng,lat0){ return {x:lng*111.32*Math.cos(lat0*Math.PI/180), y:lat*110.57}; }
function gvLetakTruk_(u,fB){
  var best=null;
  if(u.lat&&u.lng) GV_RUAS.forEach(function(r){
    var A=fB[r[0]], B=fB[r[1]]; if(!A||!B) return;
    var a=gvKmXY_(A.lat,A.lng,A.lat), b=gvKmXY_(B.lat,B.lng,A.lat), p=gvKmXY_(u.lat,u.lng,A.lat);
    var vx=b.x-a.x, vy=b.y-a.y, L2=(vx*vx+vy*vy)||1, t=((p.x-a.x)*vx+(p.y-a.y)*vy)/L2; t=Math.max(0,Math.min(1,t));
    var dx=p.x-(a.x+t*vx), dy=p.y-(a.y+t*vy), d=Math.sqrt(dx*dx+dy*dy);
    if(!best||d<best.d) best={r:r,t:t,d:d};
  });
  if(!best){ // tebakan tanpa GPS
    var km=u.km||0;
    if(u.asal==='BSR'||u.asal==='MIP') best={r:[u.asal,'107',u.asal==='BSR'?34:29],t:Math.min(1,km/(u.asal==='BSR'?34:29))};
    else if(u.asal==='PORT') best={r:['107','PORT',107],t:Math.max(0,1-km/107)};
    else if(u.asal==='POOL') best={r:['107','POOL',2],t:Math.max(0,1-km/2)};
    else if(u.asal==='107') best=(u.muatan==='MUAT')?{r:['107','PORT',107],t:Math.min(1,km/107)}:{r:['BSR','107',34],t:Math.max(0,1-km/34)};
  }
  if(!best) return null;
  var r=best.r, dir;
  if(u.asal===r[0]) dir=1; else if(u.asal===r[1]) dir=-1;
  else { var naik=GV_RANK[r[1]]>GV_RANK[r[0]]; dir=(u.muatan==='MUAT')?(naik?1:-1):(naik?-1:1); }
  return {r:r,t:best.t,dir:dir};
}
function gvTerapkanMode(){ var S=GV.sk3; if(S&&S.skema2d&&S.opts.gagal){ var p=S.gmGagal, f=S.opts.gagal; henti(); f(p); } }
/** tempat dari data GPS App -> stasiun di dunia 3D. Tempat lain: stasiun terdekat (<= 6 km). */
function tempatku(n,u,F){ n=String(n||'').toUpperCase(); if(GM_POS[n]) return n; if(/ALR|LBA/.test(n)) return 'ALR'; if(/SPLIT/.test(n)) return 'PORT';
  var d=6, s=''; F.forEach(function(f){ if(!GM_POS[f.key]||!u.la) return; var a=gvKmXY_(f.lat,f.lng,f.lat), b=gvKmXY_(u.la,u.lo,f.lat), j=Math.hypot(a.x-b.x,a.y-b.y); if(j<d){ d=j; s=f.key; } }); return s||n; }
function olah(P,R){
  var F=(P.f||[]).filter(function(f){ return f.la&&f.lo; }).map(function(f){ return {key:String(f.k),lat:f.la,lng:f.lo}; });
  var U=(P.u||[]).map(function(x){ var p=String(x.p||''), u={lambung:x.l,pendek:gvPendek(x.l),lat:x.la,lng:x.lo,offline:x.on===0,update:x.gt||x.up||'',kmHari:x.kh,kat:'NONE'};
    if(x.pk) u.pk={st:'',lbl:x.pk.je==='READY'||!x.pk.je?'Siap':x.pk.je.charAt(0)+x.pk.je.slice(1).toLowerCase()};
    if(p.indexOf('DI ')===0){ u.kat='DI'; u.sp=tempatku(p.slice(3),x,F); u.akt=x.mu||''; } else if(p==='JALAN'){ u.kat='JALAN'; u.muatan=GV_JALAN[x.mu]?x.mu:'?'; u.asal=tempatku(x.t,{},F); u.km=Number(x.km)||0; u.jam=x.j||''; } return u; });
  var o={total:0,unit:{},rute:{},list:[]}; if(R){ o.total=R.total||0; (R.u||[]).forEach(function(x){ if(!x.n) return; o.unit[x.l]=x.n; Object.keys(x.pr||{}).forEach(function(r){ var k=r.replace(/\s*-\s*/,'-'); o.rute[k]=(o.rute[k]||0)+x.pr[r]; }); });
    o.list=(R.rit||[]).map(function(x){ return {lambung:x[1],rute:String(x[2]).replace(/\s*-\s*/,'-'),dari:tempatku(x[3],{},F),ke:tempatku(x[4],{},F),jamTiba:x[5]?'di jalan':x[9]}; }).reverse(); }
  return {units:U,fences:F,rit:o};
}
var CSS="  .gmWrap{position:relative;height:620px;border-radius:14px;overflow:hidden;border:1px solid rgba(217,169,78,.55);background:#a9c9dc;touch-action:none}\n  .gmWrap canvas{display:block;width:100%!important;height:100%!important;outline:none}\n  .gmLbl{position:absolute;left:0;top:0;pointer-events:none;overflow:hidden;inset:0}\n  .gmSt{position:absolute;transform:translate(-50%,-100%);text-align:center;white-space:nowrap;font-family:var(--sk3);filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))}\n  .gmSt b{display:inline-block;font:800 13px var(--sk3);letter-spacing:1px;color:#fff;background:rgba(var(--c),.95);padding:3px 9px;border-radius:8px 0 0 8px}\n  .gmSt i{display:inline-block;font:800 13px var(--sk3);font-style:normal;color:#0b1417;background:#fff;padding:3px 8px;border-radius:0 8px 8px 0}\n  .gmSt small{display:block;font-size:10.5px;font-weight:700;color:#0b1417;background:rgba(255,255,255,.85);border-radius:6px;padding:1px 6px;margin:2px auto 0;width:max-content}\n  .gmTag{position:absolute;transform:translate(-50%,-100%);font:800 10.5px var(--sk3);padding:2px 6px;border-radius:6px;pointer-events:auto;cursor:pointer;white-space:nowrap;border:1.5px solid rgba(0,0,0,.55);box-shadow:0 2px 4px rgba(0,0,0,.3)}\n  .gmTag.MUAT{background:#22c55e;color:#062b12}.gmTag.KOSONG{background:#e2e8f0;color:#1e293b}.gmTag.CEK{background:#ffb020;color:#3a2500}.gmTag.DI{background:rgba(15,23,42,.82);color:#e2e8f0;border-color:rgba(255,255,255,.25)}\n  .gmTag.off{background:#475569;color:#ffd2dd;border-color:#ff2e6d;border-style:dashed;text-decoration:line-through}\n  .gmTag.jauh{display:none}\n  .gmTools{position:absolute;right:10px;top:10px;display:flex;flex-direction:column;gap:5px;z-index:3}\n  .gmTools button{font:700 11.5px var(--sk3);padding:6px 10px;border-radius:9px;border:1px solid rgba(0,0,0,.2);background:rgba(255,255,255,.88);color:#0b1417;cursor:pointer;text-align:left}\n  .gmTools button.on{background:#0b1417;color:#fff}\n  .gmHud{position:absolute;left:10px;top:10px;display:flex;gap:6px;flex-wrap:wrap;z-index:3;pointer-events:none;max-width:calc(100% - 150px)}\n  .gmHud span{font:700 11.5px var(--sk3);padding:4px 10px;border-radius:999px;background:rgba(11,20,23,.78);color:#e6f1f3}\n  .gmLeg{position:absolute;left:10px;bottom:10px;z-index:3;font:600 11px var(--sk3);color:#e6f1f3;background:rgba(11,20,23,.72);border-radius:10px;padding:6px 10px;line-height:1.6;pointer-events:none}\n  .gmLeg i{display:inline-block;width:10px;height:10px;border-radius:3px;vertical-align:-1px;margin:0 4px 0 8px}\n  .gmLoad{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:700 14px var(--sk3);color:#0b1417}\n  /* --- interaktif (15 Okt 2026): kartu truk, panel stasiun, skor rit, peringkat, pop +1 RIT, tanda diam lama --- */\n  .gmSt{pointer-events:auto;cursor:pointer}\n  .gmTag .ik{margin-left:3px}\n  .gmTag.diam{background:#dc2626;color:#fff;border-color:#fff;animation:gmKedip 1s steps(2) infinite}\n  .gmTag.pilih{outline:3px solid #fde047;outline-offset:1px;z-index:2}\n  @keyframes gmKedip{50%{background:#7f1d1d}}\n  .gmSkor{position:absolute;left:50%;top:10px;transform:translateX(-50%);z-index:4;text-align:center;pointer-events:none;font-family:var(--sk3)}\n  .gmSkor .n{display:inline-block;font:900 22px var(--sk3);color:#fde047;background:rgba(11,20,23,.85);border:2px solid #fde047;border-radius:12px;padding:3px 14px;text-shadow:0 2px 0 #713f12;transition:transform .25s}\n  .gmSkor .n.naik{transform:scale(1.35)}\n  .gmSkor small{display:block;font:700 10.5px var(--sk3);color:#e6f1f3;background:rgba(11,20,23,.7);border-radius:6px;padding:1px 7px;margin:3px auto 0;width:max-content}\n  .gmPop{position:absolute;transform:translate(-50%,-100%);z-index:4;pointer-events:none;white-space:nowrap;font:900 16px var(--sk3);color:#fde047;text-shadow:0 2px 0 #000,0 0 8px rgba(0,0,0,.6);animation:gmNaik 3s ease-out forwards}\n  .gmPop small{display:block;font:700 11px var(--sk3);color:#fff;text-align:center}\n  @keyframes gmNaik{0%{opacity:0;margin-top:10px}12%{opacity:1}80%{opacity:1}100%{opacity:0;margin-top:-60px}}\n  .gmKartu,.gmPanel,.gmPapan{position:absolute;z-index:5;background:rgba(11,20,23,.94);color:#e6f1f3;border:1px solid rgba(255,255,255,.15);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.4);font:12px var(--sk3)}\n  .gmKartu{width:250px;padding:10px 12px}\n  .gmKartu h4,.gmPanel h4,.gmPapan h4{margin:0 0 6px;font:800 14px var(--sk3);display:flex;justify-content:space-between;align-items:center;gap:6px}\n  .gmX{background:none;border:0;color:#94a3b8;font-size:16px;cursor:pointer;padding:0 2px}\n  .gmPill{font:800 10.5px var(--sk3);padding:2px 7px;border-radius:999px}\n  .gmBaris{display:flex;justify-content:space-between;gap:8px;padding:3px 0;border-bottom:1px dashed rgba(255,255,255,.08)}\n  .gmBaris span:first-child{color:#94a3b8}.gmBaris span:last-child{text-align:right;font-weight:600}\n  .gmWarn{margin-top:6px;padding:5px 8px;border-radius:8px;background:rgba(220,38,38,.18);color:#fecaca;font-weight:700}\n  .gmAksi{display:flex;gap:6px;margin-top:8px}\n  .gmAksi button{flex:1;font:700 11.5px var(--sk3);padding:7px 6px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:#fff;cursor:pointer}\n  .gmAksi button.utama{background:#fde047;color:#1c1917;border-color:#fde047}\n  .gmPanel{left:10px;top:52px;bottom:10px;width:270px;padding:10px 12px;overflow:auto}\n  .gmPanel .grp{margin:8px 0 4px;font:800 11px var(--sk3);color:#94a3b8;letter-spacing:.5px}\n  .gmChip{display:inline-block;margin:0 4px 4px 0;font:800 11px var(--sk3);padding:3px 7px;border-radius:7px;background:rgba(255,255,255,.1);cursor:pointer;border:1px solid rgba(255,255,255,.12)}\n  .gmAngka{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0}\n  .gmAngka div{background:rgba(255,255,255,.06);border-radius:8px;padding:6px 8px}.gmAngka b{display:block;font:900 18px var(--sk3);color:#fde047}\n  .gmPapan{right:10px;top:52px;width:240px;max-height:calc(100% - 64px);overflow:auto;padding:10px 12px}\n  .gmRank{display:flex;align-items:center;gap:8px;padding:5px 4px;border-radius:7px;cursor:pointer}\n  .gmRank:hover{background:rgba(255,255,255,.07)}\n  .gmRank .no{width:22px;text-align:center;font:900 13px var(--sk3);color:#94a3b8}\n  .gmRank:nth-of-type(1) .no{color:#fde047}.gmRank:nth-of-type(2) .no{color:#e5e7eb}.gmRank:nth-of-type(3) .no{color:#f59e0b}\n  .gmRank .lb{flex:1;font:800 12px var(--sk3)}.gmRank .bar{height:5px;border-radius:3px;background:#22c55e;margin-top:3px}\n  .gmRank .rt{font:900 15px var(--sk3)}\n  .gmIkut{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);z-index:5;display:flex;gap:8px;align-items:center;font:700 12px var(--sk3);color:#fff;background:rgba(11,20,23,.88);border:1px solid #fde047;border-radius:999px;padding:5px 6px 5px 12px}\n  .gmIkut button{font:700 11.5px var(--sk3);border:0;border-radius:999px;padding:5px 10px;background:#fde047;color:#1c1917;cursor:pointer}\n  .gmIkut{white-space:nowrap}\n  .gmWrap:fullscreen{border-radius:0;border:0}\n  .gmWrap.penuh{position:fixed!important;left:0;top:0;right:0;bottom:0;width:100vw;height:100vh!important;height:100dvh!important;z-index:2147483000;border-radius:0;border:0;margin:0}\n  body.gmPenuhBody{overflow:hidden}\n  .gmMuatAset{position:absolute;left:50%;bottom:60px;transform:translateX(-50%);z-index:5;font:700 12px var(--sk3);color:#fff;background:rgba(11,20,23,.85);border:1px solid rgba(253,224,71,.6);border-radius:999px;padding:5px 12px;pointer-events:none;white-space:nowrap}\n  @media(max-width:700px){.gmWrap{height:520px}}\n  /* kotak game sempit (HP / tablet tegak) — diatur dari lebar kotaknya, bukan lebar layar */\n  .gmWrap.sempit .gmLeg{display:none}.gmWrap.sempit .gmHud{max-width:none;right:10px;top:96px}\n  .gmWrap.sempit .gmTools{top:auto;bottom:10px;left:10px;right:10px;flex-direction:row;overflow-x:auto;scrollbar-width:none}.gmWrap.sempit .gmTools button{flex:0 0 auto;font-size:11px;padding:6px 9px}\n  .gmWrap.sempit .gmKartu{left:8px!important;right:8px;top:auto!important;bottom:56px;width:auto}.gmWrap.sempit .gmPanel{left:8px;right:8px;width:auto;top:130px;bottom:56px}\n  .gmWrap.sempit .gmPapan{left:8px;right:8px;width:auto;top:96px;max-height:calc(100% - 160px)}.gmWrap.sempit .gmIkut{top:96px;bottom:auto}.gmWrap.sempit .gmSkor .n{font-size:18px}\n  .gmWrap{--sk3:\"Plus Jakarta Sans\",\"Segoe UI\",system-ui,sans-serif;height:min(66vh,620px)!important;height:min(66dvh,620px)!important;border-radius:20px;isolation:isolate;color:#e6f1f3}\n  .gmWrap.penuh{height:100vh!important;height:100dvh!important;border-radius:0}\n  .gmWrap .gmSkor{top:calc(12px + var(--sk3a,0px));left:12px;transform:none;text-align:left}.gmWrap .gmSkor .n{font-size:22px!important;color:#ffd98a;background:rgba(11,20,34,.86);border:1.5px solid rgba(217,169,78,.8);text-shadow:none;letter-spacing:-.3px}\n  .gmWrap .gmSkor small{font-size:12.5px;padding:3px 9px;margin:5px 0 0;background:rgba(11,20,34,.78);white-space:normal;max-width:128px;line-height:1.35;width:fit-content}\n  .gmWrap .gmHud,.gmWrap.sempit .gmHud{left:auto;right:12px;top:calc(12px + var(--sk3a,0px));max-width:150px;flex-direction:column;align-items:flex-end;gap:5px}.gmWrap .gmHud span{font-size:12.5px;padding:4px 11px;background:rgba(11,20,34,.8)}\n  .gmWrap .gmTools,.gmWrap.sempit .gmTools{top:auto;left:0;right:0;bottom:calc(12px + var(--sk3b,0px));padding:0 12px;flex-direction:row;overflow-x:auto;gap:8px;scrollbar-width:none;touch-action:pan-x}.gmWrap .gmTools::-webkit-scrollbar{display:none}\n  .gmWrap .gmTools button,.gmWrap.sempit .gmTools button{flex:0 0 auto;min-height:44px;font-size:14px;padding:0 15px;border-radius:14px;color:#eaf0fa;background:rgba(17,27,46,.92);border:1px solid rgba(217,169,78,.5);text-align:center}.gmWrap .gmTools button.on{background:linear-gradient(#c9262c,#97141b);color:#fff}\n  .gmWrap .gmLeg{display:none}.gmSt b{font-size:13px;letter-spacing:.2px}.gmSt small{font-size:11px}.gmTag{font-size:11.5px;padding:3px 7px}\n  .gmWrap .gmKartu,.gmWrap .gmPanel,.gmWrap .gmPapan{font-size:14px;border-radius:18px;border-color:rgba(217,169,78,.5);background:rgba(13,21,37,.96);padding:14px 16px}.gmKartu h4,.gmPanel h4,.gmPapan h4{font-size:17px}.gmPill{font-size:12px;padding:3px 9px}.gmBaris{padding:7px 0;border-bottom-style:solid}.gmX{min-width:44px;min-height:44px;font-size:18px;margin:-8px -10px -8px 0;color:#cfd8e8}\n  .gmAksi button{min-height:46px;text-align:center;justify-content:center;font-size:14px;border-radius:12px}.gmAksi button.utama{background:linear-gradient(#f5d48a,#d9a94e);border-color:#d9a94e}.gmChip{font-size:13px;padding:8px 11px;border-radius:10px;margin:0 6px 6px 0}.gmPanel .grp{font-size:13px;letter-spacing:0}.gmAngka b{font-size:21px;color:#ffd98a}\n  .gmWrap.sempit .gmKartu{bottom:calc(68px + var(--sk3b,0px))}.gmWrap.sempit .gmPanel,.gmWrap.sempit .gmPapan{top:calc(96px + var(--sk3a,0px));bottom:calc(68px + var(--sk3b,0px));max-height:none}\n  .gmRank{min-height:44px}.gmRank .lb{font-size:14px}.gmRank .rt{font-size:17px}.gmRank .no{font-size:15px}.gmIkut{font-size:13.5px}.gmIkut button{min-height:36px;font-size:13px}.gmLoad{color:#16263c;font-size:16px}\n  .gmWrap.penuh{--sk3a:env(safe-area-inset-top,0px);--sk3b:env(safe-area-inset-bottom,0px)}\n";
var GM_URL_THREE='https:'+'/'+'/cdn.jsdelivr.net/npm/three@0.147.0/build/three.min.js';
var GM_URL_ORBIT='https:'+'/'+'/cdn.jsdelivr.net/npm/three@0.147.0/examples/js/controls/OrbitControls.js';
var GM_URL_SKY='https:'+'/'+'/cdn.jsdelivr.net/npm/three@0.147.0/examples/js/objects/Sky.js';
// Posisi stasiun di dunia game (x = timur, z = selatan). Bukan skala asli: 107→PORT dibuat paling panjang.
// GM_SK = faktor jarak antar tempat (15 Okt 2026: Reza minta dijauhkan → 1.45 → "kurang jauh" → 2.2). Ganti angka ini saja kalau mau digeser lagi.
var GM_SK=2.2;
var GM_POS=(function(){ var o={BSR:{x:-72,z:-40},MIP:{x:-72,z:40},'107':{x:-6,z:0},POOL:{x:-6,z:34},ALR:{x:-26.4,z:-1.4},PORT:{x:96,z:0}}; for(var k in o){ o[k].x*=GM_SK; o[k].z*=GM_SK; } return o; })();
var GM_JALUR=(function(){ var o={'BSR-107':[[-72,-40],[-54,-34],[-34,-18],[-18,-5],[-6,0]],'MIP-107':[[-72,40],[-54,34],[-34,18],[-18,5],[-6,0]],
  '107-PORT':[[-6,0],[16,-10],[40,-4],[60,10],[80,2],[96,0]],'107-POOL':[[-6,0],[-8,16],[-6,34]],'107-ALR':[[-26,-11.2],[-26.6,-6.5],[-26.4,-1.4]]}; for(var k in o) o[k]=o[k].map(function(p){ return [p[0]*GM_SK,p[1]*GM_SK]; }); return o; })();
var GM_PT=GM_POS.PORT.x+6; // garis pantai (laut mulai di sini)
var GM_SUB={BSR:'tambang',MIP:'tambang','107':'stockpile',POOL:'garasi',PORT:'pelabuhan',ALR:'bongkar PORT-ALR'};
var GM_CAM=(function(){ var o={semua:{p:[10,125,160],t:[8,0,0]},tambang:{p:[-55,62,88],t:[-82,0,0]},'107':{p:[10,32,48],t:[-6,0,4]},port:{p:[96,52,78],t:[116,0,0]}};
  for(var k in o){ var c=o[k], d=[c.p[0]-c.t[0],c.p[1]-c.t[1],c.p[2]-c.t[2]], f=(k==='semua'||k==='tambang')?GM_SK:1; c.t=[c.t[0]*GM_SK,0,c.t[2]*GM_SK]; c.p=[c.t[0]+d[0]*f,c.t[1]+d[1]*f,c.t[2]+d[2]*f]; } return o; })();
var GM_PIT={BSR:{x:GM_POS.BSR.x-32,z:GM_POS.BSR.z-6},MIP:{x:GM_POS.MIP.x-32,z:GM_POS.MIP.z+6}}; // pusat lubang tambang (di belakang titik muat, jarak tetap)

function gmAdaWebgl_(){ try{ var c=document.createElement('canvas'); return !!(window.WebGLRenderingContext&&(c.getContext('webgl')||c.getContext('experimental-webgl'))); }catch(e){ return false; } }
function gmMuatLib_(cb){
  if(window.THREE&&THREE.OrbitControls&&THREE.Sky) return cb(true);
  if(gmMuatLib_.antri){ gmMuatLib_.antri.push(cb); return; } gmMuatLib_.antri=[cb];
  var selesai=function(ok){ var a=gmMuatLib_.antri||[]; gmMuatLib_.antri=null; a.forEach(function(f){ f(ok); }); };
  var tambah=function(src,lanjut){ var s=document.createElement('script'); s.src=src; s.onload=lanjut; s.onerror=function(){ selesai(false); }; document.head.appendChild(s); };
  var langit=function(){ if(THREE.Sky) return selesai(true); var s=document.createElement('script'); s.src=GM_URL_SKY; s.onload=s.onerror=function(){ selesai(!!THREE.OrbitControls); }; document.head.appendChild(s); }; // langit opsional
  var orbit=function(){ if(THREE.OrbitControls) return langit(); tambah(GM_URL_ORBIT,function(){ if(THREE.OrbitControls) langit(); else selesai(false); }); };
  if(window.THREE) orbit(); else tambah(GM_URL_THREE,orbit);
}
/** Dipanggil gvTerapkanMode (tab Skema) & tiap data GPS baru. */
function gmTampil(rootId){
  var S=GV[rootId], wrap=document.getElementById(rootId+'_game'); if(!S||!wrap) return;
  if(!gmAdaWebgl_()){ S.skema2d=true; S.gmGagal='HP ini tidak mendukung gambar 3D'; gvTerapkanMode(rootId); return; }
  if(!S.gm){
    if(S.gmMuat) return; S.gmMuat=true;
    wrap.innerHTML='<div class="gmLoad">Menyiapkan dunia 3D…</div>';
    gmMuatLib_(function(ok){
      S.gmMuat=false;
      if(!ok){ S.skema2d=true; S.gmGagal='Gambar 3D belum bisa dimuat, cek internet'; gvTerapkanMode(rootId); return; }
      try{ gmBangun_(rootId); gmIsiTruk_(rootId); } catch(e){ S.skema2d=true; S.gmGagal='Gambar 3D belum bisa dibuka di HP ini'; S.gm=null; gvTerapkanMode(rootId); }
    });
    return;
  }
  gmIsiTruk_(rootId); gmJalan_(S.gm);
}
function gmBerhenti(rootId){ var S=GV[rootId]; if(S&&S.gm) S.gm.jalan=false; }

/* ---------- bangun dunia — SEMI-REALISTIS (15 Okt 2026 malam, Reza: "grafik yang bagus, semi realistic") ----------
   Material PBR (MeshStandard) + langit atmosfer (THREE.Sky) yang sekaligus jadi pantulan (PMREM), tone mapping ACES,
   tekstur dibuat di canvas (tanpa file gambar → aman di Apps Script), laut pakai normal map bergerak. */
function gmMat_(warna,o){ o=o||{}; var m=new THREE.MeshStandardMaterial({color:warna,roughness:o.r==null?.85:o.r,metalness:o.m||0,flatShading:!!o.flat});
  if(o.map) m.map=o.map; if(o.emis){ m.emissive=new THREE.Color(o.emis); m.emissiveIntensity=o.ei||1; } if(o.transparan){ m.transparent=true; m.opacity=o.transparan; } return m; }
function gmMesh_(geo,mat,x,y,z,bayang){ var m=new THREE.Mesh(geo,mat); m.position.set(x||0,y||0,z||0); m.castShadow=bayang!==false; m.receiveShadow=true; return m; }
function gmKurva_(key){ var p=GM_JALUR[key]; return new THREE.CatmullRomCurve3(p.map(function(a){ return new THREE.Vector3(a[0],0,a[1]); }),false,'catmullrom',0.4); }
function gmAcak_(seed){ var s=seed||1; return function(){ s=(s*16807)%2147483647; return s/2147483647; }; }
var GM_TEX={};
function gmKanvas_(w,h,gambar,ulang){ var c=document.createElement('canvas'); c.width=w; c.height=h; gambar(c.getContext('2d'),w,h);
  var t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; if(ulang) t.repeat.set(ulang[0],ulang[1]); t.encoding=THREE.sRGBEncoding; t.anisotropy=8; return t; }
function gmBintik_(x,w,h,n,warna,r0,r1,rnd){ for(var i=0;i<n;i++){ x.fillStyle=warna[Math.floor(rnd()*warna.length)]; x.globalAlpha=.25+rnd()*.5; x.beginPath(); x.arc(rnd()*w,rnd()*h,r0+rnd()*(r1-r0),0,6.283); x.fill(); } x.globalAlpha=1; }
function gmBuatTekstur_(){
  if(GM_TEX.siap) return GM_TEX; var rnd=gmAcak_(77);
  // detail tanah (abu-abu, nanti diwarnai vertex color): bintik rumput & kerikil
  GM_TEX.detail=gmKanvas_(512,512,function(x,w,h){ x.fillStyle='#d4d4d4'; x.fillRect(0,0,w,h); gmBintik_(x,w,h,9000,['#ffffff','#b4b4b4','#959595','#ececec'],.6,2.2,rnd);
    x.strokeStyle='rgba(80,80,80,.35)'; for(var i=0;i<2600;i++){ var a=rnd()*w,b=rnd()*h; x.beginPath(); x.moveTo(a,b); x.lineTo(a+(rnd()-.5)*3,b-2-rnd()*5); x.stroke(); } },[70,54]);
  // jalan hauling: tanah + kerikil + bekas ban (u = lebar jalan, v = panjang)
  GM_TEX.jalan=gmKanvas_(256,512,function(x,w,h){ x.fillStyle='#a07b52'; x.fillRect(0,0,w,h); gmBintik_(x,w,h,4500,['#7d5d3c','#b8936a','#6e5236','#c9a77e'],.5,2.5,rnd);
    [.27,.37,.63,.73].forEach(function(p){ x.fillStyle='rgba(65,45,28,.30)'; x.fillRect(p*w-8,0,16,h); for(var y=0;y<h;y+=6){ x.fillStyle='rgba(40,28,18,.18)'; x.fillRect(p*w-8,y,16,2); } });
    x.fillStyle='rgba(60,40,25,.22)'; x.fillRect(0,0,w*.07,h); x.fillRect(w*.93,0,w*.07,h); });
  GM_TEX.batubara=gmKanvas_(256,256,function(x,w,h){ x.fillStyle='#1b1a19'; x.fillRect(0,0,w,h); gmBintik_(x,w,h,3200,['#0b0b0b','#2c2b29','#43413e','#5c5a56'],.5,3,rnd); },[3,3]);
  GM_TEX.strata=gmKanvas_(64,512,function(x,w,h){ var c=['#a2774a','#8b6239','#b48a5c','#6f5a48','#c19a6b','#7d5537','#5b4a3d','#9c7a55','#2b2724']; var y=0,i=0;
    while(y<h){ var t=5+rnd()*22; x.fillStyle=c[i++%c.length]; x.fillRect(0,y,w,t); y+=t; } gmBintik_(x,w,h,1600,['#00000033','#ffffff22'],.5,1.6,rnd); },[12,1]);
  GM_TEX.beton=gmKanvas_(256,256,function(x,w,h){ x.fillStyle='#8f8b83'; x.fillRect(0,0,w,h); gmBintik_(x,w,h,2600,['#7d7972','#a29e96','#6c6862'],.4,1.8,rnd);
    x.strokeStyle='rgba(70,70,70,.35)'; x.lineWidth=2; x.strokeRect(0,0,w,h); },[5,5]);
  GM_TEX.kayu=gmKanvas_(256,256,function(x,w,h){ for(var i=0;i<8;i++){ x.fillStyle=['#8b5a2b','#7a4e25','#94643a','#6d4421'][i%4]; x.fillRect(0,i*32,w,31); }
    x.fillStyle='#3b2412'; for(var j=0;j<8;j++) x.fillRect(0,j*32+31,w,1); gmBintik_(x,w,h,700,['#00000022'],.5,1.5,rnd); },[6,1]);
  GM_TEX.karat=gmKanvas_(256,256,function(x,w,h){ x.fillStyle='#7c2f1c'; x.fillRect(0,0,w,h); gmBintik_(x,w,h,2600,['#5a1f12','#9b4a2c','#a8643f','#3d1a10'],.8,5,rnd); },[3,2]);
  GM_TEX.seng=gmKanvas_(128,128,function(x,w,h){ for(var i=0;i<w;i+=8){ x.fillStyle=i%16?'#6a8db0':'#4e7096'; x.fillRect(i,0,8,h); } },[8,1]);
  GM_TEX.dinding=gmKanvas_(256,128,function(x,w,h){ x.fillStyle='#e6e7e3'; x.fillRect(0,0,w,h); x.fillStyle='#24384a'; for(var i=0;i<6;i++) x.fillRect(14+i*40,40,26,30); x.fillStyle='#b9bdb8'; x.fillRect(0,h-14,w,14); },[1,1]);
  GM_TEX.awan=gmKanvas_(256,128,function(x,w,h){ for(var i=0;i<16;i++){ var cx=40+rnd()*176, cy=48+rnd()*40, r=18+rnd()*36, g=x.createRadialGradient(cx,cy,0,cx,cy,r);
    g.addColorStop(0,'rgba(255,255,255,.85)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=g; x.fillRect(0,0,w,h); } });
  GM_TEX.siap=true; return GM_TEX;
}
/** Normal map ombak (bisa diulang tanpa sambungan) — digeser tiap frame biar laut kelihatan bergerak. */
function gmNormalAir_(){
  var N=256, c=document.createElement('canvas'); c.width=c.height=N; var x=c.getContext('2d'), img=x.createImageData(N,N), rnd=gmAcak_(9), gel=[];
  for(var i=0;i<14;i++) gel.push({fx:Math.floor(1+rnd()*7)*(rnd()<.5?-1:1), fy:Math.floor(1+rnd()*7)*(rnd()<.5?-1:1), a:.4+rnd(), p:rnd()*6.283});
  var tinggi=function(u,v){ var s=0; for(var k=0;k<gel.length;k++){ var g=gel[k]; s+=g.a*Math.sin(6.283*(g.fx*u+g.fy*v)+g.p)/Math.hypot(g.fx,g.fy); } return s; };
  for(var y=0;y<N;y++) for(var xx=0;xx<N;xx++){ var u=xx/N, v=y/N, e=1/N, dx=tinggi(u+e,v)-tinggi(u-e,v), dy=tinggi(u,v+e)-tinggi(u,v-e), nx=-dx*5, ny=-dy*5, l=Math.hypot(nx,ny,1), o=(y*N+xx)*4;
    img.data[o]=(nx/l*.5+.5)*255; img.data[o+1]=(ny/l*.5+.5)*255; img.data[o+2]=(1/l*.5+.5)*255; img.data[o+3]=255; }
  x.putImageData(img,0,0); var t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(26,38); return t;
}
/** Gunungan (batu bara / tanah) dari bola yang dipotong & diberi benjolan acak. */
function gmGunung_(r,h,seed,mat){
  var g=new THREE.IcosahedronGeometry(1,4), p=g.attributes.position, rnd=gmAcak_(seed||3), v=new THREE.Vector3(), ph=[rnd()*6,rnd()*6,rnd()*6];
  for(var i=0;i<p.count;i++){ v.fromBufferAttribute(p,i); var n=1+.13*Math.sin(v.x*5+ph[0])*Math.cos(v.z*4+ph[1])+.07*Math.sin(v.x*11+v.z*9+ph[2]); p.setXYZ(i,v.x*r*n,Math.max(0,v.y)*h*n,v.z*r*n); }
  g.computeVertexNormals(); var m=new THREE.Mesh(g,mat); m.castShadow=true; m.receiveShadow=true; return m;
}
function gmBangun_(rootId){
  var S=GV[rootId], wrap=document.getElementById(rootId+'_game');
  wrap.innerHTML='<div class="gmLbl"></div>'+
    '<div class="gmHud"></div>'+
    '<div class="gmSkor"><span class="n">0 rit</span><small>hari ini</small><small class="gmCuaca"></small></div>'+
    '<div class="gmTools"><button data-gm="semua">Semua</button><button data-gm="tambang">Tambang</button><button data-gm="107">107</button><button data-gm="port">Pelabuhan</button><button data-gm="putar">Putar</button><button data-gm="papan">Peringkat</button><button data-gm="penuh">Layar penuh</button></div>'+
    '<div class="gmKartu" style="display:none"></div><div class="gmPanel" style="display:none"></div><div class="gmPapan" style="display:none"></div><div class="gmIkut" style="display:none"></div>'+
    '<div class="gmLeg"></div>';
  GM_REAL=false;
  if(THREE.ColorManagement) THREE.ColorManagement.legacyMode=false; // warna hex = sRGB → dikonversi benar (tanpa ini semua pucat)
  var W=wrap.clientWidth||800, H=wrap.clientHeight||600, TX=gmBuatTekstur_();
  var ren=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  ren.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5)); ren.setSize(W,H);
  ren.outputEncoding=THREE.sRGBEncoding; ren.toneMapping=THREE.ACESFilmicToneMapping; ren.toneMappingExposure=.9;
  ren.shadowMap.enabled=true; ren.shadowMap.type=THREE.PCFSoftShadowMap; ren.shadowMap.autoUpdate=false; // bayangan diperbarui 4x/detik (hemat)
  wrap.insertBefore(ren.domElement,wrap.firstChild);
  var sc=new THREE.Scene(); sc.fog=new THREE.Fog('#c3d6e2',250,700);
  var cam=new THREE.PerspectiveCamera(45,W/H,GM_REAL?1:0.5,GM_REAL?3200:9000); // realistis: rentang kedalaman dipersempit (efek AO butuh presisi) cam.position.set(10,125,160);
  var ctl=new THREE.OrbitControls(cam,ren.domElement); ctl.target.set(8,0,0); ctl.enableDamping=true; ctl.dampingFactor=.08;
  ctl.maxPolarAngle=Math.PI*0.47; ctl.minDistance=12; ctl.maxDistance=270*GM_SK; ctl.autoRotateSpeed=0.6; ctl.update();
  // matahari sore-siang dari barat daya + langit atmosfer (sekaligus sumber pantulan)
  var arahM=new THREE.Vector3().setFromSphericalCoords(1,THREE.MathUtils.degToRad(52),THREE.MathUtils.degToRad(-50));
  if(THREE.Sky){
    var setLangit=function(l){ l.scale.setScalar(4500); var u=l.material.uniforms; u.turbidity.value=4.5; u.rayleigh.value=1.3; u.mieCoefficient.value=.004; u.mieDirectionalG.value=.82; u.sunPosition.value.copy(arahM); return l; };
    var langitM=setLangit(new THREE.Sky()); sc.add(langitM); sc.userData.langit=langitM; if(GM_REAL) sc.background=new THREE.Color('#a9c4d6');
    var sl=new THREE.Scene(); sl.add(setLangit(new THREE.Sky())); var pm=new THREE.PMREMGenerator(ren); sc.environment=pm.fromScene(sl).texture; pm.dispose();
    ren.toneMappingExposure=.55;
  } else sc.background=new THREE.Color('#9fd3ef');
  var hemi=new THREE.HemisphereLight('#dcecff','#6b5a3e',.35); sc.add(hemi); sc.userData.hemi=hemi;
  var sun=new THREE.DirectionalLight('#fff0d6',2.6); sun.castShadow=true; sun.shadow.mapSize.set(1024,1024); sun.shadow.bias=-.0003; sun.shadow.normalBias=.3;
  var sh=sun.shadow.camera; sh.left=-200; sh.right=200; sh.top=200; sh.bottom=-200; sc.userData.matahari={sun:sun,arah:arahM,ukuran:200}; sh.near=10; sh.far=700;
  sun.target.position.set(5,0,0); sun.position.copy(arahM).multiplyScalar(300).add(sun.target.position); sc.add(sun); sc.add(sun.target);

  // jalur + titik sampel buat ngeratain tanah di sekitar jalan
  var kurva={}, sampel=[];
  Object.keys(GM_JALUR).forEach(function(k){ kurva[k]=gmKurva_(k); kurva[k].getSpacedPoints(90).forEach(function(p){ sampel.push(p); }); });
  Object.keys(GM_POS).forEach(function(k){ sampel.push(new THREE.Vector3(GM_POS[k].x,0,GM_POS[k].z)); });
  var jarakPit=function(x,z){ return Math.min(Math.hypot(x-GM_PIT.BSR.x,z-GM_PIT.BSR.z),Math.hypot(x-GM_PIT.MIP.x,z-GM_PIT.MIP.z)); };
  var jarakJalan=function(x,z){ var m=1e9; for(var i=0;i<sampel.length;i++){ var dx=sampel[i].x-x, dz=sampel[i].z-z, d=dx*dx+dz*dz; if(d<m) m=d; } return Math.sqrt(m); };
  var mulus=function(a,b,v){ var t=Math.max(0,Math.min(1,(v-a)/(b-a))); return t*t*(3-2*t); };
  var bukit=function(x,z){ return (Math.sin(x*.045)+Math.cos(z*.06)+Math.sin((x+z)*.03))*2.2+Math.sin(x*.13+z*.09)*.8; };
  var gunungJauh=function(x,z){ var d=Math.hypot(x-10,z); return mulus(165*GM_SK,320*GM_SK,d)*(18+10*Math.sin(x*.02+1)*Math.cos(z*.025)+6*Math.sin(x*.05+z*.04)); };
  var tinggiTanah=function(x,z){ var dj=jarakJalan(x,z); return (Math.max(0,bukit(x,z)+2.5)*mulus(9,30,dj)*mulus(25,40,jarakPit(x,z))+gunungJauh(x,z))*(1-mulus(GM_PT-6,GM_PT+4,x))-mulus(GM_PT,GM_PT+12,x)*5; };
  // tanah (diperluas ke cakrawala, gunung di kejauhan)
  var gGeo=new THREE.PlaneGeometry(860*GM_SK,720*GM_SK,190,160); gGeo.rotateX(-Math.PI/2); gGeo.translate(38*GM_SK,0,0);
  var pos=gGeo.attributes.position, warna=[], tmp=new THREE.Color();
  var cR1=new THREE.Color('#5d8c37'), cR2=new THREE.Color('#7ba44a'), cR3=new THREE.Color('#46732c'), cKering=new THREE.Color('#a39a5c'), cPasir=new THREE.Color('#d8c597'), cJalan=new THREE.Color('#a8865c'), cBawahAir=new THREE.Color('#5f6f55'), cGunung=new THREE.Color('#3f6a33');
  for(var i=0;i<pos.count;i++){
    var x=pos.getX(i), z=pos.getZ(i), dj=jarakJalan(x,z), y=tinggiTanah(x,z), pantai=mulus(GM_PT-2,GM_PT+10,x);
    pos.setY(i,y);
    var n1=.5+.5*Math.sin(x*.07+Math.cos(z*.05)*2), n2=.5+.5*Math.sin(z*.11+x*.03);
    tmp.copy(cR1).lerp(cR2,n1).lerp(cR3,n2*.5).lerp(cKering,Math.max(0,n1*n2-.55));
    if(y>8) tmp.lerp(cGunung,mulus(8,22,y));
    if(dj<9) tmp.lerp(cJalan,1-mulus(5,9,dj));
    if(pantai>0) tmp.lerp(x>GM_PT+8?cBawahAir:cPasir,pantai);
    warna.push(tmp.r,tmp.g,tmp.b);
  }
  gGeo.setAttribute('color',new THREE.Float32BufferAttribute(warna,3)); gGeo.computeVertexNormals();
  var tanah=new THREE.Mesh(gGeo,gmDaftar_(sc,'tanah',new THREE.MeshStandardMaterial({vertexColors:true,map:TX.detail,roughness:.96,metalness:0}))); tanah.receiveShadow=true; sc.add(tanah);
  sc.userData.geoTanah=gGeo; sc.userData.warnaAsli=warna.slice();
  // laut: permukaan halus memantulkan langit + normal map ombak bergerak
  var airN=gmNormalAir_();
  var lGeo=new THREE.PlaneGeometry(900,800*GM_SK,1,1); lGeo.rotateX(-Math.PI/2); lGeo.translate(GM_PT+450,-0.9,0);
  var laut=new THREE.Mesh(lGeo,new THREE.MeshStandardMaterial({color:'#1b5874',roughness:.09,metalness:.12,normalMap:airN,normalScale:new THREE.Vector2(.55,.55),transparent:true,opacity:.95}));
  laut.receiveShadow=true; sc.add(laut); sc.userData.airN=airN; var lautY=null;
  // buih tipis di garis pantai
  var buih=gmMesh_(new THREE.PlaneGeometry(4,300*GM_SK),new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.35,depthWrite:false}),GM_PT+4.5,-.75,0,false); buih.rotation.x=-Math.PI/2; sc.add(buih); sc.userData.buih=buih;
  // jalan hauling: pita bertekstur (bekas ban), UV v = jarak sepanjang jalan
  var matJalan=gmDaftar_(sc,'jalan',new THREE.MeshStandardMaterial({map:TX.jalan,roughness:.97,metalness:0}));
  Object.keys(kurva).forEach(function(k){
    var pts=kurva[k].getSpacedPoints(200), lebar=k==='107-POOL'||k==='107-ALR'?3.6:6, v=[], uv=[], idx=[], L=kurva[k].getLength();
    pts.forEach(function(p,i){ var tg=kurva[k].getTangentAt(i/(pts.length-1)), nx=-tg.z, nz=tg.x, vv=i/(pts.length-1)*L/9;
      v.push(p.x+nx*lebar/2,0.1,p.z+nz*lebar/2, p.x-nx*lebar/2,0.1,p.z-nz*lebar/2); uv.push(0,vv,1,vv);
      if(i>0){ var a=(i-1)*2; idx.push(a,a+1,a+2, a+1,a+3,a+2); } });
    var g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(v,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx); g.computeVertexNormals();
    var m=new THREE.Mesh(g,matJalan); m.receiveShadow=true; sc.add(m);
    // tanggul pengaman (windrow) di kiri-kanan jalan utama
    if(lebar>4) [1,-1].forEach(function(s){ var tp=pts.filter(function(_,i){ return i%2===0; }).map(function(p,i,arr){ var tg=kurva[k].getTangentAt(Math.min(1,i/(arr.length-1))); return new THREE.Vector3(p.x-tg.z*s*(lebar/2+.9),.15,p.z+tg.x*s*(lebar/2+.9)); });
      var tb=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tp),tp.length*2,.55,5,false),new THREE.MeshStandardMaterial({color:'#8f6f4a',roughness:1})); tb.scale.y=.6; tb.receiveShadow=true; tb.castShadow=true; sc.add(tb); });
  });
  // vegetasi: pinus (3 susun daun) + pohon rindang + semak + batu — semua instanced biar ringan
  var acak=gmAcak_(1234), rnd=function(){ return acak(); };
  var bebas=function(px,pz){ if(px>GM_PT-4||jarakJalan(px,pz)<13||jarakPit(px,pz)<31) return false; for(var k in GM_POS){ var q=GM_POS[k]; if(Math.hypot(q.x-px,q.z-pz)<(k==='PORT'?34:24)) return false; } return true; };
  var tanam=function(n,area){ var hasil=[]; for(var c=0;c<n*20&&hasil.length<n;c++){ var px=area[0]+rnd()*(area[1]-area[0]), pz=area[2]+rnd()*(area[3]-area[2]); if(!bebas(px,pz)) continue; hasil.push([px,tinggiTanah(px,pz),pz,.7+rnd()*.8,rnd()*6.28]); } return hasil; };
  var matDaun=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.9}), matBatang=new THREE.MeshStandardMaterial({color:'#5a3d24',roughness:.95}), dm=new THREE.Object3D(), cl=new THREE.Color();
  var pinus=tanam(Math.round(300*GM_SK),[-230*GM_SK,GM_PT-4,-255*GM_SK,255*GM_SK]), rindang=tanam(Math.round(170*GM_SK),[-230*GM_SK,GM_PT-4,-255*GM_SK,255*GM_SK]);
  var lapis=[[new THREE.ConeGeometry(2.5,3.6,9),2.6],[new THREE.ConeGeometry(2,3.2,9),4.3],[new THREE.ConeGeometry(1.35,2.8,9),5.9]];
  lapis.forEach(function(L){ var im=new THREE.InstancedMesh(L[0],matDaun,pinus.length); im.castShadow=true; im.receiveShadow=true;
    pinus.forEach(function(p,i){ dm.position.set(p[0],p[1]+L[1]*p[3],p[2]); dm.scale.setScalar(p[3]); dm.rotation.set(0,p[4],0); dm.updateMatrix(); im.setMatrixAt(i,dm.matrix);
      cl.setHSL(.27+((p[4]*7)%1)*.06,.45,.18+((p[4]*13)%1)*.09).convertSRGBToLinear(); im.setColorAt(i,cl); }); sc.add(im); });
  var bPinus=new THREE.InstancedMesh(new THREE.CylinderGeometry(.28,.42,2.4,6),matBatang,pinus.length+rindang.length); bPinus.castShadow=true;
  var geoR=new THREE.IcosahedronGeometry(2.4,1); (function(){ var p=geoR.attributes.position, r2=gmAcak_(5); for(var i=0;i<p.count;i++) p.setXYZ(i,p.getX(i)*(.85+r2()*.3),p.getY(i)*(.75+r2()*.25),p.getZ(i)*(.85+r2()*.3)); geoR.computeVertexNormals(); })();
  var mR=new THREE.InstancedMesh(geoR,matDaun,rindang.length); mR.castShadow=true; mR.receiveShadow=true;
  pinus.concat(rindang).forEach(function(p,i){ dm.position.set(p[0],p[1]+1.1*p[3],p[2]); dm.scale.setScalar(p[3]); dm.rotation.set(0,p[4],0); dm.updateMatrix(); bPinus.setMatrixAt(i,dm.matrix); });
  rindang.forEach(function(p,i){ dm.position.set(p[0],p[1]+3.6*p[3],p[2]); dm.scale.set(p[3]*1.1,p[3],p[3]*1.1); dm.rotation.set(0,p[4],0); dm.updateMatrix(); mR.setMatrixAt(i,dm.matrix);
    cl.setHSL(.22+((p[4]*5)%1)*.08,.5,.22+((p[4]*11)%1)*.1).convertSRGBToLinear(); mR.setColorAt(i,cl); });
  sc.add(bPinus); sc.add(mR);
  var semak=tanam(Math.round(150*GM_SK),[-200*GM_SK,GM_PT-4,-220*GM_SK,220*GM_SK]), geoS=new THREE.IcosahedronGeometry(1,1), mS=new THREE.InstancedMesh(geoS,matDaun,semak.length); mS.receiveShadow=true; mS.castShadow=true;
  semak.forEach(function(p,i){ dm.position.set(p[0],p[1]+.4,p[2]); dm.scale.set(p[3]*1.4,p[3]*.8,p[3]*1.2); dm.rotation.set(0,p[4],0); dm.updateMatrix(); mS.setMatrixAt(i,dm.matrix); cl.setHSL(.24,.45,.2+((p[4]*3)%1)*.1).convertSRGBToLinear(); mS.setColorAt(i,cl); });
  sc.add(mS);
  sc.userData.vegetasi={daun:matDaun,batang:matBatang,pohon:pinus.concat(rindang),semak:semak,tinggiTanah:tinggiTanah,bebas:bebas}; // dipakai mode realistis (pohon foto)
  var batu=[]; ['BSR','MIP'].forEach(function(k){ for(var i=0;i<26;i++){ var a=rnd()*6.28, r=27+rnd()*9; batu.push([GM_PIT[k].x+Math.cos(a)*r,0,GM_PIT[k].z+Math.sin(a)*r,.6+rnd()*1.4,rnd()*6]); } });
  var mB=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:'#8a8379',roughness:.95,flatShading:true}),batu.length); mB.castShadow=true; mB.receiveShadow=true;
  batu.forEach(function(p,i){ dm.position.set(p[0],p[3]*.35,p[2]); dm.scale.set(p[3],p[3]*.7,p[3]*1.2); dm.rotation.set(p[4],p[4]*2,0); dm.updateMatrix(); mB.setMatrixAt(i,dm.matrix); }); sc.add(mB);
  // awan
  var awan=[]; for(var a=0;a<16;a++){ var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:TX.awan,transparent:true,opacity:.8,depthWrite:false,fog:false}));
    sp.position.set(-400+rnd()*900,150+rnd()*80,-380+rnd()*760); var s=140+rnd()*160; sp.scale.set(s,s*.45,1); sc.add(sp); awan.push(sp); }
  sc.userData.awan=awan;
  // bangunan per stasiun
  gmTambang_(sc,GM_POS.BSR,GM_PIT.BSR,-1); gmTambang_(sc,GM_POS.MIP,GM_PIT.MIP,1); gmStockpile_(sc,GM_POS['107']); (function(){ var gA=new THREE.Group(); gA.userData=sc.userData; gmStockpile_(gA,{x:2,z:17}); gA.scale.setScalar(.62); gA.position.set(GM_POS.ALR.x,0,GM_POS.ALR.z); sc.add(gA); })(); gmPool_(sc,GM_POS.POOL); gmPelabuhan_(sc,GM_POS.PORT);

  var G=S.gm={ren:ren,sc:sc,cam:cam,ctl:ctl,kurva:kurva,laut:laut,lautY:lautY,wrap:wrap,lbl:wrap.querySelector('.gmLbl'),truk:{},jalan:false,t0:performance.now(),rootId:rootId,terbang:null,putar:false,
    S:S,kartu:wrap.querySelector('.gmKartu'),pilih:null,ikut:null,ikutLalu:new THREE.Vector3(),panelSt:null,pop:[],ritLalu:null};
  // label stasiun (HTML, diproyeksikan tiap frame)
  G.stLbl=Object.keys(GM_POS).map(function(k){ var c=GV_SP[k]||{rgb:'100,116,139',nama:k}, d=document.createElement('div'); d.className='gmSt'; d.style.setProperty('--c',c.rgb);
    d.setAttribute('data-gmst',k); d.innerHTML='<b>'+gvEsc(c.nama)+'</b><i>0</i><small>'+GM_SUB[k]+'</small>'; G.lbl.appendChild(d);
    return {k:k,el:d,n:d.querySelector('i'),v:new THREE.Vector3(GM_POS[k].x,(k==='BSR'||k==='MIP')?14:(k==='PORT'?22:12),GM_POS[k].z)}; });
  // tombol
  wrap.querySelector('.gmTools').addEventListener('click',function(e){ var b=e.target.closest('[data-gm]'); if(!b) return; var v=b.getAttribute('data-gm');
    if(v==='2d'){ S.skema2d=true; gvTerapkanMode(rootId); return; }
    if(v==='kualitas'){ gmGantiKualitas_(rootId); return; }
    if(v==='penuh'){ gmLayarPenuh_(G); return; }
    if(v==='putar'){ G.putar=!G.putar; ctl.autoRotate=G.putar; b.classList.toggle('on',G.putar); return; }
    if(v==='papan'){ var pp=wrap.querySelector('.gmPapan'), buka=pp.style.display==='none'; pp.style.display=buka?'':'none'; b.classList.toggle('on',buka); if(buka){ gmTutupPanel_(G); gmSembunyiKartu_(G); gmIsiPapan_(G); } return; }
    gmIkutStop_(G); gmTerbang_(G,GM_CAM[v]); });
  // klik elemen HTML di atas dunia 3D: tag truk, label area, tombol kartu/panel/peringkat
  wrap.addEventListener('click',function(e){
    var a=e.target.closest('[data-gmk]'); if(a){ var k=a.getAttribute('data-gmk');
      if(k==='tutup') gmPilih_(G,null); else if(k==='ikut') gmIkut_(G,G.pilih); else if(k==='stop') gmIkutStop_(G);
      else if(k==='detail'&&S.opts&&S.opts.onUnit) S.opts.onUnit(G.pilih); else if(k==='tutupPanel') gmTutupPanel_(G);
      else if(k==='tutupPapan'){ wrap.querySelector('.gmPapan').style.display='none'; var bp=wrap.querySelector('[data-gm="papan"]'); if(bp) bp.classList.remove('on'); }
      return; }
    var u=e.target.closest('[data-gmu]'); if(u){ gmPilih_(G,u.getAttribute('data-gmu'),true); return; }
    var st=e.target.closest('[data-gmst]'); if(st){ gmSembunyiKartu_(G); gmPanelSt_(G,st.getAttribute('data-gmst')); return; }
  });
  // ketuk di dunia 3D (bukan seret): truk → kartu info, dekat area → isi area, tempat kosong → tutup kartu
  var awal=null;
  ren.domElement.addEventListener('pointerdown',function(e){ awal=[e.clientX,e.clientY]; });
  ren.domElement.addEventListener('pointerup',function(e){ if(!awal||Math.hypot(e.clientX-awal[0],e.clientY-awal[1])>6) return;
    var r=ren.domElement.getBoundingClientRect(), m=new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1), ray=new THREE.Raycaster(); ray.setFromCamera(m,cam);
    var obj=Object.keys(G.truk).map(function(k){ return G.truk[k].g; }), hit=ray.intersectObjects(obj,true)[0];
    while(hit&&hit.object&&!hit.object.userData.lambung) hit.object=hit.object.parent;
    if(hit&&hit.object){ gmPilih_(G,hit.object.userData.lambung); return; }
    var titik=new THREE.Vector3(); if(ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),titik)){
      var dekat=null, dMin=20; Object.keys(GM_POS).forEach(function(k){ var d=Math.hypot(GM_POS[k].x-titik.x,GM_POS[k].z-titik.z); if(d<dMin){ dMin=d; dekat=k; } });
      ['BSR','MIP'].forEach(function(k){ if(Math.hypot(GM_PIT[k].x-titik.x,GM_PIT[k].z-titik.z)<24) dekat=k; });
      if(dekat){ gmSembunyiKartu_(G); gmPanelSt_(G,dekat); return; } }
    if(!G.ikut) gmPilih_(G,null); });
  if(window.ResizeObserver){ G.ro=new ResizeObserver(function(){ var w=wrap.clientWidth, h=wrap.clientHeight; if(!w||!h) return; ren.setSize(w,h); var as0=cam.aspect; cam.aspect=w/h; cam.updateProjectionMatrix(); if(S.gm&&!S.gm.pilih&&Math.abs(cam.aspect/as0-1)>.12) gmTerbang_(S.gm,GM_CAM.semua); if(S.gm&&S.gm.composer) S.gm.composer.setSize(w,h); }); G.ro.observe(wrap); }
  gmTerbang_(G,GM_CAM.semua); G.terbang.t=.999;
  gmMulaiCuaca_(G);
  gmJalan_(G);
  if(GM_REAL) gmJadiReal_(G);
}
function gmTambang_(sc,P,C,sisi){
  var TX=gmBuatTekstur_(), cx=C.x, cz=C.z;
  // pit terbuka bertingkat (bench) dengan lapisan batuan (strata), dasar = lapisan batu bara + genangan air
  var prof=[[27,0],[24,6.4],[21.4,6.4],[21.4,5],[18,5],[18,3.6],[14.6,3.6],[14.6,2.2],[11.2,2.2],[11.2,.7],[0,.7]].map(function(a){ return new THREE.Vector2(a[0],a[1]); });
  var pit=gmMesh_(new THREE.LatheGeometry(prof.reverse(),64),gmDaftar_(sc,'pit',new THREE.MeshStandardMaterial({map:TX.strata,roughness:.97,flatShading:true,side:THREE.DoubleSide})),cx,0,cz); sc.add(pit);
  sc.add(gmMesh_(new THREE.CylinderGeometry(10.9,10.9,.3,40),gmDaftar_(sc,'bb',new THREE.MeshStandardMaterial({map:TX.batubara,roughness:.6,metalness:.05})),cx,.75,cz,false));
  var air=gmMesh_(new THREE.CircleGeometry(3.4,24),new THREE.MeshStandardMaterial({color:'#3d4a3f',roughness:.06,metalness:.2}),cx-5*sisi,.93,cz+4,false); air.rotation.x=-Math.PI/2; sc.add(air);
  var mBb=gmDaftar_(sc,'bb',new THREE.MeshStandardMaterial({map:TX.batubara,roughness:.55,metalness:.05}));
  for(var i=0;i<6;i++){ var b=gmGunung_(.9+Math.random()*.8,.8+Math.random()*.6,10+i,mBb); b.position.set(cx-4+Math.random()*8,.85,cz-4+Math.random()*8); sc.add(b); }
  var ex=gmExcavator_(); ex.position.set(cx+3,.9,cz-sisi*2); ex.rotation.y=sisi>0?.6:-.6; sc.add(ex); sc.userData.ex=(sc.userData.ex||[]).concat([ex]);
  // tanjakan dari bibir pit ke titik muat + bantalan muat
  var matT=gmDaftar_(sc,'jalan',new THREE.MeshStandardMaterial({map:TX.jalan,roughness:.97}));
  var ramp=gmMesh_(new THREE.BoxGeometry(14,.6,6),matT,cx+28,3.1,cz-sisi*2); ramp.rotation.z=-.44; sc.add(ramp);
  var pad=gmMesh_(new THREE.CylinderGeometry(11,11.6,.3,32),matT,P.x-6,.12,P.z,false); sc.add(pad);
  // tiang lampu tambang
  gmTiangLampu_(sc,P.x-14,P.z+sisi*-10);
}
function gmTiangLampu_(sc,x,z){
  var g=new THREE.Group(); g.position.set(x,0,z);
  g.add(gmMesh_(new THREE.CylinderGeometry(.18,.25,9,8),gmMat_('#c9ccd1',{r:.35,m:.8}),0,4.5,0));
  g.add(gmMesh_(new THREE.BoxGeometry(2.6,.3,.3),gmMat_('#c9ccd1',{r:.35,m:.8}),0,9,0));
  [-1,1].forEach(function(s){ g.add(gmMesh_(new THREE.BoxGeometry(.6,.35,.6),gmDaftar_(sc,'lampu',gmMat_('#fffbe6',{r:.2,emis:'#fff3c4',ei:.8})),s*1.1,8.75,0,false)); });
  sc.add(g);
}
function gmExcavator_(){
  var g=new THREE.Group(), kuning=gmMat_('#f0a81a',{r:.42,m:.25}), hitam=gmMat_('#24262a',{r:.85,m:.3}), kaca=gmMat_('#1b2733',{r:.05,m:.7}), baja=gmMat_('#3a3d42',{r:.5,m:.7});
  [-1.7,1.7].forEach(function(z){ g.add(gmMesh_(new THREE.BoxGeometry(5.8,1.1,1.25),hitam,0,.55,z)); for(var i=-2;i<=2;i++) g.add(gmMesh_(new THREE.CylinderGeometry(.42,.42,1.3,12),baja,i*1.15,.5,z).rotateX(Math.PI/2)); });
  var atas=new THREE.Group(); atas.position.y=1.25; g.add(atas);
  atas.add(gmMesh_(new THREE.CylinderGeometry(1.4,1.4,.35,20),hitam,0,.1,0));
  atas.add(gmMesh_(new THREE.BoxGeometry(4.4,1.6,3.5),kuning,-.5,1,0));
  atas.add(gmMesh_(new THREE.BoxGeometry(1.4,1.7,3.5),hitam,-2.5,1.05,0)); // counterweight
  atas.add(gmMesh_(new THREE.BoxGeometry(1.7,1.9,1.6),kuning,1.05,2.6,-.9));
  atas.add(gmMesh_(new THREE.BoxGeometry(1.75,1.2,1.5),kaca,1.1,2.8,-.9,false));
  atas.add(gmMesh_(new THREE.CylinderGeometry(.12,.12,1,8),baja,-1.4,2.3,1.1));
  var lengan=new THREE.Group(); lengan.position.set(1.6,1.6,.6); atas.add(lengan);
  lengan.add(gmMesh_(new THREE.BoxGeometry(5.4,.8,.8),kuning,2.5,0,0)); lengan.add(gmMesh_(new THREE.CylinderGeometry(.16,.16,3.6,8),gmMat_('#d8dbe0',{r:.2,m:1}),1.8,-.55,.5).rotateZ(1.45)); lengan.rotation.z=.55;
  var stick=new THREE.Group(); stick.position.set(5.1,0,0); lengan.add(stick);
  stick.add(gmMesh_(new THREE.BoxGeometry(.65,3.8,.65),kuning,0,-1.8,0));
  var bucket=gmMesh_(new THREE.CylinderGeometry(.9,.9,1.4,10,1,true,0,Math.PI),hitam,.25,-3.8,0); bucket.rotation.x=Math.PI/2; stick.add(bucket);
  stick.rotation.z=-.9; g.userData.atas=atas; g.userData.lengan=lengan; g.userData.stick=stick; return g;
}
function gmStockpile_(sc,P){
  var TX=gmBuatTekstur_(), mBb=gmDaftar_(sc,'bb',new THREE.MeshStandardMaterial({map:TX.batubara,roughness:.55,metalness:.05}));
  sc.add(gmMesh_(new THREE.BoxGeometry(38,.3,20),gmDaftar_(sc,'beton',new THREE.MeshStandardMaterial({map:TX.beton,roughness:.9})),P.x-2,.15,P.z-17,false));
  [[-14,-19,5.5,6,1],[-3,-21,7,8.5,2],[9,-18,5,5.5,3]].forEach(function(a){ var m=gmGunung_(a[2],a[3],a[4],mBb); m.position.set(P.x+a[0],.3,P.z+a[1]); sc.add(m); });
  // stacker conveyor + rangka
  var baja=gmMat_('#9aa1a9',{r:.4,m:.8}), sabuk=gmMat_('#1f2124',{r:.8});
  var cv=new THREE.Group(); cv.position.set(P.x+14,0,P.z-21); cv.rotation.z=.42;
  cv.add(gmMesh_(new THREE.BoxGeometry(15,.25,1.5),sabuk,0,4.2,0)); [-.85,.85].forEach(function(z){ cv.add(gmMesh_(new THREE.BoxGeometry(15,.5,.12),baja,0,4.05,z)); }); sc.add(cv);
  [0,1].forEach(function(i){ sc.add(gmMesh_(new THREE.BoxGeometry(.4,i?5.8:2.6,.4),baja,P.x+(i?18:10),i?2.9:1.3,P.z-21)); });
  // jembatan timbang + pos timbang
  sc.add(gmMesh_(new THREE.BoxGeometry(10,.45,4.6),gmMat_('#5d646b',{r:.5,m:.7}),P.x+10,.25,P.z-5,false));
  var pos=gmMesh_(new THREE.BoxGeometry(4.4,3,3.6),new THREE.MeshStandardMaterial({map:TX.dinding,roughness:.8}),P.x+10,1.5,P.z-10.4); sc.add(pos);
  sc.add(gmMesh_(new THREE.BoxGeometry(5,.4,4.2),gmMat_('#b4492a',{r:.6}),P.x+10,3.2,P.z-10.4));
  gmTiangLampu_(sc,P.x-20,P.z-6);
}
function gmPool_(sc,P){
  var TX=gmBuatTekstur_();
  sc.add(gmMesh_(new THREE.BoxGeometry(34,.3,26),gmDaftar_(sc,'beton',new THREE.MeshStandardMaterial({map:TX.beton,roughness:.9})),P.x+8,.15,P.z+9,false));
  for(var i=0;i<9;i++) sc.add(gmMesh_(new THREE.BoxGeometry(.18,.02,5.5),gmMat_('#f1f1ec',{r:.6}),P.x-4.7+i*3.4,.32,P.z+1,false));
  // bengkel: dinding berjendela + atap seng pelana
  var bk=new THREE.Group(); bk.position.set(P.x-13,0,P.z+5);
  bk.add(gmMesh_(new THREE.BoxGeometry(12,5.5,9),new THREE.MeshStandardMaterial({map:TX.dinding,roughness:.8}),0,2.75,0));
  var atap=gmMesh_(new THREE.CylinderGeometry(5.4,5.4,12.8,3,1),new THREE.MeshStandardMaterial({map:TX.seng,roughness:.45,metalness:.5}),0,5.5,0); atap.rotation.z=Math.PI/2; atap.rotation.y=Math.PI/2; atap.scale.set(1,1,.55); bk.add(atap);
  for(var j=0;j<2;j++) bk.add(gmMesh_(new THREE.BoxGeometry(.2,4,3.2),gmMat_('#3a4654',{r:.5,m:.4}),6.05,2,-2+j*4,false));
  sc.add(bk);
  // tangki solar
  var tk=gmMesh_(new THREE.CylinderGeometry(1.6,1.6,6,20),gmMat_('#e9ecef',{r:.3,m:.6}),P.x+20,2.2,P.z+18); tk.rotation.z=Math.PI/2; sc.add(tk);
  gmTiangLampu_(sc,P.x+22,P.z);
}
function gmPelabuhan_(sc,P){
  var TX=gmBuatTekstur_(), mBb=gmDaftar_(sc,'bb',new THREE.MeshStandardMaterial({map:TX.batubara,roughness:.55,metalness:.05}));
  sc.add(gmMesh_(new THREE.BoxGeometry(22,1.2,42),gmDaftar_(sc,'beton',new THREE.MeshStandardMaterial({map:TX.beton,roughness:.9})),P.x+4,.3,P.z,false));
  [[9,-13,5.5,6,4],[6,11,4.5,4.5,5]].forEach(function(a){ var m=gmGunung_(a[2],a[3],a[4],mBb); m.position.set(P.x+a[0],.9,P.z+a[1]); sc.add(m); });
  // dermaga kayu + tiang pancang + bolder
  sc.add(gmMesh_(new THREE.BoxGeometry(28,.6,6),new THREE.MeshStandardMaterial({map:TX.kayu,roughness:.85}),P.x+27,.6,P.z,false));
  for(var i=0;i<7;i++) [-2.8,2.8].forEach(function(z){ sc.add(gmMesh_(new THREE.CylinderGeometry(.35,.35,3.4,8),gmMat_('#4a2f18',{r:.9}),P.x+15+i*4.4,-.9,P.z+z)); });
  for(var b=0;b<4;b++) sc.add(gmMesh_(new THREE.CylinderGeometry(.3,.38,.6,10),gmMat_('#e2b007',{r:.5,m:.3}),P.x+18+b*6,1.2,P.z+2.6));
  // conveyor pelabuhan → tongkang
  var baja=gmMat_('#c3c8ce',{r:.4,m:.8});
  sc.add(gmMesh_(new THREE.BoxGeometry(32,.35,1.6),gmMat_('#1f2124',{r:.8}),P.x+25,4.6,P.z-6));
  [-.9,.9].forEach(function(z){ sc.add(gmMesh_(new THREE.BoxGeometry(32,.7,.12),baja,P.x+25,4.4,P.z-6+z)); });
  for(var j=0;j<5;j++) sc.add(gmMesh_(new THREE.BoxGeometry(.45,4.4,.45),baja,P.x+11+j*7.5,2.2,P.z-6));
  // tongkang berkarat + muatan batu bara
  var tk=new THREE.Group(); tk.position.set(P.x+46,-.6,P.z-6);
  var lambung=gmMesh_(new THREE.BoxGeometry(17,2.8,38),gmDaftar_(sc,'karat',new THREE.MeshStandardMaterial({map:TX.karat,roughness:.8,metalness:.3})),0,0,0); tk.add(lambung);
  tk.add(gmMesh_(new THREE.BoxGeometry(15.4,.3,36.4),gmMat_('#3b1a10',{r:.9}),0,1.3,0,false));
  [[-8,6.5,5.5,7],[7,6,4.5,8]].forEach(function(a){ var m=gmGunung_(a[1],a[2],a[3],mBb); m.position.set(0,1.4,a[0]); tk.add(m); });
  sc.add(tk);
  // kapal tunda
  var tb=new THREE.Group(); tb.position.set(P.x+46,-.5,P.z+24);
  tb.add(gmMesh_(new THREE.BoxGeometry(5.5,2.2,10),gmMat_('#f4f4f2',{r:.4,m:.2}),0,0,0)); tb.add(gmMesh_(new THREE.BoxGeometry(5.6,.6,10.1),gmMat_('#b91c1c',{r:.5}),0,-.9,0,false));
  tb.add(gmMesh_(new THREE.BoxGeometry(3.8,2.6,3.8),gmMat_('#f59e0b',{r:.4,m:.2}),0,2.3,-1)); tb.add(gmMesh_(new THREE.BoxGeometry(3.9,.8,3.9),gmMat_('#1b2733',{r:.05,m:.7}),0,3.1,-1,false));
  tb.add(gmMesh_(new THREE.CylinderGeometry(.5,.5,2.2,10),gmMat_('#111827',{r:.6}),0,4.4,1.2));
  sc.add(tb); sc.userData.kapal=[tk,tb];
  // crane: tiang + lengan baja merah-putih
  var cr=new THREE.Group(); cr.position.set(P.x+31,0,P.z+7);
  var merah=gmMat_('#c62828',{r:.45,m:.5}), putih=gmMat_('#f1f1f1',{r:.45,m:.5});
  for(var s=0;s<6;s++) cr.add(gmMesh_(new THREE.BoxGeometry(1.5,3,1.5),s%2?putih:merah,0,1.5+s*3,0));
  cr.add(gmMesh_(new THREE.BoxGeometry(24,1.1,1.1),merah,8,18.4,0)); cr.add(gmMesh_(new THREE.BoxGeometry(6,1,1),putih,-4,18.4,0));
  cr.add(gmMesh_(new THREE.BoxGeometry(3,2.4,2.8),gmMat_('#fbbf24',{r:.4,m:.3}),-1,16.4,0)); cr.add(gmMesh_(new THREE.BoxGeometry(.12,8,.12),gmMat_('#111',{r:.5,m:.8}),17,14.2,0,false));
  cr.add(gmMesh_(new THREE.BoxGeometry(2,1.4,2),gmMat_('#374151',{r:.5,m:.6}),17,9.8,0)); sc.add(cr); sc.userData.crane=cr;
  gmTiangLampu_(sc,P.x-4,P.z+18);
}
/** Gabung banyak potongan geometri jadi 1 (warna per potongan disimpan di vertex color) → draw call jauh lebih sedikit. */
function gmGabung_(daftar){
  var pos=[],nor=[],col=[],uvs=[],idx=[],off=0,m=new THREE.Matrix4(),nm=new THREE.Matrix3(),v=new THREE.Vector3(),c=new THREE.Color(),q=new THREE.Quaternion(),e=new THREE.Euler(),s=new THREE.Vector3(1,1,1);
  daftar.forEach(function(d){ var g=d.g, r=d.r||[0,0,0]; m.compose(new THREE.Vector3(d.p[0],d.p[1],d.p[2]),q.setFromEuler(e.set(r[0],r[1],r[2])),s); nm.getNormalMatrix(m); c.set(d.c);
    var P=g.attributes.position, N=g.attributes.normal, U=g.attributes.uv;
    for(var i=0;i<P.count;i++){ uvs.push(U?U.getX(i):0,U?U.getY(i):0); v.fromBufferAttribute(P,i).applyMatrix4(m); pos.push(v.x,v.y,v.z); v.fromBufferAttribute(N,i).applyMatrix3(nm).normalize(); nor.push(v.x,v.y,v.z); col.push(c.r,c.g,c.b); }
    if(g.index) for(var j=0;j<g.index.count;j++) idx.push(g.index.getX(j)+off); else for(var k=0;k<P.count;k++) idx.push(k+off);
    off+=P.count; g.dispose(); });
  var out=new THREE.BufferGeometry(); out.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); out.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
  out.setAttribute('color',new THREE.Float32BufferAttribute(col,3)); out.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2)); out.setIndex(idx); return out;
}
var GM_GEO_TRUK=null;
function gmGeoTruk_(){
  if(GM_GEO_TRUK) return GM_GEO_TRUK; var B=function(a,b,c){ return new THREE.BoxGeometry(a,b,c); }, C=function(a,b,h,n){ return new THREE.CylinderGeometry(a,b,h,n); };
  var CAT='#f3f5f8' /* kabin putih WHL */, BAJA='#2a2d31', KROM='#cfd3d8', body=[
    {g:B(6.8,.35,1.3),p:[-.2,1.05,0],c:BAJA},{g:B(.28,.45,2.35),p:[3.32,.95,0],c:BAJA},{g:B(1.9,1.25,2.3),p:[2.3,1.85,0],c:CAT},{g:B(1.6,1,2.26),p:[2.15,2.97,0],c:CAT},
    {g:B(.06,.6,1.4),p:[3.27,1.85,0],c:BAJA},{g:C(.09,.09,1.7,8),p:[1.28,3.2,.98],c:KROM},{g:C(.36,.36,1.1,14),p:[.9,1,-.98],r:[0,0,Math.PI/2],c:KROM},
    {g:B(.75,.14,2.6),p:[1.55,3.02,0],c:BAJA}];
  [-1,1].forEach(function(s){ body.push({g:B(.08,.42,.14),p:[3.02,2.9,s*1.36],c:KROM}); [-2.6,-1.05,.5].forEach(function(x){ body.push({g:B(.14,1.5,.08),p:[x,2.15,s*1.28],c:BAJA}); }); });
  var kaca=[{g:B(.06,.78,2.02),p:[2.96,3,0],c:'#ffffff'}], lampu=[];
  [-1,1].forEach(function(s){ kaca.push({g:B(1.05,.62,.05),p:[2.25,3.02,s*1.14],c:'#ffffff'}); lampu.push({g:B(.07,.24,.38),p:[3.27,1.45,s*.86],c:'#fff7d6'}); lampu.push({g:B(.06,.22,.22),p:[-3.62,1.25,s*.95],c:'#d01f1f'}); });
  var bg=new THREE.CylinderGeometry(1.78,1.45,1.65,4,1); bg.rotateY(Math.PI/4); bg.scale(4.7/2.52,1,2.55/2.52);
  var roda=function(lebar){ return gmGabung_([{g:C(.64,.64,lebar,20),p:[0,0,0],r:[Math.PI/2,0,0],c:'#161616'},{g:C(.34,.34,lebar+.03,12),p:[0,0,0],r:[Math.PI/2,0,0],c:'#c9cdd2'},{g:C(.14,.14,lebar+.08,10),p:[0,0,0],r:[Math.PI/2,0,0],c:'#3a3d42'},{g:B(.08,.42,lebar+.06),p:[.18,0,0],c:'#9aa0a6'}]); };
  GM_GEO_TRUK={body:gmGabung_(body),kaca:gmGabung_(kaca),lampu:gmGabung_(lampu),bak:bg,roda1:roda(.5),roda2:roda(.7)};
  return GM_GEO_TRUK;
}
/* ---------- truk dump (semi-realistis; geometri dipakai bareng semua truk, material per truk) ---------- */
function gmBuatTruk_(){
  var G=gmGeoTruk_(), g=new THREE.Group();
  var body=gmMesh_(G.body,GM_REAL?new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.35,metalness:.4,clearcoat:.8,clearcoatRoughness:.12}):new THREE.MeshStandardMaterial({vertexColors:true,roughness:.4,metalness:.45})); g.add(body);
  g.add(gmMesh_(G.kaca,new THREE.MeshStandardMaterial({color:'#16232e',roughness:.04,metalness:.75}),0,0,0,false));
  var mLampu=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.2,emissive:'#ffffff',emissiveIntensity:.35}); g.add(gmMesh_(G.lampu,mLampu,0,0,0,false)); g.userData.lampuMat=mLampu;
  var bak=gmMesh_(G.bak,gmMat_('#22c55e',{r:.5,m:.25}),-1.05,2.15,0); g.add(bak);
  if(!G.muat) G.muat=gmGunung_(1.2,.75,21,null).geometry;
  var muat=gmMesh_(G.muat,GM_FOTO.bb&&GM_REAL?new THREE.MeshStandardMaterial({color:'#2e2d2b',map:GM_FOTO.bb.map,normalMap:GM_FOTO.bb.normalMap,roughnessMap:GM_FOTO.bb.roughnessMap,roughness:.9,normalScale:new THREE.Vector2(1.6,1.6)}):new THREE.MeshStandardMaterial({map:gmBuatTekstur_().batubara,roughness:.55}),0,0,0); muat.scale.set(1.85,1,1); muat.position.set(-1.05,2.95,0); g.add(muat);
  var roda=[], mRoda=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,metalness:.3});
  [[2.3,G.roda1],[-1.25,G.roda2],[-2.6,G.roda2]].forEach(function(a){ [-1,1].forEach(function(s){ var w=gmMesh_(a[1],mRoda,a[0],.64,s*1.15,false); g.add(w); roda.push(w); }); });
  g.scale.set(1.25,1.25,1.25); g.userData.bak=bak; g.userData.muat=muat; g.userData.roda=roda; return g;
}
function gmGayaTruk_(T,u){
  var jalan=u.kat==='JALAN', m=jalan?u.muatan:(u.akt==='LOADING'||u.akt==='BONGKAR'?'?':'KOSONG');
  var bermuatan=jalan?m==='MUAT':(u.akt==='BONGKAR'&&u.sp==='PORT')||(u.akt==='BONGKAR'&&u.sp==='107');
  var warna=u.offline?'#64748b':(m==='MUAT'?'#22c55e':(m==='CEK ARAH'?'#ffb020':(jalan?'#cbd5e1':'#94a3b8')));
  T.g.userData.bak.material.color.set(warna); T.g.userData.muat.visible=bermuatan;
  T.g.traverse(function(o){ if(o.material){ o.material.transparent=!!u.offline; o.material.opacity=u.offline?.5:1; } });
  T.tag.className='gmTag '+(u.offline?'off':(jalan?(m==='MUAT'?'MUAT':(m==='CEK ARAH'?'CEK':'KOSONG')):'DI'))+(u.diamMnt>=GM_DIAM_MNT?' diam':'');
  var pk=u.pk?u.pk.st:'', ik='';
  T.tag.innerHTML=gvEsc(u.pendek)+(ik?'<span class="ik">'+ik+'</span>':'');
  T.tag.title=u.lambung+(jalan?' · '+((GV_JALAN[u.muatan]||{}).lbl||'')+' dari '+(u.asal||'?')+' · keluar '+u.jam:' · di '+u.sp+(u.akt?' · '+u.akt:''))+' · KM hari ini '+gvKmH(u)+' km'+(u.offline?' · GPS OFFLINE':'')+' · update '+u.update;
}
/** Hitung target posisi semua truk dari data GPS terbaru. */
function gmIsiTruk_(rootId){
  var S=GV[rootId], G=S&&S.gm; if(!G) return;
  var units=S.units||[], fB={}; (S.fences||[]).forEach(function(f){ if(f.lat&&f.lng) fB[f.key]=f; });
  var ada={}, perSt={}, nJ=0, nM=0, nK=0, belum=[], nDiam=0, diam=gmDiamBaca_(), skrg=Date.now();
  units.forEach(function(u){
    var tgt=null;
    // diam lama di jalan: posisi GPS gak geser >150 m sejak kapan (disimpan di browser biar tahan reload)
    if(u.kat==='JALAN'&&u.lat&&u.lng){ var dm=diam[u.lambung];
      if(!dm||Math.hypot((dm.lat-u.lat)*110.57,(dm.lng-u.lng)*110.57)>0.15) dm=diam[u.lambung]={lat:u.lat,lng:u.lng,sejak:skrg};
      u.diamMnt=Math.round((skrg-dm.sejak)/60000); if(u.diamMnt>=GM_DIAM_MNT) nDiam++; }
    else { delete diam[u.lambung]; u.diamMnt=0; }
    if(u.kat==='JALAN'){
      nJ++; if(u.muatan==='MUAT') nM++; else if(u.muatan==='KOSONG') nK++;
      var p=gvLetakTruk_(u,fB); if(!p){ belum.push(u.pendek); return; }
      var key=p.r[0]+'-'+p.r[1], balik=false; if(!G.kurva[key]){ key=p.r[1]+'-'+p.r[0]; balik=true; } var kv=G.kurva[key]; if(!kv){ belum.push(u.pendek); return; }
      var t=balik?1-p.t:p.t, maju=balik?-p.dir:p.dir; t=Math.max(.06,Math.min(.94,t));
      var pt=kv.getPointAt(t), tg=kv.getTangentAt(t).multiplyScalar(maju), lajur=1.3;
      tgt={x:pt.x+(-tg.z)*-lajur, z:pt.z+tg.x*-lajur, rot:Math.atan2(-tg.z,tg.x), gerak:true};
    } else if(u.kat==='DI'&&GM_POS[u.sp]){
      var i=(perSt[u.sp]=(perSt[u.sp]||0)+1)-1, P=GM_POS[u.sp], nk=u.sp==='POOL'?8:5, kol=i%nk, bar=Math.floor(i/nk);
      var dasar={BSR:[-2,-6,0],MIP:[-2,-6,0],'107':[-16,-11,-1],ALR:[-7,-9,-1],POOL:[-3,0,1],PORT:[-6,-8,2]}[u.sp]||[0,0,0];
      var arah=dasar[2];
      if(arah===0) tgt={x:P.x+dasar[0]-bar*3.6, z:P.z+dasar[1]+kol*3.2, rot:Math.PI};
      else if(arah===1) tgt={x:P.x+kol*3.4, z:P.z+bar*6.5, rot:Math.PI/2};
      else if(arah===2) tgt={x:P.x+dasar[0]+bar*3.6, z:P.z+dasar[1]+kol*3.2, rot:0};
      else tgt={x:P.x+dasar[0]+kol*3.4, z:P.z+dasar[1]-bar*6.5, rot:Math.PI/2};
      tgt.gerak=false;
    } else return;
    ada[u.lambung]=1;
    var T=G.truk[u.lambung];
    if(!T){ T=G.truk[u.lambung]={g:gmBuatTruk_(),tag:document.createElement('div'),x:tgt.x,z:tgt.z,rot:tgt.rot};
      T.g.userData.lambung=u.lambung; T.g.position.set(tgt.x,0,tgt.z); T.g.rotation.y=tgt.rot; G.sc.add(T.g);
      T.tag.setAttribute('data-gmu',u.lambung); G.lbl.appendChild(T.tag);
      T.cincin=gmMesh_(new THREE.RingGeometry(4.2,5.2,24),new THREE.MeshBasicMaterial({color:'#dc2626',transparent:true,opacity:.8,side:THREE.DoubleSide}),0,.25,0,false); T.cincin.rotation.x=-Math.PI/2; T.cincin.visible=false; G.sc.add(T.cincin); }
    T.tx=tgt.x; T.tz=tgt.z; T.trot=tgt.rot; T.gerak=tgt.gerak; T.u=u; gmGayaTruk_(T,u); T.tag.classList.toggle('pilih',G.pilih===u.lambung);
    T.cincin.visible=u.diamMnt>=GM_DIAM_MNT;
  });
  Object.keys(G.truk).forEach(function(l){ if(!ada[l]){ G.sc.remove(G.truk[l].g); G.sc.remove(G.truk[l].cincin); G.truk[l].tag.remove(); delete G.truk[l]; } });
  gmDiamSimpan_(diam);
  G.stLbl.forEach(function(s){ s.n.textContent=perSt[s.k]||0; });
  G.wrap.querySelector('.gmHud').innerHTML='<span>'+nJ+' di jalan</span><span style="color:#4ade80">● '+nM+' bermuatan</span><span>● '+nK+' kosong</span>'+
    ''+(belum.length?'<span style="color:#ffb020">'+belum.length+' belum ada posisi'+'</span>':'');
  gmRit_(S,G);
  if(G.pilih&&!G.truk[G.pilih]){ gmIkutStop_(G); gmPilih_(G,null); } else if(G.pilih&&G.kartu.style.display!=='none') gmIsiKartu_(G);
  if(G.panelSt) gmPanelSt_(G,G.panelSt);
  if(G.wrap.querySelector('.gmPapan').style.display!=='none') gmIsiPapan_(G);
}
function gmTerbang_(G,c){ if(!c) return; var t1=new THREE.Vector3(c.t[0],c.t[1],c.t[2]), o=new THREE.Vector3(c.p[0],c.p[1],c.p[2]).sub(t1);
  // layar TEGAK (HP): kamera dipindah ke sisi barat → rute jadi memanjang ke atas (tambang bawah, pelabuhan atas)
  if(G.cam.aspect<1&&c===GM_CAM.semua){ t1.set(G.cam.aspect<.6?14:26,0,4); o.set(-265,510,0).multiplyScalar(Math.max(1.12,(G.cam.aspect<.6?.62:.8)/G.cam.aspect)); } else if(G.cam.aspect<1){ var k=c===GM_CAM.semua?1.55:1.25; o.set(-o.z*k,o.y*k,o.x*k); } else if(G.cam.aspect<1.4) o.multiplyScalar(1.25);
  G.terbang={t:0,p0:G.cam.position.clone(),t0:G.ctl.target.clone(),p1:o.add(t1),t1:t1}; }
/* ---------- loop animasi (berhenti sendiri kalau tab/halaman gak kelihatan → hemat baterai tablet) ---------- */
function gmJalan_(G){
  if(G.jalan) return; G.jalan=true; var lalu=performance.now(), v=new THREE.Vector3();
  var frame=function(now){
    if(!G.jalan) return;
    if(!G.wrap.isConnected||!G.wrap.getClientRects().length||document.hidden){ G.jalan=false; return; } // (bukan offsetParent: elemen layar penuh/fixed offsetParent-nya null)
    var dt=Math.min(.05,(now-lalu)/1000), w=(now-G.t0)/1000; lalu=now;
    if(G.terbang){ var f=G.terbang; f.t=Math.min(1,f.t+dt/1.4); var e=f.t<.5?2*f.t*f.t:1-Math.pow(-2*f.t+2,2)/2;
      G.cam.position.lerpVectors(f.p0,f.p1,e); G.ctl.target.lerpVectors(f.t0,f.t1,e); if(f.t>=1) G.terbang=null; }
    // mode IKUTI TRUK: kamera & titik pandang digeser sejauh truk bergerak (orbit/zoom tetap bisa)
    var TI=G.ikut&&G.truk[G.ikut];
    if(TI){ var dx0=TI.x-G.ikutLalu.x, dz0=TI.z-G.ikutLalu.z; if(dx0||dz0){ G.cam.position.x+=dx0; G.cam.position.z+=dz0; G.ctl.target.x+=dx0; G.ctl.target.z+=dz0;
        if(G.terbang){ G.terbang.p1.x+=dx0; G.terbang.p1.z+=dz0; G.terbang.t1.x+=dx0; G.terbang.t1.z+=dz0; } }
      G.ikutLalu.set(TI.x,0,TI.z); }
    G.ctl.update();
    var jk=G.cam.position.distanceTo(G.ctl.target);
    var MT=G.sc.userData.matahari; if(MT){ MT.sun.target.position.copy(G.ctl.target); MT.sun.position.copy(MT.arah).multiplyScalar(400).add(G.ctl.target);
      var uk=Math.max(70,Math.min(420,jk*1.1)); if(Math.abs(uk-MT.ukuran)/MT.ukuran>.12){ var sc2=MT.sun.shadow.camera; sc2.left=sc2.bottom=-uk; sc2.right=sc2.top=uk; sc2.far=1200; sc2.updateProjectionMatrix(); MT.ukuran=uk; } } var kk=(G.wc&&G.wc.kabutKali)||1; G.sc.fog.near=jk*1.6*kk; G.sc.fog.far=jk*5.5*kk;
    gmWaktuTick_(G,now,dt); // kabut ikut jarak kamera
    // ombak laut
    var ud=G.sc.userData; if(ud.airN){ ud.airN.offset.set(w*.006,w*.004); } if(ud.buih) ud.buih.material.opacity=.25+Math.sin(w*1.3)*.12;
    var diAtas=G.cam.position.y>135; (ud.awan||[]).forEach(function(a){ a.visible=!diAtas; a.position.x+=dt*1.6; if(a.position.x>520) a.position.x=-420; });
    (G.sc.userData.kapal||[]).forEach(function(k,j){ k.position.y=-.6+Math.sin(w*1.2+j)*.25; k.rotation.z=Math.sin(w*.9+j)*.025; });
    (G.sc.userData.ex||[]).forEach(function(x,j){ x.userData.atas.rotation.y=Math.sin(w*.5+j*2)*1.1; x.userData.lengan.rotation.z=.45+Math.sin(w*.9+j)*.2; x.userData.stick.rotation.z=-.9+Math.sin(w*.9+j+.6)*.35; });
    if(G.sc.userData.crane) G.sc.userData.crane.rotation.y=Math.sin(w*.25)*.5;
    // truk meluncur ke posisi baru + roda muter
    var W=G.wrap.clientWidth, H=G.wrap.clientHeight, jauh=G.cam.position.distanceTo(G.ctl.target)>170*GM_SK;
    Object.keys(G.truk).forEach(function(l){ var T=G.truk[l], k=1-Math.pow(.02,dt);
      var dx=T.tx-T.x, dz=T.tz-T.z; T.x+=dx*k; T.z+=dz*k; var dr=T.trot-T.rot; dr=Math.atan2(Math.sin(dr),Math.cos(dr)); T.rot+=dr*k;
      T.g.position.set(T.x,(T.gerak?Math.abs(Math.sin(w*9+T.x))*.05:0),T.z); T.g.rotation.y=T.rot;
      if(T.gerak) T.g.userData.roda.forEach(function(r){ r.rotation.z-=dt*6; });
      if(T.cincin.visible){ T.cincin.position.set(T.x,.25,T.z); var sk=1+((w*1.2)%1)*.6; T.cincin.scale.set(sk,sk,sk); T.cincin.material.opacity=.9-((w*1.2)%1)*.8; }
      v.set(T.x,6.2,T.z).project(G.cam); var vis=v.z<1&&v.x>-1.1&&v.x<1.1&&v.y>-1.1&&v.y<1.1;
      T.tag.style.left=((v.x+1)/2*W).toFixed(1)+'px'; T.tag.style.top=((1-v.y)/2*H).toFixed(1)+'px'; T.tag.classList.toggle('jauh',!vis||(jk>230&&G.pilih!==l)); T.g.scale.setScalar(1.25*Math.max(1,Math.min(1.55,jk/230))); });
    G.stLbl.forEach(function(s){ v.copy(s.v).project(G.cam); s.el.style.display=v.z<1?'':'none'; s.el.style.left=((v.x+1)/2*W).toFixed(1)+'px'; s.el.style.top=((1-v.y)/2*H).toFixed(1)+'px'; });
    // kartu info nempel di atas truk terpilih (di HP jadi lembar bawah lewat CSS)
    var TP=G.pilih&&G.truk[G.pilih], kt=G.kartu;
    G.wrap.classList.toggle('sempit',W<=700);
    if(TP&&kt.style.display!=='none'&&W>700){ v.set(TP.x,8,TP.z).project(G.cam);
      var kx=(v.x+1)/2*W+18, ky=(1-v.y)/2*H-kt.offsetHeight/2; kx=Math.max(8,Math.min(W-kt.offsetWidth-8,kx)); ky=Math.max(52,Math.min(H-kt.offsetHeight-8,ky));
      kt.style.left=kx.toFixed(0)+'px'; kt.style.top=ky.toFixed(0)+'px'; }
    // pop "+1 RIT" ikut posisi dunia
    G.pop=G.pop.filter(function(p){ if(now-p.t0>3000){ p.el.remove(); return false; } v.copy(p.v).project(G.cam);
      p.el.style.left=((v.x+1)/2*W).toFixed(1)+'px'; p.el.style.top=((1-v.y)/2*H).toFixed(1)+'px'; p.el.style.display=v.z<1?'':'none'; return true; });
    if(now-(G.bayangLalu||0)>600){ G.ren.shadowMap.needsUpdate=true; G.bayangLalu=now; }
    if(G.kubah) G.kubah.position.copy(G.cam.position);
    if(G.composer) G.composer.render(); else G.ren.render(G.sc,G.cam);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
/* ---------- MODE REALISTIS (15 Okt 2026 malam, Reza: "realistis banget, mirip Unreal Engine") ----------
   Langit = foto HDRI 360° asli + pantulan dari HDRI itu, tekstur FOTO PBR (diffuse/normal/roughness) dari Poly Haven (CC0,
   bebas dipakai, CORS terbuka), cat truk clearcoat, efek kamera: bloom, grading
   warna ACES + vignette. (SAO/ambient occlusion dicoba & DIBUANG: bikin langit hitam + berat.) Semua dimuat SETELAH dunia tampil (pakai grafik biasa dulu, lalu "naik kelas" sendiri).
   Mode ⚡ Hemat = tanpa semua itu (buat HP/tablet yang berat). Pilihan disimpan di localStorage 'gmKualitas'. */
var GM_URL_EX='https:'+'/'+'/cdn.jsdelivr.net/npm/three@0.147.0/examples/js/';
var GM_URL_PH='https:'+'/'+'/dl.polyhaven.org/file/ph-assets/';
var GM_REAL=false, GM_FOTO={};
function gmLayarSentuh_(){ try{ return (navigator.maxTouchPoints||0)>0&&window.matchMedia('(pointer:coarse)').matches; }catch(e){ return false; } }
function gmKualitas_(){ if(GM_PILIH_KUALITAS) return GM_PILIH_KUALITAS; var k=null; try{ k=localStorage.getItem('gmKualitas'); }catch(e){} return k==='hemat'?'hemat':'tinggi'; }
function gmMuatLibReal_(cb){
  if(THREE.EffectComposer&&THREE.UnrealBloomPass&&THREE.RGBELoader) return cb(true);
  var daftar=['shaders/CopyShader.js','postprocessing/EffectComposer.js','postprocessing/RenderPass.js','postprocessing/ShaderPass.js','postprocessing/MaskPass.js',
    'shaders/LuminosityHighPassShader.js','postprocessing/UnrealBloomPass.js','loaders/RGBELoader.js'], i=0;
  var lanjut=function(){ if(i>=daftar.length) return cb(!!(THREE.EffectComposer&&THREE.UnrealBloomPass&&THREE.RGBELoader));
    var s=document.createElement('script'); s.src=GM_URL_EX+daftar[i++]; s.onload=lanjut; s.onerror=function(){ cb(false); }; document.head.appendChild(s); };
  lanjut();
}
function gmDaftar_(sc,k,m){ var M=sc.userData.mat||(sc.userData.mat={}); (M[k]=M[k]||[]).push(m); return m; }
/** Grading akhir: tone mapping ACES (fitted) + saturasi + vignette + konversi ke sRGB. */
var GM_GRADE={uniforms:{tDiffuse:{value:null},eksposur:{value:1.0},sat:{value:1.08},vig:{value:.32}},
  vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader:['uniform sampler2D tDiffuse; uniform float eksposur; uniform float sat; uniform float vig; varying vec2 vUv;',
    'vec3 RRTODT(vec3 v){ vec3 a=v*(v+0.0245786)-0.000090537; vec3 b=v*(0.983729*v+0.4329510)+0.238081; return a/b; }',
    'vec3 aces(vec3 c){ const mat3 IN=mat3(0.59719,0.07600,0.02840,0.35458,0.90834,0.13383,0.04823,0.01566,0.83777);',
    ' const mat3 OUT=mat3(1.60475,-0.10208,-0.00327,-0.53108,1.10813,-0.07276,-0.07367,-0.00605,1.07602);',
    ' c=IN*(c/0.6); c=RRTODT(c); c=OUT*c; return clamp(c,0.0,1.0); }',
    'vec3 keSRGB(vec3 c){ return mix(pow(c,vec3(0.41666))*1.055-vec3(0.055),c*12.92,vec3(lessThanEqual(c,vec3(0.0031308)))); }',
    'void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb*eksposur; c=aces(c); float l=dot(c,vec3(0.2126,0.7152,0.0722)); c=mix(vec3(l),c,sat);',
    ' vec2 d=vUv-0.5; c*=1.0-vig*dot(d,d)*2.2; gl_FragColor=vec4(keSRGB(clamp(c,0.0,1.0)),1.0); }'].join('\n')};
/** Naikkan dunia yang sudah tampil ke mode realistis (dipanggil di akhir gmBangun_ kalau kualitas = tinggi). */
function gmJadiReal_(G){
  var info=document.createElement('div'); info.className='gmMuatAset'; info.textContent='✨ Menyiapkan grafik realistis…'; G.wrap.appendChild(info);
  gmMuatLibReal_(function(ok){
    if(!ok||!G.jalan&&!G.wrap.isConnected){ info.textContent='⚠️ Efek realistis gagal dimuat — pakai grafik biasa'; setTimeout(function(){ info.remove(); },5000); return; }
    var total=0, beres=0, tl=new THREE.TextureLoader(), maks=G.ren.capabilities.getMaxAnisotropy();
    var upd=function(){ info.textContent='✨ Memuat grafik realistis… '+beres+'/'+total; if(beres>=total){ info.textContent='✨ Grafik realistis aktif'; setTimeout(function(){ info.remove(); },1500); } };
    var tex=function(nama,jenis,ulang,srgb){ total++; var t=tl.load(GM_URL_PH+'Textures/jpg/1k/'+nama+'/'+nama+'_'+jenis+'_1k.jpg',function(){ beres++; upd(); },undefined,function(){ beres++; upd(); });
      t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(ulang[0],ulang[1]); t.anisotropy=maks; if(srgb) t.encoding=THREE.sRGBEncoding; return t; };
    var set=function(nama,ulang){ return {map:tex(nama,'diff',ulang,true),normalMap:tex(nama,'nor_gl',ulang),roughnessMap:tex(nama,'arm',ulang)}; };
    var pasang=function(m,s,o){ if(!m) return; o=o||{}; m.map=s.map; m.normalMap=s.normalMap; m.roughnessMap=s.roughnessMap; m.roughness=o.r||1; m.metalness=o.m||0;
      m.normalScale=new THREE.Vector2(o.ns||1,o.ns||1); if(o.warna) m.color.set(o.warna); m.needsUpdate=true; };
    var M=G.sc.userData.mat||{};
    // tanah: foto rumput-batu dari udara; vertex color dibuat lebih netral biar warna foto yang bicara
    pasang(M.tanah&&M.tanah[0],set('aerial_grass_rock',[120,100]),{ns:.9});
    var gT=G.sc.userData.geoTanah, asli=G.sc.userData.warnaAsli; if(gT&&asli){ var cA=gT.attributes.color; for(var i=0;i<cA.count;i++){ cA.setXYZ(i,Math.min(1,asli[i*3]*.75+.12),Math.min(1,asli[i*3+1]*.85+.22),Math.min(1,asli[i*3+2]*.7+.08)); } cA.needsUpdate=true; }
    var jl=set('gravel_road',[1.6,1]); (M.jalan||[]).forEach(function(m){ pasang(m,jl,{ns:1.3}); });
    var pt=set('red_laterite_soil_stones',[18,3]); (M.pit||[]).forEach(function(m){ pasang(m,pt,{ns:1.4}); });
    var bt=set('concrete_floor_02',[6,6]); (M.beton||[]).forEach(function(m){ pasang(m,bt); });
    var kr=set('rusty_metal_02',[4,3]); (M.karat||[]).forEach(function(m){ pasang(m,kr,{m:.6,ns:1.2}); });
    var bb=set('aerial_rocks_02',[3,3]); GM_FOTO.bb=bb; (M.bb||[]).forEach(function(m){ pasang(m,bb,{warna:'#2e2d2b',r:.9,ns:1.6}); });
    Object.keys(G.truk).forEach(function(l){ pasang(G.truk[l].g.userData.muat.material,bb,{warna:'#2e2d2b',r:.9,ns:1.6}); });
    // langit HDRI asli (sekaligus sumber pantulan)
    total++; new THREE.RGBELoader().load(GM_URL_PH+'HDRIs/hdr/2k/kloofendal_48d_partly_cloudy_puresky_2k.hdr',function(h){
      h.flipY=false; h.needsUpdate=true; // flipY di tekstur data float bikin unggahan gagal (hitam); orientasi dibalik di shader kubah
      h.mapping=THREE.EquirectangularReflectionMapping; var pm=new THREE.PMREMGenerator(G.ren); G.sc.environment=pm.fromEquirectangular(h).texture; pm.dispose();
      G.sc.fog.color.set('#c9d5dc'); G.sc.background=null; gmKubahLangit_(G,h); if(G.wc){ G.wc.lalu=0; G.wc.env=-1; } // terapkan jam & cuaca ke langit baru
      if(G.sc.userData.langit) G.sc.userData.langit.visible=false; (G.sc.userData.awan||[]).forEach(function(a){ a.visible=false; }); beres++; upd(); },undefined,function(){ beres++; upd(); });
    gmPohonReal_(G,set);
    upd();
    // efek kamera
    try{
      var W=G.wrap.clientWidth, H=G.wrap.clientHeight, pr=G.ren.getPixelRatio();
      var rt=new THREE.WebGLRenderTarget(W*pr,H*pr,{type:THREE.HalfFloatType,samples:4});
      var cp=new THREE.EffectComposer(G.ren,rt); cp.setPixelRatio(pr); cp.setSize(W,H);
      cp.addPass(new THREE.RenderPass(G.sc,G.cam));
      cp.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(W,H),.18,.45,.95));
      var grade=new THREE.ShaderPass(GM_GRADE); grade.uniforms.eksposur.value=1.0; cp.addPass(grade); G.grade=grade;
      G.composer=cp; G.ren.toneMapping=THREE.NoToneMapping;
    }catch(e){ G.composer=null; }
  });
}
/** Ganti Realistis ↔ Hemat: dunia dibangun ulang. */
function gmGantiKualitas_(rootId){
  var S=GV[rootId]; if(!S||!S.gm) return; var baru=gmKualitas_()==='hemat'?'tinggi':'hemat';
  try{ localStorage.setItem('gmKualitas',baru); }catch(e){} GM_PILIH_KUALITAS=baru;
  var G=S.gm; G.jalan=false; if(G.ro) G.ro.disconnect(); try{ if(G.composer) G.composer.dispose&&G.composer.dispose(); G.ren.dispose(); G.ren.forceContextLoss(); }catch(e){}
  S.gm=null; GM_GEO_TRUK=null; document.getElementById(rootId+'_game').innerHTML=''; gmTampil(rootId);
}
var GM_PILIH_KUALITAS=null;
/** Kubah langit dari foto HDRI: atas = foto langit asli, bawah cakrawala = menyatu ke warna kabut (HDRI "puresky" kosong di bawah). */
function gmKubahLangit_(G,h){
  var mat=new THREE.ShaderMaterial({uniforms:{peta:{value:h},kabut:{value:G.sc.fog.color.clone()},redup:{value:1},abu:{value:0},senja:{value:0}},side:THREE.BackSide,depthWrite:false,fog:false,
    vertexShader:'varying vec3 vArah; void main(){ vArah=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader:['uniform sampler2D peta; uniform vec3 kabut; uniform float redup; uniform float abu; uniform float senja; varying vec3 vArah;',
      'void main(){ vec3 d=normalize(vArah); vec2 uv=vec2(atan(d.z,d.x)*0.15915494+0.5,0.5-asin(clamp(d.y,-1.0,1.0))*0.31830989);',
      ' vec3 c=texture2D(peta,uv).rgb; float l=dot(c,vec3(0.3,0.59,0.11)); c=mix(c,vec3(l)*0.75,abu); c=mix(c,c*vec3(1.6,0.85,0.55),senja*(1.0-smoothstep(0.0,0.5,d.y))); c*=redup; float t=smoothstep(-0.005,0.10,d.y); gl_FragColor=vec4(mix(kabut,c,t),1.0); }'].join('\n')});
  var k=new THREE.Mesh(new THREE.SphereGeometry(2400,48,24),mat); k.renderOrder=-10; k.frustumCulled=false; G.sc.add(k); G.kubah=k;
}
/** Pelepah sawit (tekstur canvas: tulang daun + anak daun, transparan di sela-selanya). */
function gmTexPelepah_(){
  if(GM_TEX.pelepah) return GM_TEX.pelepah; var rnd=gmAcak_(41);
  GM_TEX.pelepah=gmKanvas_(128,512,function(x,w,h){ x.clearRect(0,0,w,h); x.strokeStyle='#5d6b2a'; x.lineWidth=4; x.beginPath(); x.moveTo(w/2,h); x.lineTo(w/2,0); x.stroke();
    for(var y=h-20;y>8;y-=9){ var p=y/h, pj=(w/2-6)*(0.35+0.65*Math.sin(Math.PI*(1-p)*.95)); [-1,1].forEach(function(s){ var g=x.createLinearGradient(w/2,y,w/2+s*pj,y-20);
      g.addColorStop(0,'#3f5b1f'); g.addColorStop(1,['#6f9a35','#5f8a2c','#7aa63d'][Math.floor(rnd()*3)]); x.strokeStyle=g; x.lineWidth=5; x.beginPath(); x.moveTo(w/2,y); x.quadraticCurveTo(w/2+s*pj*.5,y-6,w/2+s*pj,y-18-rnd()*6); x.stroke(); }); } });
  return GM_TEX.pelepah;
}
function gmGeoSawit_(){
  var bag=[], seg=8;
  for(var f=0;f<14;f++){ var g=new THREE.PlaneGeometry(1.7,5.6,1,seg), p=g.attributes.position, sudut=f/14*Math.PI*2, naik=f%2?.55:.25;
    for(var i=0;i<p.count;i++){ var y=p.getY(i)+2.8, t=y/5.6; p.setXYZ(i,p.getX(i),0,0); p.setZ(i,y); p.setY(i,Math.sin(t*Math.PI*.9)*1.6*naik*2-t*t*2.2); } // melengkung ke bawah
    g.computeVertexNormals(); bag.push({g:g,p:[0,0,0],r:[0,sudut,0],c:'#ffffff'}); }
  return gmGabung_(bag);
}
/** Pohon realistis (mode ✨): kanopi berdaun foto + batang kulit kayu foto, dan kebun sawit berbaris. Pohon kerucut lama disembunyikan. */
function gmPohonReal_(G,set){
  var V=G.sc.userData.vegetasi; if(!V) return;
  G.sc.children.filter(function(o){ return o.isInstancedMesh&&(o.material===V.daun||o.material===V.batang); }).forEach(function(o){ o.visible=false; });
  var daun=set('leafy_grass',[2,2]), kulit=set('bark_brown_02',[1,3]), kulitSawit=set('palm_tree_bark',[1,4]), r=gmAcak_(73), dm=new THREE.Object3D(), cl=new THREE.Color();
  var matDaun=new THREE.MeshStandardMaterial({vertexColors:true,map:daun.map,normalMap:daun.normalMap,roughness:.9,normalScale:new THREE.Vector2(1.5,1.5)});
  var matKulit=new THREE.MeshStandardMaterial({map:kulit.map,normalMap:kulit.normalMap,roughness:.95});
  // kanopi: gabungan 6 gumpalan bergelombang (1 geometri dipakai semua pohon)
  var gump=[]; [[0,0,0,1.6],[1.3,.3,.4,1.15],[-1.2,.2,-.3,1.2],[.2,.9,-1.1,1.1],[-.3,1.1,1.1,1.05],[.1,1.6,.1,1]].forEach(function(a,i){
    var g=new THREE.IcosahedronGeometry(a[3],1), p=g.attributes.position; for(var k=0;k<p.count;k++){ var x=p.getX(k),y=p.getY(k),z=p.getZ(k), n=1+.18*Math.sin(x*4+i)*Math.cos(z*3.5+y*2); p.setXYZ(k,x*n,y*n*.82,z*n); } g.computeVertexNormals();
    gump.push({g:g,p:[a[0]*1.3,a[1]*1.2,a[2]*1.3],c:['#5f8f3a','#4f7d30','#6a9a42','#557f36','#62903b','#6fa046'][i]}); });
  var geoKanopi=gmGabung_(gump);
  var pohon=V.pohon, mK=new THREE.InstancedMesh(geoKanopi,matDaun,pohon.length), mB=new THREE.InstancedMesh(new THREE.CylinderGeometry(.32,.55,6,8),matKulit,pohon.length);
  mK.castShadow=mK.receiveShadow=true; mB.castShadow=true;
  pohon.forEach(function(p,i){ var s=(p[0]>4*GM_SK&&p[0]<96*GM_SK&&p[2]>40*GM_SK&&p[2]<154*GM_SK)?0.0001:.9+r()*.9; // area kebun sawit dikosongkan dm.position.set(p[0],p[1]+2.6*s,p[2]); dm.scale.set(s,s,s); dm.rotation.set(0,p[4],0); dm.updateMatrix(); mB.setMatrixAt(i,dm.matrix);
    dm.position.set(p[0],p[1]+6.2*s,p[2]); dm.scale.set(s*(1.05+r()*.3),s*(.9+r()*.35),s*(1.05+r()*.3)); dm.updateMatrix(); mK.setMatrixAt(i,dm.matrix);
    cl.setHSL(.24+r()*.07,.35+r()*.2,.55+r()*.2).convertSRGBToLinear(); mK.setColorAt(i,cl); });
  G.sc.add(mK); G.sc.add(mB);
  // semak: gumpalan kecil berdaun foto
  var sm=V.semak, mS=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,2),new THREE.MeshStandardMaterial({map:daun.map,normalMap:daun.normalMap,roughness:.9,color:'#7aa04d'}),sm.length); mS.castShadow=mS.receiveShadow=true;
  sm.forEach(function(p,i){ dm.position.set(p[0],p[1]+.5,p[2]); dm.scale.set(p[3]*1.5,p[3]*.85,p[3]*1.3); dm.rotation.set(0,p[4],0); dm.updateMatrix(); mS.setMatrixAt(i,dm.matrix); });
  G.sc.add(mS);
  // kebun sawit berbaris (di tanah lapang antara POOL dan pantai)
  var tt=V.tinggiTanah, bebas=V.bebas, titik=[];
  for(var x=8*GM_SK;x<=92*GM_SK;x+=8.5) for(var z=44*GM_SK;z<=150*GM_SK;z+=8.5){ var zz=z+((x/8.5)%2)*4.25; if(bebas&&!bebas(x,zz)) continue; titik.push([x+(r()-.5),tt?tt(x,zz):0,zz+(r()-.5)]); }
  var matPel=new THREE.MeshStandardMaterial({map:gmTexPelepah_(),alphaTest:.18,side:THREE.DoubleSide,roughness:.8,color:'#c8dca8'}); // ambang rendah: dari jauh pelepah gak hilang
  var mP=new THREE.InstancedMesh(gmGeoSawit_(),matPel,titik.length), mT=new THREE.InstancedMesh(new THREE.CylinderGeometry(.45,.6,1,8),new THREE.MeshStandardMaterial({map:kulitSawit.map,normalMap:kulitSawit.normalMap,roughness:.95,color:'#7d6a52'}),titik.length);
  mP.castShadow=mT.castShadow=true; mP.receiveShadow=true;
  titik.forEach(function(p,i){ var th=5+r()*4; dm.position.set(p[0],p[1]+th/2,p[2]); dm.scale.set(1,th,1); dm.rotation.set(0,0,0); dm.updateMatrix(); mT.setMatrixAt(i,dm.matrix);
    dm.position.set(p[0],p[1]+th,p[2]); var s=.9+r()*.3; dm.scale.set(s,s,s); dm.rotation.set(0,r()*6.28,0); dm.updateMatrix(); mP.setMatrixAt(i,dm.matrix); });
  G.sc.add(mP); G.sc.add(mT);
}
/* ---------- C: TRUK DUMP 3D DI PETA SATELIT (tab 🏔️ 3D Rute / MapLibre) — 15 Okt 2026 ----------
   Model truk yang sama dgn Skema 3D digambar lewat custom layer MapLibre (berbagi konteks WebGL), di posisi GPS asli,
   menempel di relief (queryTerrainElevation), arah hadap dari pergerakan GPS (atau ke tujuan rute kalau belum bergerak).
   Ukuran diperbesar otomatis saat zoom-out (k) biar tetap kelihatan; unit DI area disusun rapi di sekitar titik area. */
function gmArah_(a,b){ var r=Math.PI/180, y=Math.sin((b.lng-a.lng)*r)*Math.cos(b.lat*r), x=Math.cos(a.lat*r)*Math.sin(b.lat*r)-Math.sin(a.lat*r)*Math.cos(b.lat*r)*Math.cos((b.lng-a.lng)*r); return (Math.atan2(y,x)/r+360)%360; }
function gmKeBody_(G){ var w=G.wrap; if(G.tempatAsal||w.parentNode===document.body) return; G.tempatAsal=document.createComment('tempat-skema3d'); w.parentNode.insertBefore(G.tempatAsal,w); document.body.appendChild(w); }
function gmBalikTempat_(G){ var c=G.tempatAsal; if(!c) return; if(c.parentNode) c.parentNode.insertBefore(G.wrap,c); if(c.parentNode) c.parentNode.removeChild(c); G.tempatAsal=null; setTimeout(function(){ gmJalan_(G); },50); }
function gmPenuhAktif_(w){ return document.fullscreenElement===w||document.webkitFullscreenElement===w||w.classList.contains('penuh'); }
function gmTandaPenuh_(w){ Object.keys(GV).forEach(function(k){ var S=GV[k]; if(S&&S.gm&&S.gm.wrap===w) setTimeout(function(){ gmJalan_(S.gm); },50); }); var b=w.querySelector('[data-gm="penuh"]'); if(b) b.textContent=gmPenuhAktif_(w)?'Keluar':'Layar penuh'; }
/** Jembatan APK (PausDarat Dashboard v1.1 / Menu v1.3+): sembunyikan judul aplikasi + bar Android. */
function gmJembatan_(){ try{ var a=window.AndroidDownloader; return a&&typeof a.layarPenuh==='function'?a:null; }catch(e){ return null; } }
function gmLayarPenuh_(G){
  var w=G.wrap, j=gmJembatan_();
  if(gmPenuhAktif_(w)){ w.classList.remove('penuh'); document.body.classList.remove('gmPenuhBody'); gmBalikTempat_(G); if(j) try{ j.layarPenuh(false); }catch(e){} try{ if(document.fullscreenElement) document.exitFullscreen(); else if(document.webkitFullscreenElement) document.webkitExitFullscreen(); }catch(e){} setTimeout(function(){ gmTandaPenuh_(w); },200); return; }
  var cadangan=function(){ if(gmPenuhAktif_(w)) return; gmKeBody_(G); w.classList.add('penuh'); document.body.classList.add('gmPenuhBody'); gmTandaPenuh_(w); };
  var webview=(navigator.userAgent||'').indexOf('; wv)')>=0; // WebView Android: Fullscreen API bawaan bikin layar macet -> jangan dipakai
  if(j||webview){ cadangan(); if(j) try{ j.layarPenuh(true); }catch(e){} return; } // di APK: kotak game menutup halaman (+ APK baru sembunyikan bar)
  try{ var p=w.requestFullscreen?w.requestFullscreen():(w.webkitRequestFullscreen?w.webkitRequestFullscreen():null);
    // janji requestFullscreen bisa ditolak / gak pernah selesai -> cadangan; browser lama tanpa janji -> cek 400 md
    if(p&&p.then){ p.then(function(){ gmTandaPenuh_(w); },cadangan); setTimeout(function(){ if(!gmPenuhAktif_(w)) cadangan(); },700); }
    else setTimeout(function(){ if(!gmPenuhAktif_(w)) cadangan(); },400);
  }catch(e){ cadangan(); }
}
['fullscreenchange','webkitfullscreenchange'].forEach(function(ev){ document.addEventListener(ev,function(){ Object.keys(GV).forEach(function(k){ var S=GV[k]; if(S&&S.gm) gmTandaPenuh_(S.gm.wrap); }); }); });
document.addEventListener('keydown',function(e){ if(e.key!=='Escape') return; Object.keys(GV).forEach(function(k){ var S=GV[k]; if(S&&S.gm&&S.gm.wrap.classList.contains('penuh')) gmLayarPenuh_(S.gm); }); });
/* ---------- JAM & CUACA BENERAN (15 Okt 2026 malam, Reza: "jamnya ikutin jam beneran dan cuaca beneran") ----------
   Matahari: posisi dihitung dari jam asli + koordinat area 107 (rumus posisi matahari sederhana) → pagi/siang/sore/malam.
   Cuaca: Open-Meteo (gratis, tanpa API key, CORS terbuka) tiap 10 menit → awan, hujan (butiran turun + jalan basah), petir.
   Malam: bintang, lampu tambang & lampu truk menyala. Untuk uji: window.gmUjiJam (Date) & window.gmUjiCuaca ({kode,awan,hujan,suhu}). */
var GM_URL_CUACA='https:'+'/'+'/api.open-meteo.com/v1/forecast?current=temperature_2m,weather_code,cloud_cover,precipitation,wind_speed_10m,is_day&timezone=Asia%2FJakarta';
var GM_WMO={0:['☀️','Cerah'],1:['🌤️','Cerah berawan'],2:['⛅','Berawan sebagian'],3:['☁️','Mendung'],45:['🌫️','Berkabut'],48:['🌫️','Berkabut'],51:['🌦️','Gerimis'],53:['🌦️','Gerimis'],55:['🌧️','Gerimis lebat'],
  61:['🌧️','Hujan ringan'],63:['🌧️','Hujan'],65:['🌧️','Hujan lebat'],80:['🌦️','Hujan lokal'],81:['🌧️','Hujan lokal'],82:['⛈️','Hujan sangat lebat'],95:['⛈️','Badai petir'],96:['⛈️','Badai petir'],99:['⛈️','Badai petir']};
function gmPosisiMatahari_(d,lat,lng){
  var rad=Math.PI/180, n=d.getTime()/86400000+2440587.5-2451545.0, L=(280.46+0.9856474*n)%360, g=((357.528+0.9856003*n)%360)*rad;
  var lam=(L+1.915*Math.sin(g)+0.02*Math.sin(2*g))*rad, eps=(23.439-4e-7*n)*rad, ra=Math.atan2(Math.cos(eps)*Math.sin(lam),Math.cos(lam)), dec=Math.asin(Math.sin(eps)*Math.sin(lam));
  var gmst=((18.697374558+24.06570982441908*n)%24+24)%24, H=(gmst*15+lng)*rad-ra, phi=lat*rad;
  var el=Math.asin(Math.sin(phi)*Math.sin(dec)+Math.cos(phi)*Math.cos(dec)*Math.cos(H)), az=Math.atan2(-Math.sin(H),Math.tan(dec)*Math.cos(phi)-Math.sin(phi)*Math.cos(H));
  return {el:el,az:(az+2*Math.PI)%(2*Math.PI)};
}
function gmKoordinat_(G){ var f=(G.S.fences||[]).filter(function(x){ return x.key==='107'&&x.lat&&x.lng; })[0]; return f?{lat:f.lat,lng:f.lng}:{lat:-3.67,lng:103.68}; }
function gmMulaiCuaca_(G){
  var sc=G.sc, N=5000, pos=new Float32Array(N*6), r=gmAcak_(97);
  for(var i=0;i<N;i++){ var x=(r()-.5)*360, y=r()*140, z=(r()-.5)*360; pos.set([x,y,z,x+.3,y-2.6,z],i*6); }
  var gH=new THREE.BufferGeometry(); gH.setAttribute('position',new THREE.BufferAttribute(pos,3));
  var hujan=new THREE.LineSegments(gH,new THREE.LineBasicMaterial({color:'#b9c6d3',transparent:true,opacity:.0,depthWrite:false,fog:true})); hujan.frustumCulled=false; hujan.visible=false; sc.add(hujan);
  var M=2200, sp=new Float32Array(M*3); for(var j=0;j<M;j++){ var a=r()*6.283, b=Math.acos(r()*.95), R=2200; sp.set([Math.sin(b)*Math.cos(a)*R,Math.cos(b)*R,Math.sin(b)*Math.sin(a)*R],j*3); }
  var gB=new THREE.BufferGeometry(); gB.setAttribute('position',new THREE.BufferAttribute(sp,3));
  var bintang=new THREE.Points(gB,new THREE.PointsMaterial({color:'#ffffff',size:1.6,sizeAttenuation:false,transparent:true,opacity:0,depthWrite:false,fog:false})); bintang.frustumCulled=false; bintang.renderOrder=-9; sc.add(bintang);
  G.wc={hujan:hujan,bintang:bintang,cuaca:null,lalu:0,kilat:0,ambilLalu:0};
  gmAmbilCuaca_(G);
}
function gmAmbilCuaca_(G){
  if(window.gmUjiCuaca){ G.wc.cuaca=window.gmUjiCuaca; G.wc.lalu=0; return; }
  var k=gmKoordinat_(G); G.wc.ambilLalu=Date.now();
  fetch(GM_URL_CUACA+'&latitude='+k.lat.toFixed(3)+'&longitude='+k.lng.toFixed(3)).then(function(r){ return r.json(); }).then(function(j){ var c=j&&j.current; if(!c) return;
    G.wc.cuaca={kode:c.weather_code,awan:c.cloud_cover,hujan:c.precipitation,suhu:c.temperature_2m,angin:c.wind_speed_10m}; G.wc.lalu=0; }).catch(function(){ G.wc.cuaca=G.wc.cuaca||{gagal:true}; G.wc.lalu=0; });
}
/** Dipanggil tiap frame: animasi hujan/kilat; terapkan jam & cuaca tiap 20 detik (atau saat data cuaca baru). */
function gmWaktuTick_(G,now,dt){
  var W=G.wc; if(!W) return;
  if(Date.now()-W.ambilLalu>600000) gmAmbilCuaca_(G);
  if(window.gmUjiCuaca&&W.cuaca!==window.gmUjiCuaca){ W.cuaca=window.gmUjiCuaca; W.lalu=0; }
  if(now-W.lalu>20000||W.lalu===0){ W.lalu=now; gmTerapkanWaktu_(G); }
  if(W.hujan.visible){ W.hujan.position.set(G.ctl.target.x,0,G.ctl.target.z); var p=W.hujan.geometry.attributes.position, a=p.array, v=dt*(70+40*W.deras);
    for(var i=0;i<a.length;i+=6){ a[i+1]-=v; a[i+4]-=v; if(a[i+4]<0){ a[i+1]+=140; a[i+4]+=140; } } p.needsUpdate=true; }
  if(W.petir){ if(W.kilat<=0&&Math.random()<dt*.12) W.kilat=.35; }
  if(W.kilat>0){ W.kilat-=dt; var k=W.kilat>0&&(W.kilat>.25||(W.kilat>.08&&W.kilat<.15))?1:0; G.sc.userData.hemi.intensity=W.hemiDasar+(k?3:0); if(G.kubah) G.kubah.material.uniforms.redup.value=W.redup+(k?.6:0); }
}
function gmTerapkanWaktu_(G){
  var W=G.wc, sc=G.sc, U=sc.userData, k=gmKoordinat_(G), jam=window.gmUjiJam||new Date(), m=gmPosisiMatahari_(jam,k.lat,k.lng);
  var c=W.cuaca||{}, kode=c.kode==null?1:c.kode, awan=Math.min(1,(c.awan==null?20:c.awan)/100), hujanMm=c.hujan||0;
  var hujanKode=[51,53,55,61,63,65,80,81,82,95,96,99].indexOf(kode)>=0, deras=Math.min(1,hujanMm/4+(kode>=63?.4:0)+(kode>=95?.3:0));
  W.deras=hujanKode?Math.max(.15,deras):0; W.petir=kode>=95;
  var siang=THREE.MathUtils.smoothstep(m.el,-0.10,0.12), senja=Math.max(0,1-Math.abs(m.el-0.06)/0.16)*(m.el>-0.1?1:0);
  var redupCuaca=1-awan*.45-(hujanKode?.25:0);
  // arah cahaya: matahari (siang) / bulan (malam, dari barat laut tinggi, kebiruan)
  var arah=new THREE.Vector3(Math.sin(m.az)*Math.cos(m.el),Math.sin(m.el),-Math.cos(m.az)*Math.cos(m.el));
  if(siang<.05) arah.set(-.4,.8,-.45).normalize();
  if(U.matahari){ U.matahari.arah.copy(arah.y<.08?new THREE.Vector3(arah.x,.08,arah.z).normalize():arah); var sun=U.matahari.sun;
    sun.color.set(siang<.05?'#9fb3ff':'#fff0d6').lerp(new THREE.Color('#ff9a52'),senja*.85);
    sun.intensity=siang<.05?1.1*Math.max(.5,1-awan*.5):2.6*siang*Math.max(.25,redupCuaca); sun.castShadow=awan<.9; } // malam = cahaya bulan yg tetap kebaca (gaya game)
  W.hemiDasar=(.42-.07*siang)*(hujanKode?.8:1); if(U.hemi){ U.hemi.intensity=W.hemiDasar; U.hemi.color.set(siang<.05?'#5a6c9a':'#dcecff'); }
  // kabut & langit
  var kabut=new THREE.Color('#c9d5dc').lerp(new THREE.Color('#7e8a94'),Math.max(awan*.5,hujanKode?.75:0)).lerp(new THREE.Color('#e9a070'),senja*.35).lerp(new THREE.Color('#1c2a3e'),1-siang);
  sc.fog.color.copy(kabut); W.kabutKali=hujanKode?.45:(kode===45||kode===48?.35:1);
  W.redup=Math.max(.13,siang*redupCuaca+senja*.1);
  if(G.kubah){ var u=G.kubah.material.uniforms; u.kabut.value.copy(kabut); u.redup.value=W.redup; u.abu.value=Math.min(1,awan*.6+(hujanKode?.4:0)); u.senja.value=senja; }
  if(U.langit&&U.langit.visible){ var su=U.langit.material.uniforms; su.sunPosition.value.copy(arah.y<-.2?new THREE.Vector3(arah.x,-.2,arah.z):arah); su.turbidity.value=4.5+awan*8; su.rayleigh.value=1.3+(1-siang)*1.5; }
  (U.awan||[]).forEach(function(a){ a.material.opacity=.3+awan*.6; a.material.color.set('#ffffff').lerp(new THREE.Color('#66707a'),hujanKode?.7:awan*.3).multiplyScalar(Math.max(.15,siang)); });
  W.bintang.material.opacity=Math.max(0,1-siang*1.6)*(1-awan*.85);
  // pantulan lingkungan diredupkan saat malam/mendung (HDRI siang terlalu terang buat malam)
  var env=Math.max(.3,siang*(1-awan*.35)); if(Math.abs((W.env||0)-env)>.03){ W.env=env; sc.traverse(function(o){ var ms=o.material?(Array.isArray(o.material)?o.material:[o.material]):[]; ms.forEach(function(mm){ if('envMapIntensity' in mm) mm.envMapIntensity=env; }); }); }
  // lampu tambang & truk
  var lampu=Math.max(0,1-siang*1.4);
  ((U.mat||{}).lampu||[]).forEach(function(mm){ mm.emissiveIntensity=.6+lampu*4; });
  Object.keys(G.truk).forEach(function(l){ var L=G.truk[l].g.userData.lampuMat; if(L) L.emissiveIntensity=.35+lampu*3.5; });
  // hujan & jalan basah
  W.hujan.visible=hujanKode; W.hujan.material.opacity=.25+W.deras*.4;
  ((U.mat||{}).jalan||[]).forEach(function(mm){ if(mm.userData.r0==null) mm.userData.r0=mm.roughness; mm.roughness=hujanKode?.42:mm.userData.r0; }); // jalan basah mengilap
  if(G.grade) G.grade.uniforms.eksposur.value=1.0+(1-siang)*.35; else G.ren.toneMappingExposure=.9*(1.7-.7*siang); /* malam tetap terang di HP */
  // info di layar
  var el=G.wrap.querySelector('.gmCuaca'); if(el){ var w=GM_WMO[kode]||['🌡️','Cuaca'], j=new Intl.DateTimeFormat('id-ID',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'}).format(jam);
    el.textContent=j+' WIB'+(c.kode==null?'':', '+w[1].toLowerCase()+(c.suhu!=null?', '+Math.round(c.suhu)+'°C':'')); }
}
/* ---------- INTERAKTIF (15 Okt 2026, diminta Reza "biar lebih menarik") ---------- */
var GM_DIAM_MNT=1e9; // unit di jalan yang posisinya gak geser selama ini (menit) → tanda ❗ + cincin merah
function gmDiamBaca_(){ try{ return JSON.parse(localStorage.getItem('gmDiam')||'{}')||{}; }catch(e){ return gmDiamBaca_.mem||(gmDiamBaca_.mem={}); } }
function gmDiamSimpan_(d){ try{ localStorage.setItem('gmDiam',JSON.stringify(d)); }catch(e){ gmDiamBaca_.mem=d; } }
function gmTerbangRaw_(G,p,t){ G.terbang={t:0,p0:G.cam.position.clone(),t0:G.ctl.target.clone(),p1:p.clone(),t1:t.clone()}; }
function gmBaris_(k,v){ return v===''||v==null?'':'<div class="gmBaris"><span>'+k+'</span><span>'+v+'</span></div>'; }
/** Rit hari ini dari trip GPS — aturan sama dgn tab RITASE GPS: bermuatan, dari BSR/MIP/107, beda tempat. */
function gmRitData_(S){ return S.rit||{total:0,unit:{},rute:{},list:[]}; }
function gmRit_(S,G){
  var R=gmRitData_(S), sk=G.wrap.querySelector('.gmSkor'); G.rit=R;
  sk.querySelector('.n').textContent=R.total+' rit';
  sk.querySelector('small').textContent='hari ini'+(Object.keys(R.rute).length?' · '+Object.keys(R.rute).map(function(r){ return r+' '+R.rute[r]; }).join(' · '):'');
  if(G.ritLalu){ var naik=false;
    Object.keys(R.unit).forEach(function(l){ var tambah=R.unit[l]-(G.ritLalu[l]||0); if(tambah<=0) return; naik=true;
      var akhir=R.list.filter(function(t){ return t.lambung===l; }).pop()||{}, T=G.truk[l], P=GM_POS[akhir.ke];
      var pos=T?new THREE.Vector3(T.tx,10,T.tz):(P?new THREE.Vector3(P.x,12,P.z):null); if(!pos) return;
      var el=document.createElement('div'); el.className='gmPop'; el.innerHTML='+'+tambah+' rit<small>'+gvEsc(gvPendek(l))+' · '+gvEsc(akhir.dari||'')+' → '+gvEsc(akhir.ke||'')+'</small>';
      G.lbl.appendChild(el); G.pop.push({el:el,v:pos,t0:performance.now()}); });
    if(naik){ var n=sk.querySelector('.n'); n.classList.add('naik'); setTimeout(function(){ n.classList.remove('naik'); },400); } }
  G.ritLalu=R.unit;
}
function gmIsiPapan_(G){
  var R=G.rit||{unit:{},total:0}, urut=Object.keys(R.unit).sort(function(a,b){ return R.unit[b]-R.unit[a]||a.localeCompare(b,undefined,{numeric:true}); }), maks=urut.length?R.unit[urut[0]]:1;
  G.wrap.querySelector('.gmPapan').innerHTML='<h4>Peringkat rit hari ini <button class="gmX" data-gmk="tutupPapan">✕</button></h4>'+
    (urut.length?urut.slice(0,15).map(function(l,i){ return '<div class="gmRank" data-gmu="'+gvEsc(l)+'"><span class="no">'+(i+1)+'</span><span class="lb">'+gvEsc(l)+'<div class="bar" style="width:'+Math.round(R.unit[l]/maks*100)+'%"></div></span><span class="rt">'+R.unit[l]+'</span></div>'; }).join('')
      +(urut.length>15?'<div style="color:#94a3b8;margin-top:4px">+'+(urut.length-15)+' unit lain</div>':''):'<div style="color:#94a3b8">Belum ada rit tercatat hari ini.</div>')+
    '<div style="color:#94a3b8;margin-top:6px;font-size:11px">Ketuk unit = lihat truknya. Sumber: trip GPS hari ini.</div>';
}
function gmPilih_(G,l,terbang){
  var lama=G.pilih&&G.truk[G.pilih]; if(lama) lama.tag.classList.remove('pilih');
  G.pilih=l&&G.truk[l]?l:null;
  if(!G.pilih){ gmIkutStop_(G); G.kartu.style.display='none'; return; }
  if(G.ikut&&G.ikut!==G.pilih) gmIkutStop_(G);
  var T=G.truk[G.pilih]; T.tag.classList.add('pilih'); G.kartu.style.display=''; gmIsiKartu_(G);
  gmTutupPanel_(G); G.wrap.querySelector('.gmPapan').style.display='none'; var bp=G.wrap.querySelector('[data-gm="papan"]'); if(bp) bp.classList.remove('on'); // kartu, panel area & peringkat gantian
  if(terbang){ var t=new THREE.Vector3(T.tx,0,T.tz); gmTerbangRaw_(G,new THREE.Vector3(T.tx+(G.cam.aspect<1?-34:0),34,T.tz+(G.cam.aspect<1?0:34)),t); }
}
function gmIsiKartu_(G){
  var T=G.truk[G.pilih]; if(!T) return; var u=T.u||{}, jalan=u.kat==='JALAN', c=GV_JALAN[u.muatan]||{}, R=G.rit||{unit:{},list:[]};
  var pill=jalan?'<span class="gmPill" style="background:'+(c.warna||'#94a3b8')+';color:#0b1417">'+gvEsc(c.lbl||'Di jalan')+'</span>'
    :'<span class="gmPill" style="background:rgba('+((GV_SP[u.sp]||{}).rgb||'148,163,184')+',.9);color:#fff">DI '+gvEsc(u.sp||'?')+'</span>';
  var rute={}; R.list.forEach(function(t){ if(t.lambung===u.lambung) rute[t.rute||(t.dari+'-'+t.ke)]=(rute[t.rute||(t.dari+'-'+t.ke)]||0)+1; });
  var pk=u.pk;
  G.kartu.innerHTML='<h4><span>'+gvEsc(u.lambung)+' '+pill+'</span><button class="gmX" data-gmk="tutup">✕</button></h4>'+
    gmBaris_('Posisi',jalan?'di jalan, dari '+gvEsc(u.asal||'?'):'di area '+gvEsc(u.sp||'?')+(u.akt?' ('+gvEsc(u.akt.toLowerCase())+')':''))+
    gmBaris_('KM hari ini','<b>'+gvKmH(u)+' km</b> <small style="color:#94a3b8">(06.00–sekarang)</small>')+
    (jalan?gmBaris_('Keluar',gvEsc(u.asal||'?')+' · jam '+gvEsc(u.jam||'-')):'')+
    gmBaris_('Rit hari ini','<b style="color:#fde047">'+(R.unit[u.lambung]||0)+'</b>'+(Object.keys(rute).length?' · '+Object.keys(rute).map(function(r){ return gvEsc(r)+' '+rute[r]; }).join(', '):''))+
    gmBaris_('Pos Kontrol',pk?gvEsc(pk.lbl):'')+
    gmBaris_('Update GPS',gvEsc(u.update||'-'))+
    (u.offline?'<div class="gmWarn">GPS mati, ini posisi terakhir</div>':'')+
    (u.diamMnt>=GM_DIAM_MNT?'<div class="gmWarn">❗ Diam di jalan ±'+u.diamMnt+' menit (posisi GPS gak geser)</div>':'')+
    '<div class="gmAksi">'+(G.ikut===u.lambung?'<button data-gmk="stop">Berhenti ikuti</button>':'<button class="utama" data-gmk="ikut">Ikuti truk</button>')+'<button data-gmk="detail">Rincian unit</button></div>';
}
function gmIkut_(G,l){
  var T=l&&G.truk[l]; if(!T) return; G.ikut=l; G.ctl.autoRotate=false; G.putar=false; var bp=G.wrap.querySelector('[data-gm="putar"]'); if(bp) bp.classList.remove('on');
  var fx=Math.cos(T.rot), fz=-Math.sin(T.rot), t=new THREE.Vector3(T.x+fx*4,0,T.z+fz*4);
  gmTerbangRaw_(G,new THREE.Vector3(T.x-fx*30,17,T.z-fz*30),t); G.ikutLalu.set(T.x,0,T.z);
  var b=G.wrap.querySelector('.gmIkut'); b.style.display=''; b.innerHTML='Mengikuti <b>'+gvEsc(l)+'</b><button data-gmk="stop">Berhenti</button>';
  gmIsiKartu_(G);
}
function gmIkutStop_(G){ if(!G.ikut) return; G.ikut=null; G.wrap.querySelector('.gmIkut').style.display='none'; if(G.pilih) gmIsiKartu_(G); }
/** Buka panel/peringkat: kartu truk disembunyikan (kalau lagi ikuti truk, ikutinya tetap jalan). */
function gmSembunyiKartu_(G){ if(!G.pilih) return; if(G.ikut) G.kartu.style.display='none'; else gmPilih_(G,null); }
function gmTutupPanel_(G){ G.panelSt=null; G.wrap.querySelector('.gmPanel').style.display='none'; }
function gmPanelSt_(G,k){
  var S=G.S, c=GV_SP[k]||{nama:k,ic:'📍',rgb:'148,163,184'}, el=G.wrap.querySelector('.gmPanel'), R=G.rit||{list:[]};
  G.panelSt=k; G.wrap.querySelector('.gmPapan').style.display='none'; var bp=G.wrap.querySelector('[data-gm="papan"]'); if(bp) bp.classList.remove('on');
  var di=(S.units||[]).filter(function(u){ return u.kat==='DI'&&u.sp===k; }), grp={};
  di.forEach(function(u){ var g=k==='POOL'?(u.pk?u.pk.lbl:'Parkir'):(u.akt||'Di area'); (grp[g]=grp[g]||[]).push(u); });
  var masuk=R.list.filter(function(t){ return t.ke===k; }), keluar=R.list.filter(function(t){ return t.dari===k; });
  var menuju=(S.units||[]).filter(function(u){ var p=G.truk[u.lambung]; return u.kat==='JALAN'&&p&&(Math.hypot(p.tx-GM_POS[k].x,p.tz-GM_POS[k].z)<35); }).length;
  var riw=R.list.filter(function(t){ return t.ke===k||t.dari===k; }).slice(-6).reverse();
  el.style.display='';
  el.innerHTML='<h4><span>'+gvEsc(c.nama)+' <small style="color:#94a3b8;font:600 11px Segoe UI">'+GM_SUB[k]+'</small></span><button class="gmX" data-gmk="tutupPanel">✕</button></h4>'+
    '<div class="gmAngka"><div><b>'+di.length+'</b>unit di area</div><div><b>'+menuju+'</b>di jalan dekat sini</div>'+
      '<div><b>'+keluar.length+'</b>rit berangkat (muat)</div><div><b>'+masuk.length+'</b>rit tiba (bongkar)</div></div>'+
    (Object.keys(grp).length?Object.keys(grp).map(function(g){ return '<div class="grp">'+gvEsc(g)+' ('+grp[g].length+')</div>'+grp[g].map(function(u){ return '<span class="gmChip" data-gmu="'+gvEsc(u.lambung)+'">'+gvEsc(u.pendek)+''+'</span>'; }).join(''); }).join(''):'<div style="color:#94a3b8;margin:6px 0">Tidak ada unit di area ini sekarang.</div>')+
    (riw.length?'<div class="grp">RIT TERAKHIR</div>'+riw.map(function(t){ return '<div class="gmBaris"><span>'+gvEsc(gvPendek(t.lambung))+' · '+gvEsc(t.dari)+' → '+gvEsc(t.ke)+'</span><span>'+gvEsc(String(t.jamTiba||'').slice(-5))+'</span></div>'; }).join(''):'');
}
document.addEventListener('visibilitychange',function(){ if(!document.hidden) Object.keys(GV).forEach(function(k){ var S=GV[k]; if(S&&S.gm&&S.mode==='skema'&&!S.skema2d) gmJalan_(S.gm); }); });
function gaya(){ if(document.getElementById('sk3Gaya')) return; var s=document.createElement('style'); s.id='sk3Gaya'; s.textContent=CSS; document.head.appendChild(s); }
/** tuan = kotak tempat dunia 3D. Dunia yang sudah jadi dipasang lagi, tidak dibangun ulang. */
function pasang(tuan,P,R,opts){
  gaya(); var S=GV.sk3, D=olah(P,R);
  if(!S){ S=GV.sk3={mode:'skema',wrap:document.createElement('div')}; S.wrap.className='gmWrap'; S.wrap.id='sk3_game'; }
  S.units=D.units; S.fences=D.fences; S.rit=D.rit; S.opts=opts||{};
  if(S.wrap.parentNode!==document.body&&S.wrap.parentNode!==tuan){ tuan.textContent=''; tuan.appendChild(S.wrap); }
  gmTampil('sk3');
}
function henti(){
  var S=GV.sk3; if(!S) return; GV.sk3=null; var G=S.gm; document.body.classList.remove('gmPenuhBody'); if(G){ G.jalan=false; if(G.ro) G.ro.disconnect(); try{ G.ctl.dispose(); G.sc.traverse(function(o){ if(o.geometry) o.geometry.dispose(); if(o.material) (Array.isArray(o.material)?o.material:[o.material]).forEach(function(m){ m.dispose(); }); }); G.ren.dispose(); G.ren.forceContextLoss(); }catch(e){} }
  GM_GEO_TRUK=null; Object.keys(GM_TEX).forEach(function(k){ delete GM_TEX[k]; }); S.wrap.remove();
}
function mundur(){ var S=GV.sk3; if(!S||!S.gm) return false; if(S.gm.pilih){ gmPilih_(S.gm,null); return true; } if(S.wrap.classList.contains('penuh')){ gmLayarPenuh_(S.gm); return true; } return false; }
window.WHL_SKEMA3D={pasang:pasang,henti:henti,mundur:mundur,_s:function(){ return GV.sk3; }};
})();
