let count=0;
function check(name,f){start();f();count++;console.log('OK '+name);}
function stocked(){for(const k of Object.keys(RES))G.stock[k]=1000;}
function stable(m){
 m.cleared=true;G.cleared[m.id]=1;G.unlocked=Math.min(3,m.id+1);
 m.wave=STAGES[m.id].waves;m.waveActive=false;m.waveTimer=0;m.enemies=[];
}
check('starter chain and fog',()=>{
 build('mine',15,18);build('mine',26,23);build('mine',19,26);build('forge',24,20);
 assert.equal(G.stock.fe,0);run(12);assert.equal(G.stock.iron,36);assert.equal(G.stock.copper,24);
 assert(placementIssue(ix(0,0),'wall'));assert(placementIssue(ix(20,20),'wall'));assert(placementIssue(ix(22,21),'mine'));
});
check('forecast is pure and subtracts consumption',()=>{
 stocked();build('mine',15,18);build('forge',19,19);build('asm',22,19);
 let old=JSON.stringify(G),p=forecast();assert.equal(JSON.stringify(G),old);
 assert(p.gross.iron>0&&p.net.iron<0);assert(p.net.chip>0);
 for(let t=0;t<1200;t++)runIndustry(G.map,G.stock,true);
 for(const k of Object.keys(RES))assert(Math.abs(G.stock[k]-JSON.parse(old).stock[k]-60*p.net[k])<1e-6);
});
check('no free output from blocked plant and zero safety stock',()=>{
 G.stock.cu=0;build('forge',19,19);assert.equal(forecast().gross.copper,0);
 $('bulkMin').value='0';cmd('hqauto:1.0');
 assert.equal(G.exportRules[0].iron.min,0);assert.equal(G.exportRules[0].copper.rate,0);
});
check('production honors stop, level and inputs',()=>{
 stocked();const b=build('loom',19,19);b.lv=3;b.rec='heart';
 run(4);assert.equal(G.stock.heart,1003);assert.equal(G.stock.fiber,994);
 cmd('setrec:'+b.i+',off');run(4);assert.equal(G.stock.heart,1003);
 cmd('setrec:'+b.i+',fiber');G.stock.quartz=1;run(4);assert.equal(G.stock.fiber,995);
});
check('0.1/s, sector credit, no import loop and bounded backlog',()=>{
 G.unlocked=1;G.exportRules[0]={iron:{rate:.1,min:24}};
 run(5);changeSector(1);G.exportRules[1]={iron:{rate:.1,min:0}};run(5);
 assert.equal(G.hqStock.iron,1);assert.equal(G.stock.iron,26);
 changeSector(0);run(10);assert.equal(G.stock.iron,24);assert.equal(G.stageStocks[1].iron,25);
 G.exportRules[0].iron.rate=99;run(1);G.stock.iron=25;run(.05);assert(G.map.credit.iron<1);
});
check('requests are opt-in, respect tier, and cannot produce PT by round trip',()=>{
 const pad=build('reqpad',19,19);assert.equal(pad.rec,'off');G.hqStock.iron=30;
 const initial=G.stock.iron,pt=G.pt;G.exportRules[0]={iron:{rate:1,min:initial}};
 cmd('setrec:'+pad.i+',iron');run(8);assert.equal(G.stock.iron,initial+4);
 cmd('setrec:'+pad.i+',off');run(4);assert.equal(G.pt,pt);assert.equal(G.hqStock.iron,30);
 G.hqReqLv=4;pad.lv=3;cmd('setrec:'+pad.i+',iron');run(1.8);assert.equal(G.hqStock.iron,0);
});
check('remote request and passive supplies',()=>{
 const pad=build('reqpad',19,19);cmd('setrec:'+pad.i+',coal');stable(G.map);changeSector(1);
 run(10);assert.equal(G.stageStocks[0].coal,8);assert.equal(G.hqStock.coal,2);assert.equal(G.hqStock.iron,8);
});
check('active 6 percent event and one payout',()=>{
 stable(G.map);const m=G.map;m.surgeRollT=DT;const rand=Math.random;
 Math.random=()=>.0599;waveClock(m,true);Math.random=rand;assert.equal(m.waveTimer,10);
 for(let t=0;t<200;t++)waveClock(m,true);
 assert(m.waveActive);assert.equal(m.wave,5);assert.equal(m.enemies.filter(e=>e.boss).length,1);
 assert.equal(m.enemies.find(e=>e.boss).max,Math.round(650*1.45));
 const pt=G.pt;m.enemies=[];finishWave(m,true);finishWave(m,true);
 assert.equal(G.pt,pt+120);assert(!m.surge&&m.cleared);
 m.surgeRollT=DT;Math.random=()=>.06;waveClock(m,true);Math.random=rand;assert(!m.surge);
});
check('off-screen siege resolves once and cannot inflate wave count',()=>{
 let m=G.map;stable(m);for(const p of [[19,19],[19,22],[22,19],[22,22]])build('turret',...p);
 const rep=defenseReport(m);assert(rep.strength>=rep.surge);
 changeSector(1);m.surge={waves:1};m.waveTimer=.1;const pt=G.pt;
 run(1);assert.equal(G.pt,pt+100);assert(!m.surge);assert.equal(m.wave,5);assert.equal(m.enemies.length,0);
});
check('tactical wave continues through map change and save',()=>{
 let m=G.map;G.unlocked=1;spawnWave();const n=m.enemies.length;spawnWave(true);assert.equal(m.enemies.length,n);
 const old=m.enemies[0].x;changeSector(1);run(2);assert.notEqual(m.enemies[0].x,old);
 G=readGame(JSON.stringify(G));changeSector(0);assert.equal(G.map.wave,1);assert.equal(G.map.enemies.length,n);assert(G.map.waveActive);
});
check('remote capture, persistent unlocks and no HQ loss',()=>{
 let m=G.map;stable(m);m.coreHp=1;G.evo=2;G.hqStock.heart=42;
 changeSector(1);m.surge={waves:1};m.waveTimer=.05;run(.1);
 assert(m.gameOver);assert(!G.cleared[0]);assert.equal(G.unlocked,1);
 const other=G.map;changeSector(0);assert(!G.map.gameOver);assert.equal(G.stock.fe,18);assert.equal(G.hqStock.heart,42);assert.equal(G.evo,2);
 changeSector(1);assert.equal(G.map,other);
});
check('foreground defeat, reload and retry',()=>{
 G.stock.fe=0;G.hqStock.chip=9;G.evo=1;G.owned['5-1']=1;
 run(80);assert(G.map.gameOver);assert.equal(modal,'gameover');save();G=load();assert(G.map.gameOver);
 cmd('retry');assert.equal(G.stock.fe,18);assert.equal(G.evo,1);assert.equal(G.owned['5-1'],1);assert.equal(G.hqStock.chip,9);assert.equal(G.map.wave,0);
});
check('armor in active, visited and new sectors',()=>{
 G.unlocked=3;const old=build('turret',19,19);old.hp=old.max/2;
 changeSector(1);stocked();cmd('upfac:armor');
 assert.equal(old.hp,150);assert.equal(old.max,300);assert.equal(G.map.coreMax,1625);
 changeSector(2);assert.equal(G.map.coreMax,2000);
});
check('upgrade costs, demolition and persistence',()=>{
 const b=build('mine',15,18);cmd('upbld:'+b.i);assert.equal(b.lv,2);
 const before=G.stock.fe;cmd('sellbld:'+b.i);assert.equal(G.stock.fe-before,9);assert(!load().map.blds[b.i]);
});
check('personal barrier never reduces core damage',()=>{
 let m=G.map;spawnWave();const e=m.enemies[0];e.x=HMID;e.y=HMID;m.enemies=[e];
 G.evo=2;G.gear[1]=9;G.gear[6]=2;marchEnemies(m,true);assert.equal(m.coreHp,m.coreMax-e.dmg);assert.equal(shieldPoints(),155);
});
check('research from T1 to T4 and all equipment',()=>{
 stocked();cmd('evolve');cmd('respart:0:1');assert(!G.owned['0-1']);
 for(const key of ['upfac:prod','upfac:turret','respart:5:1'])cmd(key);
 assert.equal(maxOpenTier(),2);
 for(const key of ['upfac:prod','uphqreq','respart:2:1','respart:2:2'])cmd(key);
 assert.equal(maxOpenTier(),3);
 for(const key of ['upfac:prod','upfac:turret','upfac:turret','respart:2:3'])cmd(key);
 assert.equal(maxOpenTier(),4);
 for(let i=0;i<MODS.length;i++)for(let j=1;j<MODS[i].length;j++) {
   cmd('respart:'+i+':'+j);assert(G.owned[i+'-'+j]);cmd('equip:'+i+':'+j);assert.equal(G.gear[i],j);
 }
 for(let i=0;i<4;i++)cmd('evolve');assert.equal(G.evo,5);assert.equal(readGame(JSON.stringify(G)).gear[5],4);
});
check('legacy code + invalid saves are atomic',()=>{
 const temp=build('reqpad',19,19);delete temp.rec;
 G.stageMaps[0]=G.map;G.stageStocks[0]=G.stock;delete G.revision;delete G.unlocked;G.exportAcc={iron:.5};
 const legacy=Buffer.from(JSON.stringify(G)).toString('base64');
 acceptSave(legacy);assert.equal(G.revision,13);assert.equal(G.map.credit.iron,.5);assert.equal(G.map.blds[temp.i].rec,'iron');
 const before=JSON.stringify(G);for(const str of ['bad','{}',before.slice(0,-8),before.replace('"stage":0','"stage":9')]){acceptSave(str);assert.equal(JSON.stringify(G),before);}
});
check('modal inputs do not move player or change tools',()=>{
 openModal('hqcfg');const orig=tool;for(const key of ['Digit1','KeyA','Minus','KeyV'])clicks.keydown({code:key});
 assert(!keysDown.size);assert.equal(tool,orig);closeModal();
 clicks.keydown({code:'KeyH'});assert.equal(tool,'extractor');clicks.keydown({code:'Minus'});assert(cam.z<1);
});
check('every menu and building card',()=>{
 stocked();for(const v of ['lab','gacha','save','stages','hqcfg','guide','alice','gameover','clear']){openModal(v);assert($('modalBody').innerHTML.length>20);closeModal();}
 openModal('lab');cmd('labtab:part');assert($('modalBody').innerHTML.includes('respart:5:1'));closeModal();
 selectTool();for(const k of Object.keys(BLDS)){const b=build(k,...(k==='mine'?[15,18]:[19,19]));selBld=b.i;showBldCard(true);assert(!$('bldCard').hidden);delete G.map.blds[b.i];}
});
check('continuous movement can finish at maximum speed',()=>{
 G.evo=5;G.gear[3]=6;directHero(ix(29,17));run(3);assert.equal(G.hero.tx,null);assert.equal(G.hero.x,29);
});
check('new game waits for the first order',()=>{
 G.awaiting=true;run(100);assert.equal(G.map.waveTimer,36);
 cmd('callwave');assert(!G.awaiting);assert.equal(G.map.wave,0);run(30);assert(Math.abs(G.map.waveTimer-6)<1e-7);
});
check('two-finger pinch, cancel, no stray construction',()=>{
 W=1366;H=768;fitBase();selectTool('wall');const z=cam.z;
 const point=(n,x,y)=>({pointerId:n,pointerType:'touch',clientX:x,clientY:y,button:0});
 surface.pointerdown(point(1,620,350));surface.pointerdown(point(2,760,350));surface.pointermove(point(2,830,350));
 surface.pointerup(point(1,620,350));surface.pointerup(point(2,830,350));
 assert(cam.z>z);assert.equal(Object.keys(G.map.blds).length,0);
 surface.pointerdown(point(1,610,330));surface.pointercancel();assert(!dragPan);
});
check('wall drag and exact payment',()=>{
 W=1366;H=768;fitBase();selectTool();selectTool('wall');
 const p=(x,y)=>{let [clientX,clientY]=toScreen(x,y);return {clientX,clientY,button:0,pointerId:2};};
 surface.pointerdown(p(19,18));surface.pointermove(p(22,18));surface.pointerup(p(22,18));
 assert.equal(Object.keys(G.map.blds).length,4);assert.equal(G.stock.fe,10);
});
check('laser pierces, armor affects only autocannons',()=>{
 stocked();const b=build('laser',19,19);spawnWave();const m=G.map;
 m.enemies=m.enemies.slice(0,4);
 for(const [i,e] of m.enemies.entries())Object.assign(e,{x:21+i,y:18.86,hp:200,shell:.5});
 runDefenses(m,true);assert.equal(m.enemies[0].hp,148);assert.equal(m.enemies[3].hp,200);
 assert(m.enemies[1].hp<200&&m.enemies[2].hp<200);
 b.k='turret';b.cd=0;runDefenses(m,true);assert.equal(m.enemies[0].hp,137);
});
check('six evolutions and all skill families do not produce invalid positions',()=>{
 for(let arm=1;arm<=11;arm++){
  start();G.evo=arm%5+1;G.gear=[3,arm,5,arm%2?9:12,6,4,0,0];spawnWave();
  castV();castB();castN();run(2);
  assert(Number.isFinite(G.hero.x)&&Number.isFinite(G.hero.y));
  assert.equal(readGame(JSON.stringify(G)).gear[1],arm);
 }
});
check('each shield absorbs, breaks, waits and refills at its stated rate',()=>{
 for(let j=1;j<=3;j++){
   start();G.evo=2;G.gear[1]=6;G.gear[6]=j;
   const sh=SHIELDS[j],h=G.hero;
   assert.equal(takePilotHit(25,18,22),25);assert.equal(shieldPoints(),sh.max-25);
   assert.equal(h.integrity,1);assert(h.shieldFlash>0);
   assert.equal(takePilotHit(sh.max-15,19,22),sh.max-25);
   assert.equal(shieldPoints(),0);assert(Math.abs(h.integrity*hullCap()-hullCap()+10)<1e-5);
   run(sh.delay);assert.equal(shieldPoints(),0);
   run(.5);assert.equal(shieldPoints(),sh.rate*.5);
   takePilotHit(2,22,22);const charge=shieldPoints();run(sh.delay-.05);assert.equal(shieldPoints(),charge);
   run(5.15);assert.equal(shieldPoints(),sh.max);assert(h.integrity>.95);
 }
});
check('only equipped melee weapons can activate a shield',()=>{
 G.evo=2;cmd('testunlock');
 for(const j of [0,1,2,3,4,5]){
  cmd('equip:1:'+j);cmd('equip:6:1');assert.equal(G.gear[6],0);assert.equal(shieldFor(G.gear).max,0);
 }
 for(const j of [6,7,8,9,10,11]){
  cmd('equip:1:'+j);cmd('equip:6:1');assert.equal(G.gear[1],j);assert.equal(shieldPoints(),90);
 }
 cmd('equip:6:0');cmd('equip:1:4');cmd('equip:1:7');assert.equal(G.gear[6],0);
});
check('switching loadouts cannot bypass shield cooldown or grant a free heal',()=>{
 cmd('testunlock');cmd('equip:1:6');cmd('equip:6:1');takePilotHit(45,20,22);
 cmd('equip:1:4');assert.equal(G.gear[6],0);assert.equal(G.parkedShield,1);
 G=readGame(JSON.stringify(G));takePilotHit(10,20,22);assert(G.hero.integrity<1);
 cmd('equip:1:8');assert.equal(G.gear[6],1);assert.equal(shieldPoints(),45);
 cmd('equip:6:2');assert.equal(shieldPoints(),77.5);
 cmd('equip:6:0');cmd('equip:6:1');assert.equal(shieldPoints(),45);
 let pct=G.hero.integrity;cmd('equip:7:6');assert.equal(G.hero.integrity,pct);
 assert.equal(hullCap(),160+34+225);assert.equal(G.gear[3],0);
 cmd('equip:3:9');assert.equal(G.gear[7],6);
 run(2.95);assert.equal(shieldPoints(),45);
});
check('saved 6-slot shields move into the auxiliary slot, with a legal melee pairing',()=>{
 for(let j=1;j<=3;j++){
   const d=freshGame();d.evo=3;d.gear=[1,j+10,2,9,3,2];d.revision=11;
   d.owned={'1-11':1,['1-'+(10+j)]:1};d.hero.shieldT=2.4;
   if(j===2)d.owned['1-8']=1;
   const next=readGame(JSON.stringify(d));
   assert.equal(next.gear[1],j===2?8:11);assert.equal(next.gear[6],j);assert(next.owned['6-'+j]);
   assert(!next.owned['1-12']&&!next.owned['1-13']);assert.equal(next.gear[7],0);assert.equal(next.revision,13);
   assert.equal(next.hero.shieldT,undefined);
   const saved=readGame(JSON.stringify(next));assert.equal(saved.gear.join(),next.gear.join());
 }
 let d=freshGame();d.evo=2;d.gear=[0,4,0,1,0,0];d.owned={'1-11':1,'1-4':1};
 const t=readGame(JSON.stringify(d));assert(t.owned['6-1']&&!t.owned['1-11']);assert.equal(t.gear[6],0);
});
check('acid projectiles use a fixed impact point, allow dodging and survive saves',()=>{
 const m=G.map,h=G.hero;m.wave=1;spawnWave();
 const e=m.enemies.find(v=>v.spitter);assert(e);m.enemies=[e];
 e.x=h.x+4;e.y=h.y;G.gear[1]=6;G.gear[6]=2;G.evo=2;
 marchEnemies(m,true);assert.equal(m.acid.length,1);assert.equal(shieldPoints(),155);
 G=readGame(JSON.stringify(G));run(.9);assert.equal(shieldPoints(),155-Math.ceil(e.dmg*1.3));assert.equal(G.hero.integrity,1);
 const v=shieldPoints();fireAcid(G.map,G.map.enemies[0],G.hero);G.hero.y+=2;run(.9);assert.equal(shieldPoints(),v);
 assert.equal(G.map.acid.length,0);
});
check('critical hit disables actions during extraction, then redeploys with brief immunity',()=>{
 cmd('testunlock');cmd('equip:1:8');cmd('equip:3:9');cmd('equip:0:3');
 takePilotHit(hullCap()+100,19,19);assert.equal(G.hero.down,6);
 castV();castB();castN();directHero(ix(24,20));assert(!G.hero.jump&&!G.hero.pose&&!G.hero.tx&&G.hero.orbCd===0);
 run(2);G=readGame(JSON.stringify(G));run(4);
 assert.equal(G.hero.down,0);assert.equal(G.hero.integrity,1);assert(G.hero.invul>0);
 takePilotHit(90,15,16);assert.equal(G.hero.integrity,1);
 run(1.6);takePilotHit(90,15,16);const p=G.hero.integrity;assert(p<1);
 run(4.95);assert.equal(G.hero.integrity,p);run(1);assert(G.hero.integrity>p);
});
check('V keeps the katana dash. Shield never becomes a V skill',()=>{
 cmd('testunlock');cmd('equip:1:6');cmd('equip:6:3');let x=G.hero.x;
 castV();assert(G.hero.x>x+3);assert.equal(shieldPoints(),235);assert(G.hero.rpCd>0);
 assert(G.hero.pose>0);assert(G.hero.shieldT===undefined);
});
check('fitting room has independent previews, toggles, preset looks and a shield rehearsal',()=>{
 const initial=JSON.stringify(G);openModal('alice');
 assert($('modalBody').innerHTML.includes('근접 전용'));
 for(const t of ['set','view','walk','swing','impact'])cmd('fit:'+t);
 assert.equal(fit.gear[1],6);assert.equal(fit.gear[6],1);assert.equal(fit.face,-1);assert(fit.walk);
 drawFittingRoom(.15);assert($('fitShield').textContent.includes('SP 27'));
 drawFittingRoom(8);assert.equal($('fitShield').textContent,'SP 90');
 cmd('fit:slot:6');cmd('fit:try:2');assert.equal(fit.gear[6],2);
 cmd('fit:slot:1');cmd('fit:try:5');assert.equal(fit.gear[6],0);cmd('fit:slot:6');assert.equal(bodySlot,1);
 cmd('fit:mode:cos');cmd('fit:cos:a_nebula');cmd('fit:cos:h_halo');assert.equal(fit.cos.head,'h_halo');
 cmd('eqcos:head:h_halo');assert.equal(G.cosEq.head,'h_none');
 cmd('fit:actual');assert(!trying());assert.equal(JSON.stringify(G),initial);
});
check('wardrobe draws, equips, and restores an owned item',()=>{
 openModal('gacha');cmd('pull:1');assert.equal(G.pt,20);assert.equal(fit.results.length,1);
 const item=fit.results[0].pick;assert(G.cosOwned[item.id]);cmd('eqcos:'+item.slot+':'+item.id);
 assert.equal(readGame(JSON.stringify(G)).cosEq[item.slot],item.id);
 cmd('pull:5');assert.equal(G.pt,20);
});
check('melee damage, remote sectors and fully depleted shields',()=>{
 spawnWave();const m=G.map;const e=m.enemies[0];m.enemies=[e];e.x=G.hero.x+.6;e.y=G.hero.y;
 G.evo=2;G.gear[1]=9;G.gear[6]=1;G.hero.charge=0;
 marchEnemies(m,false);assert.equal(G.hero.integrity,1);e.cd=0;
 marchEnemies(m,true);assert(G.hero.integrity<1);assert.equal(G.hero.safeFor,0);
});
check('both directions use their own muzzle and rear drone sockets',()=>{
 G.evo=2;const h=G.hero;
 for(let j=1;j<=6;j++)for(let k=3;k<=5;k++){
  G.gear[7]=j;G.gear[1]=k;
  for(const side of [-1,1]){
    h.face=side;
    const tip=pilotMuzzle(h,side===1?0:Math.PI);assert((tip.x-h.x)*side>.55);
    for(let i=0;i<2;i++)assert((dronePoint(h,i).x-h.x)*side<-.9);
  }
 }
});

