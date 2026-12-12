"use strict";
const el=id=>document.getElementById(id);
const stamp=t=>Math.floor(t/60)+":"+String(Math.floor(t%60)).padStart(2,"0");
const serial=x=>String(x).padStart(2,"0");
const defaults={seed:"clay",seconds:204,fracture:64,pulse:54,bloom:50};
const editions=[defaults,{...defaults,fx:7},{seed:"thin ice",seconds:164,fracture:52,pulse:29,bloom:83},
  {seed:"linen",seconds:204,fracture:91,pulse:79,bloom:44},{...defaults,seed:"sylvan"}];
const fields=[["seconds","Target length",120,330],["fracture","Fracture",0,100],
  ["pulse","Pulse",0,100],["bloom","Bloom",0,100]];
let score,buffer,ctx,output,source,started,offset=0,worker,levels,progress=0;
let wantPlay=false, current=-1, previousVolume=72, recent=[], message="";
let alternate=null, take="B";
let master=null, mask=0, loopAt=null;
const switches=[...document.querySelectorAll("[data-fx]")];
const soundLabel=bits=>switches.filter(b=>bits&+b.dataset.fx).map(b=>b.textContent).join(" + ");
const scene=createEngraving(el,()=>({score,levels,mask,t:now()}),engrave);
const same=(a,b)=>Object.keys(defaults).every(k=>a[k]===b[k]);
const sameMix=(a,b)=>same(a,b)&&(a.fx||0)===(b.fx||0);
const valid=x=>x&&typeof x.seed==="string"&&x.seed.trim()&&x.seed.length<=64&&
  (x.fx===undefined||(Number.isInteger(x.fx)&&x.fx>=0&&x.fx<=7))&&
  fields.every(([k,_,a,b])=>Number.isInteger(x[k])&&x[k]>=a&&x[k]<=b);
try{ recent=JSON.parse(localStorage.getItem("palinode-public-v1")||"[]").filter(valid).slice(0,24); }catch{}
function remember(cfg){
  const entry={...cfg,fx:mask};
  recent=[entry,...recent.filter(other=>!sameMix(entry,other))].slice(0,24);
  try{localStorage.setItem("palinode-public-v1",JSON.stringify(recent));}catch{}
}
function settings(){
  const cfg={seed:el("seed").value.trim()};
  for(const [k] of fields)cfg[k]=+el(k).value;
  return cfg;
}
function fillRange(input){
  input.style.setProperty("--fill",100*(input.value-input.min)/(input.max-input.min)+"%");
}
function reflect(){
  const draft=settings();
  for(const [k] of fields){
    fillRange(el(k));
    el(k+"Text").value=k==="seconds"?stamp(draft[k]):draft[k];
  }
  const changed=!score||!same(draft,score.cfg);
  el("compare").hidden=!alternate||!buffer;
  for(const name of ["A","B"]){
    el("take"+name).setAttribute("aria-pressed",name===take);
    el("take"+name).disabled=changed;
  }
  el("compose").disabled=!draft.seed;
  el("compose").firstElementChild.textContent=changed?"Compose changes":worker?"Cancel render":buffer?"New composition":"Compose";
  el("compose").lastElementChild.style.visibility=!changed&&worker?"hidden":"visible";
}
function load(cfg){
  for(const key in defaults)el(key).value=cfg[key];
  reflect();
}
for(const [key,label,min,max] of fields){
  const row=document.createElement("div");
  row.innerHTML='<div class="row"><label for="'+key+'">'+label+'</label><output id="'+key+'Text" for="'+key+'"></output></div>'+
    '<input type="range" id="'+key+'" min="'+min+'" max="'+max+'">';
  el("sliders").append(row);
}
el("controls").oninput=reflect;
function roll(){
  const x=crypto.getRandomValues(new Uint32Array(2));
  el("seed").value=x[0].toString(36).padStart(7,"0")+"-"+x[1].toString(36).slice(0,3);
  reflect();
}
el("dice").onclick=roll;
el("reset").onclick=()=>load({...defaults,seed:score.cfg.seed});
el("controls").onsubmit=e=>{
  e.preventDefault();
  if(same(score.cfg,settings())){
    if(worker){worker.terminate();worker=null;wantPlay=false;message="Cancelled";update();reflect();return;}
    if(buffer)roll();
  }
  make(settings());
};

