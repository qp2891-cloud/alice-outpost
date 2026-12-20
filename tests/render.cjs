'use strict';
// Optional renderer check. Run after build.cjs with @napi-rs/canvas installed.
// The executable artifact is loaded directly, not the source tree.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const {createCanvas,Path2D,loadImage}=require('@napi-rs/canvas');
(async()=>{
 const html=fs.readFileSync(path.join(__dirname,'../ALICE_Outpost_v1.4.html'),'utf8');
 const js=html.split('<script>')[1].split('</script>')[0];
 assert(!html.includes('<script src=')&&!html.includes('href="style.css"')&&!js.includes("im.src = 'art/"));
 const data=JSON.parse(js.split('const __ART_DATA__ = ')[1].split(';\n')[0]);
 const imgs={};
 for(const k of Object.keys(data)){
  assert(data[k].startsWith('data:image/webp;base64,'));
  imgs[k]=await loadImage(Buffer.from(data[k].split(',')[1],'base64'));assert(imgs[k].width>0);
 }
 console.log('Embedded WebP assets decoded:',Object.keys(data).length);
 const el=()=>({classList:{toggle(){}},dataset:{},parentElement:{classList:{toggle(){}}},style:{},children:[],appendChild(){},addEventListener(){},setAttribute(){},querySelectorAll(){return []},focus(){},querySelector(){return this;}});
 const ids=new Map([['world',createCanvas(1280,720)],['mini',createCanvas(176,176)],['mannequin',createCanvas(364,252)]]);
 for(const v of ids.values())v.addEventListener=()=>{};
 const events={};
 const document={createElement:k=>k==='canvas'?createCanvas(1,1):el(),getElementById:id=>{if(!ids.has(id))ids.set(id,el());return ids.get(id)},addEventListener(k,f){events[k]=f}};
 const env={document,window:{addEventListener(){}},createCanvas,imgs,events,assert,Path2D,console,setTimeout(){},devicePixelRatio:1,innerWidth:1280,innerHeight:720,localStorage:{setItem(){}}};
 vm.runInNewContext(js+`
   assert.equal(ART_NAMES.length,Object.keys(imgs).length);
   for(const id of ART_NAMES)assert(imgs[id],id);
   Object.assign(ART,imgs);Math.random=rngFactory(4);G=freshGame();onResize();fitBase();updateFog();updateHUD();
   drawWorld();
   const cmd=v=>events.click({target:{closest:()=>({dataset:{do:v},closest:()=>true})}});
   const pane=$('mannequin');
   openModal('alice');
   let n=0;
   for(const [width,height] of [[326,190],[364,253],[390,435]]){
     pane.getBoundingClientRect=()=>({width,height});
     for(let i=0;i<outfits.length;i++){
       cmd('fit:set');
       for(let side=0;side<2;side++){
         cmd('fit:view');cmd('fit:walk');cmd('fit:swing');cmd('fit:impact');
         for(const t of [.13,.38,1.2]){
           drawFittingRoom(fit.clock+t);
           const {data}=pane.getContext('2d').getImageData(0,0,pane.width,pane.height);
           assert(data.some((v,i)=>i%4===3&&v>200));n++;
         }
       }
     }
   }
   console.log(n,'fitting room frames across 3 viewport sizes');
   for(const name of ['alice','lab','save','guide','hqcfg','gacha','stages','gameover','clear']){openModal(name);closeModal();}
   let testCanvas=createCanvas(400,400),pen=testCanvas.getContext('2d');n=0;
   for(let e=1;e<=5;e++)for(let frame=1;frame<=6;frame++)for(let arm=0;arm<=11;arm++)for(const facing of [-1,1]){
     pen.clearRect(0,0,400,400);pen.save();pen.translate(200,337);pen.scale(facing,1);
     let gear=[frame%4,arm,arm%6,(arm+frame)%13,arm%7,arm%5,closeWeapon(arm)?1:0,frame,frame%5,(e+arm)%5];
     drawAlice(pen,e,gear,{head:'h_valk',scarf:'s_crimson',aura:'a_wings'},175,{face:facing,moving:true,phase:2,time:1.1,attack:.45});
     pen.restore();
     const px=pen.getImageData(0,0,400,400).data;
     assert(px.some((v,i)=>i%4===3&&v>200));
     for(let iy=0;iy<400;iy++)for(const x of [0,399])assert(px[(iy*400+x)*4+3]<100);
     n++;
   }
   console.log(n,'head/frame/weapon/facing renders passed');

   // Same rasterizer for combat and UI. Compare on-screen pixels, not filenames.
   const capture=(e,g,c={},y=0,h=400)=>{
     pen.clearRect(0,0,400,400);pen.save();pen.translate(180,336);
     drawAlice(pen,e,g,{...G.cosEq,scarf:'s_off',...c},282,{time:.91});pen.restore();
     return pen.getImageData(0,y,400,h).data;
   };
   const diff=(a,b)=>{let n=0;for(let k=0;k<a.length;k++)if(a[k]-b[k]>5||b[k]-a[k]>5)n++;return n};
   const g0=Array(10).fill(0);
   for(let e=1;e<=5;e++){
     const boots=capture(e,g0,{},290,55),head=capture(e,g0,{},42,94);
     for(let j=1;j<=6;j++){
       const g=[...g0];g[7]=j;
       assert.equal(diff(boots,capture(e,g,{},290,55)),0);
       assert.equal(diff(head,capture(e,g,{},42,94)),0);
     }
     for(let j=1;j<=12;j++){
       const g=[...g0];g[3]=j;
       assert.equal(diff(head,capture(e,g,{},42,94)),0);
       assert(diff(boots,capture(e,g,{},290,55))>90);
     }
     for(let lid=0;lid<5;lid++){
       let prior;
       for(let eye=0;eye<5;eye++){
          const g=[...g0];g[9]=lid;g[5]=eye;
          const pix=capture(e,g,{},65,96);
          if(prior)assert(diff(prior,pix)>5,'sensor obscured: '+[e,lid,eye].join());
          prior=pix;
       }
     }
   }
   for(const s of [1,3,4,5,7,8,9]){
     const all=[];
     for(let j=0;j<MODS[s].length;j++){
       const g=[...g0];g[s]=j;
       if(j)assert(ART[partArt(s,j)],'part image '+s+'-'+j);
       const px=capture(4,g);
       for(const other of all)assert(diff(px,other)>10,'identical mount '+s+'-'+j);
       all.push(px);
     }
   }
   // Tier-1 ballistic scope projects an eye monocle; higher fire-control tiers and reactors stay internal on the body.
   const baseHead=capture(4,g0);
   assert(diff(baseHead,capture(4,[1,0,0,0,0,0,0,0,0,0]))>10,'ballistic scope missing');
   assert.equal(diff(baseHead,capture(4,[2,0,0,0,0,0,0,0,0,0])),0,'drone controller should stay internal on head');
   assert.equal(diff(baseHead,capture(4,[0,0,3,0,0,0,0,0,0,0])),0,'reactor core should not render backpack');
   for(const k of COSMETICS)if(!['h_none','a_none','s_off','d_none'].includes(k.id))assert(ART[k.id],k.id);
   const protection=[0,0,0,3,5,2,0,6,4,3],civilian=[...protection];
   civilian[8]=civilian[9]=0;
   for(let i=1;i<=9;i++){
      const style={head:'cap'+(i%3+1),dress:'d'+i};
      assert.equal(diff(capture(4,protection,{...style,hideHelmet:true,hideArmor:true}),capture(4,civilian,style)),0);
      assert.equal(diff(capture(4,civilian,{...style,hideHat:true,hideDress:true}),capture(4,civilian)),0);
      assert(diff(capture(4,protection,style),capture(4,civilian,style))>500);
   }
   console.log('5 bodies, 30 frame and 60 leg swaps, 125 helmet/sensor views, mount uniqueness, 9 wardrobe combinations and visibility overrides passed.');

   // Inspect actual alpha bounds in the path of the cylinders, before any
   // transparency effect is applied. One local unit is two pixels.
   const chest=(f,skin,shell=0,dress='d_none',hideArmor=false)=>{
     const g=[...g0];g[7]=f;g[4]=skin;g[8]=shell;
     pen.clearRect(0,0,400,400);pen.save();pen.translate(200,28);pen.scale(2,2);
     drawTorso(pen,2,{walk:0},g,{...G.cosEq,scarf:'s_off',dress,hideArmor},0);
     pen.restore();return pen.getImageData(0,0,400,400).data;
   };
   const widthAt=(rgba,row)=>{
     let x=0,last=399;
     while(x<400&&rgba[4*(400*row+x)+3]<128)x++;
     while(last>=0&&rgba[4*(400*row+last)+3]<128)last--;
     return [x,last];
   };
   let clearance=1e3,lines=0;
   for(const f of [2,5]){
     const raw=chest(f,0);
     for(let skin=1;skin<=6;skin++){
       const fitSkin=chest(f,skin),plain=chest(0,skin);
       assert(diff(fitSkin,plain)>800,'skin did not conform '+[f,skin]);
       assert.equal(diff(fitSkin.subarray(0,100*1600),plain.subarray(0,100*1600)),0,'neck or shoulder moved');
       assert.equal(diff(fitSkin.subarray(242*1600),plain.subarray(242*1600)),0,'belt moved');
       assert.equal(diff(chest(f,skin,4),chest(0,skin,4)),0,'leak through armor');
       assert.equal(diff(chest(f,skin,0,'d6'),chest(0,skin,0,'d6')),0,'leak through dress');
       assert.equal(diff(fitSkin,chest(f,skin,4,'d_none',true)),0,'hiding armor did not restore the shaped skin');
       for(let row=28+2*56;row<=28+2*103;row++){
         const [a,b]=widthAt(raw,row),[l,r]=widthAt(fitSkin,row);
         assert(a<b&&l<r);
         const delta=Math.min(a-l,r-b);
         assert(delta>=1,'frame edge exceeds skin '+[f,skin,row,delta]);
         clearance=Math.min(clearance,delta);lines++;
       }
     }
   }
   assert.equal(skinFits.size,12);
   console.log('All 12 skin/frame fits passed. Waist scanlines:',lines,'minimum edge clearance in torso units:',clearance/2);
   openModal('alice');cmd('fit:slot:7');cmd('fit:compare');
   let pairs=0;
   for(const [width,height] of [[286,145],[352,191],[390,435]]){
     pane.getBoundingClientRect=()=>({width,height});
     for(const f of [2,5]){
       cmd('fit:slot:7');cmd('fit:try:'+f);cmd('fit:slot:4');
       for(let skin=1;skin<=6;skin++){
         cmd('fit:try:'+skin);drawFittingRoom(1);
         const cut=pane.width>>1,ctx=pane.getContext('2d');
         const l=ctx.getImageData(0,0,cut,pane.height).data,r=ctx.getImageData(cut,0,cut,pane.height).data;
         assert(fit.compare&&!fit.xray);
         cmd('fit:xray');drawFittingRoom(1);assert(fit.xray);
         const l2=ctx.getImageData(0,0,cut,pane.height).data,r2=ctx.getImageData(cut,0,cut,pane.height).data;
         assert.equal(diff(l,l2),0);assert(diff(r,r2)>500);
         cmd('fit:xray');cmd('fit:view');pairs++;
       }
     }
   }
   cmd('fit:compare');closeModal();
   console.log('Side-by-side and transparent body previews tested:',pairs,'pairs.');

   // Compare the mechanical contact of the two independent parts, not only
   // the final image: each must have opaque pixels on the same waist rows.
   const slotA=createCanvas(184,68),slotB=createCanvas(184,68);
   const a=slotA.getContext('2d'),b=slotB.getContext('2d');
   const edgeAlpha=(ctx,draw)=>{
     ctx.clearRect(0,0,184,68);ctx.save();ctx.translate(92,-79);
     draw(ctx);ctx.restore();return ctx.getImageData(0,0,184,68).data;
   };
   let waistPairs=0,minimum=1e4;
   for(const [stage,frame] of [[1,0],[2,2],[5,5]])for(let n=0;n<=12;n++){
     for(const [skin,shell] of [[0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],[1,1],[2,2],[3,3],[5,4]]){
       const gear=[0,6,0,n,skin,4,0,frame,shell,0],style={...G.cosEq,scarf:'s_off'};
       for(let j=0;j<3;j++){
         const pose=getPose(stage,gear,{phase:2*j+.1,moving:j>0,attack:j===2?.62:0});
         const upper=edgeAlpha(a,ctx=>{
           ctx.translate(pose.shift,PELVIS+pose.bob);ctx.rotate(pose.lean);ctx.translate(0,-PELVIS);
           drawTorso(ctx,stage,pose,gear,style,0);
         });
         const pelvis=edgeAlpha(b,ctx=>lowerRig(ctx,stage,pose,bodyLayers(gear,style)));
         let contact=0;
         for(let k=3;k<upper.length;k+=4)if(upper[k]>150&&pelvis[k]>150)contact++;
         assert(contact>65,'loose waist '+[stage,frame,n,skin,shell,j,contact]);
         minimum=Math.min(contact,minimum);waistPairs++;
       }
     }
   }
   console.log('Torso/hip overlap:',waistPairs,'static, walking and striking poses. Minimum opaque overlap:',minimum,'px at model scale.');
   openModal('alice');cmd('fit:slot:3');cmd('fit:try:6');cmd('fit:compare');
   let extraViews=0;
   for(const [width,height] of [[286,145],[352,191],[390,435]]){
     pane.getBoundingClientRect=()=>({width,height});
     for(const view of [0,1,2])for(const material of ['skin','plate']){
       cmd('fit:inspect:'+view);cmd('fit:layer:'+material);
       for(let i=0;i<2;i++){
         cmd('fit:walk');cmd('fit:view');drawFittingRoom(4.07);
         const rct=pane.getContext('2d'),half=pane.width>>1;
         const left=rct.getImageData(0,0,half,pane.height).data;
         const right=rct.getImageData(half,0,half,pane.height).data;
         assert(left.some((v,j)=>j%4===3&&v>200)&&right.some((v,j)=>j%4===3&&v>200));
         assert(diff(left,right)>500);
         extraViews++;
       }
     }
   }
   cmd('fit:compare');closeModal();
   console.log('Full-body, waist and leg inspection views:',extraViews);

   G.map.wave=1;spawnWave();G.hero.moving=true;G.evo=3;G.gear=[3,7,3,7,2,3,1,3,4,4];
   for(let i=0;i<380;i++){anim+=DT;stepSim();if(i%15===0)drawWorld();}
   console.log('World and combat smoke test passed.');
 `,env);
})().catch(e=>{console.error(String(e).slice(0,300),e.stack.split('\n').filter(l=>l.includes(' at ')).slice(0,3));process.exitCode=1});
