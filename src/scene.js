// Palinode • the same family of loops seen on paper and in perspective.
// Each line has 3D coordinates. A note excites a fixed region of the mesh
// so that repetitions and their echoes follow the same path, even on a seek.
function musicCues(score) {
  const cues=[];
  for (const e of score.events){
    const {type,t,m,amp,len,fx}=e;
    const u=type==="print"?.5:.105+.79*(((Math.round(m)*7)%29)/28);
    const percussive=["wire","dust","pin","thread"].includes(type);
    const bass=type==="kick"||type==="bass";
    const strength=Math.min(1,amp*(bass?2.6:4.6));
    const life=Math.min(2.6,Math.max(.2,len*(percussive?1.9:1.2)));
    cues.push({at:t,u,life,strength,type,bass,percussive,omit:fx?.omit});
    if(fx?.taps)for(const dt of fx.taps){
      cues.push({at:t+dt,u,life:.155,strength:strength*.86,type:"repeat",bit:1,percussive:true});
    }
    if(fx?.crush)cues.push({at:t,u,life:fx.crush,strength,type:"grain",bit:2,omit:fx.omit});
    if(fx?.ahead)cues.push({at:t-fx.ahead,u,life:fx.ahead,strength,type:"reverse",bit:4});
  }
  return cues.sort((a,b)=>a.at-b.at);
}

