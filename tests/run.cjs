'use strict';
// Local simulation runner. Browser drawing and storage are stubbed.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {join}=require('node:path');
const raw=fs.readFileSync(join(__dirname,'..','src','game.js'),'utf8');
const storage=new Map(), ids=new Map(), clicks={};
const ctx=new Proxy({},{get:(o,k)=>k==='createImageData'?(w,h)=>({data:new Uint8Array(4*w*h)}):()=>ctx});
function el(){
  return {parentElement:{classList:{toggle(){}}},dataset:{},textContent:'',style:{setProperty(){}},children:[],classList:{toggle(){},add(){},remove(){}},
  appendChild(){},remove(){},querySelector:()=>el(),querySelectorAll:()=>[],addEventListener(){},getContext:()=>ctx, getBoundingClientRect:()=>({width:800,height:400,left:0,top:0}), toDataURL:()=>'data:image/png;base64,AA==',setAttribute(){},focus(){},scrollIntoView(){},matches:()=>false,click(){},contains:()=>false};
}
const document={createElement:el,getElementById(id){if(!ids.has(id))ids.set(id,el());return ids.get(id)},addEventListener(k,fn){clicks[k]=fn},querySelector:()=>el(),querySelectorAll:()=>[],body:el(),documentElement:el()};
const surface={};
document.getElementById('world').addEventListener=(k,f)=>surface[k]=f;
document.getElementById('world').setPointerCapture=()=>{};
const env={fixture:name=>fs.readFileSync(join(__dirname,'sample_'+name+'.txt'),'utf8'),surface,document,confirm:()=>true,window:{addEventListener(k,f){clicks[k]=f}},console,assert,Math:Object.create(Math),localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},setTimeout(){},requestAnimationFrame(){},innerWidth:1366,innerHeight:768,devicePixelRatio:1,clicks,ids,atob,btoa,escape,unescape,Buffer,structuredClone,performance};
const prep=`
  const start=(n=42)=>{G=freshGame(); fxList=[];trucks=[];modal='';paused=false;audioOn=false;Math.random=rngFactory(n);updateFog();};
  function cmd(v){clicks.click({target:{closest:()=>({dataset:{do:v},closest:()=>true})}});}
  function run(sec){for(let j=0;j<Math.round(sec/DT);j++){if(G.map.gameOver)break;anim+=DT;stepSim();}}
  function build(k,x,y){assert.equal(placeBuilding(ix(x,y),k),true,'placement '+k+' at '+x+','+y);return G.map.blds[ix(x,y)];}
  start();
`;
vm.runInNewContext(raw+'\n'+prep+'\n'+fs.readFileSync(join(__dirname,process.argv[2]||'checks.js'),'utf8'),env,{filename:'simulation.js'});

