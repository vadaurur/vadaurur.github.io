"use strict";
const $=s=>document.querySelector(s),stage=$("#stage"),main=$("#main"),C="#6cfff3";
const NUM=["ea","tau","tase","fjo","fomon","seren","sepula"];
let S={gate:0};try{S=Object.assign(S,JSON.parse(localStorage.vadaurur||"{}"))}catch(e){}
const save=()=>{try{localStorage.vadaurur=JSON.stringify(S)}catch(e){}};
const dev=location.hash.match(/^#gate=([0-8])$/);if(dev)S.gate=+dev[1];
if(location.hash==="#reset"){S={gate:0};save()}
const wait=ms=>new Promise(r=>setTimeout(r,ms));

/* ---------- emblem: one piece per gate ---------- */
const PIECES=['<path d="M50 61V88"/>','<path d="M50 12V39"/>','<path d="M50 12A38 38 0 0 1 88 50"/>','<path d="M88 50A38 38 0 0 1 50 88"/>',
 '<path d="M50 88A38 38 0 0 1 12 50"/>','<path d="M12 50A38 38 0 0 1 50 12"/>','<circle cx="50" cy="50" r="13" fill="currentColor" stroke="none"/>'];
const emblem=n=>`<svg viewBox="0 0 100 100" fill="none" stroke-width="8" aria-hidden="true">${PIECES.map((p,i)=>`<g stroke="currentColor" style="color:${i<n?C:"#122b29"}">${p}</g>`).join("")}</svg>`;

/* ---------- sound ---------- */
let AC,out;
function audio(mode="playback"){
  try{if(navigator.audioSession)navigator.audioSession.type=mode}catch(e){}
  if(!AC){AC=new(window.AudioContext||window.webkitAudioContext)();out=AC.createGain();out.gain.value=.5;out.connect(AC.destination)}
  AC.resume&&AC.resume();return AC}
function ping(hz,len=.5,vol=.3){if(!AC)return;const o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime;
  o.frequency.value=hz;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.02);g.gain.exponentialRampToValueAtTime(.001,t+len);
  o.connect(g).connect(out);o.start(t);o.stop(t+len)}
const chord=()=>[216,324,432,648].forEach((h,i)=>setTimeout(()=>ping(h,1.8,.2),i*110));

/* ---------- sensors: iOS asks once per visit, always after a tap ---------- */
async function askMotion(){
  const asks=[window.DeviceMotionEvent,window.DeviceOrientationEvent].filter(E=>E&&E.requestPermission).map(E=>E.requestPermission().catch(()=>"denied"));
  const a=await Promise.all(asks);return a.every(x=>x==="granted")}
let awake;const stayAwake=()=>{try{navigator.wakeLock&&navigator.wakeLock.request("screen").then(w=>awake=w,()=>{})}catch(e){}};

/* ---------- frame ---------- */
let cleanup=[];
const onEnd=f=>cleanup.push(f);
const listen=(t,e,f,o)=>{t.addEventListener(e,f,o);onEnd(()=>t.removeEventListener(e,f,o))};
function loop(f){let on=true;const step=t=>{if(on){f(t);requestAnimationFrame(step)}};requestAnimationFrame(step);onEnd(()=>on=false)}
function clear(){cleanup.forEach(f=>f());cleanup=[]}
function frame(title,en,html,art=""){
  clear();stage.className="";stage.innerHTML=art;
  main.innerHTML=(title?`<h1 lang="x-sepula">${title}</h1><p class="en">${en}</p>`:"")+html;
  $("#mark").innerHTML=S.gate?emblem(Math.min(7,S.gate)):"";
  $("#count").textContent=S.gate>0&&S.gate<7?`${NUM[S.gate]} / sepula`:"";scrollTo(0,0)}
const say=t=>{const e=$(".say");if(e)e.textContent=t};
async function pass(line){
  const at=S.gate;S.gate=at+1;save();chord();
  frame("","",`<div class="sub"><p>${line}</p></div><button class="go" id="n">${S.gate<7?"Następna brama":"Dalej"}</button>`,emblem(S.gate));
  $("#n").onclick=()=>show()}
function show(){[consent,tuning,facts,translation,leave,dream,chant,crown,prize][S.gate]()}

