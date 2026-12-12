// Produce a portable, single-file instrument with no server or fetch calls.
const fs=require("node:fs"), path=require("node:path");
const read=name=>fs.readFileSync(path.join(__dirname,name),"utf8");
// The printed guide and in-app help share their content. Leave the large
// reference image in the separate manual so the instrument stays small.
const manual=read("docs/Manual.html");
const guide=manual.match(/<article class="guide">[\s\S]*?<\/article>/)[0]
  .replace(/<img\b[^>]*>/g,"")
  .replace(/<span class="standalone">.*?<\/span>/,"Close this guide with <b>×</b> or press <b>Esc</b>.");
const style=manual.match(/<style id="guide-style">[\s\S]*?<\/style>/)[0];
const html=read("src/interface.html").replace("<!-- GUIDE -->",()=>guide)
  .replace("<!-- GUIDE-STYLE -->",()=>style)
  .replace(/\/\* (STYLE|SCORE|SOUND|EFFECTS|SCENE|PLAYER) \*\//g,
  (_,key)=>read("src/"+key.toLowerCase()+(key==="STYLE"?".css":".js")));
fs.writeFileSync(path.join(__dirname,"docs/index.html"),html);
