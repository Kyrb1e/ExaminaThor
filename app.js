// =====================================================================
// ExaminaThor: logika timer ujian (data ada di data.js)
//   2. Utilitas              8. Layar tetap menyala
//   3. Daftar matkul/dosen   9. Tampilan timer
//   4. Kotak saran          10. Tombol kontrol
//   5. Form pengaturan      11. Layar penuh
//   6. Tema                 12. Mulai
//   7. Alarm & peringatan   13. Mode offline
// Data tersimpan di localStorage: examinathor, examinathor-theme, -alarm, -awake, -k
// =====================================================================
"use strict";

// =====================================================================
// 2. UTILITAS
// =====================================================================
const $=id=>document.getElementById(id);
const MIN=60e3;
const store={ // localStorage yang tidak error bila diblokir browser
  get(k){try{return localStorage.getItem(k)}catch(e){return null}},
  set(k,v){try{localStorage.setItem(k,v)}catch(e){}}
};
const p=n=>String(n).padStart(2,"0");
const hm=d=>p(d.getHours())+":"+p(d.getMinutes());
const mins=t=>{const[h,m]=t.split(":").map(Number);return h*60+m};
const toT=m=>{m=((m%1440)+1440)%1440;return p(Math.floor(m/60))+":"+p(m%60)};
const span=s=>{const h=Math.floor(s/3600),m=Math.floor(s/60)%60;return(h?h+":":"")+p(m)+":"+p(s%60)};
const uniq=a=>[...new Set(a)];

// =====================================================================
// 3. DAFTAR MATA KULIAH & DOSEN
//    Prodi yang dipilih hanya mengatur URUTAN saran (prodi sendiri di atas);
//    semua matkul dan dosen dari prodi lain tetap bisa dicari.
// =====================================================================
const MK_TPB=["MA1101","FI1101","KI1101","MA1201","MA1203","FI1201","KI1201"];
const mkCode=x=>x.split(" ")[0];
const coll=new Intl.Collator(); // sama dengan localeCompare, tapi tidak membuat collator baru di tiap perbandingan
const byCode=(a,b)=>coll.compare(mkCode(a),mkCode(b));
const MK_LAIN_ALL=uniq(Object.values(MK_LAIN).flat());
const MK_ALL=uniq([...MK_COMMON,...Object.values(MK_BY_PRODI).flat(),...MK_LAIN_ALL]);
const MK_UMUM=MK_COMMON.concat(MK_ALL.filter(x=>MK_TPB.includes(mkCode(x))));

let MK_LIST=[],DS_LIST=[]; // daftar saran yang sedang aktif

const namesFor=keys=>uniq(keys.flatMap(k=>DS_BY_PRODI[k]||[]));

// urutan lengkap dihitung sekali saja, lalu dipakai ulang tiap ganti prodi
let MK_SORTED=null,DS_SORTED=null;
const mkSorted=()=>MK_SORTED||(MK_SORTED=MK_ALL.slice().sort(byCode));
const dsSorted=()=>DS_SORTED||(DS_SORTED=namesFor(Object.keys(DS_BY_PRODI)).sort(coll.compare));

function dsForProdi(key){
  const all=dsSorted();
  if(!key)return all;
  const own=uniq(FACULTY_GROUPS[key]?namesFor(FACULTY_GROUPS[key]):(DS_BY_PRODI[key]||[]));
  const seen=new Set(own);
  return own.concat(all.filter(n=>!seen.has(n)));
}

// urutan: matkul prodi sendiri, lalu matkul umum, lalu semua matkul prodi lain
function mkFor(key){
  if(!key)return mkSorted();
  const own=key==="__LAIN__"
    ?MK_LAIN_ALL.slice().sort(byCode)
    :uniq((FACULTY_GROUPS[key]||[key]).flatMap(k=>MK_BY_PRODI[k]||[])).sort(byCode);
  const seen=new Set(own);
  const umum=uniq(MK_UMUM).filter(x=>!seen.has(x)).sort(byCode);
  umum.forEach(x=>seen.add(x));
  const rest=mkSorted().filter(x=>!seen.has(x));
  return own.concat(umum,rest);
}

function fillLists(key){MK_LIST=mkFor(key);DS_LIST=dsForProdi(key)}