/* ---------- 1 consent ---------- */
function consent(){
  frame("Nausøta!","szukajcie",`<div class="sub"><p lang="x-sepula" class="line">Ej somon saukhiter dhessa obanad mudhus, saudarmer direktakobladad auna Sepula-Korona.</p>
  <p>Kto znajdzie ten potężny przedmiot, nawiąże bezpośredni kontakt z Sepula‑Koroną.</p></div>
  <button class="go" id="y">To ja. Znalazłem.</button>`,emblem(0));
  $("#y").onclick=()=>{audio();ping(216,1.2,.2);treaty()}}
function treaty(){
  frame("Aku","tak, zgoda",`<div class="sub"><p>Przed tobą siedem bram. Żadnej nie otworzymy bez twojej dobrowolnej zgody.</p>
  <p>Bramy będą czuły ruch telefonu, a ostatnia posłucha twojego głosu. Nic, co tu zrobisz ani powiesz, nie opuści telefonu.</p></div>
  <button class="go" id="y">Aku. Zgadzam się.</button><button class="by" id="n">Nie teraz</button>`,emblem(0));
  $("#y").onclick=async()=>{audio();await askMotion();stayAwake();pass("Zgoda przyjęta. Włącz dźwięk i stań tam, gdzie masz trochę miejsca.")};
  $("#n").onclick=()=>{frame("Naumeda","poczekaj",`<div class="sub"><p>Szanujemy to. Przedmiot poczeka. Jest w tym dobry.</p></div><button class="go" id="b">Wróć</button>`,emblem(0));$("#b").onclick=treaty}}