function showEffects(){
  const cfg=score.cfg;
  for(const b of switches)b.setAttribute("aria-pressed",!!(mask&+b.dataset.fx));
  el("clean").disabled=!mask;
  el("recipe").textContent="Seed  "+cfg.seed+"   ·   "+stamp(cfg.seconds)+" / "+cfg.fracture+" / "+cfg.pulse+" / "+cfg.bloom+
    (mask?"  ·  "+soundLabel(mask):"");
}
function prepareMix(){
  const next=new AudioBuffer({numberOfChannels:2,length:master.left.length,sampleRate:master.sr});
  const mix=mixEffects(master,mask,next.getChannelData(0),next.getChannelData(1));
  buffer=next;levels=mix.levels;
}
function changeEffects(next){
  if(mask===next)return;
  mask=next;
  if(master){
    prepareMix();
    // The old source keeps playing throughout calculation of the new mix.
    if(source)start(true);
    remember(score.cfg);
    waveform();
  }
  showEffects();scene.paint(true);
}
for(const b of switches)b.onclick=()=>changeEffects(mask^+b.dataset.fx);
el("clean").onclick=()=>changeEffects(0);
function display(cfg){
  current=-1;
  load(cfg);
  el("title").textContent=score.title;
  el("meta").textContent=score.bpm+" BPM  /  "+score.meter;
  showEffects();
  el("length").textContent=stamp(score.duration);
  el("seek").max=score.duration;
  el("markers").replaceChildren(...score.sections.slice(1).map(s=>{
    const i=document.createElement("i");
    i.style.left=s.time/score.duration*100+"%";return i;
  }));
  scene.paint(true);waveform();
}
function compare(name){
  if(take===name||!alternate||!buffer)return;
  const other=alternate;
  alternate={score,master};
  ({score,master}=other);
  prepareMix();
  remember(score.cfg);
  take=name;
  display(score.cfg);
  if(wantPlay)start(true);
  update();
}
el("takeA").onclick=()=>compare("A");
el("takeB").onclick=()=>compare("B");
function make(cfg){
  stop();
  if(worker)worker.terminate();
  const prior=master?{score,master}:alternate;
  alternate=prior&&prior.score.cfg.seed===cfg.seed&&prior.score.cfg.seconds===cfg.seconds&&!same(cfg,prior.score.cfg)?prior:null;
  if(!alternate){offset=0;setLoop(null);}
  take="B";
  buffer=null;master=null;worker=null;levels=null;progress=0;message="";
  score=markEffects(compose(cfg));
  display(cfg);
  const job='const render='+perform.toString()+';const fx='+treat.toString()+
    ';onmessage=e=>{const result=render(e.data,p=>postMessage(p),fx);postMessage(result,[result.left.buffer,result.right.buffer,result.levels.buffer,...result.packets.map(p=>p.data.buffer)]);}';
  const url=URL.createObjectURL(new Blob([job],{type:"text/javascript"}));
  function fail(){
    worker?.terminate();worker=null;master=null;buffer=null;wantPlay=false;message="Render failed · retry";update();reflect();
  }
  try{
    worker=new Worker(url);
    worker.onerror=fail;
    worker.onmessage=({data})=>{
      if(typeof data==="number"){progress=data;update();return;}
      worker.terminate();worker=null;
      try{
        master=data;prepareMix();
      }catch{fail();return;}
      remember(cfg);reflect();scene.paint(true);waveform();update();
      if(wantPlay)start();
    };
    worker.postMessage(score);
  }catch{fail();}
  URL.revokeObjectURL(url);
  reflect();update();
}

