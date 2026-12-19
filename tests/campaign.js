// Complete all maps with normal costs, no free stock, no manual damage.
const sites=[[19,19],[22,22],[19,22],[22,19],[20,18],[21,23],[18,21],[23,20]];
const walls=[[18,18],[23,23],[18,23],[23,18]];
for(const seed of [42,611,918]){
 start(seed);
 function place(k,x,y){
   if(G.map.blds[ix(x,y)])return true;
   return !placementIssue(ix(x,y),k)&&placeBuilding(ix(x,y),k);
 }
 function level(x,y){
   let b=G.map.blds[ix(x,y)];
   if(b&&b.lv<3&&canPay(upgradeCost(b)))cmd('upbld:'+b.i);
 }
 for(let sid=0;sid<4;sid++){
   if(sid>0) changeSector(sid);
   assert.equal(G.stage,sid);
   build('mine',15,18);build('mine',26,23);build('forge',24,20);
   for(let i=0;i<440&&!G.map.cleared&&!G.map.gameOver;i++){
    if(i>=1)place('forge',24,21);
    if(i>=2)place('mine',19,26);
    for(const p of sites)place('turret',...p);
    if(i>=7)for(const p of walls)place('wall',...p);
    if(i>=5)place('repair',19,20);
    if(i>=18)place('asm',17,21);
    if(i>=20 && G.evo<2)cmd('evolve');
    if(i>=25 && !G.facTech.turret)cmd('upfac:turret');
    if(i>=28 && !G.facTech.prod)cmd('upfac:prod');
    if(i>=35 && !G.owned['5-1'] && G.evo)cmd('respart:5:1');
    if(i>=45 && G.facTech.turret<2)cmd('upfac:turret');
    if(i>=60 && G.facTech.armor<2)cmd('upfac:armor');
    if(i>=70 && G.facTech.prod<2)cmd('upfac:prod');
    if(i>=35)for(const p of sites) level(...p);
    if(i>=35)for(const p of walls) level(...p);
    if(i>=90)level(19,20);
    if(i>=55&&sid>=2)for(const p of [[20,19],[21,22],[22,20],[21,19]]) {
      if(place('laser',...p))level(...p);
    }
    if(i>=40&&sid>=2) {
      const b=G.map.blds[ix(17,21)];
      if(b&&b.rec!=='chip')cmd('setrec:'+b.i+',chip');
    }
    run(1);
   }
   console.log('seed',seed,'stage',sid+1,'wave',G.map.wave,'HP',G.map.coreHp,'evo',G.evo,'tech',G.facTech.turret,'surviving',Object.keys(G.map.blds).length);
   assert.equal(G.map.cleared,true);
   assert.equal(readGame(JSON.stringify(G)).stage,sid);
 }
}