/* ---------- 2 tuning, then hold it level ---------- */
function tuning(){
  frame("Sundad","sygnał",`<div class="sub"><p>Ktoś nadaje. Przechylaj telefon powoli, w każdą stronę, aż szum ucichnie. Potem trzymaj go równo, jak deskę pod stopami.</p></div>
  <p class="say" aria-live="polite"></p><button class="go" id="s">Nasłuchuj</button><button class="by" id="f">Wolę stroić palcem</button>`,`<canvas width="600" height="600"></canvas>`);
  const cv=$("#stage canvas"),x=cv.getContext("2d");let off=1,hold=0,last=0,running=false,finger=false,seen=false,over=false;
  const draw=t=>{x.fillStyle="#000";x.fillRect(0,0,600,600);x.strokeStyle=C;x.lineWidth=7;x.lineCap="round";
    const clear=1-Math.min(1,off);x.beginPath();
    for(let i=0;i<=120;i++){const a=i/120*Math.PI*2,n=(Math.sin(i*12.9+t*.013)*Math.sin(i*4.1-t*.021)+Math.random()-.5)*95*(1-clear),
      r=190+n,p=[300+r*Math.sin(a),300-r*Math.cos(a)];i?x.lineTo(...p):x.moveTo(...p)}
    x.closePath();x.globalAlpha=.35+.65*clear;x.stroke();x.globalAlpha=1;
    if(hold>0){x.lineWidth=16;x.beginPath();x.arc(300,300,238,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.min(1,hold/7));x.stroke()}
    x.fillStyle=C;x.beginPath();x.arc(300,300,14+36*clear,0,7);x.fill()};
  draw(0);
  function start(){
    running=true;const a=audio();
    const buf=a.createBuffer(1,a.sampleRate*2,a.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    const ns=a.createBufferSource(),ng=a.createGain(),tg=a.createGain();ns.buffer=buf;ns.loop=true;ng.gain.value=0;tg.gain.value=0;
    ns.connect(ng).connect(out);tg.connect(out);ns.start();
    const os=[216,324,432].map(h=>{const o=a.createOscillator();o.frequency.value=h;o.connect(tg);o.start();return o});
    onEnd(()=>{ng.gain.setTargetAtTime(0,a.currentTime,.1);tg.gain.setTargetAtTime(0,a.currentTime,.3);setTimeout(()=>{ns.stop();os.forEach(o=>o.stop())},1500)});
    loop(t=>{const dt=last?Math.min(.1,(t-last)/1000):0;last=t;const clear=1-Math.min(1,off);
      ng.gain.setTargetAtTime(.28*(1-clear)**1.5,a.currentTime,.08);tg.gain.setTargetAtTime(.2*clear**3,a.currentTime,.08);
      if(off<.17)hold+=dt;else hold=Math.max(0,hold-dt*1.5);
      say(off<.17?"Badausskovdir. Czysto. Trzymaj.":hold>0?"Dryfujesz.":off<.45?"Coś tam jest.":"Szum.");draw(t);
      if(hold>=7&&!over){over=true;pass("Sygnał odebrany.")}})}
  $("#s").onclick=async()=>{if(running)return;audio();const ok=await askMotion();$("#s").remove();
    listen(window,"deviceorientation",e=>{if(e.beta===null||finger)return;seen=true;off=Math.hypot(e.beta,e.gamma)/45});
    start();setTimeout(()=>{if(!seen&&!finger&&!over)useFinger()},ok?1800:300)};
  function useFinger(){if(finger)return;finger=true;const b=$("#s");b&&b.remove();$("#f")&&$("#f").remove();
    $(".sub").innerHTML="<p>Przesuwaj palec powoli po okręgu, aż szum ucichnie. Potem go zatrzymaj.</p>";
    const tx=.25+Math.random()*.5,ty=.25+Math.random()*.5;
    const mv=e=>{const r=cv.getBoundingClientRect();off=Math.hypot((e.clientX-r.left)/r.width-tx,(e.clientY-r.top)/r.height-ty)*2.2};
    listen(stage,"pointerdown",mv);listen(stage,"pointermove",mv);listen(stage,"pointerup",()=>off=1);
    if(!running){start()}}
  $("#f").onclick=()=>{audio();useFinger()}}

/* ---------- 3 true or invented ---------- */
const FACTS=[
 ["W polskiej wsi stoi pomnik lądowania UFO.",1,"Emilcin. Kamień pamięta 10 maja 1978 roku."],
 ["Pierwszą deskorolkę opatentował w 1921 roku buddyjski mnich z Kioto.",0,"To zmyśliliśmy. Szkoda, że to nieprawda."],
 ["Japońska cesarzowa zamówiła kiedyś milion małych drewnianych pagód, każdą z drukowaną modlitwą w środku.",1,"Cesarzowa Shōtoku, VIII wiek. Tysiące z nich istnieją do dziś."],
 ["Pałac Kultury w Warszawie ma zamknięte piętro, gotowe na gości z innych planet.",0,"Zmyślone. Pytaliśmy. Odmówili."],
 ["Polski astronom ogłosił, że razem z Księżycem wędrują obłoki pyłu. Noszą jego nazwisko.",1,"Kazimierz Kordylewski, 1961. Wasi uczeni wciąż się o nie spierają."],
 ["Na Islandii nie wolno zbudować drogi, dopóki planów nie podpisze urzędowy elf.",0,"Zmyślone. Elfy nie lubią papierów."],
 ["W Tybecie jest święta góra, na którą nie wolno wchodzić. Pielgrzymi obchodzą ją dookoła.",1,"Kailash. Jedno okrążenie to około trzech dni pieszo."]];
function facts(){
  let i=0,right=0;
  const ask=()=>{const f=FACTS[i];frame(i?"":"Ugdad au lougdum","prawda i zmyślenie",
    `${i?"":'<div class="sub"><p>Badamy waszą planetę. Część naszych notatek jest prawdziwa, część zmyśliliśmy. Umiesz je jeszcze odróżnić?</p></div>'}<div class="two"><button class="go" data-a="1">Prawda</button><button class="go" data-a="0">Zmyślenie</button></div>`,
    `<p class="fact">${f[0]}</p>`);
    main.querySelectorAll("[data-a]").forEach(b=>b.onclick=()=>{const ok=+b.dataset.a===f[1];audio();ping(ok?432:180,.6);if(ok)right++;
      frame("","",`<div class="sub"><p>${ok?"Tak.":"Nie."} ${f[2]}</p></div><button class="go" id="n">${i<6?"Następna notatka":"Koniec notatek"}</button>`,`<p class="fact" style="opacity:.45">${f[0]}</p>`);
      $("#n").onclick=()=>{i++;if(i<7)return ask();if(right>=5)return pass(`${right} na 7. Jeszcze umiesz. Z każdym rokiem jest trudniej.`);
        i=0;right=0;frame("","",`<div class="sub"><p>Za mało. Brama prosi o pięć z siedmiu. Teraz znasz już nasze notatki.</p></div><button class="go" id="r">Jeszcze raz</button>`,emblem(2));$("#r").onclick=ask}})};
  ask()}

/* ---------- 4 translation: his own sentence ---------- */
const WORDS=[["Sata asher","to jest"],["rødafladkhum","strona internetowa"],["somon","który, kto"],["dammer","stanowić"],["fou vish","dla was"],["vadaurur","portal, brama"],["naf","do"],["mudh","świetny, święty"],["Dharmamøln","Chmura Dharmy"]];
const TILES=["portal","to jest","Chmury Dharmy","dla was","strona internetowa","do świętej","która stanowi"];
function translation(){
  let put=[],tries=0,busy=false;
  frame("Ganguglødad","tłumaczenie",`<div class="sub"><p>Znasz to zdanie. Ułóż je po polsku, w tej samej kolejności. Słowa zdradzą znaczenie, gdy ich dotkniesz.</p></div>
   <p class="say" aria-live="polite"></p><div class="tiles" id="put"></div><div class="tiles" id="left"></div>`,
   `<p style="text-align:center;line-height:1.75;margin:0">${WORDS.map((w,i)=>`<button class="word" data-w="${i}">${w[0]}</button>`).join(" ")}</p>`);
  stage.classList.add("free");stage.style.minHeight="120px";onEnd(()=>stage.style.minHeight="");
  stage.querySelectorAll(".word").forEach(b=>b.onclick=()=>{stage.querySelectorAll(".on").forEach(o=>o.classList.remove("on"));b.classList.add("on");say(WORDS[b.dataset.w].join(" = "))});
  const draw=()=>{$("#put").innerHTML=put.map(t=>`<button class="tile" style="border-color:${C}" data-r="${t}">${TILES[t]}</button>`).join("");
    $("#left").innerHTML=TILES.map((t,i)=>put.includes(i)?"":`<button class="tile" data-p="${i}">${t}</button>`).join("");
    main.querySelectorAll("[data-p]").forEach(b=>b.onclick=()=>{if(!busy){put.push(+b.dataset.p);audio();ping(260+put.length*40,.25,.2);draw();check()}});
    main.querySelectorAll("[data-r]").forEach(b=>b.onclick=()=>{if(!busy){put=put.filter(t=>t!==+b.dataset.r);draw()}})};
  const check=async()=>{if(put.length<7)return;busy=true;say("Brama czyta...");
    const url=await unseal(LOCK,put.map(t=>TILES[t]).join("|"));busy=false;
    if(url){S.url=url;save();return pass("Strona, która jest portalem. To zdanie jest twoje. My tylko je zbudowaliśmy.")}
    tries++;ping(180,.6);say(tries<2?"Jeszcze nie. Dotknięty kafelek się cofnie.":"Jeszcze nie. Idź za słowami Sepuli od lewej do prawej.")};
  draw()}

/* ---------- 5 leave the Earth ---------- */
const NEED=1.08;
function leave(){
  const board=y=>`<svg viewBox="0 90 300 85" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" aria-hidden="true"><g id="deck" style="transition:transform .18s ease-out"><path d="M62 118Q74 134 94 135H206Q226 134 238 118"/><circle cx="104" cy="149" r="8"/><circle cx="196" cy="149" r="8"/></g><path d="M20 166H280" stroke="${C}" stroke-width="3"/></svg>`;
  frame("Syrkunmatan","deskorolka",`<div id="meter" hidden><div class="sepula" id="let">${[..."SEPULA"].map(l=>`<b>${l}</b>`).join("")}</div>
   <div style="text-align:center;margin:14px 0"><span class="big" id="air">0,00</span> <span style="color:${C}">/ 1,08 s</span></div></div><p class="say" aria-live="polite"></p>
   <div class="sub"><p id="txt">Obserwujemy, jak wasz lud ćwiczy opuszczanie planety na małych drewnianych deskach. Próby są krótkie. Szanujemy wytrwałość.</p><p id="how">Zbierz 1,08 sekundy nieważkości. Bez deski. Trzymaj telefon mocno i nie rzucaj nim.</p></div>
   <button class="go" id="s">Gotowe</button><button class="by" id="k">Moje kolana należą do Ziemi</button>`,board());
  stage.classList.add("low");const m=new AirMeter();let seen=false,over=false;
  const show=t=>{$("#air").textContent=t.toFixed(2).replace(".",",");main.querySelectorAll("#let b").forEach((b,i)=>b.classList.toggle("on",t>=NEED*(i+1)/6-.001))};
  const deck=up=>{$("#deck").style.transform=up?"translateY(-70px) rotate(-7deg)":"";$("#deck").style.transformOrigin="50% 70%"};
  $("#s").onclick=async()=>{audio();const ok=await askMotion();$("#s").remove();$("#txt").remove();$("#how").textContent="Trzymaj telefon mocno, obiema rękami.";$("#meter").hidden=false;say("Skacz.");
    listen(window,"devicemotion",e=>{const a=e.accelerationIncludingGravity;if(!a||a.x===null||over)return;seen=true;
      const q=e.rotationRate||{},r=m.feed(performance.now(),Math.hypot(a.x,a.y,a.z),[q.alpha,q.beta,q.gamma]);
      if(!r)return;if(r.type==="up")return deck(1);deck(0);if(r.type!=="land")return;
      ping(300+240*Math.min(1,r.total/NEED),.5);show(Math.min(9.99,r.total));
      const words=["Lądowanie. Ziemia przyjęła cię z powrotem.","Jeszcze raz. Ziemia zaczyna się przyzwyczajać.","Grawitacja cię zauważyła."];
      say(`${r.air.toFixed(2).replace(".",",")} s. ${r.spin?r.spin+"! Tego nie przewidzieliśmy.":words[(m.done-1)%3]}`);
      if(r.total>=NEED){over=true;setTimeout(()=>pass(`Przez ${r.total.toFixed(2).replace(".",",")} sekundy nie należałeś do Ziemi.`),1500)}});
    setTimeout(()=>{if(!seen&&!over)say("Ten telefon nie czuje ruchu. Wybierz zdanie poniżej.")},ok?1800:300)};
  $("#k").onclick=()=>{over=true;audio();pass("Przyjęte. Ktoś musi trzymać tę planetę na miejscu.")}}

/* ---------- 6 dream ---------- */
function dream(){
  frame("Umun","sen",`<div class="sub"><p>Opowiedz nam sen, jednym zdaniem. Odpowiemy znakiem.</p></div>
   <textarea id="d" maxlength="400" aria-label="Twój sen" placeholder="Śniło mi się, że..."></textarea><button class="go" id="g">Wyślij sen</button>`,emblem(5));
  $("#g").onclick=async()=>{const v=$("#d").value.trim();if(v.length<3)return $("#d").focus();audio();S.sign=seedOf(v);save();
    frame("","",`<p class="say">Śnimy go razem z tobą...</p>`);[216,243,288,324].forEach((h,i)=>setTimeout(()=>ping(h,1.4,.2),i*450));await wait(2200);
    frame("","",`<div class="sub"><p>Ten znak należy do twojego snu. Ten sam sen zawsze budzi ten sam znak. Słów nie zapisujemy.</p></div>
     <button class="go" id="n">Przyjmij znak</button><button class="by" id="p">Zapisz jako obraz</button>`,signSVG(S.sign));
    $("#p").onclick=savePicture;$("#n").onclick=()=>pass("Znak jest twój. Jeszcze się spotkacie.")}}
function savePicture(){
  const im=new Image();im.onload=()=>{const c=document.createElement("canvas");c.width=c.height=1200;c.getContext("2d").drawImage(im,0,0,1200,1200);
    c.toBlob(async b=>{const f=new File([b],"umun.png",{type:"image/png"});
      if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]})}catch(e){}return}
      const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="umun.png";a.click()},"image/png")};
  im.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(signSVG(S.sign,1200))}

