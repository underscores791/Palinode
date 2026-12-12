// Offline stereo synthesis. Every voice, including the noise transients, starts
// from the score. Phases are measured in cycles and envelopes in seconds.
function perform(score, progress=()=>{}, processor=null) {
  const packets=[];
  const sr=48000, dt=1/sr, N=Math.ceil(score.duration*sr);
  const {tone,beat}=score;
  const array=n=>new Float32Array(n);
  const left=array(N), right=array(N), wet=array(N), delay=array(N), duck=array(N);
  const table=array(16385);
  for(let i=0;i<table.length;i++)table[i]=Math.sin(i*Math.PI/8192);
  function sin(x){
    const f=x*16384+16777216, j=f|0, i=j&16383;
    return table[i]+(table[i+1]-table[i])*(f-j);
  }
  const exp=t=>Math.exp(-1/(t*sr));
  const sat=x=>x/Math.sqrt(1+x*x);
  function voice(e) {
    const {type,t,m,len,amp,pan,shade:h,room,send,bend}=e;
    const base=Math.round(t*sr), n=Math.min(N-base,Math.ceil(len*sr));
    if(n<=0)return;
    const hz=440*2**((m-69+tone.tuning)/12), f=hz*dt;
    const l=Math.sqrt((1-pan)*.5), r=Math.sqrt((1+pan)*.5);
    let z=e.salt|1;
    function noise(){
      z^=z<<13;z^=z>>>17;z^=z<<5;
      return z/2147483648;
    }
    const capture=processor&&e.fx?array(n):null;
    function write(i,v,s=0){
      const k=i+base;
      if(capture)capture[i]=amp*v;
      left[k]+=amp*(v*l+s);
      right[k]+=amp*(v*r-s);
      wet[k]+=amp*v*room;
      delay[k]+=amp*v*send;
    }
    let phase=0, a=1,b=1,c=1,slow=0,fast=0;
    if(type==="key"||type==="pull"){
      // Two coupled resonators. Their partials pass in and out of alignment
      // over the decay, with an independent, much shorter, felt impact.
      const family=tone.voice, ratio=[2.002,3.005,1.001][family]+tone.skin*.008;
      const bell=[3.012,4.18,2.731][family], index=[.15,.083,.246][family]*h;
      const life=exp(len*.324), mod=exp(.084+len*.157), strike=exp(.009);
      const rev=type==="pull", spread=.001+.0026*tone.metal;
      const attack=1/(sr*(.0016+.004*(1-h)+(family===2?.013:0)));
      const partial=family===1?6.73+tone.grain*.33:4.005;
      const detune=family===2?.009:.002;
      for(let i=0;i<n;i++){
        phase+=f*(1+bend*.057*b);
        const p=phase, wob=index*(.18+.82*b)*sin(ratio*p+.04*b*sin(p*5.01));
        const core=sin(p+wob);
        const second=sin(p*(1+spread+detune)+wob*.66);
        const edge=family===1?.55*b+.09:family===0?.26*a:.14;
        const ring=(.17+.25*h)*a*sin(p*bell+.04*b*sin(p*1.47))+.185*a*sin(p*2.001)
          +edge*sin(p*partial+.026*sin(p*1.007));
        slow+=.39*(noise()-slow);
        const env=Math.min(1,i*attack,(n-i)/Math.min(1300,n*.26))*a;
        const v=env*(.58*core+.31*second+ring+slow*c*.36);
        write(rev?n-1-i:i,v,(core-second)*env*.12);
        a*=life;b*=mod;c*=strike;
      }
    } else if(type==="veil"){
      const drift=.025+tone.sway*.14, ph=noise(), q=noise(), speed=(.07+.18*tone.skin)*dt;
      const delta=.0015+.003*tone.space, d=dt*(.23+tone.sway*.36);
      let air=0, ph2=q, ph3=ph;
      for(let i=0;i<n;i++){
        const x=i/n, tide=sin(ph+i*speed), swell=sin(.5*x);
        const amp=swell*swell*(.84+.16*tide);
        phase+=f*(1+bend*.058*x+.0019*tide);
        ph2+=f*(1+delta+.0011*sin(q+i*d)+bend*.058*x);
        ph3+=f*(1-delta+bend*.058*x);
        const o=phase+drift*.18*sin(q+i*d);
        const body=sin(o+.084*h*sin(2.004*o))+.37*h*sin(phase*2.001)
          +.19*(1+tide)*sin(phase*5.009+.11*sin(phase*2.003));
        const u=sin(ph2)+h*.31*sin(ph2*3), v=sin(ph3)+h*.29*sin(ph3*4);
        air+=.081*(noise()-air);
        write(i,amp*(body*.56+(u+v)*.32+.089*air),amp*.26*(u-v));
      }
    } else if(type==="reed"){
      let air=0;
      const port=exp(.046+tone.sway*.075), ph=noise(), onset=Math.min(.14,len*.31);
      for(let i=0;i<n;i++){
        const t=i*dt, x=i/n;
        const vib=sin(t*5.2+ph+.11*sin(t*1.26));
        phase+=f*(1+bend*.057*a+.0038*vib*(1-a));
        const swell=Math.min(1,t/onset,(len-t)/(.4*len));
        const env=swell*swell*(3-2*swell)*(.82+.18*sin(x*.87));
        air+=.16*(noise()-air);
        const p=phase+.047*h*sin(phase*2+.12*sin(t*1.47))+.012*air;
        write(i,env*(sin(p)+.31*h*sin(p*2.002+.06)+h*.21*sin(p*3.002)+air*.14));
        a*=port;
      }
    } else if(type==="bass"){
      const snap=exp(.032+.074*tone.skin), drop=exp(.011), port=exp(.029);
      const low=f*(m>=51?.5:1), interval=2**(bend/12)-1;
      const attack=Math.min(n*.2,sr*.003), release=Math.min(n*.38,sr*.074);
      let sm=0;
      for(let i=0;i<n;i++){
        phase+=low*(1+interval*c+.076*b);
        const s=sin(phase), overtone=sin(phase*2+.095*h*a*sin(phase*3.003));
        const grain=sin(phase*3+.11*h*a*sin(phase*2))+.52*a*sin(phase*5.01);
        const buzz=tone.bass===1?h*.38*sin(phase*4+.37*a*sin(phase*1.002)):
          tone.bass===2?.49*h*sin(phase*2.013+.53*h*a*sin(phase)):0;
        const body=s+(.22+.54*h*a)*overtone+(.074+.38*h*a)*grain+buzz;
        sm+=(.05+h*(.035+.32*a))*(sat(body*(1.34+h*.6))-sm);
        write(i,Math.min(1,i/attack,(n-i)/release)*(.69+.31*a)*sm*1.25);
        a*=snap;b*=drop;c*=port;
      }
    } else if(type==="kick"){
      const fund=(43+tone.skin*13)*dt;
      const fall=exp(.018+tone.grain*.021), hit=exp(.0035), life=exp(.052+.039*tone.grain);
      for(let i=0;i<n;i++){
        phase+=fund*(1+1.56*a+8.5*b);
        const env=Math.min(1,i/19,(n-i)/384)*c;
        const v=sin(phase+.057*a*sin(2*phase))+.27*noise()*b;
        write(i,sat(1.73*v)*env*1.21);
        duck[base+i]=Math.max(duck[base+i],c);
        a*=fall;b*=hit;c*=life;
      }
    } else if(type==="wire"){
      const kit=tone.kit, body=([128,232,163,332][kit]+tone.metal*63+(m-score.root)*4)*dt;
      const fall=exp(.005+.01*tone.grain), life=exp(len*[.244,.123,.29,.16][kit]), ring=exp([.043,.032,.027,.016][kit]);
      let prev=0, crack=0;
      const step=[2,4,1,3][kit];
      for(let i=0;i<n;i++){
        phase+=body*(1+.96*a);
        if(i%step===0)crack=noise();
        fast+=(.32+.44*h)*(crack-fast); slow+=(kit===2?.26:.103)*(crack-slow);
        const fizz=fast-slow;
        const shell=sin(phase+.081*a*sin(phase*3.16))+.43*sin(phase*1.578)+.24*sin(phase*2.13);
        const env=Math.min(1,i/26,(n-i)/280);
        const snap=kit===2&&i<1700?1.04+.79*sin(i*.00188):1;
        const v=.64*c*shell+b*(fizz+prev*.27)*snap*(kit===3?.96:1.34);
        write(i,env*sat(v*1.28)*(.83+.17*b));
        prev=fizz;a*=fall;b*=life;c*=ring;
      }
    } else if(type==="dust"){
      const life=exp(len*.268), edge=exp(.005), freq=(3120+2200*tone.metal)*dt;
      let last=0;
      for(let i=0;i<n;i++){
        phase+=freq;
        const w=noise();
        fast+=(.65+.27*h)*(w-fast); slow+=.47*(w-slow);
        const s=sin(phase+.25*sin(phase*1.477))+.62*sin(phase*1.91);
        const v=(fast-slow)*2.19+.21*s+.29*b*(w-last);
        write(i,Math.min(1,i/27,(n-i)/133)*a*v);
        last=w;a*=life;b*=edge;
      }
    } else if(type==="pin"){
      const fall=exp(.0023), life=exp(len*.205);
      const freq=Math.min(.063,f*(2+tone.metal*1.47));
      for(let i=0;i<n;i++){
        phase+=freq*(1+1.85*a);
        const s=sin(phase+.143*h*sin(phase*1.416))+.35*sin(phase*1.69);
        slow+=.55*(noise()-slow);
        write(i,Math.min(1,i/12,(n-i)/96)*b*(s*.68+slow*(a+.15)));
        a*=fall;b*=life;
      }
    } else if(type==="thread"){
      const delayLength=1/f, wire=array(Math.ceil(3*delayLength+5));
      const fall=exp(.006+.014*tone.grain), life=exp(.31*len);
      let writeHead=0, previous=0;
      for(let i=0;i<n;i++){
        const x=i/n;
        const period=delayLength*(1+(2**(-bend/12)-1)*x)+.45*sin(3*x);
        let pos=writeHead-period;
        if(pos<0)pos+=wire.length;
        const j=pos|0, now=wire[j]+(pos-j)*(wire[(j+1)%wire.length]-wire[j]);
        const impulse=noise()*a;
        slow+=.094*(impulse-slow);
        const v=.82*(impulse-slow)+.977*(now*.68+previous*.32);
        wire[writeHead]=v;
        if(++writeHead===wire.length)writeHead=0;
        fast+=(.3+.46*h)*(v-fast);
        write(i,Math.min(1,i/51,(n-i)/360)*b*sat(2.8*fast));
        previous=now;a*=fall;b*=life;
      }
    } else if(type==="print"){
      // Overlapping Hann windows, reading only past, pre-effects sound.
      const width=Math.floor(sr*(.052+.174*h)), stride=Math.floor(width*.36);
      const speed=.09+noise()*.34, read=m*sr;
      const grain=array(n);
      for(let k=-stride;k<n;k+=stride) {
        const pos=read+k*speed+noise()*.035*sr;
        const rate=bend*(1+.007*noise());
        for(let i=Math.max(0,-k);i<width&&k+i<n;i++){
          const p=pos+i*rate, j=Math.floor(p);
          if(j<0||j+1>=base)continue;
          const w=sin(.5*i/width);
          grain[k+i]+=(left[j]+right[j]+(p-j)*(left[j+1]+right[j+1]-left[j]-right[j]))*w*w;
        }
      }
      for(let i=0;i<n;i++){
        slow+=.053*(grain[i]-slow);
        fast+=.49*(grain[i]-fast);
        const w=sin(.5*i/n);
        write(i,(fast-slow*.9)*w*1.87);
      }
    }
    if(capture)processor(e,capture,sr,packets);
  }
  for(let i=0;i<score.events.length;i++){
    voice(score.events[i]);
    if(i%64===0)progress(.68*i/score.events.length);
  }
  for(const e of score.edits){
    const start=Math.round(e.time*sr), total=Math.round(e.width*sr);
    const source=start-Math.round(e.back*sr);
    for(let j=0;j<e.count;j++){
      const a=Math.round(total*(j/e.count)**e.slope);
      const b=Math.round(total*((j+1)/e.count)**e.slope);
      let pos=source;
      for(let k=a;k<b;k++){
        const i=start+k, p=Math.floor(pos), x=pos-p;
        const fade=Math.min(1,k/260,(total-k)/330);
        const win=Math.min(1,(k-a)/98,(b-k)/184);
        const w=e.blend*fade;
        if(p>=0&&p+1<start){
          const l=(left[p]+x*(left[p+1]-left[p]))*win;
          const r=(right[p]+x*(right[p+1]-right[p]))*win;
          left[i]+=w*(l-left[i]);right[i]+=w*(r-right[i]);
          delay[i]+=.115*w*(l+r);
        }
        pos+=e.speed*(1-e.drop*k/total);
      }
    }
  }
  // Asymmetric tape taps feed an eight-line orthogonal feedback network.
  const tapeL=array(Math.round(sr*beat*tone.echo)),tapeR=array(Math.round(sr*beat*tone.echo*1.501));
  let dl=0,dr=0,loL=0,loR=0,tl=0,tr=0;
  const lines=[1493,1823,2113,2381,2689,3109,3449,3911].map(k=>array(k));
  const idx=new Int32Array(8), damp=array(8), hp=array(8);
  const feedback=.74+tone.space*.208;
  let dcL=0,dcR=0, pump=0, cut=0, hush=1;
  const block=480, peaks=array(Math.ceil(N/block)), power=array(peaks.length);
  for(let i=0;i<N;i++){
    if((i&524287)===0)progress(.68+.24*i/N);
    dl+=.36*(tapeL[tl]-dl); dr+=.31*(tapeR[tr]-dr);
    loL+=.037*(dl-loL); loR+=.037*(dr-loR);
    const el=dl-loL, er=dr-loR;
    tapeL[tl]=delay[i]+.42*er; tapeR[tr]=delay[i]*.57+.49*el;
    if(++tl===tapeL.length)tl=0;
    if(++tr===tapeR.length)tr=0;
    let sum=0;
    for(let j=0;j<8;j++){
      const tap=lines[j][idx[j]];
      damp[j]+=.48*(tap-damp[j]);
      hp[j]+=.014*(damp[j]-hp[j]);
      sum+=damp[j]-hp[j];
    }
    const input=(wet[i]+(el+er)*.25)*.32;
    for(let j=0;j<8;j++){
      const buf=lines[j];
      buf[idx[j]]=input+feedback*(damp[j]-hp[j]-sum*.25);
      if(++idx[j]===buf.length)idx[j]=0;
    }
    const wl=(damp[0]-damp[1]+damp[4]-damp[7]), wr=(damp[2]-damp[5]+damp[3]-damp[6]);
    pump+=.006*(duck[i]-pump);
    const time=i*dt, gap=score.cuts[cut];
    if(gap&&time>gap.to)cut++;
    let gate=1;
    if(gap&&time>=gap.from&&time<=gap.to)gate-=gap.amount*Math.min(1,(time-gap.from)*22,(gap.to-time)*55);
    hush+=.018*(gate-hush);
    const gain=hush*(1-.17*pump)*Math.min(1,(N-1-i)/(sr*2.5));
    duck[i]=gain;
    const xl=left[i]+el+wl*1.13, xr=right[i]+er+wr*1.13;
    dcL+=.0024*(xl-dcL);dcR+=.0024*(xr-dcR);
    const l=left[i]=gain*sat((xl-dcL)*1.63);
    const r=right[i]=gain*sat((xr-dcR)*1.63);
    const k=(i/block)|0;
    peaks[k]=Math.max(peaks[k],Math.abs(l),Math.abs(r));
    power[k]+=(l*l+r*r)*.5/block;
  }
  // Level by the upper quartile of one-second energy windows. Look ahead
  // across the next peak block and release over ~150 ms.
  const energy=[];
  for(let j=0;j+100<power.length;j+=50) {
    let p=0;
    for(let k=0;k<100;k++)p+=power[j+k];
    energy.push(Math.sqrt(p/100));
  }
  energy.sort((a,b)=>a-b);
  const gain=Math.min(3.8,.16/Math.max(.01,energy[Math.floor(energy.length*.75)]||0));
  let g=gain;
  const levels=array(peaks.length);
  for(let k=0;k<peaks.length;k++){
    const ceiling=.858/Math.max(peaks[k],peaks[k+1]||0,.00001);
    const target=Math.min(g+(gain-g)*.065,ceiling);
    if(k===0)g=target;
    for(let i=k*block,end=Math.min(N,i+block);i<end;i++){
      const factor=g+(target-g)*(i-k*block)/block;
      left[i]*=factor;right[i]*=factor;
      duck[i]*=factor*1.52;
    }
    levels[k]=Math.sqrt(power[k])*target;
    g=target;
  }
  // Reuse the gain envelope so the extra voices respect the same rests,
  // low-end ducking and fade as the original ensemble.
  for(const {data,start} of packets){
    let dc=0;
    for(let j=0;j<data.length;j++){
      dc+=.0024*(data[j]-dc);
      const fade=Math.min(1,(data.length-j-1)/96);
      data[j]=(data[j]-dc)*duck[start+j]*fade;
    }
  }
  progress(1);
  return {left,right,sr,levels,packets};
}

// Interleaved, little endian 24-bit PCM with triangular dither.
function wav24({left,right,sr}){
  const size=left.length*6;
  const buffer=new ArrayBuffer(44+size), v=new DataView(buffer), u=new Uint8Array(buffer);
  function tag(i,s){for(let j=0;j<s.length;j++)u[i+j]=s.charCodeAt(j);}
  tag(0,"RIFF");v.setUint32(4,size+36,true);tag(8,"WAVEfmt ");v.setUint32(16,16,true);
  v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,sr,true);
  v.setUint32(28,sr*6,true);v.setUint16(32,6,true);v.setUint16(34,24,true);
  tag(36,"data");v.setUint32(40,size,true);
  let state=73681;
  const rnd=()=>((state=Math.imul(1664525,state)+1013904223)>>>0)/4294967296;
  let j=44;
  for(let i=0;i<left.length;i++) {
    const l=Math.round(left[i]*8388607+rnd()-rnd()),r=Math.round(right[i]*8388607+rnd()-rnd());
    u[j++]=l;u[j++]=l>>8;u[j++]=l>>16;u[j++]=r;u[j++]=r>>8;u[j++]=r>>16;
  }
  return buffer;
}
if(typeof module!=="undefined")module.exports={perform,wav24};
