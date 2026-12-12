// The score decides *where* a sound is treated. The real voice supplies
// the material. Marks are also the timing source for the moving engraving.
function markEffects(score) {
  const bins=Array.from({length:score.bars},()=>[]);
  for (const e of score.events) {
    delete e.fx;
    const bar=Math.floor((e.t-.1)/score.bar);
    if (bins[bar]) bins[bar].push(e);
  }
  for (const [i,notes] of bins.entries()) {
    const section=score.sections.findLast(s=>s.start<=i);
    const fractured=section.loss>.4;
    const rank=e=>e.amp*(1+((e.salt>>>8)%32)/64);
    const pick=types=>notes.filter(e=>types.includes(e.type)).sort((a,b)=>rank(b)-rank(a))[0];
    const drum=pick(["wire","pin","dust"]);
    if (drum && (fractured||i%2===1||section.energy>.6)) {
      const count=3+(drum.salt%4)+(fractured?2:0);
      const span=score.beat*(drum.salt%3===0?1.5:1);
      // Shortening distances between successive read heads.
      const taps=Array.from({length:count},(_,j)=>span*(1-(1-(j+1)/(count+1))**1.64));
      drum.fx={taps,span};
    }
    const lead=pick(["key"])||pick(["reed"]);
    if (!lead) continue;
    const hollow=fractured && (i-section.start)%4===3;
    const reverse=lead.t>.8 && (i%2===0||fractured||section.energy<.25);
    const ahead=reverse?Math.min(lead.t-.025,score.beat*(1.05+(lead.salt%4)*.25)):0;
    lead.fx={ahead,omit:reverse&&hollow,crush:Math.min(lead.len,1.45)};
    const reply=notes.find(e=>e.type==="key" && e.t>lead.t+.23 && e.amp>.08);
    if(reply && section.energy>.48) reply.fx={crush:Math.min(reply.len,1)};
  }
  return score;
}

// Sparse mono differences with their own stereo placement. This avoids
// keeping a whole stereo recording for each of the eight combinations.
function treat(e,voice,sr,packets){
  const {taps,span,ahead,omit,crush}=e.fx;
  const time=Math.round(e.t*sr);
  const packet=(bit,start,size,pan=e.pan)=>{
    const data=new Float32Array(size);
    packets.push({bit,start,data,l:Math.sqrt((1-pan)*.5),r:Math.sqrt((1+pan)*.5)});
    return data;
  };
  if(taps){
    taps.forEach((d,j)=>{
      const n=Math.round(sr*((taps[j+1]??span)-d));
      const pos=j/taps.length, rate=.82+pos*.65;
      const out=packet(1,time+Math.round(sr*d),n,Math.sin(j*2.39)*.52);
      for(let i=0;i<n;i++){
        const p=i*rate, k=p|0;
        if(k+1>=voice.length)break;
        const smooth=Math.min(1,i/42,(n-1-i)/Math.min(180,n*.43));
        out[i]=(voice[k]+(voice[k+1]-voice[k])*(p-k))*smooth*(.78-.36*pos);
      }
    });
    return;
  }
  if(crush) {
    const n=Math.min(voice.length,Math.round(sr*crush)), out=packet(2,time,n);
    if(omit)packets.at(-1).unless=4;
    // Reduce both amplitude resolution and sampling rate, riding the
    // note's own decay so that the granular edge can fade back to clarity.
    let hold=0, skips=0, colour=0;
    for(let i=0;i<n;i++){
      const x=i/n;
      const amt=Math.min(1, x*6.2,(1-x)*2.9);
      const a=amt*amt*(3-2*amt);
      if(skips--<=0){
        const scale=e.amp*(.032+.245*a)/(1+3*x);
        hold=Math.round(voice[i]/scale)*scale;
        skips=Math.floor(2+a*(12+(e.salt%10)));
      }
      colour+=.56*(hold-colour);
      out[i]=a*.94*(colour*1.07-voice[i]);
    }
  }
  if(ahead) {
    const n=Math.round(sr*ahead), out=packet(4,time-n,n,-e.pan*.78);
    const step=Math.min(.998,(voice.length-2)/n);
    let glow=0;
    for(let i=0;i<n;i++){
      const p=(n-1-i)*step,k=Math.floor(p);
      const x=i/n;
      const swell=Math.min(1,i/760,(n-1-i)/350)*Math.sqrt(x);
      glow+=.42*(voice[k]+(voice[k+1]-voice[k])*(p-k)-glow);
      out[i]=glow*swell*.98;
    }
    if(omit){
      const absent=packet(4,time,voice.length);
      for(let i=0;i<absent.length;i++)absent[i]=-voice[i];
    }
  }
}

// The same function feeds the browser, the downloadable WAV and the CLI.
function mixEffects(master,mask,left,right){
  const {sr,packets}=master;
  if(!mask&&!left)return master;
  left??=new Float32Array(master.left.length);
  right??=new Float32Array(master.right.length);
  left.set(master.left);right.set(master.right);
  if(!mask)return {sr,left,right,levels:master.levels};
  for(const packet of packets){
    const {bit,start,data,l,r,unless}=packet;
    if(!(mask&bit)||(mask&unless))continue;
    for(let j=0,k=start;j<data.length;j++,k++){
      left[k]+=data[j]*l;right[k]+=data[j]*r;
    }
  }
  const levels=new Float32Array(master.levels.length);
  function knee(x){
    const a=Math.abs(x);
    if(a<=.78)return x;
    return Math.sign(x)*(.78+.104*(1-1/(1+(a-.78)/.104)));
  }
  for(let i=0,k=0;i<left.length;k++){
    let sum=0;
    const end=Math.min(i+480,left.length);
    for(;i<end;i++){
      const l=left[i]=knee(left[i]), r=right[i]=knee(right[i]);
      sum+=l*l+r*r;
    }
    levels[k]=Math.sqrt(sum/960);
  }
  return {sr,left,right,levels};
}
if(typeof module!=="undefined")module.exports={markEffects,treat,mixEffects};