/* ---------- 7 OM ... HUM ---------- */
function chant(){
  frame("Om ... Hum","mantra",`<div class="sub"><p id="txt">Ostatnia brama słucha głosu. Jedno długie OM. Chwila ciszy. Jedno długie HUM.</p></div>
   <p class="say" aria-live="polite"></p><button class="go" id="s">Jestem gotowy</button><button class="by" id="q">Wolę w ciszy, palcem</button>`,
   `<svg viewBox="0 0 300 300" fill="none" stroke="${C}"><circle id="halo" cx="150" cy="150" r="60" stroke-width="3" opacity=".6"/>
    <path d="M150 262A112 112 0 0 1 150 38" stroke-width="12" opacity=".16"/><path d="M150 38A112 112 0 0 1 150 262" stroke-width="12" opacity=".16"/>
    <path id="om" d="M150 262A112 112 0 0 1 150 38" stroke-width="12" pathLength="100" stroke-dasharray="0 200"/><path id="hum" d="M150 38A112 112 0 0 1 150 262" stroke-width="12" pathLength="100" stroke-dasharray="0 200"/>
    <circle cx="150" cy="150" r="30" fill="${C}" stroke="none"/></svg>`);
  const m=new ChantMeter();let on=false,over=false,level=0;
  const run=read=>{$("#s")&&$("#s").remove();on=true;
    loop(t=>{if(over)return;const v=read();level+=((v?1:0)-level)*.12;const st=m.feed(t,v),p=Math.min(100,m.sum/m.need*100);
      $("#om").setAttribute("stroke-dasharray",`${st?100:p} 200`);$("#hum").setAttribute("stroke-dasharray",`${st>2?100:st===2?p:0} 200`);
      $("#halo").setAttribute("r",60+30*level);say(["OM","Tøsh. Cisza...","HUM",""][st]);
      if(st>=3){over=true;setTimeout(()=>{audio();pass("OM ... HUM. Słyszeliśmy cię.")},700)}})};
  $("#s").onclick=async()=>{if(on)return;const a=audio("play-and-record");$("#s").disabled=true;
    try{const ms=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
      if(on){ms.getTracks().forEach(t=>t.stop());return}
      onEnd(()=>{ms.getTracks().forEach(t=>t.stop());audio("playback")});
      const an=a.createAnalyser();an.fftSize=2048;a.createMediaStreamSource(ms).connect(an);const b=new Float32Array(2048);
      run(()=>{an.getFloatTimeDomainData(b);return voicedTone(b,a.sampleRate).voiced})}
    catch(e){$("#s")&&($("#s").disabled=false);say("Nie słyszymy cię. Spróbuj w ciszy, palcem.")}};
  $("#q").onclick=()=>{audio();$("#q").remove();clear();let down=false;$("#txt").textContent="Przytrzymaj okrąg przez ciche OM. Puść. Potem przytrzymaj go znowu przez HUM.";
    listen(stage,"pointerdown",()=>down=true);listen(window,"pointerup",()=>down=false);listen(window,"pointercancel",()=>down=false);run(()=>down)}}