check('v1.1 generated save with handheld shield converts and preserves previous data',()=>{
 const sample=fixture('v11'),prior=decodeURIComponent(escape(atob(sample)));
 localStorage.setItem(PREVIOUS_SAVE_KEY,prior);G=readGame(prior);
 assert.equal(G.gear[1],7);assert.equal(G.gear[6],2);assert(G.owned['6-1']&&G.owned['6-2']);
 assert.equal(G.cosEq.head,'h_valk');assert.equal(G.gear[3],7);assert.equal(G.hero.charge,1);
 assert(G.map.waveActive&&G.map.blds[ix(19,19)]);save();
 assert.equal(localStorage.getItem(PREVIOUS_SAVE_KEY),prior);
 start();acceptSave(sample);assert.equal(G.gear[6],2);assert.equal(load().gear[1],7);
});
check('v1.0 generated save loads both sectors',()=>{
 acceptSave(fixture('v10'));assert.equal(G.stage,1);assert(G.stageMaps[0]);
 assert.equal(G.gear.length,10);assert.equal(G.gear[5],1);assert.equal(G.gear[6],0);
});
check('v1.2 eight-slot code preserves parts, appearance, charge and previous key',()=>{
 const code=fixture('v12'),v=decodeURIComponent(escape(atob(code)));
 localStorage.setItem(PREVIOUS_SAVE_KEY,v);acceptSave(code);
 assert.equal(G.gear.join(),'2,7,3,9,4,3,2,5,0,0');assert.equal(G.revision,13);
 assert.equal(G.hero.charge,.637);assert.equal(G.hero.integrity,.821);assert.equal(G.pt,297);
 assert.equal(G.cosEq.head,'h_cat');assert.equal(G.cosEq.dress,'d_none');assert.equal(G.cosEq.hideHelmet,false);
 assert.equal(localStorage.getItem(PREVIOUS_SAVE_KEY),v);assert(G.cosOwned.d9&&G.cosOwned.cap3);
});
check('new protective equipment research and slots stay independent',()=>{
 G.evo=3;stocked();cmd('testunlock');
 for(const s of [8,9])for(let j=1;j<=4;j++)delete G.owned[s+'-'+j];
 cmd('respart:8:4');assert(!G.owned['8-4']);
 for(const s of [8,9])for(let j=1;j<=4;j++){
  const before=[...G.gear];cmd('respart:'+s+':'+j);cmd('equip:'+s+':'+j);
  assert(G.owned[s+'-'+j]);before[s]=j;assert.equal(before.join(),G.gear.join());
 }
 assert.equal(hullCap(),160+3*34+45);assert.equal(suitDR(G.gear),.18);
});
check('hiding protection keeps HP and mitigation, includes barrier overflow',()=>{
 cmd('testunlock');for(const [s,j] of [[1,6],[6,1],[8,4],[9,2]])cmd('equip:'+s+':'+j);
 const cap=hullCap(),before=JSON.stringify(G);
 openModal('alice');cmd('fit:vis:hideHelmet');cmd('fit:vis:hideArmor');
 assert.equal(JSON.stringify(G),before);
 cmd('fit:retain');assert(G.cosEq.hideHelmet&&G.cosEq.hideArmor);assert.equal(hullCap(),cap);
 assert.equal(takePilotHit(140,22,22),90);assert(Math.abs(G.hero.integrity-(1-41/cap))<1e-6);
 let d=readGame(JSON.stringify(G));assert(d.cosEq.hideArmor&&d.cosEq.hideHelmet);assert.equal(d.hero.charge,0);
});
check('wardrobe layers persist independently of owned gear and gacha',()=>{
 cmd('testunlock');cmd('equip:8:1');cmd('equip:9:3');const cost=G.pt;
 openModal('gacha');
 for(let i=1;i<=9;i++){
  cmd('fit:cos:d'+i);cmd('eqcos:dress:d'+i);assert.equal(G.cosEq.dress,'d'+i);
  assert(G.cosEq.hideArmor);assert.equal(G.gear[8],1);
 }
 for(let i=1;i<=3;i++){cmd('eqcos:head:cap'+i);assert.equal(G.cosEq.head,'cap'+i)}
 assert(G.cosEq.hideHelmet);assert.equal(G.pt,cost);assert.equal(G.gear[9],3);
 cmd('fit:vis:hideHat');cmd('fit:vis:hideDress');cmd('fit:retain');
 const d=readGame(JSON.stringify(G));
 for(const k of Object.keys(LAYERS))assert.equal(d.cosEq[k],true);
 assert(GACHA_POOL.every(x=>x.slot!=='dress'&&!x.free));
});
check('skin passives affect only the intended damage or regeneration',()=>{
 G.evo=2;
 for(const [id,kind,dmg] of [[2,'acid',85],[2,'contact',100],[3,'contact',88],[3,'acid',100]]){
  G.hero.integrity=1;G.gear[4]=id;takePilotHit(100,21,21,kind);
  assert(Math.abs(hullCap()*(1-G.hero.integrity)-dmg)<.0001);
 }
 G.hero.integrity=.2;G.hero.safeFor=3.1;G.gear[4]=4;tickPilot();assert(G.hero.integrity>.2);
 G.hero.integrity=.2;G.hero.safeFor=3.1;G.gear[4]=5;tickPilot();assert.equal(G.hero.integrity,.2);
 G.hero.safeFor=6;tickPilot();assert(Math.abs(G.hero.integrity-.2-.13*DT*1.4)<.00001);
});
check('both directions keep launcher on anatomical right through walk and punch',()=>{
 for(const a of [1,2,11])for(const face of [-1,1])for(const attack of [0,.16,.64,1]){
  G.gear[1]=a;
  const p=getPose(4,G.gear,{face,attack,moving:true,phase:.9});
  assert.equal(p.right.mode,'launcher');assert.equal(p.left.mode,'rest');assert(p.right.x*face<0);
  assert.equal(p.right.wrist,p.anchor);assert(p.tip.x>0);
 }
});
check('sword and rifle grips are constrained to the weapon pose',()=>{
 for(const a of [3,4,5,6,7,8,9,10])for(const face of [-1,1])for(const attack of [0,.37,.68,1]){
  G.gear[1]=a;
  const p=getPose(1,G.gear,{face,attack,moving:true,phase:.86,ang:-.07});
  if(a<6){
   assert.equal(p.right.mode,'trigger');assert.equal(p.left.mode,'support');
   const w=p.gun[0];assert.equal(p.anchor,p.right.wrist);
   const mount=offset(p.anchor,(p.gun[3]-p.gun[1])*w,(p.gun[4]-p.gun[2])*p.gun[6]*w+(face===1?6:0),p.tilt);
   assert(dist(p.left.wrist,mount)<.001);assert(p.right.x*face<0);
  }else{
   assert.equal(p.right.mode,'katana');assert.equal(p.left.mode,'rest');
   assert(p.right.x*face<0 && p.left.x*face>0);
   assert.equal(p.right,face===1?p.near:p.far);
   const wrist=offset(p.anchor,-32,7,p.tilt+Math.PI/2);
   assert(dist(wrist,p.right.wrist)<.001);assert(p.anchor.x>54);assert(p.anchor.y<108);
   assert(dist(p.right,p.right.elbow)<59 && dist(p.right.elbow,p.right.wrist)<59);
  }
 }
});
check('recommended fits, clothing, face and zoom previews cannot alter a save',()=>{
 const before=JSON.stringify(G);openModal('alice');
 for(let j=0;j<outfits.length;j++){cmd('fit:set');cmd('fit:zoom');cmd('fit:view');cmd('fit:swing');}
 cmd('fit:mode:cos');cmd('fit:cos:d4');cmd('fit:cos:cap1');cmd('fit:vis:hideArmor');
 assert.equal(JSON.stringify(G),before);cmd('fit:actual');assert.equal(trying(),false);
});
check('v1.3 save retains the hydraulic assembly, optics, garment flags and charge',()=>{
 acceptSave(fixture('v13'));
 assert.equal(G.gear.join(),'1,7,5,11,6,4,2,5,4,4');assert.equal(G.revision,13);
 assert.equal(G.pt,263);assert.equal(G.cosEq.hideArmor,true);
 assert.equal(G.hero.charge,.34);assert.equal(G.hero.integrity,.91);
 assert.equal(load().gear[9],4);
});
check('frame inspection and X-ray are preview-only and never replace skin or armor',()=>{
 const before=JSON.stringify(G);openModal('alice');
 cmd('fit:slot:7');cmd('fit:compare');assert(fit.compare);
 assert.equal(comparisonParts().clad[4],1);assert.equal(fit.gear[4],0);
 cmd('fit:try:2');cmd('fit:xray');assert(fit.xray);
 cmd('fit:slot:4');cmd('fit:try:6');assert.equal(comparisonParts().clad[4],6);
 assert.equal(comparisonParts().bare[4],0);assert.equal(comparisonParts().bare[7],2);
 cmd('fit:slot:7');cmd('fit:try:5');assert.equal(comparisonParts().clad[7],5);
 cmd('fit:slot:3');cmd('fit:try:8');assert.equal(comparisonParts().bare[3],8);
 cmd('fit:inspect:2');assert.equal(fit.inspect,2);
 cmd('fit:slot:8');assert(fit.compare&&fit.plates);assert.equal(comparisonParts().clad[8],2);
 cmd('fit:slot:1');assert(!fit.compare&&!fit.xray);cmd('fit:slot:8');
 cmd('fit:try:4');cmd('fit:slot:7');cmd('fit:compare');cmd('fit:xray');cmd('fit:compare');
 assert(!fit.compare&&!fit.xray);assert.equal(fit.gear[8],4);assert.equal(fit.gear[4],6);
 cmd('fit:compare');cmd('fit:mode:cos');assert(!fit.compare);
 assert.equal(JSON.stringify(G),before);
});
check('launcher leaves the right socket, then the reusable fist comes home',()=>{
 cmd('testunlock');cmd('equip:1:2');G.hero.face=-1;castV();
 assert(G.hero.rp&&G.hero.rp.x<G.hero.x&&G.hero.rp.auto);
 const initial=pilotMuzzle(G.hero,G.hero.atkAng);assert.equal(initial.x,G.hero.rp.x);assert.equal(initial.y,G.hero.rp.y);
 run(2.2);assert(!G.hero.rp);
});