// keterangan prodi di samping tiap nama (dibuat sekali, saat pertama dibutuhkan)
let TAGS=null;
function tags(){
  if(TAGS)return TAGS;
  const fac={}; // prodi -> kode fakultas
  for(const [f,ps] of Object.entries(FACULTY_GROUPS))ps.forEach(x=>fac[x]=f.replace(/_/g,""));
  const lab=ps=>{
    ps=uniq(ps);
    if(ps.length<=2)return ps.join(" · ");
    const fs=uniq(ps.map(x=>fac[x]).filter(Boolean));
    return (fs.length===1?fs[0]:ps[0])+" · "+ps.length+(lang==="en"?" programs":" prodi");
  };
  const group=data=>{ // nama -> daftar prodi
    const m={};
    for(const [x,a] of Object.entries(data))a.forEach(n=>(m[n]=m[n]||[]).push(x));
    return m;
  };
  const ds={},mk={};
  const dsm=group(DS_BY_PRODI),mkm=group(MK_BY_PRODI);
  for(const n in dsm)ds[n]=lab(dsm[n]);
  for(const n in mkm)mk[n]=lab(mkm[n]);
  MK_LAIN_ALL.forEach(n=>{if(!mk[n])mk[n]=tr("Lintas fakultas")});
  MK_ALL.forEach(n=>{if(MK_TPB.includes(mkCode(n)))mk[n]=tr("TPB · umum")});
  MK_COMMON.forEach(n=>{mk[n]=tr("Umum")});
  return TAGS={ds,mk};
}

// =====================================================================
// 4. KOTAK SARAN (font besar, ada keterangan prodi, bisa pakai keyboard)
// =====================================================================
const DD_MAX=40;
const dd=document.createElement("div");
dd.id="dd";dd.hidden=true;dd.setAttribute("role","listbox");
document.body.append(dd);
let ddIn=null,ddGet=null,ddSel=-1,ddRows=[];
const lc=x=>x.toLowerCase();
// cache per nama: [nama huruf kecil, nama + keterangan prodi huruf kecil]
const HAY={mk:new Map(),ds:new Map()};
function hayOf(cache,x,tag){
  let h=cache.get(x);
  if(!h){h=[lc(x),lc(x+" "+(tag(x)||""))];cache.set(x,h)}
  return h;
}

