"use strict";
const $=s=>document.querySelector(s),stage=$("#stage"),main=$("#main"),C="#6cfff3";
const NUM=["ea","tau","tase","fjo","fomon","seren","sepula"];
let S={gate:0,seen:[]};try{S=Object.assign(S,JSON.parse(localStorage.vadaurur||"{}"))}catch(e){}
const save=()=>{try{localStorage.vadaurur=JSON.stringify(S)}catch(e){}};
const dev=location.hash.match(/^#gate=([0-8])$/);if(dev)S.gate=+dev[1];
if(location.hash==="#reset"){S={gate:0,seen:[]};save()}
const lang=()=>T[S.lang]?S.lang:"pl",t=(k,n)=>{const v=T[lang()][k];return n===undefined?v:v.replace("{n}",n)};
const num=(v,d=2)=>lang()==="en"?v.toFixed(d):v.toFixed(d).replace(".",",");
const wait=ms=>new Promise(r=>setTimeout(r,ms));

/* ---------- emblem: one piece per gate ---------- */
const arc=mid=>{const p=a=>{a=(a-90)*Math.PI/180;return(50+38*Math.cos(a)).toFixed(2)+" "+(50+38*Math.sin(a)).toFixed(2)};return`<path d="M${p(mid-42.5)}A38 38 0 0 1 ${p(mid+42.5)}"/>`};
const PIECES=['<path d="M50 66V81"/>','<path d="M50 19V34"/>',arc(0),arc(90),arc(180),arc(270),'<circle cx="50" cy="50" r="13" fill="currentColor" stroke="none"/>'];
const emblem=n=>n>6?`<svg viewBox="0 0 100 100" fill="none" stroke="${C}" stroke-width="8" aria-hidden="true"><path d="M50 12V88"/><circle cx="50" cy="50" r="38"/><circle cx="50" cy="50" r="13" fill="${C}" stroke="none"/></svg>`:`<svg viewBox="0 0 100 100" fill="none" stroke-width="8" aria-hidden="true">${PIECES.map((p,i)=>`<g stroke="currentColor" style="color:${i<n?C:"#122b29"}">${p}</g>`).join("")}</svg>`;

/* ---------- sound ---------- */
let AC,out,bus,top_,mic=false,paused=false;   // gates play into out > bus (silent while the menu is open), the menu into top_
function audio(mode=mic?"play-and-record":"playback"){
  try{if(navigator.audioSession)navigator.audioSession.type=mode}catch(e){}
  if(!AC){AC=new(window.AudioContext||window.webkitAudioContext)();out=AC.createDynamicsCompressor();top_=AC.createGain();top_.gain.value=.8;bus=AC.createGain();bus.gain.value=paused?0:1;out.connect(bus).connect(top_).connect(AC.destination)}
  AC.resume&&AC.resume();return AC}
const PART=[[1,1,1],[2.76,.5,.62],[5.4,.2,.36],[8.9,.07,.2]];
function bowl(hz,vol=.3,len=4){if(!AC)return;const now=AC.currentTime+.01;
  for(const[k,v,l]of PART)for(const d of[-.6,.7]){const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=hz*k+d;
    g.gain.setValueAtTime(0,now);g.gain.linearRampToValueAtTime(vol*v/2,now+.012);g.gain.exponentialRampToValueAtTime(.0004,now+len*l);o.connect(g).connect(out);o.start(now);o.stop(now+len*l+.05)}}
function rubbed(to){
  const a=AC,g=a.createGain(),scr=a.createGain(),bp=a.createBiquadFilter(),ns=a.createBufferSource(),buf=a.createBuffer(1,a.sampleRate*2,a.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  g.gain.value=0;g.connect(to);scr.gain.value=0;bp.type="bandpass";bp.frequency.value=1500;bp.Q.value=1.5;ns.buffer=buf;ns.loop=true;ns.connect(bp).connect(scr).connect(g);ns.start();
  const os=[[264,.6,0],[264.3,.6,17],[396,.35,0],[396.4,.35,-23],[728,.12,0],[728,.1,41]].map(([h,v,off])=>{const o=a.createOscillator(),q=a.createGain();o.frequency.value=h+off;q.gain.value=v;o.connect(q).connect(g);o.start();return{o,h,off}});
  return{set(vol,rough,time=.15){const n=a.currentTime;g.gain.setTargetAtTime(vol,n,time);scr.gain.setTargetAtTime(rough*1.1,n,.12);os.forEach(({o,h,off})=>o.frequency.setTargetAtTime(h+off*rough,n,.12))},
    stop(){g.gain.setTargetAtTime(0,a.currentTime,.5);setTimeout(()=>{ns.stop();os.forEach(x=>x.o.stop())},2800)}}}
function wood(hz=420,vol=.4){if(!AC)return;const now=AC.currentTime+.005,o=AC.createOscillator(),g=AC.createGain();o.type="triangle";
  o.frequency.setValueAtTime(hz*1.35,now);o.frequency.exponentialRampToValueAtTime(hz,now+.03);g.gain.setValueAtTime(vol,now);g.gain.exponentialRampToValueAtTime(.001,now+.13);o.connect(g).connect(out);o.start(now);o.stop(now+.15)}
const yesSound=()=>bowl(528,.3,3),noSound=()=>{wood(190,.6);setTimeout(()=>wood(150,.6),170)},tick=()=>wood(760,.18);
const chord=()=>[264,396,528].forEach((h,i)=>setTimeout(()=>bowl(h,.3,5),i*380));
const buzz=p=>{try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};

/* ---------- sensors: iOS asks once per visit, always after a tap ---------- */
async function askMotion(){
  const asks=[window.DeviceMotionEvent,window.DeviceOrientationEvent].filter(E=>E&&E.requestPermission).map(E=>E.requestPermission().catch(()=>"denied"));
  const a=await Promise.all(asks);return a.every(x=>x==="granted")}
let awake;const stayAwake=()=>{try{navigator.wakeLock&&navigator.wakeLock.request("screen").then(w=>awake=w,()=>{})}catch(e){}};

/* ---------- frame ---------- */
let cleanup=[];
const onEnd=f=>cleanup.push(f);
const listen=(t,e,f,o)=>{t.addEventListener(e,f,o);onEnd(()=>t.removeEventListener(e,f,o))};
function loop(f){let on=true;const step=t=>{if(on){paused||f(t);requestAnimationFrame(step)}};requestAnimationFrame(step);onEnd(()=>on=false)}
const later=(ms,f)=>{const k=setTimeout(f,ms);onEnd(()=>clearTimeout(k))};   // forgotten when the screen changes
let epoch=0;                               // goes up when the menu restarts a gate; slow steps check it
function clear(){cleanup.forEach(f=>f());cleanup=[]}
function frame(title,en,html,art=""){
  clear();stage.className="";stage.innerHTML=art;
  document.documentElement.lang=lang();main.innerHTML=(title?`<h1 lang="x-sepula">${title}</h1><p class="en">${en}</p>`:"")+html;
  $("#open").hidden=!S.lang;$("#open").setAttribute("aria-label",t("menu"));
  $("#mark").innerHTML=S.gate?emblem(Math.min(7,S.gate)):"";
  $("#count").textContent=S.gate>0&&S.gate<7?`${NUM[S.gate]} / sepula`:"";scrollTo(0,0)}
const say=x=>{const e=$(".say");if(e)e.textContent=x};
async function pass(line){
  const at=S.gate;S.gate=at+1;save();chord();
  frame("","",`<div class="sub"><p>${line}</p></div><button class="go" id="n">${S.gate<7?t("next"):t("on")}</button>`,emblem(S.gate));
  $("#n").onclick=()=>show()}
function show(){[start,tuning,facts,translation,leave,dream,chant,crown,prize][S.gate]()}

/* ---------- 0 language of this cycle ---------- */
function start(){S.lang?consent():choose()}
function choose(){
  frame("Glødari","",`<div class="sub cycle">${LANGS.map(([k])=>`<p lang="${k}">${CYCLE[k]}</p>`).join("")}</div>
  <div class="langs">${LANGS.map(([k,n])=>`<button class="go" lang="${k}" data-l="${k}">${n}</button>`).join("")}</div>`,emblem(0));
  main.querySelectorAll("[data-l]").forEach((b,i)=>b.onclick=()=>{S.lang=b.dataset.l;save();audio();bowl([264,297,352,396][i],.3,4);consent()})}

/* ---------- 1 consent ---------- */
function consent(){
  frame("Nausøta!",t("seek"),`<div class="sub"><p lang="x-sepula" class="line">Ej somon saukhiter dhessa obanad mudhus, saudarmer direktakobladad auna Sepula-Korona.</p>
  <p>${t("found")}</p></div>
  <button class="go" id="y">${t("me")}</button>`,emblem(0));
  $("#y").onclick=()=>{audio();bowl(264,.3,5);treaty()}}
function treaty(){
  frame("Aku",t("aku"),`<div class="sub"><p>${t("aku1")}</p>
  <p>${t("aku2")}</p></div>
  <button class="go" id="y">${t("yes")}</button><button class="by" id="n">${t("no")}</button>`,emblem(0));
  $("#y").onclick=async()=>{audio();await askMotion();stayAwake();pass(t("akuok"))};
  $("#n").onclick=()=>{frame("Naumeda",t("wait"),`<div class="sub"><p>${t("wait1")}</p></div><button class="go" id="b">${t("back")}</button>`,emblem(0));$("#b").onclick=treaty}}

/* ---------- 2 tuning: a hidden direction, screen towards the ground, found by ear ---------- */
function tuning(){
  frame("Sundad",t("sig"),`<div class="sub"><p>${t("sig1")}</p><p>${t("sig2")}</p></div>
  <p class="say" aria-live="polite"></p><button class="go" id="s">${t("listen")}</button><button class="by" id="f">${t("finger")}</button>`,`<canvas width="600" height="600"></canvas>`);
  const cv=$("#stage canvas"),x=cv.getContext("2d");let deg=180,hold=0,last=0,running=false,finger=false,seen=false,over=false,strike=0,step=0;
  const target=hiddenUp();tuning.target=target;
  const clearness=()=>Math.max(0,1-deg/110);
  const draw=ms=>{x.fillStyle="#000";x.fillRect(0,0,600,600);x.strokeStyle=C;x.lineWidth=7;x.lineCap="round";
    const c=deg<NEAR?1:clearness()*.8;x.beginPath();
    for(let i=0;i<=120;i++){const a=i/120*Math.PI*2,n=(Math.sin(i*12.9+ms*.013)*Math.sin(i*4.1-ms*.021)+Math.random()-.5)*95*(1-c),
      r=190+n,p=[300+r*Math.sin(a),300-r*Math.cos(a)];i?x.lineTo(...p):x.moveTo(...p)}
    x.closePath();x.globalAlpha=.35+.65*c;x.stroke();x.globalAlpha=1;
    if(hold>0){x.lineWidth=16;x.beginPath();x.arc(300,300,238,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.min(1,hold/HOLD));x.stroke()}
    x.fillStyle=C;x.beginPath();x.arc(300,300,14+36*c,0,7);x.fill()};
  draw(0);
  function start(){
    running=true;const a=audio();
    const buf=a.createBuffer(1,a.sampleRate*3,a.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    const ns=a.createBufferSource(),lp=a.createBiquadFilter(),ng=a.createGain();ns.buffer=buf;ns.loop=true;lp.type="bandpass";lp.frequency.value=420;lp.Q.value=.8;ng.gain.value=0;ns.connect(lp).connect(ng).connect(out);ns.start();
    const bowlRub=rubbed(out);
    onEnd(()=>{ng.gain.setTargetAtTime(0,a.currentTime,.1);setTimeout(()=>ns.stop(),2500);bowlRub.stop()});
    const SCALE=[176,198,220,264,297,352,396,440];
    loop(ms=>{if(over)return;const dt=last?Math.min(.1,(ms-last)/1000):0;last=ms;const c=clearness(),here=deg<NEAR;
      const r=rub(deg),inRim=1-Math.max(0,(RIM-deg)/RIM);bowlRub.set(r.vol,r.rough);
      lp.frequency.setTargetAtTime(300+500*(1-c),a.currentTime,.2);ng.gain.setTargetAtTime(here?0:.5*(1-c)+.03,a.currentTime,.15);
      strike-=dt;if(!here&&strike<=0){bowl(SCALE[Math.min(7,Math.floor(c*8.5))],(.12+.2*c)*inRim,1.2+1.6*(1-c));strike=1.7-1.25*c}
      if(here)hold+=dt;else hold=Math.max(0,hold-dt*1.2);
      if(here&&Math.floor(hold)>step){step=Math.floor(hold);bowl([330,396,440,528][Math.min(3,step-1)],.3,3);buzz(40)}
      if(hold<step)step=Math.floor(hold);
      say(here?"Badausskovdir. "+t("clear"):hold>.3?t("drift"):c>.55?t("near"):t("noise"));draw(ms);
      if(hold>=HOLD){over=true;buzz([80,80,160]);pass(t("sigok"))}})}
  $("#s").onclick=async()=>{if(running)return;audio();const ok=await askMotion();if(finger)return;$("#s").remove();
    listen(window,"deviceorientation",e=>{if(e.beta===null||finger)return;seen=true;deg=angleTo(upVector(e.beta,e.gamma),target)});
    start();later(ok?1800:300,()=>{if(!seen&&!finger&&!over)useFinger()})};
  function useFinger(){if(finger)return;finger=true;const b=$("#s");b&&b.remove();$("#f")&&$("#f").remove();
    $(".sub").innerHTML=`<p>${t("finger1")}</p>`;
    const tx=.2+Math.random()*.6,ty=.2+Math.random()*.6;
    const mv=e=>{const r=cv.getBoundingClientRect();deg=Math.hypot((e.clientX-r.left)/r.width-tx,(e.clientY-r.top)/r.height-ty)*190};
    listen(stage,"pointerdown",mv);listen(stage,"pointermove",mv);listen(stage,"pointerup",()=>deg=180);deg=180;
    if(!running)start()}
  $("#f").onclick=()=>{audio();useFinger()}}

/* ---------- 3 true or invented: seven notes drawn from the pool ---------- */
function facts(){
  let i=0,right=0,draw=[];
  const deal=()=>{i=0;right=0;draw=drawNotes(FACTS,S.seen||[]);facts.draw=draw;S.seen=[...(S.seen||[]).filter(k=>!draw.includes(k)),...draw].slice(-14);save();ask()};
  const ask=()=>{const f=FACTS[draw[i]],q=f[lang()];frame(i?"":"Ugdad au lougdum",t("truth"),
    `${i?"":`<div class="sub"><p>${t("truth1")}</p></div>`}<div class="two"><button class="go" data-a="1">${t("t")}</button><button class="go" data-a="0">${t("f")}</button></div>`,
    `<p class="fact">${q[0]}</p>`);
    main.querySelectorAll("[data-a]").forEach(b=>b.onclick=()=>{const ok=+b.dataset.a===f.t;audio();ok?yesSound():noSound();if(ok)right++;
      frame("","",`<div class="sub"><p>${ok?t("right"):t("wrong")} ${q[1]}</p></div><button class="go" id="n">${i<6?t("nnext"):t("nend")}</button>`,`<p class="fact" style="opacity:.45">${q[0]}</p>`);
      $("#n").onclick=()=>{i++;if(i<7)return ask();if(right>=5)return pass(t("truthok",right));
        frame("","",`<div class="sub"><p>${t("truthno")}</p></div><button class="go" id="r">${t("again")}</button>`,emblem(2));$("#r").onclick=deal}})};
  deal()}

/* ---------- 4 translation: his own sentence, typed, then three of ours on the same frame; the tiles are the hint ---------- */
const vary=(x,y)=>["Sata asher",x,"somon","dammer","fou vish","vadaurur","naf",y];
const SENTENCES=[["Sata asher","rødafladkhum","somon","dammer","fou vish","vadaurur","naf","mudh","Dharmamøln"],
  vary("omodatura","vardhunvadar-eshen"),vary("mudatarasopon","omovardhun"),vary("syrkunmatan","shaudang")];
function translation(){
  const k=S.url?Math.min(S.tr||0,3):0,WORDS=SENTENCES[k],V=k&&VARS[lang()][k-1],need=k?varied(k):THOUGHTS;   // S.tr = sentences done
  const means=k?[t("words")[0],V[0],...t("words").slice(2,7),V[1]]:t("words"),tiles=k?V[2]:t("tiles");let busy=false;
  frame(k?"":"Ganguglødad",t("tr"),`<div class="sub"><p id="how">${k?`${k+1} / 4. ${t("tr2")}`:t("tr1")}</p></div><textarea id="d" class="short" maxlength="300" autocapitalize="sentences" autocomplete="off" aria-label="${t("tr")}" placeholder="${t("trph")}"></textarea>
   <p class="say" aria-live="polite"></p><div class="tiles" id="left"></div><button class="go" id="c">${t("check")}</button><button class="by" id="h">${t("hint")}</button>`,
   `<p style="text-align:center;line-height:1.75;margin:0">${WORDS.map((w,i)=>`<button class="word" data-w="${i}" disabled>${w}</button>`).join(" ")}</p>`);
  stage.classList.add("free","low");const box=$("#d");
  stage.querySelectorAll(".word").forEach(b=>b.onclick=()=>{stage.querySelectorAll(".on").forEach(o=>o.classList.remove("on"));b.classList.add("on");tick();say(WORDS[b.dataset.w]+" = "+means[b.dataset.w])});
  $("#h").onclick=()=>{audio();tick();box.style.minHeight="0";box.style.height="56px";main.querySelectorAll("h1,.en").forEach(e=>e.remove());$("#h").remove();$("#how").textContent=t("hint1");stage.querySelectorAll(".word").forEach(b=>b.disabled=false);
    $("#left").innerHTML=tiles.map(w=>`<button class="tile">${w}</button>`).join("");
    main.querySelectorAll(".tile").forEach(b=>b.onclick=()=>{tick();box.value=(box.value.trim()+" "+b.textContent).trim()})};
  $("#c").onclick=async()=>{if(busy||!box.value.trim())return box.focus();busy=true;const ep=epoch;audio();box.blur();say(t("reading"));
    const n=thoughts(box.value,need).filter(Boolean).length,url=!k&&n===6?await unseal(LOCK,"SITE|YOU|PORTAL|HOLY|CLOUD|DHARMA"):null;busy=false;if(ep!==epoch)return;
    if(k?n<need.length:!url){noSound();return say(t("trn",n).replace("{m}",need.length))}
    if(k===3){S.tr=0;return pass(t("trend"))}
    if(url)S.url=url;S.tr=k+1;save();if(k){yesSound();return translation()}
    chord();frame("","",`<div class="sub"><p>${t("trok")}</p></div><button class="go" id="n">${t("trnx")}</button>`,emblem(3));$("#n").onclick=()=>{audio();translation()}}}

/* ---------- 5 leave the Earth ---------- */
const NEED=1.08;
function leave(){
  const board=y=>`<svg viewBox="0 90 300 85" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" aria-hidden="true"><g id="deck" style="transition:transform .18s ease-out"><path d="M62 118Q74 134 94 135H206Q226 134 238 118"/><circle cx="104" cy="149" r="8"/><circle cx="196" cy="149" r="8"/></g><path d="M20 166H280" stroke="${C}" stroke-width="3"/></svg>`;
  frame("Syrkunmatan",t("sk"),`<div id="meter" hidden><div class="sepula" id="let">${[..."SEPULA"].map(l=>`<b>${l}</b>`).join("")}</div>
   <div style="text-align:center;margin:14px 0"><span class="big" id="air">${num(0)}</span> <span style="color:${C}">/ ${num(NEED)} s</span></div></div><p class="say" aria-live="polite"></p>
   <div class="sub"><p id="txt">${t("sk1")}</p><p id="how">${t("sk2")}</p></div>
   <button class="go" id="s">${t("ready")}</button><button class="by" id="k">${t("knees")}</button>`,board());
  stage.classList.add("low");const m=new AirMeter();let seen=false,over=false;
  const show=v=>{$("#air").textContent=num(v);main.querySelectorAll("#let b").forEach((b,i)=>b.classList.toggle("on",v>=NEED*(i+1)/6-.001))};
  const deck=up=>{$("#deck").style.transform=up?"translateY(-70px) rotate(-7deg)":"";$("#deck").style.transformOrigin="50% 70%"};
  $("#s").onclick=async()=>{audio();const ok=await askMotion();$("#s").remove();$("#txt").remove();$("#how").textContent=t("hold");$("#meter").hidden=false;say(t("jump"));
    listen(window,"devicemotion",e=>{const a=e.accelerationIncludingGravity;if(!a||a.x===null||over||paused)return;seen=true;
      const q=e.rotationRate||{},r=m.feed(performance.now(),Math.hypot(a.x,a.y,a.z),[q.alpha,q.beta,q.gamma]);
      if(!r)return;if(r.type==="up")return deck(1);deck(0);if(r.type!=="land")return;
      bowl([264,330,396,440,528][Math.min(4,Math.floor(r.total/NEED*4))],.35,3);buzz(30);show(Math.min(9.99,r.total));
      say(`${num(r.air)} s. ${r.spin?t("spin",r.spin):t("land")[(m.done-1)%3]}`);
      if(r.total>=NEED){over=true;later(1500,()=>pass(t("skok",num(r.total))))}});
    later(ok?1800:300,()=>{if(!seen&&!over)say(t("nomove"))})};
  $("#k").onclick=()=>{over=true;audio();pass(t("kneesok"))}}

/* ---------- 6 dream ---------- */
function dream(){
  frame("Umun",t("dr"),`<div class="sub"><p>${t("dr1")}</p></div>
   <textarea id="d" maxlength="400" aria-label="${t("dr")}" placeholder="${t("drph")}"></textarea><button class="go" id="g">${t("send")}</button>`,emblem(5));
  $("#g").onclick=async()=>{const v=$("#d").value.trim();if(v.length<3)return $("#d").focus();audio();const ep=epoch;S.sign=seedOf(v);save();
    frame("","",`<p class="say">${t("dreaming")}</p>`);[176,220,264,330].forEach((h,i)=>setTimeout(()=>bowl(h,.22,4),i*480));await wait(2200);if(ep!==epoch)return;
    frame("","",`<div class="sub"><p class="seed">${seedLine()}</p><p>${t("seeds")[familyOf(S.sign)][3]}</p><p>${t("dr2")}</p></div>
     <button class="go" id="n">${t("take")}</button><button class="by" id="p">${t("save")}</button>`,signSVG(S.sign));
    $("#p").onclick=savePicture;$("#n").onclick=()=>pass(t("drok"))}}
const seedLine=()=>{const f=familyOf(S.sign),v=t("seeds")[f];return`${f.toUpperCase()} · ${v[0]} · ${v[1]} · ${v[2]}`};
function savePicture(){
  const im=new Image();im.onload=()=>{const c=document.createElement("canvas");c.width=c.height=1200;c.getContext("2d").drawImage(im,0,0,1200,1200);
    c.toBlob(async b=>{const f=new File([b],"umun.png",{type:"image/png"});
      if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]})}catch(e){}return}
      const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="umun.png";a.click()},"image/png")};
  im.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(signSVG(S.sign,1200))}

