// Palinode • the score is an ordinary, sample-rate-independent list of gestures.
function compose(settings = {}) {
  const cfg = { seed: "linden-73", seconds: 204, fracture: 64, pulse: 54, bloom: 50, ...settings };
  const clamp = (x, a=0, b=1) => Math.min(b, Math.max(a, x));
  const mod = (x,n) => ((x%n)+n)%n;
  const mix = (a,b,x) => a+(b-a)*x;
  function hash(s) {
    let x=2166136261;
    for (let c of String(s)) x=Math.imul(x^c.codePointAt(0),16777619);
    return (x ^ x>>>16)>>>0;
  }
  // Addressable streams: changing a drum decision can't rewrite the harmony.
  function stream(address) {
    let h=hash(cfg.seed+"|"+address);
    const r=()=>{
      let x=h+=0x6D2B79F5;
      x=Math.imul(x^x>>>15,x|1);
      x^=x+Math.imul(x^x>>>7,x|61);
      return ((x^x>>>14)>>>0)/4294967296;
    };
    r.int=(a,b)=>a+Math.floor(r()*(b-a+1));
    r.pick=a=>a[r.int(0,a.length-1)];
    r.sign=()=>r()<.5?-1:1;
    return r;
  }
  const r=stream("grammar"), pulse=cfg.pulse/100, bloom=cfg.bloom/100, depth=cfg.fracture/100;
  const bpm=r.pick([r.int(84,106),r.int(109,130),r.int(130,153),r.int(142,166)]);
  const steps=r.pick([16,16,16,16,14,18,20,12]), beat=60/bpm, tick=beat/4, bar=steps*tick;
  const swing=r()*.19, root=r.int(34,44);
  const scales=[[0,2,3,5,7,8,10],[0,2,3,5,7,9,10],[0,2,4,6,7,9,11],
                [0,2,4,5,7,9,11],[0,2,4,5,7,9,10],[0,1,3,5,7,8,10]];
  const mode=r.pick([0,0,1,1,2,3,4,5]), scale=scales[mode];
  const pitch=d=>root+12*Math.floor(d/7)+scale[mod(d,7)];
  const transpose=r.pick([-5,5,2,-2,3,-3,7]);
  const tuning=r.int(-12,10)/100;
  const tempoName=steps%4?steps/2+"/8":steps/4+"/4";
  const voice=r.int(0,2), skin=r(), metal=r(), space=.28+.57*bloom, sway=stream("sway")();
  const kitR=stream("surfaces");
  const tone={voice,skin,metal,space,sway,echo:r.pick([.75,1.5,1.25,2/3]),tuning,
    kit:kitR.int(0,3), grain:kitR(), bass:kitR.int(0,2)};
  const words=(s)=>s.split(" ");
  const titleR=stream("library");
  const title=titleR.pick(words("Pale Tender Lesser Inland Private Second Borrowed False Latent Minor Absent Local Silent Soft Distant Ordinary Blind Paper Partial Winter Empty Last Still Negative Common Slow Mutual Unlit Early"))+" "+
    titleR.pick(words("Weather Customs Vowels Proofs Hours Stations Gravity Address Gardens Census Windows Names Clocks Memory Gestures Syntax Geometry Rooms Arithmetic Kingdom Rain Current Rites Maps Animals Objects Errors Grammar Engines Letters Water Mirrors Furniture Ground Labour Air Bells"));
  // Degrees form a short harmonic orbit. Prefer shared tones, then travel away
  // from the point of departure. Register is solved separately for each voice.
  const cycle=r.pick([4,4,4,6,8]), harmonicRate=r.pick([1,1,2]);
  const orbit=[0];
  while(orbit.length<cycle) {
    const last=orbit.at(-1);
    let dest, best=-Infinity;
    for(let j=0;j<7;j++){
      const move=mod(j-last,7);
      const v=r()*2+(move===2||move===5?.5:0)-(orbit.includes(j)?.9:0)
        -(move===0?5:0)+(orbit.length===cycle-1&&[3,4,6].includes(j)?.8:0);
      if(v>best){dest=j;best=v;}
    }
    orbit.push(dest);
  }
  const colors=orbit.map(()=>r.pick([[0,2,4,6],[0,2,4,8],[0,4,6,9],[0,1,4,6],[0,2,4,5]]));
  const nearest=(d,choices)=>choices.map(x=>x+7*Math.round((d-x)/7)).sort((a,b)=>Math.abs(a-d)-Math.abs(b-d))[0];
  const chordAt=i=>colors[mod(i,cycle)].map(x=>x+orbit[mod(i,cycle)]);
  function cell(id) {
    const a=stream(id), list=[], size=steps*2;
    let pos=a.pick([0,0,2,3,4,6]), d=a.pick([12,14,15,16,18]), dir=a.sign();
    const stride=a.pick([3,4,5,6,7]), count=a.int(5,9);
    for(let j=0;j<count && pos<size-2;j++) {
      const length=a.pick([stride,stride,2,3,4,6,8]);
      list.push({pos,d,weight:j===0?1:a()*.4+.52, length:Math.min(length, a.pick([2,4,6,8]))});
      pos+=length;
      if(a()<.38) dir*=-1;
      if(d>18) dir=-1;
      if(d<12) dir=1;
      d+=a.pick([1,1,2,2,3,4])*dir;
    }
    return list;
  }
  const motif=cell("speaking"), answer=cell("listening");
  const inversion=motif[0].d+motif.at(-1).d;
  const reply=answer.map((n,i)=>({...n,d:inversion-motif[i%motif.length].d}));
  const law=r.pick([1,-1]), split=r.pick([3,5,7]), kick0=[0], back=[];
  let cursor=0;
  while(cursor<steps*2){
    cursor+=r.pick([3,5,6,7,8,8,10]);
    if(cursor<steps*2 && Math.abs(cursor-steps)>1) kick0.push(cursor);
  }
  kick0.push(steps);
  for(let b=0;b<2;b++){
    const late=b===1&&r()<.38?1:0;
    if(bpm>126||r()<.45) back.push(steps*b+Math.floor(steps/4)*2+late);
    else back.push(steps*b+4, steps*b+steps-4+late);
  }
  const kick=kick0.filter(p=>!back.includes(p));
  const bassSteps=[...new Set([0,...kick.filter(()=>r()<.54),...motif.filter(()=>r()<.5).map(n=>n.pos)])].sort((a,b)=>a-b);
  const accent=r.pick([3,5,7,9,11]), offset=r.int(0,steps-1);
  const hat=p=>mod(p*accent+offset,steps)<Math.ceil(steps*.44);
  const trip=r.pick([3,5,6,7]), timbreDrift=r.sign();
  // Macroform: distribute whole four-bar sentences over landmarks. A trough
  // can precede or follow the peak. Energy and loss of context are independent.
  const f=stream("form"), crest=f(), tail=f(), lost=f()<.4;
  const landmarks=[
    ["Trace",f()<.46?.12:.51,0,.65+f()*.65],
    ["Agreement",.55+f()*.25,.08,1.2+f()*.7],
    ["Slip",.46+f()*.49,.42,1+f()],
    ...((crest<.5)?
      [["Division",1,.76,1.3+f()*.5],["Lacuna",.09,.99,.55+f()*.6],["Reassembly",.64,.72,1.05+f()]]:
      [["Lacuna",.06,.67,.62+f()*.5],["Recursion",.72,.87,1+f()*.7],["Division",1,1,1.2+f()*.7]]),
    ["Recognition",tail*.54+.24,lost?.8:.24,.85+f()*.65],
    ["Residue",.06,lost?.95:0,.55+f()*.55]
  ];
  const route=stream("route").int(0,3);
  if(route===1){
    // The break comes too early. A near-verbatim reprise follows it.
    const gap=landmarks.findIndex(l=>l[0]==="Lacuna");
    landmarks.splice(2,0,...landmarks.splice(gap,1));
    landmarks.splice(3,0,["Refrain",.43,.02,.93]);
    landmarks.splice(-2,1);
  } else if(route===2){
    // The high point comes twice, the second time without its foundation.
    landmarks.splice(1,1);
    landmarks.splice(-1,0,["Undertow",.89,.96,1.18]);
    landmarks.at(-1)[3]=.27;
  } else if(route===3){
    landmarks.splice(2,0,["Suspension",.22,.21,1.03]);
    landmarks.splice(landmarks.findIndex(l=>l[0]==="Division"),1);
    landmarks.at(-2)[1]=.88;
    landmarks.at(-2)[2]=.075;
  }
  const groups=Math.max(landmarks.length,Math.round((cfg.seconds-5)/(bar*4)));
  let weight=landmarks.reduce((s,x)=>s+x[3],0), run=0, bars=0;
  const sections=landmarks.map(([name,energy,loss,w],index)=>{
    run+=w;
    const start=bars;
    bars=4*(index+1+Math.round((groups-landmarks.length)*run/weight));
    return {name,energy,loss,start,count:bars-start,time:start*bar};
  });
  const duration=bars*bar+6;
  const events=[], cuts=[], edits=[];
  const add=(type,t,m,amp,len,pan,shade,room,send=0,bend=0)=>{
    if(amp<=.001||t<0||t>duration-3) return;
    events.push({type,t,m,amp,len,pan,shade:clamp(shade),room,send,bend,
      salt:hash(cfg.seed+type+Math.round(t*1e4)+Math.round(m*100))});
  };
  const at=(b,p=0)=>.14+(b*steps+p+(Math.floor(p)%2===1?swing:0))*tick;
  let prev=[6,10,12,15], lastBass=root, shift=0;
  for(let si=0;si<sections.length;si++){
    const sec=sections[si], end=si===sections.length-1, hollow=sec.name==="Lacuna";
    const reprise=["Recognition","Refrain"].includes(sec.name);
    const exposed=sec.name==="Suspension"||sec.name==="Undertow";
    const next=sections[si+1]||sec, first=si===0;
    const vanish=stream("breath"+si);
    const breath=hollow||next.name==="Lacuna"||vanish()<.44;
    const seam=at(sec.start+sec.count);
    const pause=hollow?bar*.88:breath?beat*vanish.pick([.5,1,1.5,2,3]):0;
    if(pause&&!end) cuts.push({from:seam-pause,to:seam-.02,amount:hollow?1:.75+vanish()*.23});
    for(let j=0;j<sec.count;j++){
      const b=j+sec.start, u=j/sec.count, last=j===sec.count-1, pair=b%2;
      const a=stream("bar"+b), keys=stream("keys"+b), drums=stream("kit"+b);
      const approach=clamp((u-.54)*2);
      const decay=end?Math.pow(1-u,.8):1;
      const energy=clamp(mix(sec.energy,next.energy,approach*.43)+.065*Math.sin(j*1.57)+.5*(pulse-.5));
      const loss=clamp(depth*1.36*mix(sec.loss,next.loss,approach*.63));
      const volatile=loss*(.55+energy*.45);
      const intensity=(hollow?.13:end?.08:1)*energy;
      const shade=clamp(.22+energy*.48+timbreDrift*(loss-.3)*.32);
      const hi=Math.floor(b/harmonicRate);
      const overt=loss>.36 && (b%4===0||loss>.72);
      if(b%4===0) shift=overt?transpose*(loss>.87&&a()<.24?-1:1):0;
      const ci=hi+(loss>.56?law*Math.floor(j/2):0);
      const chord=chordAt(ci), base=orbit[mod(ci,cycle)];
      const anchor=pitch(base>4?base-7:base)+shift;
      const low=anchor<29?anchor+12:anchor>46?anchor-12:anchor;
      const dryStop=last?seam-pause:Infinity;
      const slip=Math.round(volatile*split*(j%4)/3)*law;
      // Chord voices minimize movement, with a soft register penalty.
      if(b%harmonicRate===0) {
        let best=Infinity, chosen;
        for(let c of chord)for(let k=-2;k<=2;k++){
          let n=c+7*k;
          const stack=[n];
          while(stack.length<4){
            do {n++;} while(!chord.some(z=>mod(z-n,7)===0));
            stack.push(n);
          }
          const cost=stack.reduce((s,x,i)=>s+Math.abs(x-prev[i])+.56*Math.abs(x-[6,9,12,15][i]),0);
          if(cost<best){best=cost;chosen=stack;}
        }
        prev=chosen;
        const sustained=hollow||first||end||energy<.68||j%4===0||bloom>.63;
        if(sustained&&!(last&&end)){
          prev.forEach((d,i)=>{
            const t=at(b)+a()*.18+i*beat*.1;
            if(t>=dryStop) return;
            add("veil",t,pitch(d)+shift+(i===3&&a()<.32?12:0),
              (.043+.044*bloom)*(1-.33*energy)*decay,bar*harmonicRate*(.86+a()*.46),
              [-.32,.54,-.6,.23][i],shade*.75+a()*.15,.44,0,(i%2?1:-1)*loss*a()*.48);
          });
        }
      }
      // Recognition: the same attacks retain their old pitches as the ground
      // moves. At intermediate loss a few notes follow the new accompaniment.
      let sentence=(b%8>=4)!==(si===4);
      if(end||first||reprise) sentence=false;
      const phrase=sentence?reply:motif;
      const muted=(!first&&!end&&j%8>=6&&energy>.5)||(sec.name==="Division"&&j<2);
      const stretch=hollow||end||(!reprise&&(si===2||si===4)&&j%8<4);
      const fragment=loss>.4&&j%8>=4&&!stretch;
      const rotate=loss>.65?law*Math.floor(j/2):0;
      for(let i=0;i<phrase.length;i++){
        const n=phrase[i];
        const p=stretch?mod(n.pos*2+rotate,steps*4)-steps*(b%4):
          fragment?mod(n.pos*.5+rotate,steps):mod(n.pos+rotate,steps*2)-steps*pair;
        if(p<0||p>=steps) continue;
        const t=at(b,p)+keys()*.012;
        if(t>=dryStop||muted|| (last&&end&&i>0)) continue;
        if(i>0&&keys()<(hollow?.64:first&&j<2?.29:end?u*.89:.06+volatile*.29)) continue;
        const d=n.d+(sentence&&j%4>=2?law*2:0);
        const old=chordAt(hi);
        const snapped=(i===0||i===phrase.length-1||p%4===0);
        const remembers=keys()<loss*.9||reprise;
        const aligned=snapped?nearest(d,remembers?old:chord):d;
        let note=pitch(aligned)+(remembers?0:shift)+(fragment&&pair?12:0);
        if(note>84) note-=12;
        const vel=(.217+.026*(1-energy))*n.weight*decay*(fragment?.76:1);
        const len=(.19+tick*n.length)*(1.45+bloom*.9)*(stretch?1.9:fragment?.68:1);
        const pan=Math.sin(i*2.37+si*.48)*.32;
        add("key",t,note,vel,len,pan,shade*.74+keys()*.22,.22+bloom*.24,.13+loss*.23,loss*keys.sign()*keys()*.36);
        if(keys()<.14+energy*.14 && !end){
          const off=keys.pick([.5,.75,1.5,2.5])*tick;
          add("key",t+off,note+keys.pick([12,7,-12]),vel*.32,len*.53,-pan*2,.66,.42,.32);
        }
        if(loss>.27&&keys()<loss*.53){
          const start=t-tick*1.75;
          add("pull",start,note-12,vel*.45,t-start,-pan,.43,.52,.21,loss*law*.55);
        }
      }
      if((hollow||end||j%4>=2||muted)&&(!last||!end)){
        const arc=stream("arc"+(b%4)), count=arc.pick([1,2,3]);
        for(let k=0;k<count;k++){
          const pos=(k+.32)*steps/count;
          if(at(b,pos)>=dryStop) continue;
          const d=nearest(arc.int(10,18),chord);
          add("reed",at(b,pos),pitch(d)+shift,(.076+.04*bloom)*decay,
            bar/count*arc.pick([.51,.82,1.16]),arc.sign()*.42,shade*.73,.38,.19,
            (k===0?law:-law)*(.1+volatile*1.8));
        }
      }
      if(!hollow&&!end&&!exposed&&(!first||energy>.28||j>=sec.count/2)) {
        const lows=bassSteps.map(x=>x-steps*pair).filter(x=>x>=0&&x<steps);
        if(!lows.includes(0))lows.unshift(0);
        for(let i=0;i<lows.length;i++){
          const p=lows[i], t=at(b,p);
          if(t>=dryStop|| (i>0&&a()>intensity+.14) || (i===0&&j%4===3&&a()<volatile)) continue;
          const m=low+(i===0?0:a.pick([0,0,7,12,12,pitch(base+2)-pitch(base)]));
          add("bass",t,m,.226*(i===0?1:.75+a()*.28),tick*((lows[i+1]??steps)-p)*a.pick([.49,.78,1.02])+.04,0,shade,.047,0,clamp(lastBass-m,-12,12)*(a()<.29?1:0));
          lastBass=m;
        }
      } else if(!last&&!exposed&&b%2===0&&(!first||j>0)) add("bass",at(b),low,.113*decay,bar*1.45,0,.12,.1);
      // A two-bar accent lattice casts three shadows: low hits, wire, dust.
      // Displacement is shared within each family. The subdivisions can shear.
      const fill=last || (j%4===3&&drums()<.8);
      const broken=(j%4===3||loss>.73);
      const kit=intensity>.19 && !(first&&j<sec.count*.33&&sec.energy<.35)
        && !(reprise&&j<sec.count*.32) && !(j%8===5&&loss>.58);
      for(let p=0;p<steps;p++){
        const t=at(b,p);
        if(t>=dryStop) break;
        const q=p+pair*steps, g=mod(q-(broken?slip:0),2*steps);
        const strong=kick.includes(g), clap=back.includes(mod(q+slip,2*steps));
        const tailFill=fill&&p>=steps-4;
        const drive=clamp((intensity-.18)*1.3+.09);
        if(kit&&!exposed&&((strong&&(p===0||drums()<.55+drive*.6)) ||
          (!strong&&!clap&&drums()<drive*(tailFill?.32:.046)))) {
          add("kick",t,low,.486*(strong?1:.64),.32,0,shade,.032);
        }
        if(kit&&clap&&(intensity>.36||pair)){
          add("wire",t+.008,root,.296,.19+metal*.09,drums.sign()*.072,shade,.18,tailFill?.28:.045);
        } else if(kit&&!strong&&drums()<drive*(tailFill?.36:.083)){
          add("wire",t+.005,root+7,.12,.083,drums.sign()*.24,.47,.22,.07);
        }
        if((hat(g)||p%4===2||tailFill)&&drums()<.18+intensity*.84 && !end){
          const open=p%4===2&&drums()<.32;
          const v=(open?.138:.067+drums()*.05)*(.36+.73*energy);
          add("dust",t+drums()*.008,root,v,open?.135+metal*.13:drums()*.043+.019,
            .41*Math.sin(q*2.2),.28+.58*drums(),.15,open?.19:.044);
        }
        if(!end&&mod(q*split+offset,steps)<1+5*intensity&&drums()<.32+.54*energy) {
          const m=pitch(nearest(motif[q%motif.length].d,chord))+shift;
          add("pin",t,m,.064+intensity*.068,tick*(.57+drums()),drums.sign()*.63,shade,.29,.2);
        }
      }
      // Map a fragment of the spoken contour onto a continuously accelerating
      // train of excitations. In the gap, let the string ring on its own.
      const thread=stream("filament"+b);
      if(!end&&(exposed||thread()<loss*(hollow?.32:.34+intensity*.43))){
        const size=thread.pick([3,5,7,9,11]), curve=thread.pick([.54,1.45,2.1]);
        const width=tick*thread.pick([3,4,6,8,steps]), start=at(b)+thread()*(bar-width);
        for(let k=0;k<size;k++){
          const x=k/size, t=start+width*x**curve;
          if(t>dryStop-.04)break;
          const d=motif[k%motif.length].d-7;
          const len=Math.min(.68,width*((x+1/size)**curve-x**curve)*1.52+.066);
          add("thread",t,pitch(d)+shift,.165*(.51+.49*Math.sin(Math.PI*x)),len,
            law*(x*1.52-.76),.25+loss*.66,.26,.19,law*loss*(x-.27)*11);
        }
      }
      if(kit&&(fill||drums()<volatile*.53)&&intensity>.42) {
        const size=drums.pick([2,3,4,6]), n=drums.pick([trip,trip,4,8,9]);
        const start=Math.max(0,steps-size-(last?pause/tick:0)-drums.pick([0,0,2,4]));
        const curve=drums.pick([.75,1,1.47]), type=drums.pick(["pin","wire","wire","dust","key"]);
        for(let k=0;k<n;k++){
          const x=k/n, t=at(b)+tick*(start+size*x**curve);
          if(t>=dryStop) break;
          add(type,t,pitch(14+base)+Math.floor(x*5)*law,
            (type==="dust"?.095:.167)*(.43+.57*(law===1?x:1-x)),tick*size/n*.83+.017,
            .65*law*(x*2-1),mix(.24,.9,x),.18,k===n-1?.26:0);
        }
      }
      // Return to a recording of an earlier sentence. Each cloud has a single
      // reading direction, pitch ratio and scrub velocity.
      if(b>=4&&(hollow||end||last||a()<.09+.33*loss)) {
        const src=at(a.pick([0,2,Math.max(0,b-4)]),a.int(0,steps-1));
        const len=bar*(hollow||end?1.07:a.pick([.25,.5,.75]));
        const t=at(b)+Math.max(0,bar-len-(last?pause:0));
        const rate=a.pick([.5,.5,1,1.5,2])*(a()<.66?-1:1);
        add("print",t,src,(.075+loss*.138+bloom*.07)*decay,len,a.sign()*.55,.35+a()*.55,.42,.21,rate);
      }
      // A read head retreats by a few pulses, repeats and can lose speed.
      const edit=stream("splice"+b);
      if(b>2&&!end&&loss>.13&&edit()<loss*(fill?.94:hollow?.22:.255)){
        const width=edit.pick([2,3,4,6,8])*tick;
        const finish=Math.min(dryStop,at(b+1))-tick*edit.pick([0,0,2]);
        const count=edit.pick([2,3,trip,trip+1]);
        edits.push({time:finish-width,width,count,back:edit.pick([bar,bar*2,bar*1.5]),
          slope:edit.pick([.66,1,1,1.6]),speed:edit.pick([1,.5,1.5,-1,-.5]),
          drop:edit.pick([0,0,.77,-.52]),blend:.58+.39*loss});
      }
    }
  }
  events.sort((a,b)=>a.t-b.t);
  return {cfg,title,bpm,bar,bars,steps,beat,meter:tempoName,root,mode,duration,tone,events,sections,cuts,edits,route};
}
if(typeof module!=="undefined") module.exports=compose;