function ddPos(){ // tempel di bawah input; pindah ke atas bila ruang bawah sempit
  if(!ddIn||dd.hidden)return;
  const r=ddIn.getBoundingClientRect(),below=innerHeight-r.bottom-10,above=r.top-10;
  dd.style.left=r.left+"px";
  dd.style.width=Math.max(r.width,260)+"px";
  if(below>=240||below>=above){
    dd.style.top=r.bottom+4+"px";dd.style.bottom="auto";dd.style.maxHeight=Math.min(440,below)+"px";
  }else{
    dd.style.bottom=innerHeight-r.top+4+"px";dd.style.top="auto";dd.style.maxHeight=Math.min(440,above)+"px";
  }
}
function ddClose(){dd.hidden=true;ddSel=-1;ddRows=[]}
function ddPick(v){
  const i=ddIn;
  i.value=v;ddClose();
  i.dispatchEvent(new Event("change",{bubbles:true}));
}
function ddItem(text,tag){
  const row=document.createElement("div");
  row.className="it";row.setAttribute("role","option");
  const a=document.createElement("span");a.className="nm";a.textContent=text;
  const b=document.createElement("span");b.className="tg";b.textContent=tag||"";
  row.append(a,b);
  row.onmousedown=e=>e.preventDefault(); // jaga fokus tetap di input
  row.onclick=()=>ddPick(text);
  return row;
}
function ddNote(text){
  const m=document.createElement("div");
  m.className="msg";m.textContent=text;
  return m;
}
function ddShow(){
  const {list,tag,cache}=ddGet(),q=lc(ddIn.value.trim()),toks=q.split(/\s+/).filter(Boolean);
  let res=list;
  if(toks.length){
    // semua kata harus cocok (di nama atau keterangan prodi); yang diawali ketikan naik ke atas
    const hit=[],first=[];
    for(const x of list){
      const [n,h]=hayOf(cache,x,tag);
      if(!toks.every(t=>h.includes(t)))continue;
      (n.startsWith(q)||n.replace(/^\S+\s/,"").startsWith(q)?first:hit).push(x);
    }
    res=first.concat(hit); // urutan asli tetap terjaga di dalam tiap kelompok
  }
  ddRows=res.slice(0,DD_MAX);ddSel=-1;
  dd.textContent="";
  if(!res.length)dd.append(ddNote(tr("Tidak ada yang cocok. Nama yang diketik tetap bisa dipakai.")));
  ddRows.forEach(x=>dd.append(ddItem(x,tag(x))));
  if(res.length>DD_MAX)dd.append(ddNote("+"+(res.length-DD_MAX)+(lang==="en"?" more. Type more to narrow down.":" lainnya. Ketik lebih spesifik untuk menyaring.")));
  dd.hidden=false;dd.scrollTop=0;ddPos();
}
function ddMove(d){
  const rows=[...dd.querySelectorAll(".it")];
  if(!rows.length)return;
  if(ddSel>=0)rows[ddSel].classList.remove("on");
  ddSel=(ddSel+d+rows.length)%rows.length;
  rows[ddSel].classList.add("on");
  rows[ddSel].scrollIntoView({block:"nearest"});
}
function attachCombo(inp,get){ // get() -> {list, tag, cache}
  inp.autocomplete="off";inp.setAttribute("aria-autocomplete","list");
  const open=()=>{ddIn=inp;ddGet=get;ddShow()};
  inp.addEventListener("focus",open);
  inp.addEventListener("input",open);
  inp.addEventListener("blur",()=>{if(ddIn===inp)ddClose()});
  inp.addEventListener("keydown",e=>{
    if(e.key==="ArrowDown"||e.key==="ArrowUp"){
      e.preventDefault();
      if(dd.hidden||ddIn!==inp)open();
      ddMove(e.key==="ArrowDown"?1:-1);
    }else if(e.key==="Enter"&&!dd.hidden&&ddIn===inp&&ddSel>=0){
      e.preventDefault();ddPick(ddRows[ddSel]); // Enter hanya memilih jika sudah menekan panah
    }else if(e.key==="Escape"&&!dd.hidden){
      e.preventDefault();ddClose();
    }else if(e.key==="Tab")ddClose();
  });
}
addEventListener("resize",ddPos);
addEventListener("scroll",ddPos,true);
attachCombo($("mk"),()=>({list:MK_LIST,cache:HAY.mk,tag:n=>tags().mk[n]||""}));

// =====================================================================
// 5. FORM PENGATURAN
// =====================================================================
let exam=null; // {mk, prodi, ds[], dur, start(ms|null), msgMode, msg}
const save=()=>store.set("examinathor",JSON.stringify(exam));

function tidy(){ // dosen pertama wajib diisi; tombol Hapus hanya bila ada >1 baris
  const rows=[...$("dosen").children];
  rows.forEach((w,n)=>{
    w.querySelector("input").required=n===0;
    w.querySelector(".del").hidden=rows.length<2;
  });
}
function addDs(v){
  const row=document.createElement("div");row.className="dsr";
  const i=document.createElement("input");
  i.value=v||"";
  attachCombo(i,()=>({list:DS_LIST,cache:HAY.ds,tag:n=>tags().ds[n]||""}));
  i.placeholder=tr("Ketik nama dosen (semua prodi bisa dicari)");
  i.setAttribute("aria-label",tr("Nama dosen pengampu"));
  const x=document.createElement("button");
  x.type="button";x.textContent=tr("Hapus");x.className="del";
  x.onclick=()=>{row.remove();tidy()};
  row.append(i,x);$("dosen").append(row);tidy();
  originals.set(x.firstChild,{text:"Hapus"});originals.set(i,{placeholder:"Ketik nama dosen (semua prodi bisa dicari)","aria-label":"Nama dosen pengampu"});
  return i;
}
$("addDs").onclick=()=>addDs().focus();

fillLists($("prodi").value);
$("prodi").onchange=()=>fillLists($("prodi").value);