/* ---------- 7 OM ... HUM ---------- */
function chant(){
  frame("Om ... Hum",t("om"),`<div class="sub"><p id="txt">${t("om1")}</p></div>
   <p class="say" aria-live="polite"></p><button class="go" id="s">${t("omgo")}</button><button class="by" id="q">${t("omq")}</button>`,
   `<svg viewBox="0 0 300 300" fill="none" stroke="${C}"><circle id="halo" cx="150" cy="150" r="60" stroke-width="3" opacity=".6"/>
    <path d="M150 262A112 112 0 0 1 150 38" stroke-width="12" opacity=".16"/><path d="M150 38A112 112 0 0 1 150 262" stroke-width="12" opacity=".16"/>
    <path id="om" d="M150 262A112 112 0 0 1 150 38" stroke-width="12" pathLength="100" stroke-dasharray="0 200"/><path id="hum" d="M150 38A112 112 0 0 1 150 262" stroke-width="12" pathLength="100" stroke-dasharray="0 200"/>
    <circle cx="150" cy="150" r="30" fill="${C}" stroke="none"/></svg>`);
  const m=new ChantMeter();let on=false,over=false,level=0;
  const run=read=>{$("#s")&&$("#s").remove();on=true;
    loop(ms=>{if(over)return;const v=read();level+=((v?1:0)-level)*.12;const st=m.feed(ms,v),p=Math.min(100,m.sum/m.need*100);
      $("#om").setAttribute("stroke-dasharray",`${st?100:p} 200`);$("#hum").setAttribute("stroke-dasharray",`${st>2?100:st===2?p:0} 200`);
      $("#halo").setAttribute("r",60+30*level);say(["OM","Tøsh. "+t("sil"),"HUM",""][st]);
      if(st>=3){over=true;later(700,()=>{audio();pass(t("omok"))})}})};
  $("#s").onclick=async()=>{if(on)return;const a=audio("play-and-record");$("#s").disabled=true;
    try{const ms=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
      if(on){ms.getTracks().forEach(t=>t.stop());return}
      mic=true;audio();onEnd(()=>{mic=false;ms.getTracks().forEach(t=>t.stop());audio("playback")});
      const an=a.createAnalyser();an.fftSize=2048;a.createMediaStreamSource(ms).connect(an);const b=new Float32Array(2048);
      run(()=>{an.getFloatTimeDomainData(b);return voicedTone(b,a.sampleRate).voiced})}
    catch(e){$("#s")&&($("#s").disabled=false);say(t("deaf"))}};
  $("#q").onclick=()=>{audio();$("#q").remove();clear();let down=false;$("#txt").textContent=t("omf");
    listen(stage,"pointerdown",()=>down=true);listen(window,"pointerup",()=>down=false);listen(window,"pointercancel",()=>down=false);run(()=>down)}}

