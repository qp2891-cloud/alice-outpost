const {createCanvas,Path2D,loadImage,GlobalFonts} = require('@napi-rs/canvas');
GlobalFonts.registerFromPath('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc','Noto');
const fs=require('fs'),vm=require('vm');
process.chdir(__dirname);
(async()=>{
 const el=()=>({classList:{toggle(){}},dataset:{},parentElement:{classList:{toggle(){}}},style:{},children:[],appendChild(){},addEventListener(){},setAttribute(){},querySelectorAll(){return []},focus(){},querySelector(){return this;}});
 const ids=new Map([['world',createCanvas(1280,720)],['mini',createCanvas(176,176)]]);
 for(const v of ids.values()) v.addEventListener=()=>{};
 const document={createElement:k=>k==='canvas'?createCanvas(1,1):el(),getElementById:id=>{if(!ids.has(id))ids.set(id,el());return ids.get(id)},addEventListener(){}};
 const imgs={};
 for(const f of fs.readdirSync('../src/art')) imgs[f.slice(0,-5)]=await loadImage('../src/art/'+f);
 let program=fs.readFileSync('../src/game.js','utf8')+'\n'+fs.readFileSync('scene.js','utf8');
 vm.runInNewContext(program,{document,window:{addEventListener(){}},createCanvas,imgs,fs,Path2D,console,process,setTimeout(){},devicePixelRatio:1,innerWidth:1280,innerHeight:720,localStorage:{setItem(){}}});
})()