// jam mulai / durasi / jam selesai saling menyesuaikan
function syncEnd(){
  if($("start").value&&+$("dur").value>0)$("end").value=toT(mins($("start").value)+ +$("dur").value);
}
$("start").oninput=$("dur").oninput=syncEnd;
$("end").oninput=()=>{
  if($("start").value&&$("end").value)
    $("dur").value=(mins($("end").value)-mins($("start").value)+1440)%1440||"";
};
$("now").onclick=()=>{$("start").value=hm(new Date());syncEnd()};
$("msgMode").onchange=()=>{
  $("msgWrap").hidden=$("msgMode").value!=="custom";
  if(!$("msgWrap").hidden)$("msgText").focus();
};

function show(on){$("setup").hidden=on;$("view").hidden=!on;if(on)render()}

$("setup").onsubmit=e=>{
  e.preventDefault();
  const dur=+$("dur").value,[h,m]=$("start").value.split(":").map(Number),now=new Date();
  const d=new Date();d.setHours(h,m,0,0);
  // ujian yang melewati tengah malam
  if(d-now>12*3600e3)d.setDate(d.getDate()-1);
  else if(now-d>12*3600e3)d.setDate(d.getDate()+1);
  // jam mulai tidak diubah: pertahankan detik, jeda, dan pengumuman
  const keep=exam&&exam.start!=null&&Math.abs(exam.start-d.getTime())<MIN;
  const old=keep?exam:{};
  exam={
    room:$("room").value.trim(),kind:$("kind").value,
    held:old.held||0,paused:old.paused||0,ann:old.ann||"",
    msgMode:$("msgMode").value,msg:$("msgText").value.trim(),
    mk:$("mk").value.trim(),prodi:$("prodi").value,
    ds:[...$("dosen").querySelectorAll("input")].map(i=>i.value.trim()).filter(Boolean),
    dur,start:keep?exam.start:d.getTime()
  };
  save();show(true);
};
$("startSetup").onclick=()=>{
  $("now").click();
  if(!$("setup").reportValidity())return;
  $("setup").requestSubmit();
  begin();
};

// mulai dari detik ini, bersih dari jeda dan pengumuman lama
function begin(){exam.start=Date.now();exam.held=0;exam.paused=0;exam.ann="";save();render()}

// =====================================================================
// 6. TEMA
// =====================================================================
function setTheme(t){
  document.documentElement.dataset.theme=t;
  $("theme").textContent=tr(t==="dark"?"Mode terang":"Mode gelap");
}
setTheme(store.get("examinathor-theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"));
$("theme").onclick=()=>{
  const t=document.documentElement.dataset.theme==="dark"?"light":"dark";
  setTheme(t);store.set("examinathor-theme",t);
};

// =====================================================================
// 7. ALARM & PERINGATAN (WebAudio; browser butuh satu klik agar suara boleh diputar)
// =====================================================================
const WARN_AT=[[15,1],[5,2]]; // [sisa menit, jumlah bunyi]
let ac,ringT,ringing=false,alarmedFor=0,pulsing=false,pulseT;
let alarmOn=store.get("examinathor-alarm")!=="off";
const warned=new Set();

function unlock(){
  try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state==="suspended")ac.resume()}catch(e){}
}
addEventListener("pointerdown",unlock);
addEventListener("keydown",unlock);

