"use strict";
class AirMeter{
  constructor(){this.total=0;this.start=null;this.turn=[0,0,0];this.last=null;this.done=0;this.rest=false}
  feed(t,g,r=[0,0,0]){
    const dt=this.last===null?0:Math.min(100,t-this.last)/1000;this.last=t;
    if(this.start===null){
      if(g>7)this.rest=true;            // must have stood on Earth first
      if(this.rest&&g<4){this.start=t;this.turn=[0,0,0];return{type:"up"}}
      return null}
    for(let i=0;i<3;i++)this.turn[i]+=(r[i]||0)*dt;
    const air=(t-this.start)/1000;
    if(g>6.5||air>1.2){
      this.start=null;this.rest=false;
      if(air<0.1||air>1.2)return{type:"none"};
      this.total+=air;this.done++;
      const deg=Math.hypot(...this.turn);
      return{type:"land",air,total:this.total,spin:deg>=280?360:deg>=120?180:0}}
    return null}
}
class ChantMeter{
  constructor(need=2.5,pause=0.7){this.need=need;this.pause=pause;this.step=0;this.sum=0;this.quiet=0;this.last=null}
  feed(t,voiced){
    const dt=this.last===null?0:Math.min(200,t-this.last)/1000;this.last=t;
    if(this.step===1){this.quiet=voiced?0:this.quiet+dt;if(this.quiet>=this.pause){this.step=2;this.sum=0;this.quiet=0}}
    else if(this.step===0||this.step===2){
      if(voiced){this.sum+=dt;this.quiet=0}
      else{this.quiet+=dt;if(this.quiet>0.6)this.sum=Math.max(0,this.sum-dt)}
      if(this.sum>=this.need){this.step++;this.quiet=0}}
    return this.step}   // 0 OM, 1 pause, 2 HUM, 3 done
}
function voicedTone(buf,rate,floor=0.008){
  let e=0;for(const v of buf)e+=v*v;const rms=Math.sqrt(e/buf.length);
  if(rms<floor)return{voiced:false,rms,clarity:0,hz:0};
  const lo=Math.floor(rate/500),hi=Math.min(Math.floor(rate/70),buf.length>>1),n=buf.length-hi;
  let best=0,at=0;
  for(let lag=lo;lag<=hi;lag++){let s=0,a=0,b=0;
    for(let i=0;i<n;i+=2){const x=buf[i],y=buf[i+lag];s+=x*y;a+=x*x;b+=y*y}
    const c=s/(Math.sqrt(a*b)||1);if(c>best){best=c;at=lag}}
  return{voiced:best>0.8,rms,clarity:best,hz:at?rate/at:0}
}
function seedOf(text){let h=2166136261;for(const ch of text.normalize("NFC").toLowerCase().replace(/\s+/g," ").trim()){h^=ch.codePointAt(0);h=Math.imul(h,16777619)}return h>>>0}
function rng(a){return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const FAMILY=["om","hum","tram","hrih","ah"],familyOf=seed=>FAMILY[Math.floor(rng(seed)()*5)];
const VAJRA='<path d="M0 -12Q7 -7 0 -2Q-7 -7 0 -12M0 12Q7 7 0 2Q-7 7 0 12M0 -12V12"/>';
const EMBLEM={om:'<circle r="9"/><path d="M0 -9V9M-9 0H9M-6.4 -6.4L6.4 6.4M6.4 -6.4L-6.4 6.4"/>',hum:VAJRA,
 tram:'<path d="M0 -12C3 -6 8 -3 8 3A8 8 0 0 1 -8 3C-8 -3 -3 -6 0 -12Z"/><circle cy="3" r="2.6" fill="#6cfff3" stroke="none"/>',
 hrih:'<path d="M0 9Q-6 -1 0 -11Q6 -1 0 9M0 9Q-10 7 -10 -4Q-4 -3 0 9M0 9Q10 7 10 -4Q4 -3 0 9"/>',ah:VAJRA+'<g transform="rotate(90)">'+VAJRA+'</g>'};
function signSVG(seed,size=300){
  const R=rng(seed),fam=FAMILY[Math.floor(R()*5)],pick=a=>a[Math.floor(R()*a.length)],C="#6cfff3";
  const P=(r,deg)=>{const a=(deg-90)*Math.PI/180;return(r*Math.cos(a)).toFixed(1)+" "+(r*Math.sin(a)).toFixed(1)};
  const poly=(r,n,off=0)=>`<path d="M${Array.from({length:n},(_,i)=>P(r,off+i*360/n)).join("L")}Z"/>`;
  const at=(r,a,body,k=1)=>`<g transform="translate(${P(r,a)}) rotate(${a}) scale(${k})">${body}</g>`;
  const around=(n,off,f)=>Array.from({length:n},(_,i)=>f(off+i*360/n)).join("");
  let s="",glyph=.5;const em=EMBLEM[fam];
  const n=pick([8,12,16]),st=360/n;s+='<circle r="73"/>';
  const outer=pick(["flame","petal","ray","bead","wedge","gate"]);
  s+=around(n,0,a=>outer==="flame"?`<path d="M${P(73,a-st*.42)}Q${P(80,a-st*.1)} ${P(95,a+st*.12)}Q${P(84,a+st*.18)} ${P(73,a+st*.42)}"/>`:
    outer==="petal"?`<path d="M${P(73,a-st/2)}Q${P(92,a-st*.42)} ${P(94,a)}Q${P(92,a+st*.42)} ${P(73,a+st/2)}"/>`:
    outer==="ray"?`<path d="M${P(79,a)}L${P(94,a)}M${P(79,a+st/2)}L${P(85,a+st/2)}"/>`:
    outer==="bead"?at(84,a,'<circle r="5"/>')+at(84,a+st/2,`<circle r="1.8" fill="${C}" stroke="none"/>`):
    outer==="wedge"?`<path d="M${P(77,a)}L${P(94,a-st*.22)}L${P(94,a+st*.22)}Z" fill="${C}" stroke="none"/>`:
    `<path d="M${P(80,a-st*.3)}L${P(80,a+st*.3)}M${P(80,a-st*.3)}L${P(92,a-st*.3)}M${P(80,a)}L${P(92,a)}M${P(80,a+st*.3)}L${P(92,a+st*.3)}"/>`);
  const frame=pick(["square","up","down","hexagram","octagram","lotus","circle"]);
  if(frame==="square"){s+='<path d="M-10 -40V-48H-17V-55H17V-48H10V-40H40V-10H48V-17H55V17H48V10H40V40H10V48H17V55H-17V48H-10V40H-40V10H-48V17H-55V-17H-48V-10H-40V-40Z"/>'+around(4,45,a=>at(62,a,em,.62));glyph=.56}
  if(frame==="up"||frame==="down"){const o=frame==="up"?0:180;s+=poly(73,3,o)+around(3,o+60,a=>at(54,a,em,1.05))+`<circle cy="0" r="35" stroke-width="1.6"/>`;glyph=.46}
  if(frame==="hexagram"){s+=poly(73,3)+poly(73,3,180)+around(6,30,a=>at(59,a,em,.68));glyph=.48}
  if(frame==="octagram"){s+=poly(73,4)+poly(73,4,45)+around(4,22.5,a=>at(63,a,`<circle r="2.4" fill="${C}" stroke="none"/>`)+at(63,a+45,`<circle r="2.4" fill="${C}" stroke="none"/>`))+`<circle r="44" stroke-width="1.6"/>`;glyph=.6}
  if(frame==="lotus"){const m=pick([5,6,8]),q=360/m;s+=around(m,0,a=>`<path d="M${P(34,a-q*.4)}Q${P(58,a-q*.46)} ${P(70,a)}Q${P(58,a+q*.46)} ${P(34,a+q*.4)}"/>`+(m<8?at(50,a,em,.72):""))+'<circle r="33"/>';glyph=.44}
  if(frame==="circle"){const m=pick([3,4,6,8]);s+='<circle r="42"/>'+around(m,0,a=>at(57.5,a,em,.9))+(m<8?around(m,180/m,a=>`<path d="M${P(42,a)}L${P(73,a)}" stroke-width="2"/>`):"");glyph=.56}
  return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200" width="${size}" height="${size}" role="img"><rect x="-100" y="-100" width="200" height="200" fill="#000"/><g fill="none" stroke="${C}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${s}</g><path transform="scale(${glyph})" d="${GLYPH[fam]}" fill="${C}"/></svg>`
}
function upVector(beta,gamma){const b=beta*Math.PI/180,g=gamma*Math.PI/180;return[-Math.cos(b)*Math.sin(g),Math.sin(b),Math.cos(b)*Math.cos(g)]}
const HOLD=4,NEAR=9,RIM=40;
function rub(deg){if(deg<NEAR)return{vol:.34,rough:0};const n=Math.max(0,(RIM-deg)/(RIM-NEAR));return{vol:.25*n,rough:.2+.8*(1-n)}}
const angleTo=(u,v)=>Math.acos(Math.max(-1,Math.min(1,u[0]*v[0]+u[1]*v[1]+u[2]*v[2])))*180/Math.PI;
function hiddenUp(r=Math.random){const lean=(20+25*r())*Math.PI/180,to=r()*2*Math.PI;return[Math.sin(lean)*Math.cos(to),Math.sin(lean)*Math.sin(to),-Math.cos(lean)]}
const plain=t=>t.toLowerCase().replace(/ł/g,"l").replace(/ø/g,"o").replace(/ð/g,"d").replace(/æ/g,"ae").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z]+/g," ").trim();
const THOUGHTS=[/\b(stron|witryn|web ?site|web ?page|site\b|page\b|hjemmesid|webside|side\b|heimasid|netsid)/,/\b(was|wam|ciebie|tobie|ci|you|jer|dig|tykkum|taer|teg|tykur)\b/,/(portal|\bbram|\bwrot|\bgate|\bport\b|\bgatt)/,/\b(swie?t|swiat[yl]|holy|sacred|splendid|hellig|fantastisk|heilag)/,/(chmur|\boblok|cloud|sky|skyggj)/,/dharm/];
const thoughts=(t,list=THOUGHTS)=>{const p=plain(t);return list.map(r=>r.test(p))};
const PAIRS=[[/(slowni|dictionar|lexicon|ordbog|ordabok)/,/(stat(ek|k)|ship|vessel|pojazd|skib|skip)/],
  [/(komputer|computer|maszyn|machine|maskin|telda|teldu)/,/(wszechswi|kosmos|cosmos|univers|alheim|rummet|\bspace)/],
  [/(deskorol|\bdesk|skate|rullubret|rullebraet)/,/(nieb|\bsky|\bskies|heaven|himm|himl|himin)/]];
const varied=k=>[PAIRS[k-1][0],THOUGHTS[1],THOUGHTS[2],PAIRS[k-1][1]];
function drawNotes(facts,seen=[],r=Math.random){
  const mix=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  const nt=r()<.5?3:4,take=(t,k)=>{const all=facts.map((f,i)=>i).filter(i=>facts[i].t===t),fresh=all.filter(i=>!seen.includes(i));return[...mix(fresh),...mix(all.filter(i=>seen.includes(i)))].slice(0,k)};
  return mix([...take(1,nt),...take(0,7-nt)])}
async function unseal(lock,answer){
  if(!lock||!lock.ct)return null;
  const hex=h=>Uint8Array.from(h.match(/../g),x=>parseInt(x,16)),ct=hex(lock.ct);
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(answer),"PBKDF2",false,["deriveBits"]);
  const out=new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:hex(lock.salt),iterations:lock.n},key,(16+ct.length)*8));
  if(!hex(lock.check).every((v,i)=>v===out[i]))return null;
  return new TextDecoder().decode(ct.map((v,i)=>v^out[16+i]))
}