/* ---------- crown and prize ---------- */
function crown(){
  S.armed=true;save();
  frame("Korona","korona",`<div class="sub"><p>Siedem bram otwartych. Zostało jedno dotknięcie.</p><p>Wróć do przedmiotu i jeszcze raz przyłóż górę telefonu do jego korony.</p></div>
   <button class="by" id="b">Korona nie odpowiada</button>`,S.sign!==undefined?signSVG(S.sign):emblem(7));
  $("#b").onclick=()=>{audio();S.gate=8;save();show()}}
function prize(){
  const ok=/^https:\/\//.test(S.url||"");chord();
  frame("Vadaurur","portal",`<div class="sub"><p>${ok?"Portal jest otwarty. Ktoś po drugiej stronie mówi twoim językiem.":"Portal jest otwarty, ale druga strona dopiero się budzi. Wróć niedługo."}</p></div>${ok?'<a class="go" id="go" style="text-align:center;text-decoration:none">Wejdź</a>':""}<button class="by" id="z">Przejdź bramy od nowa</button>`,emblem(7));
  if(ok)$("#go").href=S.url;$("#z").onclick=()=>{S={gate:0};save();show()}}

if(S.gate===7&&S.armed&&!dev){S.gate=8;save()}   // the tag was touched again
show();