function beep(at,f,d){ // alarm waktu habis: keras
  const o=ac.createOscillator(),g=ac.createGain();
  o.type="square";o.frequency.value=f;o.connect(g);g.connect(ac.destination);
  g.gain.setValueAtTime(.0001,at);
  g.gain.exponentialRampToValueAtTime(.35,at+.01);
  g.gain.exponentialRampToValueAtTime(.0001,at+d);
  o.start(at);o.stop(at+d+.02);
}
function burst(){
  if(!ac)return;
  const t=ac.currentTime+.02;
  beep(t,988,.18);beep(t+.3,988,.18);beep(t+.6,1319,.3);
}
function softBeep(n){ // peringatan 15 / 5 menit: pelan
  if(!ac)return;
  const t=ac.currentTime+.02;
  for(let i=0;i<n;i++){
    const o=ac.createOscillator(),g=ac.createGain(),a=t+i*.45;
    o.type="sine";o.frequency.value=660;o.connect(g);g.connect(ac.destination);
    g.gain.setValueAtTime(.0001,a);
    g.gain.exponentialRampToValueAtTime(.12,a+.03);
    g.gain.exponentialRampToValueAtTime(.0001,a+.3);
    o.start(a);o.stop(a+.35);
  }
}
function warnUser(n){ // layar berkedip 3 detik + bunyi pelan (bila alarm nyala)
  pulsing=true;
  clearTimeout(pulseT);
  pulseT=setTimeout(()=>{pulsing=false},3200);
  if(alarmOn)softBeep(n);
}
function stopRing(){clearInterval(ringT);ringing=false;$("stopAlarm").hidden=true}
function startRing(){
  stopRing();ringing=true;$("stopAlarm").hidden=false;
  let n=0;
  const tick=()=>{if(n++>=15)return stopRing();burst()};
  ringT=setInterval(tick,1500);tick();
}
function alarmLabel(){$("alarm").textContent="Alarm: "+(lang==="en"?(alarmOn?"on":"off"):(alarmOn?"nyala":"mati"))}
$("alarm").onclick=()=>{
  unlock();alarmOn=!alarmOn;alarmLabel();
  store.set("examinathor-alarm",alarmOn?"on":"off");
  if(alarmOn)setTimeout(burst,50);else stopRing();
};
$("stopAlarm").onclick=stopRing;
alarmLabel();

// =====================================================================
// 8. LAYAR TETAP MENYALA (Screen Wake Lock)
// =====================================================================
let wl=null,wlBusy=false,wlRetry=0;
let awakePref=store.get("examinathor-awake")!=="off";
const wlOK="wakeLock" in navigator;

function awakeLabel(){
  const b=$("awake");
  if(!wlOK){b.textContent=lang==="en"?"Keep screen on: not supported":"Layar tetap nyala: tidak didukung";b.disabled=true;return}
  b.textContent=lang==="en"?"Keep screen on: "+(awakePref?"yes":"no"):"Layar tetap nyala: "+(awakePref?"ya":"tidak");
}
async function keepAwake(on){
  if(!wlOK)return;
  on=on&&awakePref;
  if(on&&!wl&&!wlBusy&&!document.hidden&&Date.now()>=wlRetry){
    wlBusy=true;
    try{wl=await navigator.wakeLock.request("screen");wl.addEventListener("release",()=>{wl=null})}
    catch(e){wlRetry=Date.now()+10000} // gagal: coba lagi 10 detik kemudian
    wlBusy=false;
  }else if(!on&&wl){
    const w=wl;wl=null;
    try{await w.release()}catch(e){}
  }
}
$("awake").onclick=()=>{
  awakePref=!awakePref;
  store.set("examinathor-awake",awakePref?"on":"off");
  awakeLabel();render();
};
awakeLabel();

// =====================================================================
// 9. TAMPILAN TIMER
// =====================================================================
// urutan quote acak tanpa pengulangan, ganti tiap menit
function quoteNow(now){
  const list=lang==="en"?QUOTES_EN:QUOTES,n=list.length,from=exam.start||0,k=Math.floor((now-from)/MIN),seed=Math.floor(from/MIN);
  let step=7+seed%90;
  const gcd=(a,b)=>b?gcd(b,a%b):a;
  while(gcd(step,n)>1)step++;
  return list[(((seed+k*step)%n)+n)%n];
}

// garis tiap 30 menit berlalu + garis sisa 15, 5, dan 1 menit
let ticksFor=0;
function drawTicks(dur){
  const box=$("ticks");box.textContent="";
  const add=(m,rem)=>{
    if(m<=0||m>=dur)return;
    const t=document.createElement("div"),i=document.createElement("i");
    t.className="tk"+(rem?" r":"");
    t.style.left=(m/dur*100)+"%";
    // hanya label "sisa" pertama yang diberi kata, supaya tetap satu baris
    const word=rem&&!box.querySelector(".tk.r");
    i.textContent=rem?(word?(lang==="en"?(dur-m)+"′ left":"sisa "+(dur-m)+"′"):(dur-m)+"′"):m+"′";
    if(word)i.className="first";
    t.append(i);box.append(t);
  };
  for(let m=30;m<dur-15;m+=30)add(m,false);
  [15,5,1].forEach(x=>add(dur-x,true));
}