/* ---------- menu: the gate waits underneath, silent ---------- */
const GATES=[["Aku","aku"],["Sundad","sig"],["Ugdad au lougdum","truth"],["Ganguglødad","tr"],["Syrkunmatan","sk"],["Umun","dr"],["Om ... Hum","om"]];
const SITE="https://omsepulakoronahum.neocities.org/",INSTA="https://www.instagram.com/om_sepula_korona_hum/",box=$("#menu");
const pause=p=>{paused=p;if(AC)bus.gain.setTargetAtTime(p?0:1,AC.currentTime,.08)};
let trial;const hush=()=>{trial&&trial();trial=null};
function menu(sure=false){
  hush();const n=Math.min(7,S.gate),link=(u,x)=>`<a class="row" href="${u}" target="_blank" rel="noopener noreferrer">${x}<span aria-hidden="true">↗</span></a>`;
  box.setAttribute("aria-label",t("menu"));
  box.innerHTML=`<div class="top"><div class="em">${emblem(n)}</div><ol>${GATES.map(([s,k],i)=>i<n?`<li class="on">${s} <i>${t(k)}</i></li>`:"<li>…</li>").join("")}</ol><button class="x" id="mx" aria-label="${t("close")}">×</button></div>
   <div class="langs">${LANGS.map(([k,x])=>`<button class="go" lang="${k}" data-m="${k}" aria-pressed="${k===lang()}">${x}</button>`).join("")}</div>
   ${S.sign!==undefined?`<button class="row" id="ms">${t("sign")}: ${t("save").toLowerCase()}${signSVG(S.sign)}</button>`:""}
   <button class="row" id="mt">${t("snd")}</button><p class="note" id="mn" aria-live="polite"></p>
   ${link(SITE,"Om Sepula‑Korona Hum")}${link(INSTA,"Instagram")}
   ${sure?`<p class="note" style="margin-top:14px">${t("sure")}</p><div class="two"><button class="go" id="ry">${t("sureyes")}</button><button class="go" id="rn">${t("keep")}</button></div>`:`<button class="by" id="mr">${t("redo")}</button>`}`;
  if(!box.open)box.showModal();
  $("#mx").onclick=()=>box.close();
  box.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>{if(b.dataset.m!==lang()){S.lang=b.dataset.m;save();epoch++;show()}box.close()});
  if($("#ms"))$("#ms").onclick=savePicture;
  $("#mt").onclick=()=>{hush();audio();const r=rubbed(top_);r.set(.2,1);const k=[setTimeout(()=>r.set(.3,.5,.5),1300),setTimeout(()=>r.set(.34,0,.4),2600),setTimeout(()=>hush(),6000)];
    trial=()=>{k.forEach(clearTimeout);r.stop()};$("#mn").textContent=t("sndnote")};
  if(sure){$("#rn").onclick=()=>menu();$("#ry").onclick=()=>{S={gate:0,seen:S.seen};save();epoch++;show();box.close()};$("#ry").scrollIntoView()}else $("#mr").onclick=()=>menu(true)}
$("#open").onclick=()=>{pause(true);menu()};
box.addEventListener("close",()=>{hush();pause(false)});

/* ---------- crown and prize ---------- */
function crown(){
  S.armed=true;save();
  frame("Korona",t("cr"),`<div class="sub"><p>${t("cr1")}</p><p>${t("cr2")}</p></div>
   <button class="by" id="b">${t("crno")}</button>`,S.sign!==undefined?signSVG(S.sign):emblem(7));
  $("#b").onclick=()=>{audio();S.gate=8;save();show()}}
function prize(){
  const ok=/^https:\/\//.test(S.url||"");chord();
  frame("Vadaurur",t("po"),`<div class="sub"><p>${ok?t("po1"):t("po0")}</p></div>${ok?`<a class="go" id="go" style="text-align:center;text-decoration:none">${t("enter")}</a>`:""}<button class="by" id="z">${t("redo")}</button>`,emblem(7));
  if(ok)$("#go").href=S.url;$("#z").onclick=()=>{S={gate:0,seen:S.seen};save();show()}}

if(S.gate===7&&S.armed&&!dev){S.gate=8;save()}   // the tag was touched again
show();