check('whole body layering preserves all 13 drives and six skin families',()=>{
 let seen=new Set();
 for(let leg=0;leg<=12;leg++)for(let skin=0;skin<=6;skin++)for(let armor=0;armor<=4;armor++){
   const raw=[0,6,0,leg,skin,0,1,2,armor,0],before=raw.join();
   for(let hidden of [true,false]){
     const result=bodyLayers(raw,{hideArmor:hidden,dress:'d2'});
     assert.equal(result.drive,leg);assert.equal(result.skin,skin);
     if(armor&&!hidden){
       assert.equal(result.legs,leg?'leg'+leg:'lower'+armor);
       assert(!result.dress);
     }else{
       assert.equal(result.legs,skin?'sheath'+skin:'drive'+leg);
       assert.equal(result.dress,'d2');if(!skin)seen.add(result.legs);
     }
     assert(ART_NAMES.includes(result.legs));assert.equal(raw.join(),before);
   }
 }
 assert.equal(seen.size,13);
});
check('hands remain attached in both views throughout the slash, walk and recoil',()=>{
 for(let i=0;i<=40;i++)for(const face of [-1,1])for(let weapon=0;weapon<=11;weapon++){
   const g=[0,weapon,0,6,2,2,0,3,2,2],pose=getPose(5,g,{face,moving:true,phase:i*.314,attack:i/40,ang:face>0?-.29:Math.PI-.29});
   assert.equal(pose.right.hand,'R');assert.equal(pose.left.hand,'L');
   assert(pose.right.x*face<0&&pose.left.x*face>0);
   for(const part of [pose.right,pose.left]){
     assert(Number.isFinite(part.elbow.x+part.elbow.y+part.wrist.x+part.wrist.y));
     assert(dist(part,part.elbow)<99&&dist(part.wrist,part.elbow)<99);
   }
   if(isBlade(weapon))assert.equal(pose.right.mode,'katana');
   else if(weapon>=3&&weapon<=5)assert.equal(pose.right.mode,'trigger');
   else if(weapon!==0)assert.equal(pose.right.mode,'launcher');
 }
});
console.log(count+' regression checks passed.');