// tulis ke DOM hanya bila nilainya berubah (render jalan 4x per detik)
function setText(id,v){const e=$(id);if(e._t!==v){e._t=v;e.textContent=v}}
let dtKey=null,dtTxt=""; // tanggal diformat ulang paling sering sekali per menit
function dateText(t){
  const k=Math.floor(t/MIN);
  if(k!==dtKey){
    dtKey=k;
    dtTxt=new Date(t).toLocaleDateString(lang==="en"?"en-GB":"id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  }
  return dtTxt;
}
let qKey=null,qTxt=""; // quote dihitung ulang paling sering sekali per menit
function quoteText(now){
  if(exam.ann)return exam.ann;
  const mode=exam.msgMode||"quote";
  if(mode==="none")return "";
  if(mode==="custom")return exam.msg||"";
  const k=Math.floor((now-(exam.start||0))/MIN)+"|"+exam.start; // sama dengan penghitung menit di quoteNow
  if(k!==qKey){qKey=k;qTxt="“"+quoteNow(now)+"”"}
  return qTxt;
}

// total waktu jeda
const heldMs=now=>(exam.held||0)+(exam.paused?now-exam.paused:0);

// keadaan ujian pada waktu `now`: sisa waktu, persen, teks status, kelas warna
function examState(now){
  const total=exam.dur*MIN;
  if(exam.start==null)
    return{ready:true,end:0,left:total,ms:total,pct:0,cls:"",status:tr("Siap · tekan Start untuk memulai")};
  const held=heldMs(now),end=exam.start+total+held,left=end-now;
  const st={
    ready:false,end,left,ms:left,cls:"",status:tr("Ujian berlangsung · sisa waktu"),
    pct:Math.min(100,Math.max(0,(now-exam.start-held)/total*100))
  };
  if(now<exam.start){
    const wait=exam.start-now;
    st.pct=0;
    if(wait<=MIN){st.cls=wait<=10000?"count solo":"count";st.status=tr("Bersiap. Ujian dimulai dalam");st.ms=wait}
    else{st.status=(lang==="en"?"The exam starts at ":"Ujian dimulai pukul ")+hm(new Date(exam.start))+(lang==="en"?" · duration":" · durasi");st.ms=total}
  }
  else if(now-exam.start<5000&&cdFor===exam.start){st.status=tr("Ujian dimulai. Silakan kerjakan.")}
  else if(left<=0){st.status=tr("Waktu habis. Harap letakkan alat tulis.");st.ms=0;st.cls="bad"}
  else if(left<=5*MIN){st.cls="bad";st.status=tr("Sisa waktu 5 menit terakhir")}
  else if(left<=15*MIN){st.cls="warn";st.status=tr("Sisa waktu kurang dari 15 menit")}
  if(exam.paused)st.status=tr("Ujian dijeda");
  return st;
}

// bunyi hitung mundur: 5 detik terakhir, lalu satu nada panjang tepat saat mulai
let cdFor=0,cdSec=0,goFor=0;
function checkCountdown(now,st){
  if(st.cls.startsWith("count")){
    const sec=Math.ceil(st.ms/1000);
    cdFor=exam.start;
    if(sec!==cdSec){cdSec=sec;if(alarmOn&&sec<=5)softBeep(1)}
  }else if(!st.ready&&cdFor===exam.start&&goFor!==exam.start&&now>=exam.start){
    goFor=exam.start;cdSec=0;
    if(alarmOn&&ac&&now-exam.start<3000)beep(ac.currentTime+.02,988,.8);
  }
}

function checkAlarms(now,st){
  // alarm waktu habis (sekali per ujian, hanya dalam 1 menit setelah selesai)
  if(!st.ready&&now>=st.end&&now-st.end<MIN&&alarmedFor!==st.end){
    alarmedFor=st.end;
    if(alarmOn)startRing();
  }
  if(st.ready||now<st.end)stopRing();
  // peringatan 15 & 5 menit: sekali saat batas terlewati; aktif lagi bila waktu ditambah
  if(st.ready){warned.clear();return}
  if(now>=exam.start&&st.left>0){
    for(const [m,n] of WARN_AT){
      if(st.left>m*MIN)warned.delete(m);
      else if(!warned.has(m)){
        warned.add(m);
        if(st.left>(m-1)*MIN&&now-exam.start>10e3)warnUser(n);
      }
    }
  }
}

function paint(now,st){
  const cls="card "+st.cls+(ringing?" ring":pulsing?" ring pulse":"");
  const view=$("view");
  if(view.className!==cls)view.className=cls;
  setText("status",st.status);
  const q=$("quote"),qt=quoteText(now);
  if(q.textContent!==qt)q.textContent=qt;
  q.classList.toggle("ann",!!exam.ann);
  setText("pause",tr(exam.paused?"Lanjutkan":"Jeda"));
  $("pause").disabled=st.ready||(!exam.paused&&(now<exam.start||st.left<=0));
  $("sound").hidden=!alarmOn||(!!ac&&ac.state==="running");
  if(ticksFor!==exam.dur){ticksFor=exam.dur;drawTicks(exam.dur)}
  setText("left",st.cls.startsWith("count")?String(Math.ceil(st.ms/1000)):span(Math.ceil(st.ms/1000)));
  const w=st.pct+"%",fill=$("fill");
  if(fill.style.width!==w)fill.style.width=w;
  const pct=Math.floor(st.pct);
  if($("pbar")._v!==pct){$("pbar")._v=pct;$("pbar").setAttribute("aria-valuenow",pct)}
  setText("pct",(Math.floor(st.pct*10)/10).toFixed(1).replace(".",lang==="en"?".":",")+"%");
  setText("vMk",exam.mk);
  setText("vDs",tr("Dosen pengampu")+": "+[].concat(exam.ds).join("; "));
  setText("vDt",[dateText(st.ready?now:exam.start),exam.room&&(lang==="en"?"Room ":"Ruang ")+exam.room,exam.kind&&tr(exam.kind)].filter(Boolean).join(" · "));
  const d=new Date();
  setText("clock",hm(d)+":"+p(d.getSeconds()));
  setText("vS",st.ready?"--:--":hm(new Date(exam.start)));
  setText("vE",st.ready?"--:--":hm(new Date(st.end)));
  setText("vD",exam.dur+(lang==="en"?" min":" menit"));
  $("go").disabled=!st.ready&&now>=exam.start;
}

function render(){
  if(!exam)return;
  const now=Date.now(),st=examState(now);
  checkCountdown(now,st);
  checkAlarms(now,st);
  keepAwake(!$("view").hidden&&(st.ready||now<st.end+MIN));
  if(!document.hidden)paint(now,st); // tab di latar belakang: alarm tetap dicek, gambar tidak digambar ulang
}
document.addEventListener("visibilitychange",render);

// =====================================================================
// 10. TOMBOL KONTROL
// =====================================================================
function adjust(n){
  exam.dur=Math.max(1,exam.dur+n);
  $("dur").value=exam.dur;syncEnd();save();render();
}
$("plus").onclick=()=>adjust(5);
$("minus").onclick=()=>adjust(-5);
$("go").onclick=()=>{$("start").value=hm(new Date());syncEnd();begin()};
$("pause").onclick=()=>{
  const now=Date.now();
  if(exam.paused){exam.held=heldMs(now);exam.paused=0}else exam.paused=now;
  save();render();
};
$("annBtn").onclick=()=>{
  $("annText").value=exam.ann||"";
  $("annDlg").returnValue="";
  $("annDlg").showModal();
};
$("annDlg").onclose=()=>{
  const v=$("annDlg").returnValue;
  if(v==="ok")exam.ann=$("annText").value.trim();
  else if(v==="clear")exam.ann="";
  else return;
  save();render();
};
$("edit").onclick=()=>show(false);

// reset butuh dua klik agar tidak terpencet saat ujian
let armed;
function disarm(){clearTimeout(armed);armed=0;$("reset").textContent="Reset"}
$("reset").onclick=()=>{
  if(!armed){$("reset").textContent=tr("Klik lagi untuk reset");armed=setTimeout(disarm,3000);return}
  disarm();exam.start=null;exam.held=0;exam.paused=0;exam.ann="";save();render();
};

// ukuran tulisan (A− / A+), disimpan sebagai pengali --k
let kf=+store.get("examinathor-k")||1;
function setK(k){
  kf=Math.min(1.6,Math.max(.7,Math.round(k*10)/10));
  document.documentElement.style.setProperty("--k",kf);
  $("fminus").disabled=kf<=.7;$("fplus").disabled=kf>=1.6;
  store.set("examinathor-k",kf);
}
$("fplus").onclick=()=>setK(kf+.1);
$("fminus").onclick=()=>setK(kf-.1);
setK(kf);

// =====================================================================
// 11. LAYAR PENUH
// =====================================================================
const toggleFull=()=>{
  try{
    const r=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
    r&&r.catch(()=>{});
  }catch(e){}
};
$("full").onclick=$("full2").onclick=toggleFull;
addEventListener("keydown",e=>{ // tombol F: layar penuh
  if(e.key.toLowerCase()!=="f"||e.ctrlKey||e.metaKey||e.altKey||e.repeat||$("view").hidden||$("annDlg").open)return;
  toggleFull();
});

// layar penuh = Fullscreen API atau jendela seukuran layar (F11)
const isFs=()=>!!document.fullscreenElement||(innerWidth>=screen.width-2&&innerHeight>=screen.height-2);
function syncFs(){
  const on=isFs(),t=tr(on?"Keluar layar penuh":"Layar penuh");
  document.documentElement.classList.toggle("fs",on);
  $("full").textContent=t;$("full2").textContent=t;
  if(!on)document.querySelector("#view .ctl").classList.remove("show");
}
// layar penuh: ketuk sekali mematikan alarm, ketuk dua kali keluar
addEventListener("pointerdown",()=>{if(ringing&&isFs())stopRing()});
$("view").addEventListener("dblclick",e=>{
  if(!isFs()||e.target.closest("button"))return;
  if(document.fullscreenElement)toggleFull();
  else document.querySelector("#view .ctl").classList.toggle("show");
});
document.addEventListener("fullscreenchange",()=>{
  syncFs();
  $("hint").hidden=true;
  if(document.fullscreenElement&&!$("view").hidden){void $("hint").offsetWidth;$("hint").hidden=false}
});
addEventListener("resize",syncFs);
syncFs();

// pilihan bahasa: terjemahkan halaman lalu gambar ulang semua teks dinamis
function applyLang(){
  translatePage();
  $("lang").textContent=lang==="en"?"ID":"EN";
  $("lang").title=lang==="en"?"Bahasa Indonesia":"English";
  setTheme(document.documentElement.dataset.theme);
  alarmLabel();awakeLabel();syncFs();
  TAGS=null;HAY.mk.clear();HAY.ds.clear();ticksFor=0;dtKey=qKey=null;
  render();
}
$("lang").onclick=()=>{
  lang=lang==="en"?"id":"en";
  store.set("examinathor-lang",lang);
  disarm();applyLang();
};

// =====================================================================
// 12. MULAI: pulihkan ujian yang tersimpan, lalu jalankan timer
// =====================================================================
try{
  const s=JSON.parse(store.get("examinathor"));
  if(s&&s.dur){
    exam=s;
    $("msgMode").value=s.msgMode||"quote";$("msgText").value=s.msg||"";$("msgMode").onchange();
    $("mk").value=s.mk;$("room").value=s.room||"";$("kind").value=s.kind||"";
    $("prodi").value=s.prodi||"Teknik Material";fillLists($("prodi").value);
    [].concat(s.ds).forEach(v=>addDs(v));
    $("dur").value=s.dur;
    $("start").value=hm(s.start?new Date(s.start):new Date());syncEnd();
    if(!s.start||Date.now()<s.start+s.dur*MIN+heldMs(Date.now()))show(true);
  }
}catch(e){}
if(!$("dosen").children.length)addDs();
if(!$("start").value){$("start").value=hm(new Date());syncEnd()}
applyLang();
setInterval(render,100);

// =====================================================================
// 13. MODE OFFLINE
//     - Dibuka langsung dari file (file://): sudah offline karena tidak ada yang diunduh.
//     - Dibuka lewat alamat web: service worker (sw.js) menyimpan aplikasi di perangkat.
// =====================================================================
if(location.protocol==="file:")$("offline").hidden=false;
else if("serviceWorker" in navigator&&/^https?:$/.test(location.protocol)){
  navigator.serviceWorker.register("sw.js")
    .then(()=>navigator.serviceWorker.ready)
    .then(()=>{$("offline").hidden=false})
    .catch(()=>{});
}
