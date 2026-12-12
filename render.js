// node render.js <seed> <destination.wav> [seconds] [fracture] [pulse] [bloom] [fx]
const fs=require("node:fs");
const compose=require("./src/score.js");
const {perform,wav24}=require("./src/sound.js");
const {markEffects,treat,mixEffects}=require("./src/effects.js");
const [seed,path,...sliders]=process.argv.slice(2);
if(!seed||!path||fs.existsSync(path)){
  console.error("Use node render.js seed new-file.wav [seconds] [fracture] [pulse] [bloom] [fx]. Choose a new destination.");
  process.exit(1);
}
const cfg={seed};
const fx=sliders.length===5?Number(sliders.pop()):0;
if(!Number.isInteger(fx)||fx<0||fx>7)throw Error("FX must be an integer between 0 and 7");
for(let i=0;i<sliders.length;i++){
  const x=Number(sliders[i]);
  if(!Number.isInteger(x)||x<(i?0:60)||x>(i?100:360)||i>3)throw Error("Expected 60–360 seconds and controls from 0–100");
  cfg[["seconds","fracture","pulse","bloom"][i]]=x;
}
const score=compose(cfg);
console.log(score.title,score.cfg,score.bpm,score.meter,score.duration.toFixed(2)+"s");
console.log(score.sections.map(s=>s.name+" "+s.time.toFixed(1)).join(", "));
console.time("Synthesis");
const audio=fx?mixEffects(perform(markEffects(score),undefined,treat),fx):perform(score);
console.timeEnd("Synthesis");
fs.writeFileSync(path,new Uint8Array(wav24(audio)),{flag:"wx"});