function arm(){
  if(!ctx){
    ctx=new AudioContext({sampleRate:48000});
    output=ctx.createGain();output.connect(ctx.destination);
    output.gain.value=+el("volume").value/100;
  }
  ctx.resume().catch(()=>{wantPlay=false;message="Press Play";update();});
}
function clockAt(time){
  const t=Math.max(0,time-started);
  return loopAt!==null&&t>=loopAt+8?loopAt+(t-loopAt)%8:Math.min(t,score.duration);
}
function now(){return source?clockAt(ctx.currentTime):offset;}
function stop(){
  if(!source)return;
  offset=now();
  const {node,fader}=source;
  source=null;
  node.onended=null;
  fader.gain.cancelScheduledValues(ctx.currentTime);
  fader.gain.setTargetAtTime(0,ctx.currentTime,.003);
  node.stop(ctx.currentTime+.02);
}
// Give the short audition loop a click-free edge. Export always reads
// the untouched full-length performance, including when a loop is playing.
let loopCache;
function audition(){
  if(loopAt===null)return buffer;
  if(loopCache?.at===loopAt&&loopCache.full===buffer)return loopCache.slice;
  const sr=buffer.sampleRate, n=8*sr;
  const slice=new AudioBuffer({numberOfChannels:2,length:n,sampleRate:sr});
  for(let channel=0;channel<2;channel++){
    const x=slice.getChannelData(channel);
    buffer.copyFromChannel(x,channel,Math.round(sr*loopAt));
    for(let i=0;i<192;i++){
      const f=.5-.5*Math.cos(Math.PI*i/192);
      x[i]*=f;x[n-1-i]*=f;
    }
  }
  loopCache={at:loopAt,full:buffer,slice};
  return slice;
}
function start(replace=false){
  if(!buffer||(source&&!replace))return;
  const old=source;
  if(offset>=score.duration-.03)offset=0;
  arm();
  const node=ctx.createBufferSource(),fader=ctx.createGain();
  source={node,fader};
  node.buffer=audition();node.connect(fader);fader.connect(output);
  const t=ctx.currentTime+.012;
  if(old){
    offset=clockAt(t);
    old.node.onended=null;
    old.fader.gain.cancelScheduledValues(t);
    old.fader.gain.setValueAtTime(1,t);
    old.fader.gain.linearRampToValueAtTime(0,t+.008);
    old.node.stop(t+.01);
  }
  node.loop=loopAt!==null;
  fader.gain.setValueAtTime(0,t);fader.gain.linearRampToValueAtTime(1,t+.008);
  started=t-offset;
  node.onended=()=>{if(source?.node===node){source=null;wantPlay=false;offset=0;update();scene.paint(true);}};
  node.start(t,Math.max(0,offset-(loopAt??0)));
  update();
}
function toggle(){
  if(!worker&&!buffer)return;
  wantPlay=!wantPlay;
  if(wantPlay){arm();start();}else stop();
  update();
}
function jump(t){
  stop();offset=Math.max(0,Math.min(t,score.duration));
  if(loopAt!==null){setLoop(offset);offset=loopAt;}
  if(wantPlay)start();
  update();scene.paint(true);
}
function setLoop(at){
  loopCache=null;
  loopAt=at===null?null:Math.max(0,Math.min(at,score.duration-8));
  el("loop").setAttribute("aria-pressed",loopAt!==null);
  el("loopArea").hidden=loopAt===null;
  if(loopAt!==null){
    el("loopArea").style.left=loopAt/score.duration*100+"%";
    el("loopArea").style.width=8/score.duration*100+"%";
  }
}
el("loop").onclick=()=>{
  stop();
  setLoop(loopAt===null?offset:null);
  if(loopAt!==null)offset=loopAt;
  if(wantPlay)start();
  update();scene.paint(true);
};
el("play").onclick=toggle;
el("seek").oninput=()=>jump(+el("seek").value);
el("prev").onclick=()=>jump(score.sections[Math.max(0,current-1)].time);
el("next").onclick=()=>jump(score.sections[(current+1)%score.sections.length].time);
el("volume").oninput=()=>{
  const value=+el("volume").value;
  if(value>0)previousVolume=value;
  if(output)output.gain.setTargetAtTime(value/100,ctx.currentTime,.009);
  fillRange(el("volume"));
  el("mute").classList.toggle("off",!value);
  el("mute").ariaLabel=el("mute").title=value?"Mute":"Unmute";
};
el("volume").oninput();
el("mute").onclick=()=>{
  el("volume").value=+el("volume").value?0:previousVolume;
  el("volume").oninput();
};
window.addEventListener("keydown",e=>{
  if(e.code==="Space"&&!e.repeat&&!el("panel").open&&!e.target.closest("input")&&
     (!e.target.closest("button")||document.body.classList.contains("immersive"))){
    e.preventDefault();toggle();
  }
});
function update(){
  const t=now(), s=score.sections.findLastIndex(a=>a.time<=t);
  el("clock").textContent=stamp(t);
  el("cursor").style.left=(t/score.duration*100)+"%";
  el("seek").value=t;el("seek").setAttribute("aria-valuetext",stamp(t));
  if(s!==current){
    current=s;
    el("part").innerHTML="<b>"+serial(s+1)+"</b>"+score.sections[s].name;
    el("counter").textContent=serial(Math.round(score.sections[s].count))+" bars";
  }
  const status=worker?(wantPlay?"Queued ":"Rendering ")+Math.floor(progress*100)+"%":message|| (source?"Playing":offset?"Paused":"Ready");
  if(el("status").textContent!==status)el("status").textContent=status;
  el("status").classList.toggle("busy",!!worker);
  el("save").disabled=!buffer;
  el("play").disabled=!worker&&!buffer;
  el("play").title=el("play").ariaLabel=wantPlay?(worker?"Cancel queued play":"Pause"):(worker?"Play when ready":"Play");
  el("playIcon").setAttribute("d",wantPlay?"M5 4h5v16H5zM14 4h5v16h-5z":"M6 3 21 12 6 21z");
}
function frame(time){
  if(source){update();scene.paint(false,time);}
  requestAnimationFrame(frame);
}
el("save").onclick=()=>{
  if(!buffer)return;
  const a=document.createElement("a"), cfg=score.cfg;
  const bytes=wav24({left:buffer.getChannelData(0),right:buffer.getChannelData(1),sr:buffer.sampleRate});
  const url=URL.createObjectURL(new Blob([bytes],{type:"audio/wav"}));
  a.href=url;
  a.download=["Palinode",score.title,cfg.seed,cfg.seconds,cfg.fracture,cfg.pulse,cfg.bloom,...(mask?["FX"+mask]:[])].join(" - ").replace(/[\\/:*?"<>|]/g,"_")+".wav";
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
};
function show(book){
  el("book").hidden=!book;
  document.querySelector("article").hidden=book;
  el("panelTitle").textContent=book?"Library":"Manual";
  if(book){
    el("book").replaceChildren();
    function list(name,items){
      if(!items.length)return;
      const heading=document.createElement("h3");heading.textContent=name;
      el("book").append(heading);
      for(const cfg of items){
        const item=document.createElement("button"),note=document.createElement("small");
        item.textContent=compose(cfg).title+(cfg.fx?" · "+soundLabel(cfg.fx):"");
        note.textContent=cfg.seed+" · "+stamp(cfg.seconds)+" / "+cfg.fracture+" / "+cfg.pulse+" / "+cfg.bloom;
        item.append(note);el("book").append(item);
        item.onclick=()=>{
          el("panel").close();
          setLoop(null);
          if(same(score.cfg,cfg)&&buffer){load(cfg);jump(0);changeEffects(cfg.fx||0);}
          else {mask=cfg.fx||0;make(cfg);}
        };
      }
    }
    list("Listening selection",editions);
    list("Recent compositions",recent.filter(cfg=>!editions.some(f=>sameMix(f,cfg))));
  }
  el("panel").showModal();el("panel").scrollTop=0;
}
el("close").onclick=()=>el("panel").close();
el("about").onclick=()=>show(false);
el("library").onclick=()=>show(true);

function surface(id){
  const canvas=el(id),w=canvas.clientWidth,h=canvas.clientHeight,d=Math.max(1.5,devicePixelRatio);
  canvas.width=w*d;canvas.height=h*d;
  const g=canvas.getContext("2d");
  g.scale(d,d);
  return {g,w,h};
}
function waveform(){
  const {g,w,h}=surface("wave"),n=Math.max(1,Math.floor(w/2.6));
  g.fillStyle=levels?"#363631":"#b4b3aa";
  const bins=new Float32Array(n);
  if(levels)levels.forEach((x,i)=>{
    const j=Math.floor(i*n/levels.length);
    bins[j]=Math.max(bins[j],x);
  });
  else for(const e of score.events){
    const j=Math.floor(e.t*n/score.duration); bins[j]=Math.max(bins[j],e.amp*.55);
  }
  for(let i=0;i<n;i++){
    const y=Math.min(.48*h,Math.max(.58,bins[i]*h*1.08));
    g.fillRect(i*w/n,h/2-y,1.62,2*y);
  }
}

// Each closed line is a slice across a changing phase relationship. The
// second trace shares its contour but gradually slips out of registration.
function engrave(){
  const {g,w,h}=surface("drawing");
  const tau=Math.PI*2, sin=Math.sin, cos=Math.cos;
  const notes=score.events.filter(e=>e.type==="key").slice(0,9);
  const phase=score.tone.skin*2, freq=1+score.tone.metal*.61;
  const loss=score.cfg.fracture/100;
  const path=(x,y,a,b)=>{g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke();};
  g.lineWidth=.7;g.strokeStyle="#a8a89e";
  for(const x of [6,w-6])for(const y of [18,h-18]){path(x-4,y,x+4,y);path(x,y-4,x,y+4);}
  g.strokeStyle="#bbb9ae";
  g.setLineDash([1,4]);path(0,h*.5,w,h*.5);g.setLineDash([]);
  for(let j=0;j<notes.length;j++){
    const x=(.09+.82*j/notes.length)*w;
    const y=h*(.5+.34*sin(notes[j].m*1.6+j));
    g.strokeStyle="#b0aca1";g.lineWidth=.6;path(x,h*.5-3,x,h*.5+3);
    g.fillStyle=j%3===0?"#dd4823":"#22221e";
    g.beginPath();g.arc(x,y,j%3===0?2.3:1.35,0,tau);g.fill();
  }
  const sx=w*.83, sy=h*.81;
  for(let layer=0;layer<2;layer++){
    const count=layer?64:145;
    g.lineWidth=layer?.92:.76;
    g.strokeStyle=layer?"rgba(220,62,25,.80)":"rgba(23,24,21,.82)";
    for(let j=0;j<count;j++){
      const u=layer?.37+.61*j/count:j/count;
      const a=tau*u, q=a*freq+phase+layer*loss*2.4;
      const centerX=(.073+.849*u)*w;
      const centerY=h*.5+sy*(.14*sin(q+.37)+.07*sin(2*q+phase));
      const radius=(.09+.21*sin(Math.PI*u)**.66)*(.82+.16*cos(q*2))+layer*.024;
      const twist=.7*cos(1.3*q+phase)+layer*.6;
      const ratio=notes[j%notes.length]?.m||65;
      g.beginPath();
      for(let i=0;i<=160;i++){
        const t=tau*i/160;
        const flutter=.018*sin(3*t+q*2)+.008*sin(7*t+q);
        const dx=radius*(.33*cos(t)+.15*sin(t*2+q)+twist*.32*sin(t));
        const dy=radius*(sin(t)+.37*sin(t*2+q+phase)+.13*sin(t*3-a));
        const x=centerX+sx*(dx+.007*cos(4*t-a));
        const y=centerY+sy*(dy+flutter*(.56+loss*.6)+.004*sin(ratio));
        g.lineTo(x,y);
      }
      g.stroke();
    }
  }
}
make(defaults);
new ResizeObserver(()=>{scene.paint(true);waveform();}).observe(el("art"));
requestAnimationFrame(frame);