function createEngraving(el,read,still){
  const canvas=el("drawing"), g=canvas.getContext("2d");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let mode=reduced.matches?"still":"live", travel=false, yaw=0, pitch=0, zoom=0;
  let model,loops,cues,notes,w=0,h=0,last=-100;
  const tau=2*Math.PI,{sin,cos,min,max}=Math;
  const clamp=(x,a,b)=>min(b,max(a,x));
  const contacts=new Map();
  function reset(fly=false){
    travel=fly;yaw=fly?0:-.38;pitch=fly?0:.15;zoom=0;
    el("fly").setAttribute("aria-pressed",fly);
    el("fly").textContent=fly?"Orbit":"Fly through";
    el("motionHint").textContent=fly?"Scroll to travel · Play to glide":"Drag to turn · Scroll to move";
  }
  function select(view){
    const was3D=mode==="depth";
    mode=view;
    document.body.classList.toggle("immersive",view==="depth");
    for(const id of ["still","live","depth"])el(id).setAttribute("aria-pressed",view===id);
    el("depth").lastElementChild.textContent=view==="depth"?"Exit 3D":"Enter 3D";
    if(was3D||view==="depth"){reset();window.scrollTo(0,0);}
    paint(true);
  }
  el("depth").onclick=()=>select(mode==="depth"?"live":"depth");
  el("live").onclick=()=>select("live");
  el("still").onclick=()=>select("still");
  el("home").onclick=()=>{reset();paint(true);};
  el("fly").onclick=()=>{reset(!travel);paint(true);};
  function move(step){
    zoom=clamp(zoom+step,travel?-1:-.8,travel?1:2.85);
    paint(true);
  }
  el("in").onclick=()=>move(.2);
  el("out").onclick=()=>move(-.2);
  function turn(dx,dy){
    yaw+=dx;pitch=clamp(pitch+dy,-1.53,1.53);
    paint(true);
  }
  canvas.addEventListener("wheel",e=>{
    if(mode!=="depth")return;
    e.preventDefault();move(clamp(-e.deltaY*.0016,-.24,.24));
  },{passive:false});
  canvas.onpointerdown=e=>{
    if(mode!=="depth")return;
    canvas.setPointerCapture(e.pointerId);contacts.set(e.pointerId,e);
  };
  canvas.onpointermove=e=>{
    const old=contacts.get(e.pointerId);
    if(!old||mode!=="depth")return;
    contacts.set(e.pointerId,e);
    if(contacts.size===1)turn((e.clientX-old.clientX)*.007,(e.clientY-old.clientY)*.007);
    else{
      const other=[...contacts.values()].find(p=>p.pointerId!==e.pointerId);
      const dist=p=>Math.hypot(other.clientX-p.clientX,other.clientY-p.clientY);
      move((dist(e)-dist(old))*.005);
    }
  };
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>contacts.delete(e.pointerId);
  window.addEventListener("keydown",e=>{
    if(mode!=="depth"||el("panel").open)return;
    if(e.key==="Escape"){select("still");return;}
    if(e.target.closest("input"))return;
    const cmd={ArrowRight:()=>turn(.1,0),ArrowLeft:()=>turn(-.1,0),
      ArrowUp:()=>turn(0,-.1),ArrowDown:()=>turn(0,.1),
      "+":()=>move(.14),"=":()=>move(.14),"-":()=>move(-.14),Home:()=>{reset();paint(true);}};
    if(Object.hasOwn(cmd,e.key)){e.preventDefault();cmd[e.key]();}
  });
  function build(score){
    model=score;cues=musicCues(score);loops=[];
    notes=score.events.filter(e=>e.type==="key").slice(0,9);
    const phase=score.tone.skin*2, freq=1+score.tone.metal*.61;
    const loss=score.cfg.fracture/100;
    for(let layer=0;layer<2;layer++){
      const count=layer?64:145;
      for(let j=0;j<count;j++){
        const u=layer?.37+.61*j/count:j/count;
        const a=tau*u, q=a*freq+phase+layer*loss*2.4;
        const radius=(.09+.21*sin(Math.PI*u)**.66)*(.82+.16*cos(q*2))+layer*.024;
        const twist=.7*cos(1.3*q+phase)+layer*.6;
        const ratio=notes[j%notes.length]?.m||65;
        const cx=(.073+.849*u-.5)*5,cy=2.43*(.14*sin(q+.37)+.07*sin(2*q+phase));
        const cz=.18*sin(q+phase);
        const p=new Float32Array(3*120);
        for(let i=0;i<120;i++){
          const t=tau*i/120;
          const flutter=.018*sin(3*t+q*2)+.008*sin(7*t+q);
          const dx=radius*(.33*cos(t)+.15*sin(t*2+q)+twist*.32*sin(t));
          const dy=radius*(sin(t)+.37*sin(t*2+q+phase)+.13*sin(t*3-a));
          p[3*i]=4.15*(dx+.007*cos(4*t-a));
          p[3*i+1]=2.43*(dy+flutter*(.56+loss*.6)+.004*sin(ratio));
          p[3*i+2]=2.8*radius*(cos(t)+.23*sin(2*t+.6*q));
        }
        loops.push({layer,j,u,cx,cy,cz,p});
      }
    }
  }
  function paint(force=false,ms=0){
    const {score,levels,mask,t}=read();
    if(!score)return;
    const deep=mode==="depth";
    if(mode==="still"||(!deep&&t<=.001)){
      if(force){w=h=0;still();}
      return;
    }
    if(!force&&ms-last<1000/36)return;
    last=ms;
    if(score!==model)build(score);
    if(force||!w){
      w=canvas.clientWidth;h=canvas.clientHeight;
      const d=clamp(devicePixelRatio,1.25,2);
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);g.setTransform(d,0,0,d,0,0);
    }
    if(!w||!h)return;
    g.clearRect(0,0,w,h);
    const ink="#191a18", red="#df401b";
    function dot(x,y,r,col){
      g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=col;g.fill();
    }
    g.globalAlpha=1;g.lineWidth=.7;g.strokeStyle="#aaa89d";
    g.beginPath();
    for(const x of [6,w-6])for(const y of [18,h-18]){
      g.moveTo(x-4,y);g.lineTo(x+4,y);g.moveTo(x,y-4);g.lineTo(x,y+4);
    }
    g.stroke();
    if(!deep){
      g.setLineDash([1,4]);g.beginPath();g.moveTo(0,h/2);g.lineTo(w,h/2);g.stroke();g.setLineDash([]);
      notes.forEach((n,j)=>dot((.09+.82*j/notes.length)*w,h*(.5+.34*sin(n.m*1.6+j)),j%3?1.35:2.3,j%3?ink:red));
    }
    // All animation uses the audio clock. A seek, loop or A/B jump produces
    // the same state without accumulating particles across frames.
    let lo=0,hi=cues.length;
    while(lo<hi){const k=(lo+hi)>>1;if(cues[k].at<t-2.61)lo=k+1;else hi=k;}
    const active=[];
    let kick=0,low=0;
    for(let i=lo;i<cues.length&&cues[i].at<=t;i++){
      const c=cues[i],x=(t-c.at)/c.life;
      if(x>=1||(c.bit&&!(mask&c.bit))||(c.omit&&(mask&4)))continue;
      const v=c.strength*(1-x)**2;
      if(c.bass){if(c.type==="kick")kick+=v;else low+=v;continue;}
      const value=c.type==="reverse"?c.strength*x*x:c.type==="grain"?c.strength*sin(x*Math.PI):v;
      if(value>.012)active.push({c,x,value});
    }
    const si=score.sections.findLastIndex(s=>s.time<=t);
    const sec=score.sections[si], into=(t-sec.time)/score.bar;
    const loss=(sec.loss+((score.sections[si-1]?.loss??sec.loss)-sec.loss)*max(0,1-into))*score.cfg.fracture/100;
    const k=Math.floor(t*100);
    let level=0;
    if(levels)for(let j=0;j<12;j++)level+=levels[k-j]||0;
    const energy=levels?min(1,level*.54):.58;
    const silence=levels?1-min(1,level*2.1):0;
    const pulse=min(1,kick)*.115+min(1,low)*.062;
    const fly=deep&&travel;
    const trail=clamp(.45-.44*cos(t/score.bar*.155)+zoom*.45,0,1);
    const eyeX=fly?4.05*(trail-.61):0;
    const eyeY=fly?.24*sin(trail*tau+.73):0;
    const ry=yaw+(fly?Math.PI*.5:0);
    const ca=cos(ry),sa=sin(ry),cb=cos(pitch),sb=sin(pitch);
    const focal=min(w*.91,h*1.43);
    const distance=fly?.06:max(3.98,5.5*focal/w)*Math.exp(-zoom);
    const dots=[];
    const beat=t/score.beat;
    for(const line of loops){
      const {u,j,layer,cx,cy,cz,p}=line;
      let lift=0,fold=0,grain=0,bow=0,hit=0,particle=-1;
      for(const a of active){
        const {c,x,value}=a;
        const d=u-c.u;
        const size=c.percussive?.044:.095;
        if(Math.abs(d)>size*2)continue;
        const v=value*Math.exp(-d*d/(size*size));
        if(c.type==="grain")grain+=v;
        else if(c.type==="repeat")fold+=v;
        else if(c.type==="reverse")bow+=v;
        else lift+=v*(c.percussive?.68:1);
        if(Math.abs(d)<(layer?.005:.0036)&&v>hit){
          hit=v;particle=Math.floor((c.type==="reverse"?1-x:x)*119);
        }
      }
      const amount=min(1,lift+fold+bow);
      const drift=layer*loss*sin(beat*.87+u*5.1)*.21;
      const ox=cx+drift+fold*.16*cos(j*.86+beat*4.5);
      const oy=cy-.27*amount+.14*bow+drift*.55+silence*(cy+.01)*.6;
      const oz=cz+amount*.19;
      const swell=1+pulse+amount*.146+.027*energy*sin(beat*.76+u*9.4);
      const shear=.14*lift*sin(beat*1.63+u*tau)+fold*.39;
      const shift=min(1,grain)*(fly?.014:.027);
      const fade=1-silence*(j%3?.91:.25);
      const baseZ=(sa*(ox-eyeX)+ca*oz)*cb+sb*(oy-eyeY)+distance;
      if(deep&&baseZ< -1.25)continue;
      g.strokeStyle=layer?red:ink;
      g.globalAlpha=clamp((.76+amount*.22)*fade*(deep?min(1,1.6/(.55+max(0,baseZ-distance)*.62)):1),.018,1);
      g.lineWidth=(layer?.88:.74)+(deep?.15:0)+hit*.76;
      g.beginPath();
      let pen=false;
      for(let i=0;i<=120;i++){
        const r=i===120?0:i*3;
        const x=ox+p[r]*swell+shear*p[r+1];
        const y=oy+p[r+1]*swell+p[r+2]*drift+shift*((i*7%5)-2);
        let sx,sy;
        if(deep){
          const dx=x-eyeX,dy=y-eyeY,z=oz+p[r+2]*swell;
          const side=ca*dx-sa*z,depth=sa*dx+ca*z;
          const near=sb*dy+cb*depth+distance;
          if(near<.12){pen=false;continue;}
          const scale=focal/near;
          sx=w*.5+scale*side;
          sy=h*.5+scale*(cb*dy-sb*depth);
        }else{
          sx=w*(.5+x/5);sy=h*(.5+y/3);
        }
        if(pen)g.lineTo(sx,sy);else g.moveTo(sx,sy);
        pen=true;
        if(i===particle&&hit>.085)dots.push([sx,sy,hit,layer]);
      }
      g.stroke();
    }
    for(const [x,y,v,layer] of dots){
      g.globalAlpha=min(1,v*2.6)*(1-silence);
      dot(x,y,2.2+v*3,"#f5f4ef");dot(x,y,1.4+v*2.6,layer?ink:red);
    }
    g.globalAlpha=1;
  }
  if(reduced.matches){
    el("still").setAttribute("aria-pressed","true");el("live").setAttribute("aria-pressed","false");
  }
  return {paint};
}
if(typeof module!=="undefined")module.exports=musicCues;
