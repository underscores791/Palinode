// Run with node test.js. No browser or packages needed.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const compose=require("./src/score");
const {perform,wav24}=require("./src/sound");
const {markEffects,treat,mixEffects}=require("./src/effects");
const musicCues=require("./src/scene");
const kinds=new Set(),metres=new Set(),forms=new Set();
const html=fs.readFileSync(__dirname+"/docs/index.html","utf8");
const manual=fs.readFileSync(__dirname+"/docs/Manual.html","utf8");
const topics=manual.match(/<summary>.*?<\/summary>/g);
assert(topics.length>=8&&topics.every(topic=>html.includes(topic)));
assert(!html.includes("data:image/png;base64,")&&manual.includes("data:image/png;base64,"));
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(ids).size,ids.length,"Duplicate ID in player");
for(const file of ["score.js","sound.js","effects.js","scene.js","style.css","player.js"]){
  assert(html.includes(fs.readFileSync(__dirname+"/src/"+file,"utf8")),file+" not up to date, run node build.js");
}
for(let i=0;i<144;i++){
  const cfg={seed:"proof "+i,seconds:[120,204,330][i%3],pulse:i%5*25,fracture:i%4===0?0:100,bloom:i%2*100};
  const s=markEffects(compose(cfg));
  forms.add(s.sections.map(a=>a.name).join());
  metres.add(s.meter);
  assert.equal(s.sections[0].time,0);
  assert(s.sections.every((a,j)=>a.count>=4&&a.count%4===0&&(!j||a.time>s.sections[j-1].time)));
  assert(s.duration>110&&s.duration<342);
  assert(s.events.length>150);
  for(let e of s.events){
    kinds.add(e.type);
    assert(e.t>=0&&e.t<s.duration&&e.len>0&&e.amp>0);
    assert(Object.values(e).every(value=>typeof value!=="number"||Number.isFinite(value)));
  }
  for(const e of s.edits) assert(e.time>=e.back&&e.time+e.width<s.duration);
  assert(s.events.some(e=>e.fx?.taps)&&s.events.some(e=>e.fx?.crush)&&s.events.some(e=>e.fx?.ahead));
  if(!cfg.fracture)assert.equal(s.edits.length,0);
}
assert(metres.size>=4&&forms.size>=4&&kinds.size>=10);
console.log("144 scores,",forms.size,"forms,",metres.size,"metres,",kinds.size,"voice types");
const original=compose({seed:"clay"});
assert.deepEqual(original,compose({seed:"clay"}));
function excerpt(s){
  return {...s,duration:12,events:s.events.filter(e=>e.t<11),cuts:[],edits:[]};
}
const audio=perform(excerpt(original));
assert(audio.left.every(Number.isFinite)&&audio.right.every(Number.isFinite));
assert(audio.left.some(x=>Math.abs(x)>.1));
assert(audio.left.every(x=>Math.abs(x)<=.859));
assert(audio.left.some((x,i)=>Math.abs(x-audio.right[i])>.01));
const wav=Buffer.from(wav24(audio));
assert.equal(wav.toString("ascii",8,16),"WAVEfmt ");
assert.equal(wav.readUInt32LE(4),wav.length-8);
assert.equal(wav.readUInt16LE(22),2);
assert.equal(wav.readUInt32LE(24),48000);
assert.equal(wav.readUInt16LE(34),24);
assert.equal(wav.readUInt32LE(40),48000*12*6);
assert(wav.equals(Buffer.from(wav24(perform(excerpt(original))))));
console.log("Stereo audio, WAV format, bundle freshness and exact repeat render passed.");

const section=original.sections.find(s=>s.name==="Division");
const shift=section.time;
const slice={...original,sections:[{...section,start:0,time:0}],bars:8,duration:8*original.bar+6,
  events:original.events.filter(e=>e.t>=shift&&e.t<shift+8*original.bar&&e.type!=="print")
    .map(e=>({...e,t:e.t-shift})),cuts:[],edits:[]};
const dry=perform(slice);
const wet=perform(markEffects(slice),undefined,treat);
assert.deepEqual(dry.left,wet.left);
assert.deepEqual(dry.right,wet.right);
const cues=musicCues(slice);
assert(cues.every(c=>c.at>=0&&c.u>=0&&c.u<=1));
assert(cues.some(c=>c.type==="reverse")&&cues.some(c=>c.type==="grain"));
for(const e of slice.events.filter(e=>e.fx?.taps)){
  const taps=e.fx.taps;
  taps.forEach((d,i)=>{
    if(i)assert(d-taps[i-1]<taps[i-1]-(taps[i-2]||0));
    assert(cues.some(c=>c.type==="repeat"&&c.at===e.t+d));
  });
}
assert(wet.packets.some(p=>p.unless===4));
assert(wet.packets.every(p=>p.start>=0&&p.start+p.data.length<=wet.left.length));
const fingerprints=new Set();
for(let fx=0;fx<=7;fx++){
  const mix=mixEffects(wet,fx);
  assert(mix.left.every(x=>Math.abs(x)<.885)&&mix.right.every(x=>Math.abs(x)<.885));
  fingerprints.add(require("node:crypto").createHash("sha256").update(mix.left).digest("hex"));
}
assert.equal(fingerprints.size,8);
assert.deepEqual(mixEffects(wet,0).left,dry.left);
console.log("All eight mixes, clean bypass, accelerating repeats and matching visual cues passed.");
