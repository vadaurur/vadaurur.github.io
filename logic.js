// Pure parts, no page access: tested by test.py.
"use strict";
// Air time from the phone's motion sensor: in free fall it reads close to zero.
class AirMeter{
  constructor(){this.total=0;this.start=null;this.turn=[0,0,0];this.last=null;this.done=0;this.rest=false}
  // t in ms, g = size of acceleration including gravity (m/s2), r = rotation rate in deg/s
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
// OM, pause, HUM. Short breaks inside a tone are forgiven.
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
// Is there a steady human tone (70-500 Hz) in this piece of sound?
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
// The same dream always gives the same sign.
function seedOf(text){let h=2166136261;for(const ch of text.normalize("NFC").toLowerCase().replace(/\s+/g," ").trim()){h^=ch.codePointAt(0);h=Math.imul(h,16777619)}return h>>>0}
function rng(a){return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function signSVG(seed,size=300){
  const R=rng(seed),pick=a=>a[Math.floor(R()*a.length)],C="#6cfff3";
  const P=(r,deg)=>{const a=(deg-90)*Math.PI/180;return[(100+r*Math.cos(a)).toFixed(1),(100+r*Math.sin(a)).toFixed(1)]};
  const arc=(r,a,b)=>{const[p,q]=[P(r,a),P(r,b)];return`<path d="M${p}A${r} ${r} 0 ${b-a>180?1:0} 1 ${q}"/>`};
  const dot=(r,a,s)=>{const p=P(r,a);return`<circle cx="${p[0]}" cy="${p[1]}" r="${s}" fill="${C}" stroke="none"/>`};
  const ring=(r,a,s)=>{const p=P(r,a);return`<circle cx="${p[0]}" cy="${p[1]}" r="${s}" fill="#000"/>`};
  const line=(r1,a1,r2,a2)=>`<path d="M${P(r1,a1)}L${P(r2,a2)}"/>`;
  const n=pick([3,4,5,6,7,7,8]),st=360/n,ro=54+Math.floor(R()*12),off=R()<.35?st/2:0,alt=pick(["same","same","dot","tick"]);let s="";
  const shell=pick(["ring","ring","broken","double","open"]);
  if(shell==="ring"||shell==="double")s+=`<circle cx="100" cy="100" r="${ro}"/>`;
  if(shell==="double")s+=`<circle cx="100" cy="100" r="${ro-10}" stroke-width="2"/>`;
  if(shell==="broken")for(let i=0;i<n;i++)s+=arc(ro,i*st+st*.14,(i+1)*st-st*.14);
  if(shell==="open")s+=arc(ro,28,332);
  const outer=pick(["ray","raydot","wedge","comb","moon","wave"]);
  for(let i=0;i<n;i++){const a=i*st+off,o=ro+8,h=a+st/2;
    if(alt==="dot"&&outer!=="wave")s+=dot(o+5,h,3.2);
    if(alt==="tick"&&outer!=="wave")s+=line(o,h,o+8,h);
    if(outer==="ray")s+=line(o,a,o+18,a);
    if(outer==="raydot")s+=line(o,a,o+13,a)+dot(o+19,a,4.5);
    if(outer==="wedge")s+=`<path d="M${P(o,a)}L${P(o+20,a-7)}L${P(o+20,a+7)}Z" fill="${C}" stroke="none"/>`;
    if(outer==="comb")s+=arc(o+3,a-13,a+13)+line(o+3,a-13,o+15,a-11)+line(o+3,a,o+15,a)+line(o+3,a+13,o+15,a+11);
    if(outer==="moon")s+=ring(o+9,a,7);
    if(outer==="wave")s+=`<path d="M${P(o+2,a-st*.36)}Q${P(o+24,a-st*.16)} ${P(o+9,a)}T${P(o+14,a+st*.34)}"/>`}
  const inner=pick(["spokes","leaves","orbit","steps","moons","none"]),depth=.5+R()*.2,k=shell==="double"?ro-10:ro;
  for(let i=0;i<n;i++){const a=i*st+(n%2?0:st/2);
    if(inner==="spokes")s+=line(20,a,k,a);
    if(inner==="leaves")s+=`<path d="M${P(17,a)}Q${P(k*.62,a-st*.42)} ${P(k-7,a)}Q${P(k*.62,a+st*.42)} ${P(17,a)}"/>`;
    if(inner==="orbit")s+=dot(k*depth,a,4);
    if(inner==="moons")s+=ring(k*depth,a,6);
    if(inner==="steps")s+=arc(k*depth,a-st*.27,a+st*.27)}
  if(R()<.6)s+=line(0,0,k,0)+line(0,180,k,180);
  const heart=pick(["dot","ring","eye"]);
  s+=heart==="dot"?dot(0,0,11):heart==="ring"?ring(0,0,11):ring(0,0,14)+dot(0,0,5);
  return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${size}" height="${size}" role="img" aria-label="Twój znak"><rect width="200" height="200" fill="#000"/><g fill="none" stroke="${C}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">${s}</g></svg>`
}
// The address of the prize is locked with the order of the sentence (see seal.py).
async function unseal(lock,answer){
  if(!lock||!lock.ct)return null;
  const hex=h=>Uint8Array.from(h.match(/../g),x=>parseInt(x,16)),ct=hex(lock.ct);
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(answer),"PBKDF2",false,["deriveBits"]);
  const out=new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:hex(lock.salt),iterations:lock.n},key,(16+ct.length)*8));
  if(!hex(lock.check).every((v,i)=>v===out[i]))return null;
  return new TextDecoder().decode(ct.map((v,i)=>v^out[16+i]))
}
