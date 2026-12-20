'use strict';
const N = 42, HC = 20, HC2 = 21, HMID = 20.5, CELLS = N * N, DT = 0.05;
const $ = id => document.getElementById(id);
const ix = (x, y) => (x < 0 || y < 0 || x >= N || y >= N) ? -1 : y * N + x;
const X = i => i % N, Y = i => (i / N) | 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hubTile = i => { let x = X(i), y = Y(i); return (x === HC || x === HC2) && (y === HC || y === HC2); };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const SAVE_KEY = 'alice.outpost.v13', PREVIOUS_SAVE_KEY='alice.outpost.v12';

// Audio synth
let audio = null, audioOn = true;
function enableAudio() { try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch {} }
function sfx(freq = 420, dur = 0.07, vol = 0.04, type = 'sine', lag = 0) {
  if (!audioOn || !audio) return;
  try {
    let o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + lag;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + dur);
  } catch {}
}

// Resources
const RES = {
  fe: { name: '철광석', art: 'fe' },
  cu: { name: '구리광석', art: 'cu' },
  coal: { name: '석탄', art: 'coal' },
  iron: { name: '철판', art: 'iron' },
  copper: { name: '구리판', art: 'copper' },
  gear: { name: '톱니바퀴', art: 'gear' },
  chip: { name: '제어 회로', art: 'chip' },
  quartz: { name: '규소 결정', art: 'quartz' },
  fiber: { name: '직조 섬유', art: 'fiber' },
  data: { name: '코어 데이터', art: 'data' },
  heart: { name: '인공 심장', art: 'heart' },
  uranium: { name: '우라늄 원석', art: 'quartz' },
  u235: { name: '정제 우라늄', art: 'data' },
  tungsten: { name: '내열 텅스텐', art: 'iron' },
  ceramic: { name: '고온 세라믹', art: 'copper' },
  he3: { name: '헬륨-3', art: 'chip' }
};

// 4 Progressive Stages
const STAGES = [
  { id: 0, name: '고요한 분지', sub: '철·구리·석탄 기초 전초기지', waves: 5, ores: ['fe', 'cu', 'coal'], theme: '#8f5938', grid: '#46261630', passive: { iron: 4, copper: 3, coal: 2 }, unlockStage: 0 },
  { id: 1, name: '유리 협곡', sub: '규소 결정 · 우라늄 맥 출현', waves: 6, ores: ['fe', 'cu', 'coal', 'quartz', 'uranium'], theme: '#6a4c6e', grid: '#36214038', passive: { quartz: 4, chip: 2, uranium: 2 }, unlockStage: 1 },
  { id: 2, name: '잿빛 화산지대', sub: '우라늄 · 내열 텅스텐 · 세라믹 지대', waves: 7, ores: ['fe', 'cu', 'coal', 'quartz', 'uranium'], theme: '#5c342e', grid: '#3b1c1840', passive: { fiber: 3, tungsten: 2, ceramic: 2, u235: 1 }, unlockStage: 2 },
  { id: 3, name: '궤도 엘리베이터', sub: '헬륨-3 · 최종 공성 방어전 & 보스', waves: 8, ores: ['fe', 'cu', 'coal', 'quartz', 'uranium'], theme: '#2c3d4f', grid: '#18243344', passive: { heart: 1, he3: 2, tungsten: 3, ceramic: 3 }, unlockStage: 3 }
];

// Alice 6-Stage Evolution (Clunky Robot -> Graceful Anime Cyber-Girl)
const EVO_NAMES = ['깡통 로봇', '산업용 작업체', '고성능 안드로이드', '반인간형 미소녀 의체', '감응형 인조 의체', '완전한 미소녀 사이보그'];
const EVO_LINES = [
  '기지 방어 신호 확인. 여기서부터 시작하자!',
  '두 발로 서니 시야가 달라졌어. 기지 외곽을 맡겨 줘.',
  '관절이 훨씬 매끄러워졌어. 이제 어떤 웨이브도 막아낼 수 있어.',
  '목소리도 얼굴도 이제 진짜 사람 같지? 내 이름, 앨리스야.',
  '감각 신호가 전보다 선명해졌어. 바람까지 느껴져.',
  '드디어 완성됐어! 이제 어떤 전장이든 네 곁에서 끝까지 지킬게.'
];
const EVO_COSTS = [
  {},
  { iron: 12, copper: 6 },
  { iron: 20, copper: 14, gear: 8 },
  { chip: 12, quartz: 12, data: 8 },
  { fiber: 14, chip: 16, data: 14 },
  { heart: 5, fiber: 18, data: 22 }
];

// Mechanical structure, dermis, protection and wardrobe use independent mount points.
const SLOTS = ['관제 장치','무장','동력원','하체 구동계','외피','광학 센서','쉴드','상체 프레임','동체 갑옷','투구'];
const MODS = [
  // 0: Head / Helmet (ALL require Eye: 양안 센서 [5,1])
  [
    ['기본 헤드', {}, '기본 통신기 · 센서 및 투구와 별도 장착', 0],
    ['탄도 연산 스코프', { iron: 10, copper: 8, gear: 5, data: 3 }, '원거리계 · 시야 +2.0 · 사거리 +2.0 · 원거리 스킬 +20%', [5, 1]],
    ['요격 드론 관제기', { copper: 14, chip: 8, gear: 6, data: 6 }, '원거리계 · 시야 +3.5 · 사거리 +2.5 · 호위 드론 1기', 1],
    ['궤도 표적 지정기', { chip: 16, quartz: 12, data: 12 }, '원거리계 · 시야 +5.5 · 사거리 +3.2 · 드론 2기 + [N] 궤도 포격', 2]
  ],
  // 1: Arm / Weapon
  [
    ['무장 해제', {}, '기본 회전 타격 · 쉴드 사용 불가', 0],
    ['로켓 펀치', { iron: 10, gear: 4, data: 2 }, '원거리계 · [V] 발사 후 회수 (기본 근접)', 0],
    ['재사용 로켓 펀치', { iron: 12, copper: 8, gear: 6, data: 4 }, '원거리계 · [V] 자동 귀환·광역 넉백', 1],
    ['펄스 레이저', { copper: 14, chip: 8, data: 6 }, '원거리계 · [V] 관통 레이저포 (동력원 쿨감)', 2],
    ['모노 레일건', { chip: 14, gear: 10, data: 10 }, '원거리계 · [V] 초고화력 단발 관통 레일건', 3],
    ['트윈 레일건', { chip: 22, gear: 16, data: 16 }, '원거리계 · [V] 2연장 초고화력 레일건', 4],
    ['카타나', { iron: 8, gear: 4 }, '근접계 · 빠른 참격 · [V] 일섬 돌진 베기', 0],
    ['초진동 카타나', { iron: 12, gear: 6, data: 3 }, '근접계 · 고주파 관통 · [V] 초진동 일섬', 6],
    ['히트 카타나', { iron: 14, copper: 10, gear: 8, data: 5 }, '근접계 · 화염 광역 참격 · [V] 열파 참격', 7],
    ['레이저 카타나', { copper: 16, chip: 10, data: 8 }, '근접계 · 플라즈마 광날 · [V] 레이저 횡베기', 8],
    ['광검 무라마사', { chip: 20, fiber: 10, data: 16 }, '근접계 · 최강 진홍 광검 · [V] 무라마사 절단참', 9],
    ['충격 너클', {iron:6,gear:3}, '근접 · [V] 충격파로 주변 적을 밀어낸다.', 0]
  ],
  // 2: Torso / Reactor (5 upgrades: Fuel Cell -> Lithium -> Fission (U-235) -> Deuterium Plasma -> He-3 Fusion!)
  [
    ['기본 동력', {}, '기본 에너지 충전 · 쿨타임 100%', 0],
    ['연료 전지 팩', { iron: 8, copper: 6, coal: 4 }, '에너지 쿨타임 -12% · 공속 +5%', 0],
    ['고밀도 리튬 코어', { iron: 10, copper: 8, quartz: 6, data: 3 }, '에너지 쿨타임 -24% · 공속 +12%', 1],
    ['소형 핵분열로', { u235: 6, gear: 10, chip: 6, data: 6 }, '정제 우라늄 기반 · 에너지 쿨타임 -38% · 전 거점 생산 +15%', 2],
    ['중수소 플라즈마 코어', { tungsten: 6, ceramic: 6, u235: 8, chip: 10 }, '내열 텅스텐·세라믹 차폐 · 쿨타임 -50% · 공속 +25%', 3],
    ['헬륨-3 핵융합로', { he3: 8, ceramic: 10, tungsten: 10, data: 14 }, '최종 청정 융합 동력 · 쿨타임 -65% · 전 거점 생산 +35%', 4]
  ],
  // 3: Legs (6-tier humanoid actuator -> artificial muscle + melee + ranged artillery!)
  [
    ['기본 구동계', {}, '기본 이동 속도', 0],
    ['유압식 구동계', { iron: 8, gear: 5 }, '구동계 1단계 · 유압 실린더 · 이속 +0.9', 0],
    ['강화 유압식 구동계', { iron: 12, copper: 6, gear: 8 }, '구동계 2단계 · 고압 안정 각부 · 이속 +1.4', 1],
    ['엑추에이터', { copper: 10, gear: 10, data: 3 }, '구동계 3단계 · 정밀 서보 구동 · 이속 +1.9', 2],
    ['고성능 엑추에이터', { chip: 6, gear: 12, tungsten: 4, data: 5 }, '구동계 4단계 · 고속 응답 관절 · 이속 +2.4', 3],
    ['초기형 인공근육', { fiber: 6, chip: 8, data: 7 }, '구동계 5단계 · 유연한 생체 모사 근섬유 · 이속 +2.9', 4],
    ['나노테크 인공근육', { fiber: 12, ceramic: 6, chip: 12, data: 12 }, '구동계 6단계 · 최상급 미려한 각부 · 이속 +3.6 · 민첩 회피', 5],
    ['경량 전투용 매니퓰레이터', { iron: 10, gear: 6, data: 2 }, '근접계 · 이속 +2.2 · 민첩한 전투 다리', 0],
    ['매니퓰레이터 부스터', { iron: 12, copper: 8, gear: 10, data: 5 }, '근접계 · 적 근접 시 순간 부스터 돌진', 7],
    ['점프팩', { chip: 14, gear: 12, fiber: 6, data: 8 }, '근접계 · [B] 도약 착지 충격파 공격·넉백', 8],
    ['반동 제어 앵커', { iron: 10, gear: 8, data: 3 }, '원거리계 · 정지 사격 시 공속 +35% · 사거리 +1.2', 0],
    ['역추진 카이팅 부스터', { iron: 12, copper: 10, gear: 10, data: 6 }, '원거리계 · 적 2.8칸 접근 시 자동 후방 회피', 10],
    ['시즈 포격 스태빌라이저', { chip: 14, gear: 12, quartz: 8, data: 10 }, '원거리계 · [B] 시즈 모드(레이저·레일건 사거리 +3.5 · 피해 +50%)', 11]
  ],
  // 4: Skin / Plating (6 upgrades: Alloy -> Superalloy -> High-Tensile -> Metamaterial [human skin!] -> Woven -> Reinforced Woven)
  [
    ['기본 외피', {}, '골조 노출 · 팔과 다리의 구동부가 보여', 0],
    ['합금 외피', { iron: 8, copper: 4 }, '거점 5칸 이내에서 코어 수리 · 초당 5', 0],
    ['초합금 외피', { iron: 12, gear: 6, tungsten: 3 }, '열 차폐막 · 코어 수리 +20% · 산성탄 피해 15% 감소', 1],
    ['고장력 합성 외피', { copper: 12, quartz: 6, data: 4 }, '탄성 섬유 · 코어 수리 +35% · 접촉 피해 12% 감소', 2],
    ['메타 물질 외피', { chip: 8, quartz: 8, ceramic: 4, data: 6 }, '인조 진피 · 코어 수리 +55% · 3초 무피격 후 의체 자가 회복', 3],
    ['직조 피부', { fiber: 10, chip: 10, data: 9 }, '생체 직조 · 코어 수리 +80% · 의체 회복 속도 +40%', 4],
    ['강화 직조 피부', { fiber: 16, ceramic: 8, tungsten: 6, data: 14 }, '외피 6단계 · 코어 수리 +120% · 반경 3칸 안의 시설 피해 15% 감소', 5]
  ],
  // 5: Eye / Ocular (Actual Eye Modules, 5 tiers!)
  [
    ['단안 센서', {}, '한쪽 렌즈만 점등 · 기본 시야 7.0', 0],
    ['양안 센서', { iron: 8, copper: 5, data: 2 }, '시안 양안 · 시야 9.5 · 사거리 +0.5 · 치명 +15% (관제 장치 연구에 필요)', 0],
    ['정밀 센서', { iron: 10, copper: 8, gear: 4, data: 4 }, '라임 양안 · 시야 12.0 · 사거리 +0.9 · 치명 +25%', 1],
    ['스마트 아이', { chip: 8, gear: 6, data: 7 }, '앰버 양안 · 시야 15.0 · 사거리 +1.4 · 치명 +35%', 2],
    ['슈퍼 비전', { chip: 14, quartz: 10, data: 12 }, '바이올렛 양안 · 시야 20.0 · 사거리 +2.0 · 치명 +50%', 3]
  ],
  [
    ['쉴드 해제',{},'카타나나 충격 너클에 추가로 장착할 수 있어.',0],
    ['펄스 쉴드',{iron:10,gear:4},'보호막 90 · 3.5초 무피격 후 초당 18 충전',0],
    ['오로라 쉴드',{iron:12,copper:12,chip:6,data:5},'보호막 155 · 3초 무피격 후 초당 31 충전',1],
    ['이지스 쉴드',{chip:16,fiber:10,data:12},'보호막 235 · 2.5초 무피격 후 초당 47 충전',2]
  ],
  [
    ['기본 골조',{},'표준 관절 · 상체 골조만 교체',0],
    ['리벳 프레임',{iron:8,copper:5},'구리 배선과 강철 리브 · 최대 HP +36',0],
    ['유압 프레임',{iron:12,copper:8,gear:5},'척추 양옆의 소형 유압 실린더 · 최대 HP +68',1],
    ['티타늄 격자',{gear:8,chip:4,data:3},'초경량 골조 · 최대 HP +100',2],
    ['복합 척추',{chip:10,quartz:12,data:5},'이중 지지축 · 최대 HP +135',3],
    ['고하중 섀시',{chip:12,tungsten:6,fiber:8},'척추 양옆에 밀착한 충격 흡수기 · 최대 HP +180',4],
    ['신경 동기 섀시',{he3:5,heart:2,ceramic:10,data:10},'신호 전달용 광섬유 · 최대 HP +225',5]
  ],
  [
    ['갑옷 해제',{},'외피 또는 의상이 보여. 방호 효과 없음',0],
    ['채굴용 보호복',{iron:8,gear:2},'내충격 패널 · 의체 피해 5% 감소',0],
    ['궤도 EVA 슈트',{iron:10,copper:8,gear:5},'기밀 세라믹 · 의체 피해 9% 감소',1],
    ['강습 장갑복',{chip:8,tungsten:4,data:6},'적층 복합판 · 의체 피해 13% 감소',2],
    ['이온 방호복',{ceramic:9,he3:4,fiber:6,data:10},'능동 충격 분산 · 의체 피해 18% 감소',3]
  ],
  [
    ['투구 해제',{},'머리 장식 또는 기본 헤드가 보여.',0],
    ['채굴용 헤드셸',{iron:6,copper:4},'작업등과 측면 완충재 · 최대 HP +12',0],
    ['궤도 EVA 헬멧',{copper:8,gear:4,quartz:6},'저압 대응 기밀 셸 · 최대 HP +22',1],
    ['강습 헬멧',{chip:6,tungsten:3,data:5},'탄도 방호 모듈 · 최대 HP +32',2],
    ['이온 헤드기어',{ceramic:6,he3:3,data:7},'매립형 센서와 신경계 완충 장치 · 최대 HP +45',3]
  ]
];
const suitDR=gear=>[0,.05,.09,.13,.18][gear[8]||0];
const helmetHP=gear=>[0,12,22,32,45][gear[9]||0];
// A.L.I.C.E. impact and recovery. The field stores a fraction across loadout
// changes so toggling slots cannot refill an empty shield.
const SHIELDS=[
  {max:0,delay:0,rate:0}, {max:90,delay:3.5,rate:18},
  {max:155,delay:3,rate:31}, {max:235,delay:2.5,rate:47}
];
const isBlade=arm=>arm>=6&&arm<=10;
const closeWeapon=arm=>isBlade(arm)||arm===11;
const shieldFor=gear=>SHIELDS[closeWeapon(gear[1])?gear[6]:0]||SHIELDS[0];
const hullCap=(evo=G.evo,gear=G.gear)=>160+34*evo+[0,36,68,100,135,180,225][gear[7]||0]+10*(gear[4]||0)+helmetHP(gear);
const shieldPoints=(h=G.hero,gear=G.gear)=>Math.round((h.charge??1)*shieldFor(gear).max*1e6)/1e6;
const hullPoints=()=>Math.ceil(G.hero.integrity*hullCap()-1e-9);
const shieldDelay=()=>Math.max(0,shieldFor(G.gear).delay-G.hero.safeFor);
const readyState=()=>({integrity:1,charge:1,safeFor:60,down:0,invul:0,shieldFlash:0,hullFlash:0,impact:0,pose:0});
function migrateParts(d) {
  if(d.gear.length!==6) return;
  // Old arm IDs 11–13 used to be handheld shields.
  const old=d.gear[1], arm=old>=11&&old<=13?old:0;
  for(let j=1;j<=3;j++) {
    const key='1-'+(10+j);
    if(d.owned[key]||arm===10+j)d.owned['6-'+j]=1;
    delete d.owned[key];
  }
  d.gear.push(arm?arm-10:0,0);
  if(arm){
    const sword=[10,9,8,7,6].find(j=>d.owned['1-'+j]);
    d.gear[1]=sword||11;
    if(!sword)d.owned['1-11']=1;
  }
}
function equipPart(i,j) {
  if(!Number.isInteger(j)||!MODS[i]?.[j]||(j&&(!G.owned[i+'-'+j]||!G.evo)))return false;
  const g=G.gear,h=G.hero;
  if(i===6&&!closeWeapon(g[1])) {toast('카타나 또는 너클을 먼저 장착해 줘.');return false;}
  if(g[i]===j) return false;
  if(i===1) {
    if(!closeWeapon(j)) {
      if(g[6]) G.parkedShield=g[6];
      g[6]=0;
    } else if(!g[6]&&G.parkedShield&&G.owned['6-'+G.parkedShield]){
      g[6]=G.parkedShield;G.parkedShield=0;
    }
    h.siege=false; h.rp=null;h.pose=0;h.atkAnim=0;
    if(!closeWeapon(j))h.shieldFlash=0;
  }
  if(i===6){G.parkedShield=0;h.shieldFlash=0;}
  if(i===3){h.siege=false;h.jump=null;}
  g[i]=j;
  if(j&&i===8)G.cosEq.hideArmor=false;
  if(j&&i===9)G.cosEq.hideHelmet=false;
  if(i===0||i===5)updateFog();
  return true;
}
function takePilotHit(damage,x,y,kind='contact') {
  const h=G.hero;
  if(h.down>0||h.invul>0||h.jump||damage<=0) return 0;
  const sh=shieldFor(G.gear);
  const barrier=shieldPoints(), absorbed=Math.min(damage,barrier);
  h.safeFor=0;h.impact=Math.atan2(y-h.y,x-h.x);
  if(absorbed>0){
    h.charge=clamp((barrier-absorbed)/sh.max,0,1);
    h.shieldFlash=.29;
    sfx(h.charge?650:180,.08,.035,'triangle');
    fxList.push({type:'pop',x:h.x,y:h.y-1.16,txt:h.charge?'쉴드 −'+Math.round(absorbed):'쉴드 소진',col:'#91f7ff',t:.64,max:.64});
  }
  // Only the damage that penetrates the rechargeable barrier reaches the shell.
  const skin=G.gear[4],dermal=skin===2&&kind==='acid'?.85:skin===3&&kind==='contact'?.88:1;
  const left=(damage-absorbed)*dermal*(1-suitDR(G.gear));
  if(left>1e-7) {
    h.integrity=clamp(h.integrity-left/hullCap(),0,1);
    h.hullFlash=.24;
    fxList.push({type:'pop',x:h.x,y:h.y-.85,txt:'−'+Math.ceil(left),col:'#ff9a82',t:.64,max:.64});
    if(h.integrity<1e-8){
      Object.assign(h,{integrity:0,down:6,tx:null,ty:null,rp:null,jump:null,siege:false,moving:false,atkAnim:0,pose:0});
      keysDown.clear();toast('앨리스 긴급 회수 · 6초 뒤 코어에서 재출격');
      fxList.push({type:'orbital',x:h.x,y:h.y,t:.46,max:.46});
      h.x=h.y=HC2+1.2;updateFog();
    }
  }
  return absorbed;
}
function tickPilot() {
  const h=G.hero;
  for(const key of ['shieldFlash','hullFlash','invul','pose'])h[key]=Math.max(0,h[key]-DT);
  if(h.down>0){
    h.down=Math.max(0,h.down-DT);
    if(h.down<1e-7){
      Object.assign(h,{down:0,integrity:1,invul:1.5,safeFor:0,x:HC2+1.2,y:HC2+1.2});
      fxList.push({type:'orbital',x:h.x,y:h.y,t:.38,max:.38});
      updateFog();toast('앨리스 재출격 · 의체 복구 완료');
    }
    return false;
  }
  const sh=shieldFor(G.gear), prev=h.safeFor;
  h.safeFor=Math.min(60,Math.round((h.safeFor+DT)*1e6)/1e6);
  if(sh.max&&h.charge<1&&h.safeFor>sh.delay) {
    const elapsed=clamp(h.safeFor-sh.delay,0,DT);
    h.charge=Math.min(1,h.charge+elapsed*sh.rate/sh.max);
    if(h.charge>1-1e-8)h.charge=1;
  }
  if(prev>=(G.gear[4]===4?3:5)&&h.integrity<1) {
    const docked=Math.hypot(h.x-HMID,h.y-HMID)<=4;
    h.integrity=Math.min(1,h.integrity+DT*(docked?.13:.036)*(G.gear[4]===5?1.4:1));
  }
  return true;
}
function dronePoint(h,k,t=anim) {
  // Separate rear escort positions; neither drone crosses the pilot's body.
  return {x:h.x-h.face*(k===0?1.08:1.43)+Math.sin(t*2.1+k)*.065,
    y:h.y+(k===0?-1.12:-.35)+Math.sin(t*3.1+k*2)*.08};
}
function fireAcid(m,en,h) {
  const d=dist(en,h);
  en.face=Math.sign(h.x-en.x)||1;en.atkAnim=.26;en.atkAng=Math.atan2(h.y-en.y,h.x-en.x);
  const wind=.36,travel=Math.max(.16,d/10);
  (m.acid??=[]).push({x:en.x,y:en.y,tx:h.x,ty:h.y,wind,travel,t:0,damage:Math.ceil(en.dmg*1.3)});
  en.cd=2.15;
}
function tickAcid(m,here) {
  if(!m.acid?.length)return;
  const h=G.hero;
  m.acid=m.acid.filter(p=>{
    p.t+=DT;
    if(p.t+1e-8<p.wind+p.travel)return true;
    if(here) {
      fxList.push({type:'ring',x:p.tx,y:p.ty,r:.73,col:'#baff6b',t:.21,max:.21});
      if(Math.hypot(h.x-p.tx,h.y-p.ty)<.83)takePilotHit(p.damage,p.x,p.y,'acid');
    }
    return false;
  });
}
function drawAcid(c,m) {
  for(const p of m.acid||[]) {
    const [tx,ty]=toScreen(p.tx,p.ty), t=clamp((p.t-p.wind)/p.travel,0,1);
    const [x,y]=toScreen(p.x+(p.tx-p.x)*t,p.y+(p.ty-p.y)*t-.26*Math.sin(Math.PI*t));
    c.save(); c.lineWidth=Math.max(1.3,U*.03);
    c.strokeStyle='#d8ff64';c.fillStyle='#c5ff632f';c.setLineDash([U*.24,U*.1]);
    c.beginPath();c.ellipse(tx,ty+.28*U,.79*U,.46*U,0,0,Math.PI*2);c.fill();c.stroke();
    c.setLineDash([]);drawGlow(c,x,y,.34*U,'#adff45dc');
    c.fillStyle='#eaffb3';c.beginPath();c.arc(x,y,U*(.075+t*.045),0,Math.PI*2);c.fill();c.restore();
  }
}
function pilotMeters(){
  const h=G.hero,sh=shieldFor(G.gear),a=hullPoints(),b=Math.ceil(shieldPoints());
  const html=h.down>0?`<b class="recover">재출격 ${Math.ceil(h.down)}초</b>`:
    `<span style="--pct:${Math.ceil(h.integrity*100)}%" class="vital ${h.integrity<.3?'injured':''}">HP ${a}</span>`+
    (sh.max?`<span class="vital sp" style="--pct:${Math.ceil(100*h.charge)}%">SP ${b}${h.charge<.999?(shieldDelay()>.01?' · '+Math.ceil(shieldDelay())+'s':' ↑'):''}</span>`:'');
  const el=$('pilotVitals');
  if(el.dataset.key!==html) {el.innerHTML=html;el.dataset.key=html;}
  el.title=`의체 ${a} / ${hullCap()}${sh.max?'　쉴드 '+b+' / '+sh.max:''}`;
}



const partReq = (i, j) => {
  let m = MODS[i][j], r = m && m.length > 3 ? m[3] : (j <= 1 ? 0 : j - 1);
  if (!r) return null;
  return Array.isArray(r) ? r : [i, r];
};
const partReqMet = (i, j) => { let r = partReq(i, j); return !r || !!G.owned[r[0] + '-' + r[1]]; };
const partArt=(s,j)=>{
  if(s===5)return 'mp_e'+j;
  if(s===3)return 'drive'+j;
  if(!j)return '';
  if(s===0)return ['','mp_e0','mp_dr','relay'][j];
  if(s===1)return j<3||j===11?'rocket'+j:j<6?'gun'+j:'w'+j;
  if(s===6)return 'mp_s1';
  return ({2:'pack',4:'dermis',7:'frame',8:'shell',9:'lid'})[s]+j;
};

// Town Buildings (Zero Belts! Instant Auto-Production + Defense)
const BLDS = {
  mine: { name: '채굴소', art: 'mine', hk: '1', cost: { fe: 4 }, hp: 160, cd: 2.0, onOre: true, desc: '광맥 위 설치 · 2초마다 광석 자동 채굴' },
  forge: { name: '제련소', art: 'forge', hk: '2', cost: { fe: 6, coal: 2 }, hp: 180, cd: 2.4, desc: '2.4초마다 원석을 철판·구리판으로 자동 제련' },
  asm: { name: '회로 공방', art: 'asm', hk: '3', cost: { iron: 10, copper: 6 }, hp: 180, cd: 3.2, desc: '3.2초마다 톱니바퀴·제어 회로 자동 생산' },
  loom: { name: '직조 공방', art: 'boost', hk: '4', cost: { chip: 6, quartz: 6 }, hp: 200, cd: 4.0, desc: '4초마다 직조 섬유·인공 심장 자동 생산' },
  turret: { name: '기관포 탑', art: 'turret', hk: '5', cost: { iron: 6, copper: 3 }, hp: 240, range: 5.8, dmg: 22, rof: 0.42, desc: '반경 5.8칸 빠른 자동 기관포 방어' },
  laser: { name: '레이저 탑', art: 'laser_head', hk: '6', cost: { copper: 10, chip: 4 }, hp: 260, range: 7.2, dmg: 52, rof: 0.85, desc: '반경 7.2칸 · 주 대상 뒤 최대 2기까지 55% 관통 피해' },
  repair: { name: '수리 기지', art: 'box', hk: '7', cost: { iron: 8, gear: 4 }, hp: 220, range: 5.5, desc: '주변 5.5칸 아군 설비·코어 자동 수리' },
  wall: { name: '강화 방벽', art: 'wall', hk: '8', cost: { fe: 2 }, hp: 420, desc: '드래그로 연속 건설 · 적의 진로를 막고 공격 흡수' },
  centrifuge: { name: '정제 시설', art: 'clean', hk: '0', cost: { iron: 12, copper: 8, chip: 4 }, hp: 220, cd: 4.2, desc: '우라늄 정제 · 철판으로 텅스텐, 규소와 구리판으로 세라믹 생산' },
  extractor: { name: '헬륨 추출기', art: 'mp_t2', hk: 'H', cost: { chip: 8, tungsten: 4, ceramic: 4 }, hp: 240, cd: 5.5, desc: '5.5초마다 희귀 헬륨-3 추출 (핵융합로 핵심 재료)' },
  reqpad: { name: '자원 요청 장치', art: 'depot', hk: '9', cost: { iron: 8, copper: 6, gear: 2 }, hp: 200, cd: 4.0, desc: '본국 자원 수신 · 품목 지정 후 가동. 같은 품목의 이송은 보류' }
};
const HQ_ITEMS = ['iron', 'copper', 'gear', 'chip', 'fiber', 'heart', 'u235', 'tungsten', 'ceramic', 'he3'];
const HQ_REQ_TIERS = [
  { amt: 2, cd: 4.0, cost: null, label: 'Lv.0 기본 (4.0초/2개)' },
  { amt: 4, cd: 3.4, cost: { iron: 12, copper: 8, gear: 4, data: 2 }, label: 'Lv.1 고속 전송 (3.4초/4개)' },
  { amt: 7, cd: 2.8, cost: { iron: 20, chip: 6, gear: 8, data: 5 }, label: 'Lv.2 대량 수송 (2.8초/7개)' },
  { amt: 12, cd: 2.2, cost: { tungsten: 6, ceramic: 4, chip: 10, data: 8 }, label: 'Lv.3 양자 도약 (2.2초/12개)' },
  { amt: 20, cd: 1.8, cost: { u235: 2, he3: 1, ceramic: 6, data: 12 }, label: 'Lv.4 궤도 직송 (1.8초/20개)' }
];
const FAC_TECH = {
  prod:   { name: '생산·채굴 가속', desc: '채굴·제련·공방·정제 속도 레벨당 +18%', max: 5, baseCost: { iron: 10, copper: 6, data: 2 } },
  turret: { name: '방어 포탑 화력', desc: '기관포·레이저 피해 +22% · 사거리 +0.35칸/Lv', max: 5, baseCost: { iron: 10, gear: 4, data: 2 } },
  armor:  { name: '건물·코어 장갑', desc: '코어 및 모든 설비 최대 체력 레벨당 +25%', max: 5, baseCost: { fe: 14, iron: 10, data: 2 } },
  repair: { name: '수리 기지 강화', desc: '수리 기지 회복량 +30% · 반경 +0.5칸/Lv', max: 5, baseCost: { copper: 8, gear: 4, data: 2 } }
};
const facCost = (id, lv) => {
  let out = {};
  for (let [k, v] of Object.entries(FAC_TECH[id].baseCost)) out[k] = Math.round(v * Math.pow(1.65, lv));
  return out;
};
const facLv = (id) => (G.facTech && G.facTech[id]) || 0;
// Unified 4-Tier Research Progression (Facility + Alice Parts)
function partTier(s, j) {
  if (j <= 0) return 1;
  if(s===8||s===9)return j;
  if(s===6)return [1,1,2,4][j];
  if(s===7)return [1,1,2,2,3,3,4][j];
  if (s === 5) return j; // eye 1..4 -> T1..T4
  if (s === 2) return j === 1 ? 1 : j === 2 ? 2 : j === 3 ? 3 : 4; // power
  if (s === 3) return j <= 1 ? 1 : (j === 2 || j === 3 || j === 7 || j === 10) ? 2 : (j === 4 || j === 8 || j === 9 || j === 11) ? 3 : 4; // legs
  if (s === 4) return j === 1 ? 1 : j === 2 ? 2 : j === 3 ? 3 : 4; // skin
  if (s === 0) return j === 1 ? 1 : j === 2 ? 2 : 4; // head
  if (s === 1) return (j === 1 || j === 6 || j === 11) ? 1 : (j === 2 || j === 3 || j === 7 || j === 8) ? 2 : (j === 4 || j === 9) ? 3 : 4; // arm
  return 1;
}
function isKeyPart(s, j) { return (s === 5 && j === 1) || (s === 2 && (j === 2 || j === 3)); }
function facNextTier(lv) { return lv === 0 ? 1 : lv === 1 ? 2 : (lv === 2 || lv === 3) ? 3 : 4; }
function reqNextTier(lv) { return lv === 0 ? 1 : lv === 1 ? 2 : lv === 2 ? 3 : 4; }
function tierChecks(t) {
  if (t === 1) return [];
  if (t === 2) return [
    { label: '생산·채굴 가속 Lv.1', ok: facLv('prod') >= 1 },
    { label: '방어 포탑 화력 Lv.1', ok: facLv('turret') >= 1 },
    { label: '안구: 양안 센서', ok: !!G.owned['5-1'] }
  ];
  if (t === 3) return [
    { label: '생산·채굴 가속 Lv.2', ok: facLv('prod') >= 2 },
    { label: '자원 요청 장치 Lv.1', ok: (G.hqReqLv || 0) >= 1 },
    { label: '동력원: 고밀도 리튬 코어', ok: !!G.owned['2-2'] }
  ];
  if (t === 4) return [
    { label: '생산·채굴 가속 Lv.3', ok: facLv('prod') >= 3 },
    { label: '방어 포탑 화력 Lv.3', ok: facLv('turret') >= 3 },
    { label: '동력원: 소형 핵분열로', ok: !!G.owned['2-3'] }
  ];
  return [];
}
function tierOpen(t) { return t <= 1 || tierChecks(t).every(c => c.ok); }
function maxOpenTier() { return tierOpen(4) ? 4 : tierOpen(3) ? 3 : tierOpen(2) ? 2 : 1; }


const RECIPES = {
  forge: [
    { id: 'all', name: '자동 (모두)', short: '' },
    { id: 'off', name: '정지 (자원 보존)', short: '정지', col: '#ff8a8a' },
    { id: 'iron', name: '철판 (철광석→철판)', short: '철판', col: '#9ec9f0' },
    { id: 'copper', name: '구리판 (구리광석→구리판)', short: '구리판', col: '#f59e56' }
  ],
  asm: [
    { id: 'all', name: '자동 (모두)', short: '' },
    { id: 'off', name: '정지 (자원 보존)', short: '정지', col: '#ff8a8a' },
    { id: 'gear', name: '톱니바퀴 (철판→톱니)', short: '톱니', col: '#d4e2ee' },
    { id: 'chip', name: '제어 회로 (철판+구리→회로)', short: '회로', col: '#6bf2b2' }
  ],
  loom: [
    { id: 'all', name: '자동 (모두)', short: '' },
    { id: 'off', name: '정지 (자원 보존)', short: '정지', col: '#ff8a8a' },
    { id: 'fiber', name: '직조 섬유 (석영+구리→섬유)', short: '섬유', col: '#e3a8ff' },
    { id: 'heart', name: '인공 심장 (섬유+회로→심장)', short: '심장', col: '#ff7096' }
  ],
  centrifuge: [
    { id: 'all', name: '자동 (모두)', short: '' },
    { id: 'off', name: '정지 (자원 보존)', short: '정지', col: '#ff8a8a' },
    { id: 'u235', name: '정제 우라늄 (우라늄→U235)', short: 'U235', col: '#8cff66' },
    { id: 'tungsten', name: '내열 텅스텐 (철판→텅스텐)', short: '텅스텐', col: '#a8b8c8' },
    { id: 'ceramic', name: '고온 세라믹 (석영+구리→세라믹)', short: '세라믹', col: '#ffca8a' }
  ],
  reqpad: [
    { id: 'off', name: '정지 (수신 안함)', short: '정지', col: '#ff8a8a' },
    { id: 'coal', name: '본국 → 석탄', short: '석탄', col:'#b1c9e0' },
    { id: 'quartz', name: '본국 → 규소 결정', short: '규소', col:'#ecb4f0' },
    { id: 'uranium', name: '본국 → 우라늄 원석', short: '우라늄', col:'#a0f774' },
    { id: 'iron', name: '본국 → 철판', short: '철판', col: '#9ec9f0' },
    { id: 'copper', name: '본국 → 구리판', short: '구리', col: '#f59e56' },
    { id: 'gear', name: '본국 → 톱니', short: '톱니', col: '#d4e2ee' },
    { id: 'chip', name: '본국 → 회로', short: '회로', col: '#6bf2b2' },
    { id: 'fiber', name: '본국 → 섬유', short: '섬유', col: '#e3a8ff' },
    { id: 'heart', name: '본국 → 심장', short: '심장', col: '#ff7096' },
    { id: 'u235', name: '본국 → U235', short: 'U235', col: '#8cff66' },
    { id: 'tungsten', name: '본국 → 텅스텐', short: '텅스텐', col: '#a8b8c8' },
    { id: 'ceramic', name: '본국 → 세라믹', short: '세라믹', col: '#ffca8a' },
    { id: 'he3', name: '본국 → He-3', short: 'He-3', col: '#8cecff' }
  ]
};


// Cosmetic Gacha Catalog (12 items, rendered live on Alice!)
const LAYERS={hideHelmet:'투구',hideArmor:'갑옷',hideHat:'모자',hideDress:'의상'};
const WARDROBE=[
  ['d_none','의상 해제','외피를 그대로 보여 줘.'],
  ['d1','오프 듀티','짧은 재킷과 플리츠스커트로 맞춘 일상복'],
  ['d2','정비반 후디','주황 후드와 작은 도구 가방'],
  ['d3','카페 산책','크림 카디건과 체크스커트'],
  ['d4','한밤의 티타임','검은 새틴과 흰 레이스를 겹친 드레스'],
  ['d5','하늘 정원','옅은 하늘색 리본 드레스'],
  ['d6','별의 항로','잔별을 수놓은 보랏빛 드레스'],
  ['d7','꽃분홍 한복','분홍 치마와 밝은 저고리'],
  ['d8','항구의 여름','세일러 칼라와 남색 주름치마'],
  ['d9','세이지 정원','연두색 꽃무늬 원피스']
];
const COSMETICS = [
  ...WARDROBE.map(([id,name,desc])=>({id,name,desc,slot:'dress',rar:'N',free:true})),
  {id:'s_off',slot:'scarf',name:'머플러 해제',desc:'목과 옷깃을 드러내.',free:true,rar:'N'},
  { id: 'h_none', slot: 'head', name: '기본 (장식 없음)', rar: 'N', desc: '기본 상태', free: true },
  ...['레드 베레','데이지 햇','스타 캡'].map((name,i)=>({id:'cap'+(i+1),slot:'head',name,desc:'머리 장식 · 투구를 숨기면 보여.',free:true,rar:'N'})),
  { id: 'h_ribbon', slot: 'head', name: '스칼렛 리본', rar: 'R', desc: '금실과 별 장식이 달린 벨벳 리본', col: '#ff4d79' },
  { id: 'h_cat', slot: 'head', name: '네온 캣이어', rar: 'SR', desc: '빛나는 시안 고양이 귀 사이버 헤드셋', col: '#6ef0ff' },
  { id: 'h_halo', slot: 'head', name: '샛별의 광륜', rar: 'SSR', desc: '머리 위로 떠오르는 황금빛 천사 링', col: '#ffe066' },
  { id: 'h_valk', slot: 'head', name: '발키리 티아라', rar: 'SSR', desc: '양옆으로 펼쳐진 순백의 날개 장식', col: '#e8f8ff' },

  { id: 's_none', slot: 'scarf', name: '황금 물결', rar: 'N', desc: '기본 황금빛 머플러', free: true },
  { id: 's_crimson', slot: 'scarf', name: '적염의 맹세', rar: 'R', desc: '금빛 불꽃을 수놓은 붉은 머플러', col: '#ff4b6e' },
  { id: 's_sakura', slot: 'scarf', name: '벚꽃 바람', rar: 'SR', desc: '연분홍 꽃잎이 겹겹이 피어난 비단', col: '#ff9ec8' },
  { id: 's_galaxy', slot: 'scarf', name: '은하의 궤적', rar: 'SSR', desc: '은하수를 담은 자줏빛 머플러', col: '#9e7bff' },

  { id: 'a_none', slot: 'aura', name: '날개 해제', rar: 'N', desc: '기본 상태', free: true },
  { id: 'a_spark', slot: 'aura', name: '수정 잠자리', rar: 'R', desc: '가느다란 결정 여섯 장을 펼친 청록 날개', col: '#75f7ff' },
  { id: 'a_petal', slot: 'aura', name: '화접의 춤', rar: 'SR', desc: '꽃잎으로 가장자리를 두른 나비 날개', col: '#ffb3d9' },
  { id: 'a_wings', slot: 'aura', name: '세라핌의 깃', rar: 'SSR', desc: '금빛 장식과 청록색 보석이 박힌 깃털', col: '#ffe680' },
  { id: 'a_nebula', slot: 'aura', name: '별을 품은 밤', rar: 'SSR', desc: '깃마다 별무리가 반짝이는 밤하늘 날개', col: '#8cecff' }
];
const GACHA_POOL = COSMETICS.filter(c => !c.free);

// Art assets
const ART = {};
const ART_NAMES = ["a_nebula","a_petal","a_spark","a_wings","asm","backFist1","backFist11","backFist2","backGun3","backGun4","backGun5","bicep1","bicep2","bicep3","bicep4","bicep5","bicep6","boost","box","bug0","bug1","bug2","bug3","bush","cap1","cap2","cap3","chip","clean","coal","copper","cu","d1","d2","d3","d4","d5","d6","d7","d8","d9","data","db1","db2","db3","db4","db5","db6","db7","db8","db9","depot","dermis1","dermis2","dermis3","dermis4","dermis5","dermis6","df1","df2","df3","df7","drive0","drive1","drive10","drive11","drive12","drive2","drive3","drive4","drive5","drive6","drive7","drive8","drive9","du1","du2","du3","du4","du5","du6","du7","du8","du9","face1","face2","face3","face4","face5","factory1","factory2","factory3","factory4","factory5","fe","fiber","fist1","fist2","fist3","fist4","fist5","fore1","fore2","fore3","fore4","fore5","forge","frame1","frame2","frame3","frame4","frame5","frame6","gear","glove1","glove2","glove3","glove4","glove5","glove6","grip1","grip2","grip3","gun3","gun4","gun5","h_cat","h_halo","h_ribbon","h_valk","heart","hold1","hold2","hold3","hub","inHand","iron","land","laser_head","leg1","leg10","leg11","leg12","leg2","leg3","leg4","leg5","leg6","leg7","leg8","leg9","lid1","lid2","lid3","lid4","lining1","lining2","lining3","lining4","lining5","lining6","linkFore","lower1","lower2","lower3","lower4","lower5","mine","mp_dr","mp_e0","mp_e1","mp_e2","mp_e3","mp_e4","mp_s1","mp_t2","neckband","nest","outHand","pack1","pack2","pack3","pack4","pack5","palm1","palm2","palm3","palm4","palm5","plant","quartz","relay","rock","rocket1","rocket11","rocket2","s_crimson","s_galaxy","s_none","s_sakura","sc11","sc12","sc13","sheath1","sheath2","sheath3","sheath4","sheath5","sheath6","shell1","shell2","shell3","shell4","sleeve1","sleeve2","sleeve3","sleeve4","sleeve5","sleeve6","tin0","tin1","tin2","tin3","toxic","truck","turret","turret_base","turret_head","upper1","upper2","upper3","upper4","upper5","vein_coal","vein_cu","vein_fe","vein_quartz","w10","w6","w7","w8","w9","wall","wall_v","wh_b2","wh_b3","wh_b4","wh_cap1","wh_cap2","wh_cap3","wh_cat","wh_h1","wh_h2","wh_h3","wh_h4","wh_p4","wh_pony","wh_ribbon","wh_valk","wreck"];

// Game State
let G = null, W = 0, H = 0, U = 54, ratio = 1, cam = { x: HMID, y: HMID, z: 1 };
let followPilot=false;
let tool = '', selBld = -1, speed = 1, paused = false, modal = '', bodySlot = 1, labTab = 'fac', anim = 0;
let fxList = [], trucks = [], keysDown = new Set(), hover = -1, dragPan = null;
const fogVis = new Uint8Array(CELLS), fogCv = document.createElement('canvas');
fogCv.width = N; fogCv.height = N;
const fogCtx = fogCv.getContext('2d');
let fogDirty = true;

function rngFactory(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296);
}

function makeMap(stId) {
  let st = STAGES[stId], r = rngFactory(7711 + stId * 9973);
  let ground = Array(CELLS).fill('land');
  let paint = (k, cx, cy, rx, ry) => {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        let i = ix(x, y); if (i < 0 || hubTile(i)) continue;
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 + (r() - .5) * .35) ground[i] = k;
      }
  };
  // Guaranteed starter ore veins near base
  paint('fe', HC - 5, HC - 2, 2.3, 1.8);
  paint('cu', HC + 6, HC + 3, 2.2, 1.8);
  paint('coal', HC - 1, HC + 6, 2.1, 1.6);
  if (st.ores.includes('quartz')) paint('quartz', HC + 5, HC - 6, 2.2, 1.8);
  // Outer ore veins
  for (let n = 0; n < 10; n++) {
    let ang = n * Math.PI * 2 / 10 + r() * 0.4, d = 11 + r() * 7;
    let k = st.ores[n % st.ores.length];
    paint(k, HMID + Math.cos(ang) * d, HMID + Math.sin(ang) * d, 2.1, 1.7);
  }
  // Rocks
  for (let n = 0; n < 16; n++) {
    let x = 2 + Math.floor(r() * (N - 4)), y = 2 + Math.floor(r() * (N - 4));
    if (Math.hypot(x - HMID, y - HMID) < 7) continue;
    let i = ix(x, y); if (ground[i] === 'land') ground[i] = 'rock';
  }
  // Wrecks (Lootable!) & Enemy Nests (Destroyable for big bonus!)
  let wrecks = {}, nests = {};
  for (let n = 0; n < 8; n++) {
    let ang = n * Math.PI * 2 / 8 + 0.25, d = 8.5 + (n % 2) * 5.5;
    let x = clamp(Math.round(HMID + Math.cos(ang) * d), 3, N - 4);
    let y = clamp(Math.round(HMID + Math.sin(ang) * d), 3, N - 4);
    let i = ix(x, y); ground[i] = 'wreck'; wrecks[i] = { hp: 3, max: 3 };
  }
  let ports = [];
  for (let n = 0; n < 4; n++) {
    let ang = n * Math.PI / 2 + Math.PI / 4, d = 17.5;
    let x = clamp(Math.round(HMID + Math.cos(ang) * d), 2, N - 3);
    let y = clamp(Math.round(HMID + Math.sin(ang) * d), 2, N - 3);
    let i = ix(x, y); ground[i] = 'nest'; nests[i] = { hp: 220 + stId * 140, max: 220 + stId * 140 };
    ports.push(i);
  }
  return {
    id: stId, ground, wrecks, nests, ports, blds: {}, enemies: [],
    coreHp: 1000 + stId * 300, coreMax: 1000 + stId * 300,
    wave: 0, waveTimer: 36, waveActive: false, cleared: false, gameOver: false,
    seen: Array(CELLS).fill(0)
  };
}

function freshGame() {
  return {
    stage: 0, evo: 0,
    stock: starterStock(),
    hqStock: { fe: 0, cu: 0, coal: 0, iron: 0, copper: 0, gear: 0, chip: 0, quartz: 0, fiber: 0, data: 0, heart: 0, uranium: 0, u235: 0, tungsten: 0, ceramic: 0, he3: 0 },
    stageStocks: {},
    stageMaps: {},
    hqReqLv: 0,
    exportRules: {},
    unlocked: 0, revision: 13,
    facTech: { prod: 0, turret: 0, armor: 0, repair: 0 },
    scrap: 20, pt: 120, pity: 0,
    gear: Array(SLOTS.length).fill(0), parkedShield:0,
    owned: {},
    cosOwned: Object.fromEntries(COSMETICS.filter(x=>x.free).map(x=>[x.id,1])),
    cosEq: { head:'h_none', scarf:'s_none', aura:'a_none', dress:'d_none',hideHelmet:false,hideArmor:false,hideHat:false,hideDress:false },
    cleared: {},
    passiveT: 0,
    hero: { x: HC2 + 1.2, y: HC2 + 1.2, tx: null, ty: null, face: 1, cd: 0, rp: null, rpCd: 0, legCd: 0, orbCd: 0, drCd: 0, ...readyState(), siege: false, jump: null, moving: false, atkAnim: 0, atkAng: 0, mineAnim: 0 },
    map: makeMap(0)
  };
}

// Economy helpers
const canPay = (c) => Object.entries(c).every(([k, v]) => (G.stock[k] || 0) >= v);
const doPay = (c) => Object.entries(c).forEach(([k, v]) => G.stock[k] = (G.stock[k] || 0) - v);
const addRes = (k, n = 1) => G.stock[k] = (G.stock[k] || 0) + n;
const shortRes=k=>({fe:'철광',cu:'동광',gear:'톱니',chip:'회로',fiber:'섬유',heart:'심장',uranium:'우라늄',u235:'U235',tungsten:'텅스텐',ceramic:'세라믹',he3:'He-3',quartz:'규소',data:'데이터'}[k]||RES[k].name);
const addHq = (k, n = 1) => { if (!G.hqStock) G.hqStock = {}; G.hqStock[k] = (G.hqStock[k] || 0) + n; };
const starterStock = () => ({ fe: 18, cu: 8, coal: 6, iron: 26, copper: 14, gear: 4, chip: 0, quartz: 0, fiber: 0, data: 4, heart: 0, uranium: 0, u235: 0, tungsten: 0, ceramic: 0, he3: 0 });

function toast(msg) {
  let d = document.createElement('div'); d.className = 'toast'; d.textContent = msg;
  $('toasts').appendChild(d);
  while($('toasts').children.length>3) $('toasts').firstElementChild.remove();
  setTimeout(() => d.remove(), 3000);
}

// Fog of War
function heroVision() {
  return ([7.0, 9.5, 12.0, 15.0, 20.0][G.gear[5] || 0] || 7.0) + ([0, 2.0, 3.5, 5.5][G.gear[0] || 0] || 0) + G.evo * 0.45;
}
function updateFog() {
  let m = G.map; fogVis.fill(0);
  let rev = (cx, cy, rad) => {
    let r2 = rad * rad, x0 = Math.max(0, Math.floor(cx - rad)), x1 = Math.min(N - 1, Math.ceil(cx + rad));
    let y0 = Math.max(0, Math.floor(cy - rad)), y1 = Math.min(N - 1, Math.ceil(cy + rad));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r2) { let i = y * N + x; fogVis[i] = 2; m.seen[i] = 1; }
    }
  };
  rev(HMID, HMID, 8.5);
  for (let b of Object.values(m.blds)) rev(X(b.i), Y(b.i), b.k === 'turret' || b.k === 'laser' ? 6.5 : 4.2);
  rev(G.hero.x, G.hero.y, heroVision());
  for (let i = 0; i < CELLS; i++) if (!fogVis[i] && m.seen[i]) fogVis[i] = 1;
  fogDirty = true;
}
function syncFogCanvas() {
  if (!fogDirty) return fogCv;
  fogDirty = false;
  let img = fogCtx.createImageData(N, N), d = img.data;
  for (let i = 0; i < CELLS; i++) {
    let v = fogVis[i], p = i * 4;
    if (v === 2) { d[p + 3] = 0; }
    else if (v === 1) { d[p] = 10; d[p + 1] = 15; d[p + 2] = 22; d[p + 3] = 118; }
    else { d[p] = 8; d[p + 1] = 12; d[p + 2] = 18; d[p + 3] = 232; }
  }
  fogCtx.putImageData(img, 0, 0);
  return fogCv;
}

// Building placement & upgrades
function upgradeCost(b) {
  let base = BLDS[b.k].cost, mul = b.lv === 1 ? 2 : 4, out = {};
  for (let [k, v] of Object.entries(base)) out[k] = v * mul;
  return out;
}
function placementIssue(i,k) {
  if(i<0 || i>=CELLS || !BLDS[k] || G.map.gameOver) return '지을 수 없는 위치야.';
  if(!fogVis[i]) return '앨리스로 먼저 정찰해 줘.';
  if(hubTile(i)||G.map.blds[i]) return '이미 시설이 있는 칸이야.';
  const tile=G.map.ground[i];
  if(['rock','wreck','nest'].includes(tile)) return '장애물 위에는 건설할 수 없어.';
  if(BLDS[k].onOre&&!ORES.includes(tile)) return '채굴소는 광맥 위에 지어 줘.';
  if(!BLDS[k].onOre&&ORES.includes(tile)) return '광맥 위에는 채굴소만 지을 수 있어.';
  const missing=Object.entries(BLDS[k].cost).filter(([r,n])=>G.stock[r]<n);
  return missing.length ? missing.map(([r,n])=>shortRes(r)+' '+(n-G.stock[r])).join(' · ')+' 부족' : '';
}
function placeBuilding(i,k,batch=false) {
  const m=G.map,spec=BLDS[k];
  const reason=placementIssue(i,k);
  if(reason){toast(reason);return false;}
  G.awaiting=false;
  doPay(spec.cost);
  let ahp = Math.round(spec.hp * (1 + facLv('armor') * 0.25));
  m.blds[i] = { i, k, lv: 1, hp: ahp, max: ahp, t: 0, cd: 0, ...(k==='reqpad'?{rec:'off'}:{}) };
  updateFog(); if(!batch){sfx(520,.08,.04,'triangle');save();updateHUD();}
  return true;
}

// Wave Spawning
function waveProfile(m,wave) {
  const late=m.id>0&&wave>=3, strong=late&&(wave%3===0||wave===STAGES[m.id].waves);
  const armor=late?[0,.2,.35,.5][m.id]:0;
  const side=(wave+m.id)%4;
  const rush=strong&&m.ground[m.ports[side]]==='nest';
  return {side,rush,armor,label:rush?['남동','남서','북서','북동'][side]+' 집중':armor?'장갑종 출현':'일반 공세'};
}
function spawnWave(earlyBonus = false, m=G.map) {
  let st=STAGES[m.id], here=m===G.map;
  if (m.gameOver || m.waveActive || (m.cleared && (!m.surge?.waves || earlyBonus))) return;
  if(here) G.awaiting=false;
  if (earlyBonus && !m.waveActive && m.waveTimer > 1) {
    let sec = Math.min(26,Math.ceil(m.waveTimer));
    let bIron = Math.max(2, Math.floor(sec * 0.4)), bScrap = Math.max(4, Math.floor(sec * 0.8)), bPt = Math.max(10, sec * 2);
    addRes('iron', bIron); G.scrap += bScrap; G.pt += bPt;
    toast(`⚡ 조기 호출 보너스! 철판 +${bIron} · 스크랩 +${bScrap} · +${bPt} PT`);
  }
  if(!m.cleared) m.wave=Math.min(m.wave+1,st.waves);
  m.waveActive = true;
  m.waveTimer = 0;
  let isSurge = !!(m.surge && m.surge.waves > 0);
  let isBoss = isSurge || m.wave >= st.waves;
  let count = 5 + m.wave * 3 + m.id * Math.min(4,m.wave+1);
  const profile=waveProfile(m,m.wave);
  let activePorts = m.ports.filter(p => m.ground[p] === 'nest');
  const destroyed=m.ports.length-activePorts.length;
  count=Math.max(4,count-destroyed);
  if (!activePorts.length) activePorts = m.ports;
  for (let n = 0; n < count; n++) {
    let p=profile.rush && n%3===1?m.ports[profile.side]:activePorts[n%activePorts.length];
    let type = (n % 5 === 0 && m.wave >= 2) ? 2 : (n % 3 === 0 ? 1 : 0);
    let hp = (48 + Math.min(m.wave, st.waves + 4) * 18 + m.id * 35) * (type === 2 ? 2.1 : type === 1 ? 1.3 : 1) * (isSurge ? 1.65 : 1);
    m.enemies.push({
      x: X(p) + (Math.random() - 0.5) * 1.6, y: Y(p) + (Math.random() - 0.5) * 1.6,
      type, spitter:type===0&&(m.wave>=2||m.id>0)&&n%6===2, shell:type===2?profile.armor:0, hp, max: hp, spd: (type === 2 ? 1.6 : type === 1 ? 2.5 : 2.1) + m.id * 0.12,
      dmg: 8 + m.wave * 2 + m.id * 4, cd: 0, face: 1, boss: false, phase: Math.random() * Math.PI * 2, atkAnim: 0, atkAng: 0, hitFlash: 0, moving: true
    });
  }
  if (isBoss) {
    let p=profile.rush?m.ports[profile.side]:activePorts[0], bhp = Math.round((650 + m.id * 550 + 260*m.id*m.id) * (isSurge ? 1.45 : 1));
    m.enemies.push({
      x: X(p), y: Y(p), type: 3, shell:profile.armor*.7, hp: bhp, max: bhp, spd: 1.45 + m.id * 0.08,
      dmg: 28 + m.id * 12, cd: 0, face: 1, boss: true, phase: 0, atkAnim: 0, atkAng: 0, hitFlash: 0, moving: true
    });
    toast(`${st.name} · ${isSurge?'대공세':'최종'} 보스 출현!`);
    sfx(160, 0.4, 0.07, 'sawtooth'); sfx(120, 0.45, 0.07, 'sawtooth', 0.25);
  } else {
    if(here) toast(`⚔ 웨이브 ${m.wave}/${st.waves} 습격 시작!`);
    if(here) sfx(230, 0.22, 0.05, 'triangle');
  }
  if(here) updateHUD();
}

// Active Skills [V], [B], [N]
function cdMul() { return [1.0, 0.88, 0.76, 0.62, 0.50, 0.35][G.gear[2] || 0] || 1.0; }
function castV() {
  let h = G.hero, arm = G.gear[1], m = G.map;
  if (h.down>0 || !arm || m.gameOver) return;
  G.awaiting=false;
  if (h.rp && h.rp.state === 'drop') { h.siege=false;h.tx = h.rp.x; h.ty = h.rp.y; toast('로켓 펀치를 회수하러 이동 중!'); return; }
  if (h.rpCd > 0 || h.rp || h.jump) return;
  let e = closestEnemy(h, 11), tx = e ? e.x : clamp(h.x + h.face * 6, 1, N - 2), ty = e ? e.y : h.y;
  let ang = Math.atan2(ty - h.y, tx - h.x);
  h.face = tx >= h.x ? 1 : -1;
  h.pose=.28;h.atkAng=ang;
  let eyeB = [0, 8, 16, 26, 40][G.gear[5] || 0] || 0;
  let headB = [0, 18, 26, 36][G.gear[0] || 0] || 0;
  if (arm === 1 || arm === 2) {
    h.rp = { ...pilotMuzzle(h,ang), tx, ty, ang, state: 'fly', t: 0, auto: arm === 2, dmg: 75 + G.evo * 18 + eyeB + headB };
    h.rpCd = (arm === 2 ? 2.8 : 1.0)*cdMul();
    sfx(310, 0.14, 0.05, 'sawtooth');
  } else if (arm >= 3 && arm <= 5) {
    let dmg = Math.round(((arm === 3 ? 110 : arm === 4 ? 175 : 250) + G.evo * 25 + eyeB + headB) * (G.gear[0] >= 1 ? 1.2 : 1) * (h.siege ? 1.5 : 1));
    let len = Math.max(0.1, Math.hypot(tx - h.x, ty - h.y)), w = arm === 5 ? 1.5 : 1.1;
    let ex = h.x + Math.cos(ang) * 11, ey = h.y + Math.sin(ang) * 11;
    for (let en of m.enemies) {
      let proj = ((en.x - h.x) * Math.cos(ang) + (en.y - h.y) * Math.sin(ang));
      if (proj >= -0.5 && proj <= 11.5) {
        let px = h.x + Math.cos(ang) * proj, py = h.y + Math.sin(ang) * proj;
        if (Math.hypot(en.x - px, en.y - py) <= w) hitEnemy(en, dmg, '#70f8ff');
      }
    }
    fxList.push({ type: 'beam', ...pilotMuzzle(h,ang), tx: ex, ty: ey, col: arm === 5 ? '#a8fbff' : '#5ce4ff', w: arm === 5 ? 9 : 6, t: 0.25, max: 0.25 });
    h.rpCd = (arm === 3 ? 4.5 : arm === 4 ? 5.2 : 6.0) * cdMul() * (h.siege ? 0.7 : 1);
    sfx(540, 0.2, 0.06, 'sawtooth');
  } else if (arm >= 6 && arm <= 10) {
    let tier = arm - 6, reach = [3.2, 3.6, 4.0, 4.5, 5.4][tier];
    let dmg = [75, 105, 145, 200, 290][tier] + G.evo * 22 + eyeB;
    let sx = h.x, sy = h.y, d = Math.min(reach, Math.hypot(tx - sx, ty - sy));
    h.x = clamp(sx + Math.cos(ang) * d, 1, N - 2); h.y = clamp(sy + Math.sin(ang) * d, 1, N - 2);
    let col = ['#e0f0ff', '#78ecff', '#ff9447', '#6bf8ff', '#ff3b72'][tier];
    for (let en of m.enemies) {
      if (Math.hypot(en.x - h.x, en.y - h.y) <= (tier >= 4 ? 3.2 : 2.3)) hitEnemy(en, dmg, col);
    }
    fxList.push({ type: 'beam', x: sx, y: sy, tx: h.x, ty: h.y, col, w: 8, t: 0.22, max: 0.22 });
    fxList.push({ type: 'ring', x: h.x, y: h.y, r: tier >= 4 ? 3.2 : 2.3, col, t: 0.28, max: 0.28 });
    h.rpCd = (tier >= 3 ? 3.2 * cdMul() : 2.4);
    sfx(680, 0.14, 0.05, 'triangle');
  } else if (arm===11) {
    for(const en of m.enemies)if(!en.dead&&dist(en,h)<=2.8) {
      const dir=Math.atan2(en.y-h.y,en.x-h.x);
      hitEnemy(en,70+G.evo*18,'#75f6ff',dir);
      const shove=en.boss?.48:2.2;
      en.x=clamp(en.x+shove*Math.cos(dir),1,N-2);
      en.y=clamp(en.y+shove*Math.sin(dir),1,N-2);
    }
    fxList.push({type:'ring',x:h.x,y:h.y,r:2.8,col:'#70f4ff',t:.35,max:.35});
    h.rpCd=3.5*cdMul();sfx(260,.2,.05,'sine');
  }
  updateFog();
}

function castB() {
  let h = G.hero, leg = G.gear[3], m = G.map;
  if (m.gameOver||h.down>0) return;
  if (leg===12 && !(G.gear[1]>=3&&G.gear[1]<=5)) {toast('시즈 모드는 레이저 또는 레일건을 장착해야 해.');return;}
  if (leg === 9 && !h.jump && h.legCd <= 0) {
    G.awaiting=false;
    let e = closestEnemy(h, 8), tx = e ? e.x : clamp(h.x + h.face * 5, 1, N - 2), ty = e ? e.y : h.y;
    h.jump = { sx: h.x, sy: h.y, tx, ty, t: 0, dur: 0.42 };
    h.legCd = 4.0 * cdMul();
    sfx(340, 0.16, 0.05, 'triangle');
  } else if (leg === 12) {
    h.siege = !h.siege;
    toast(h.siege ? '시즈 포격 모드 전개! (사거리 +3.5 · 피해 +50%)' : '시즈 모드 해제');
    sfx(h.siege ? 210 : 390, 0.12, 0.04, 'square');
  }
}

function castN() {
  let h = G.hero, m = G.map;
  if (h.down>0 || G.gear[0] !== 3 || h.orbCd > 0 || m.gameOver) return;
  G.awaiting=false;
  let e = closestEnemy(h, 15), tx = e ? e.x : clamp(h.x + h.face * 6, 1, N - 2), ty = e ? e.y : h.y;
  let dmg = 260 + G.evo * 40;
  for (let en of m.enemies) if (Math.hypot(en.x - tx, en.y - ty) <= 3.8) hitEnemy(en, dmg, '#8ef8ff');
  fxList.push({ type: 'orbital', x: tx, y: ty, t: 0.55, max: 0.55 });
  fxList.push({ type: 'ring', x: tx, y: ty, r: 3.8, col: '#8ef8ff', t: 0.45, max: 0.45 });
  h.orbCd = 11 * cdMul();
  sfx(140, 0.4, 0.07, 'sawtooth');
  toast('🛰 궤도 빔 포격 투하!');
}

function closestEnemy(p, maxR, m=G.map) {
  let best = null, bd = maxR;
  for (let e of m.enemies) { if(e.dead) continue; let d = dist(p, e); if (d < bd) { bd = d; best = e; } }
  return best;
}

function hitEnemy(en, dmg, col = '#7ef6ff', kbAng = null, kbPow = 0.22, m=G.map) {
  if(en.dead) return;
  const here=m===G.map;
  en.hp -= dmg;
  en.hitFlash = 0.14;
  if (kbAng !== null) {
    let resist = en.boss ? 0.25 : en.type === 2 ? 0.55 : 1.0;
    en.kbx = (en.kbx || 0) + Math.cos(kbAng) * kbPow * resist;
    en.kby = (en.kby || 0) + Math.sin(kbAng) * kbPow * resist;
  }
  if(here) fxList.push({ type: 'spark', x: en.x, y: en.y, col, t: 0.18, max: 0.18 });
  if (here && kbPow >= 0.18) {
    fxList.push({ type: 'ring', x: en.x, y: en.y, r: en.boss ? 0.72 : 0.42, col, t: 0.12, max: 0.12 });
    for (let k = 0; k < 2; k++) {
      let a = (kbAng !== null ? kbAng : Math.random() * Math.PI * 2) + (Math.random() - 0.5) * 1.1;
      let sp = 2.0 + Math.random() * 2.2;
      fxList.push({ type: 'chip', x: en.x, y: en.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.1, col: k === 0 ? '#fff6cc' : col, t: 0.20, max: 0.20 });
    }
  }
  if (en.hp <= 0 && !en.dead) {
    en.dead = true;
    if(here){
    let burstN = en.boss ? 16 : en.type === 2 ? 9 : 5;
    let bCol = en.boss ? '#ff3b6b' : en.type === 2 ? '#c96f4b' : '#96d156';
    for (let k = 0; k < burstN; k++) {
      let a = Math.random() * Math.PI * 2, sp = (en.boss ? 2.6 : 1.6) + Math.random() * 2.4;
      fxList.push({ type: 'chip', x: en.x, y: en.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.5, col: k % 3 === 0 ? '#ffd2a8' : bCol, t: 0.36 + Math.random() * 0.18, max: 0.54 });
    }
    fxList.push({ type: 'ring', x: en.x, y: en.y, r: en.boss ? 1.8 : en.type === 2 ? 1.05 : 0.65, col: bCol, t: 0.26, max: 0.26 });
    }
    let sc = en.boss ? 30 : (en.type === 2 ? 6 : 2);
    let pt = en.boss ? 55 : (en.type === 2 ? 6 : 2);
    G.scrap += sc; G.pt += pt;
    if (en.boss || Math.random()<0.25) {
      const stock=here?G.stock:G.stageStocks[m.id]; stock.data=(stock.data||0)+(en.boss?8:1);
    }
    if(here) fxList.push({ type: 'pop', x: en.x, y: en.y, txt: `+${sc}스크랩`, col: '#7ef6ff', t: 0.8, max: 0.8 });
  }
}

function calcStageDefStats(bm) {
  let dps = 0, hps = 0, wallHp = 0, turCnt = 0;
  let tMul = 1 + facLv('turret') * 0.22;
  let rMul = 1 + facLv('repair') * 0.30;
  for (let b of Object.values(bm.blds || {})) {
    let spec = BLDS[b.k]; if (!spec) continue;
    let lvMul = b.lv === 3 ? 2.6 : b.lv === 2 ? 1.7 : 1.0;
    let rofMul = 1 + (b.lv - 1) * 0.25;
    if (b.k === 'turret' || b.k === 'laser') {
      const reach=buildingRange(b.k,b.lv);
      dps+=(spec.dmg*lvMul*tMul)/(spec.rof/rofMul)*clamp((reach+4-centerDist(b))/5,0.12,1);
      turCnt++;
    } else if (b.k === 'repair') {
      if(centerDist(b)<=buildingRange('repair')) hps += (18 * b.lv * rMul) / 0.8;
    } else if (b.k === 'wall') {
      if(centerDist(b)<9) wallHp += b.hp;
    }
  }
  return { dps: Math.round(dps), hps: Math.round(hps), wallHp: Math.round(wallHp), turCnt };
}

// Production and logistics. One recipe book drives the simulation and forecasts.
const FORMULAS = {
  forge: [['iron', 2, {fe:1}], ['copper', 2, {cu:1}]],
  asm: [['gear', 1, {iron:2}], ['chip', 1, {iron:1,copper:2}]],
  loom: [['fiber', 1, {quartz:1,copper:1}], ['heart', 1, {fiber:2,chip:2}]],
  centrifuge: [['u235', 1, {uranium:2}], ['tungsten', 1, {iron:2}], ['ceramic', 1, {quartz:1,copper:1}]],
  extractor: [['he3', 1, {}]]
};
const ORES = ['fe','cu','coal','quartz','uranium'];
const prodMultiplier = () => (G.gear[2] === 5 ? 1.35 : G.gear[2] >= 3 ? 1.15 : 1) * (1 + facLv('prod') * 0.18);
const isReceiving = (m,k) => Object.values(m.blds).some(b=>b.k==='reqpad' && b.rec===k);
function formulasFor(m,b) {
  if (b.rec === 'off') return [];
  if (b.k === 'mine') return [[m.ground[b.i],2,{}]];
  const list = FORMULAS[b.k] || [];
  return !b.rec || b.rec==='all' ? list : list.filter(([k])=>k===b.rec);
}
function produce(m,b,stock,elapsed,show,ledger) {
  if (b.rec==='off') return;
  let cycle = BLDS[b.k].cd;
  b.t += elapsed;
  if (b.t + 1e-8 < cycle) return;
  b.t = Math.max(0,b.t-cycle);
  let lines = [];
  for (const [k,out,ins] of formulasFor(m,b)) {
    const ingredients=Object.entries(ins);
    let batches=b.lv;
    for (const [key,n] of ingredients) batches=Math.min(batches,Math.floor((stock[key]||0)/n));
    if (!batches) continue;
    for(const [key,n] of ingredients) {
      stock[key]-=n*batches;
      if (ledger) ledger.used[key]=(ledger.used[key]||0)+n*batches;
    }
    const count=batches*out;
    stock[k]=(stock[k]||0)+count;
    if (ledger) ledger.made[k]=(ledger.made[k]||0)+count;
    if(show) lines.push(`+${count} ${shortRes(k)}`);
  }
  if(lines.length) fxList.push({type:'pop',x:X(b.i),y:Y(b.i)-0.44,txt:lines.join('  '),col:'#f2e3ae',t:0.78,max:0.78});
}
function receiveAtPad(m,b,stock,show) {
  if (!b.rec || b.rec==='off') return;
  const tier=HQ_REQ_TIERS[G.hqReqLv], k=b.rec;
  b.t+=DT;
  if(b.t+1e-8<tier.cd) return;
  b.t=Math.max(0,b.t-tier.cd);
  const n=Math.min(G.hqStock[k]||0,Math.floor(tier.amt*(b.lv+1)/2));
  if(!n) return;
  G.hqStock[k]-=n;
  stock[k]=(stock[k]||0)+n;
  m.imports??={}; m.imports[k]=(m.imports[k]||0)+n;
  if(!show) return;
  const x=X(b.i),y=Y(b.i);
  fxList.push({type:'ring',x,y,r:0.95,col:'#6ef0ff',t:0.28,max:0.28},
    {type:'orbital',x,y,t:0.22,max:0.22},
    {type:'pop',x,y:y-0.55,txt:`▼ ${shortRes(k)} +${n}`,col:'#6ef0ff',t:0.95,max:0.95});
  sfx(520,0.08,0.02,'sine');
}
function runIndustry(m,stock,here) {
  const elapsed=DT*prodMultiplier(), requested=new Set();
  for (const b of Object.values(m.blds)) {
    if (b.k==='reqpad') {
      if (b.rec && b.rec!=='off') requested.add(b.rec);
      receiveAtPad(m,b,stock,here);
    } else if (BLDS[b.k].cd) produce(m,b,stock,elapsed,here);
  }
  // All fractional credit belongs to the sector. Never accumulate arrears.
  const rules=G.exportRules[m.id]||{}, credit=m.credit??={}, imports=m.imports??={};
  const sentSummary=[];
  m.hubLaunchCd=Math.max(0,(m.hubLaunchCd||0)-DT);
  for(const k of HQ_ITEMS) {
    const rl=rules[k], cur=stock[k]||0;
    imports[k]=Math.min(cur,imports[k]||0);
    if (!rl || !rl.rate) {credit[k]=0;continue;}
    if (cur<=rl.min || requested.has(k)) continue;
    const effort=(credit[k]||0)+rl.rate*DT, whole=Math.floor(effort+1e-8);
    credit[k]=Math.max(0,effort-whole);
    const send=Math.min(whole,cur-rl.min);
    if(!send) continue;
    stock[k]-=send; addHq(k,send);
    const returned=Math.min(imports[k],send);
    imports[k]-=returned;
    G.pt+=send-returned;
    if(here) sentSummary.push(`${shortRes(k)} +${send}`);
  }
  if (!here) return;
  if (sentSummary.length && m.hubLaunchCd <= 0) {
    m.hubLaunchCd = 2.4;
    trucks.push({ x: HMID, y: HMID, t: 0, dur: 2.35, lane: (Math.random() - 0.5) * 0.55 });
    fxList.push({ type: 'ring', x: HMID, y: HMID + 0.05, r: 1.35, col: '#7ef8ff', t: 0.34, max: 0.34 });
    for (let dk = 0; dk < 5; dk++) fxList.push({ type: 'dust', x: HMID + (Math.random() - 0.5) * 0.9, y: HMID + (Math.random() - 0.5) * 0.45, r: 0.3, t: 0.42, max: 0.42 });
    fxList.push({ type: 'pop', x: HMID, y: HMID - 1.1, txt: `▲본국 ${sentSummary.slice(0, 2).join(' ')}`, col: '#7ef6ff', t: 1.1, max: 1.1 });
    sfx(110, 0.2, 0.024, 'sawtooth');
  }
}
// Run 60 seconds of the same recipes on a disposable copy. Excludes requests,
// hand mining, combat spoils and shipment orders so exports can't bootstrap imports.
function forecast() {
  const m=G.map, stock={...G.stock}, ledger={made:{},used:{}};
  const blds=Object.values(m.blds).filter(b=>BLDS[b.k].cd&&b.k!=='reqpad'&&b.rec!=='off').map(b=>({...b}));
  const elapsed=DT*prodMultiplier(), horizon=60;
  for(let t=0;t<horizon/DT;t++) for(const b of blds) produce(m,b,stock,elapsed,false,ledger);
  const gross={},net={};
  for (const k of Object.keys(RES)) {
    gross[k]=(ledger.made[k]||0)/horizon;
    net[k]=gross[k]-(ledger.used[k]||0)/horizon;
  }
  return {gross,net};
}
function calcProdRates(){return forecast().net;}
function safeRule(n,f) {
  n=Number(n);
  if(!Number.isFinite(n)) return 0;
  return f==='rate' ? clamp(Math.round(n*10)/10,0,99) : clamp(Math.floor(n),0,99999);
}

function armorMap(m,lv) {
  const factor=1+lv*0.25;
  const top=Math.round((1000+m.id*300)*factor);
  m.coreHp=clamp(Math.round(m.coreHp/m.coreMax*top),0,top);
  m.coreMax=top;
  for(const b of Object.values(m.blds)) {
    let hp=Math.round(BLDS[b.k].hp*factor);
    for(let n=1;n<b.lv;n++) hp=Math.round(hp*1.45);
    b.hp=clamp(Math.round(b.hp/b.max*hp),1,hp); b.max=hp;
  }
}
function allMaps() {return [G.map,...Object.values(G.stageMaps).filter(m=>m.id!==G.stage)];}
function syncArmor(){ for(const m of allMaps()) armorMap(m,facLv('armor')); }
function buildingRange(k,lv=1) {
  return BLDS[k].range+(k==='repair'?facLv('repair')*0.5:(lv-1)*0.6+facLv('turret')*0.35);
}
const centerDist=(b)=>Math.hypot(X(b.i)-HMID,Y(b.i)-HMID);
function defenseReport(m) {
  const stats=calcStageDefStats(m);
  const normal=18+STAGES[m.id].waves*11+m.id*22;
  const strength=Math.floor(stats.dps+Math.min(stats.hps*0.6+stats.wallHp*0.04,stats.dps*0.8));
  return {strength,normal,surge:Math.ceil(normal*1.85)};
}
function loseMap(m) {
  m.gameOver=true; m.coreHp=0; m.cleared=false; m.bgStatus='lost'; m.surge=null;
  delete G.cleared[m.id]; delete G.exportRules[m.id]; m.credit={};
  toast(`${STAGES[m.id].name} 함락 · 해당 거점만 재건할 수 있어.`);
  if(m===G.map) openModal('gameover');
  save();
}
function resolveRemote(m,surge) {
  const d=defenseReport(m), deficit=(surge?d.surge:d.normal)-d.strength;
  if(deficit>0) {
    const dmg=Math.max(18,Math.round(deficit*3.8));
    m.coreHp=Math.max(0,m.coreHp-dmg); m.bgStatus='warn';
    if(!m.coreHp) loseMap(m);
    else toast(`${STAGES[m.id].name} 방어력 부족 · 코어 −${dmg}`);
  } else {
    m.bgStatus='safe';
    G.scrap+=surge?40+m.id*15:3+m.id;
    G.pt+=surge?100+m.id*35:6+m.id*3;
    if(surge) toast(`${STAGES[m.id].name} 대공세 자동 방어 성공 · +${100+m.id*35} PT`);
  }
  m.surge=null; m.surgeRollT=30; m.waveTimer=0;
}
function waveClock(m,here) {
  if(m.waveActive||m.gameOver) return;
  if(m.cleared&&!m.surge) {
    m.surgeRollT=(m.surgeRollT??30)-DT;
    if(m.surgeRollT>1e-8) return;
    m.surgeRollT=30;
    if(Math.random()<0.06) {
      m.surge={waves:1,name:'대공세'}; m.waveTimer=10;
      toast(`${STAGES[m.id].name} · 10초 뒤 대공세!`);
      sfx(140,0.35,0.06,'sawtooth');
    } else if (!here) resolveRemote(m,false);
    return;
  }
  m.waveTimer-=DT;
  if(m.waveTimer<=1e-8) {
    if(m.cleared && !here) resolveRemote(m,true);
    else spawnWave(false,m);
  }
}
function stepSim() {
  if(G.map.gameOver||G.awaiting) return;
  G.passiveT+=DT;
  if(G.passiveT+1e-8>=5) {
    G.passiveT=Math.max(0,G.passiveT-5);
    for(const sid of Object.keys(G.cleared)) for (const [k,v] of Object.entries(STAGES[sid].passive)) addHq(k,v);
  }
  // The active sector receives first. Once a fight starts, it remains tactical
  // even when the player travels. Background checks only cover stable patrols.
  for(const m of allMaps()) {
    if(m.gameOver) continue;
    const here=m===G.map;
    runIndustry(m,here?G.stock:G.stageStocks[m.id],here);
    waveClock(m,here);
    runDefenses(m,here);
    if(here) advanceHero();
    tickAcid(m,here);
    if(m.waveActive) {
      marchEnemies(m,here);
      if(!m.gameOver&&!m.enemies.length) finishWave(m,here);
    }
  }
  advanceFx();
}


function runDefenses(m,here) {
  for (let b of Object.values(m.blds)) {
    if (b.hitAnim > 0) b.hitAnim = Math.max(0, b.hitAnim - DT);
    let spec = BLDS[b.k], lvMul = b.lv === 3 ? 2.6 : b.lv === 2 ? 1.7 : 1.0;
    if (b.k === 'repair') {
      b.t += DT;
      if (b.t >= 0.8) {
        b.t = 0;
        let heal = Math.round(18 * b.lv * (1 + facLv('repair') * 0.30));
        let repR = buildingRange(b.k);
        if (Math.hypot(X(b.i) - HMID, Y(b.i) - HMID) <= repR) m.coreHp = Math.min(m.coreMax, m.coreHp + heal);
        for (let ob of Object.values(m.blds)) {
          if (ob.hp < ob.max && Math.hypot(X(ob.i) - X(b.i), Y(ob.i) - Y(b.i)) <= repR) {
            ob.hp = Math.min(ob.max, ob.hp + heal);
            if(here) fxList.push({ type: 'beam', x: X(b.i), y: Y(b.i), tx: X(ob.i), ty: Y(ob.i), col: '#6af2c8', w: 2.5, t: 0.16, max: 0.16 });
          }
        }
      }
    } else if (b.k === 'turret' || b.k === 'laser') {
      b.cd = Math.max(0, b.cd - DT);
      b.recoil = Math.max(0, (b.recoil || 0) - DT * (b.k === 'turret' ? 7.5 : 4.5));
      b.recoilL = Math.max(0, (b.recoilL || 0) - DT * 8.5);
      b.recoilR = Math.max(0, (b.recoilR || 0) - DT * 8.5);
      let e = m.enemies.length ? closestEnemy({ x: X(b.i), y: Y(b.i) }, buildingRange(b.k,b.lv),m) : null;
      if (e) {
        let pivY = Y(b.i) - (b.k === 'turret' ? 0.16 : 0.14);
        let tAng = Math.atan2(e.y - pivY, e.x - X(b.i));
        if (b.ang == null) b.ang = tAng;
        let diff = Math.atan2(Math.sin(tAng - b.ang), Math.cos(tAng - b.ang));
        b.ang += diff * Math.min(1, DT * 16);
        if (b.cd <= 0 && Math.abs(diff) < 0.55) {
          let bx = X(b.i), by = pivY, ang = b.ang;
          if (b.k === 'laser') {
            let mx = bx + Math.cos(ang) * 0.44, my = by + Math.sin(ang) * 0.44;
            hitEnemy(e, spec.dmg * lvMul * (1 + facLv('turret') * 0.22), '#70f8ff', ang, 0.14,m);
            const length=Math.hypot(e.x-bx,e.y-by)||1, ux=(e.x-bx)/length, uy=(e.y-by)/length;
            const hits=m.enemies.filter(o=>!o.dead && o!==e && (o.x-e.x)*ux+(o.y-e.y)*uy>=-0.05 &&
               Math.abs((o.x-bx)*uy-(o.y-by)*ux)<0.5 && Math.hypot(o.x-bx,o.y-by)<=buildingRange('laser',b.lv))
               .sort((a,b)=>dist(a,e)-dist(b,e)).slice(0,2);
            for(const other of hits) hitEnemy(other,spec.dmg*lvMul*(1+facLv('turret')*.22)*.55,'#70f8ff',ang,.09,m);
            const end=hits.at(-1)||e;
            b.recoil = 0.7;
            if(here) fxList.push({ type: 'muzzle', x: mx, y: my, ang, col: '#8efaff', r: 0.34, t: 0.11, max: 0.11 });
            if(here) fxList.push({ type: 'laser', x: mx, y: my, tx: end.x, ty: end.y, col: '#5ef6ff', t: 0.16, max: 0.16 });
            if(here) sfx(680, 0.06, 0.022, 'sawtooth');
          } else {
            b.flip = (b.flip || 1) * -1;
            let lat = b.flip * 0.075;
            let mx = bx + Math.cos(ang) * 0.58 - Math.sin(ang) * lat;
            let my = by + Math.sin(ang) * 0.58 + Math.cos(ang) * lat;
            hitEnemy(e, spec.dmg * lvMul * (1 + facLv('turret') * 0.22)*(1-(e.shell||0)), '#ffd26a', ang, 0.28,m);
            b.recoil = 0.65;
            if (b.flip < 0) b.recoilL = 1.0; else b.recoilR = 1.0;
            let sideAng = ang + Math.PI * 0.55 * b.flip;
            if(here) fxList.push({ type: 'shell', x: bx + Math.cos(sideAng) * 0.22, y: by + Math.sin(sideAng) * 0.22, vx: Math.cos(sideAng) * (1.9 + Math.random() * 1.1), vy: Math.sin(sideAng) * 0.9 - 2.2 - Math.random() * 0.8, rot: Math.random() * 6, t: 0.42, max: 0.42 });
            if(here) fxList.push({ type: 'muzzle', x: mx, y: my, ang, col: '#ffe278', r: 0.46, t: 0.09, max: 0.09 });
            if(here) fxList.push({ type: 'bullet', x: mx, y: my, tx: e.x, ty: e.y, col: '#ffd95e', t: 0.09, max: 0.09 });
            if(here) sfx(145, 0.055, 0.032, 'sawtooth');
            if(here) sfx(320, 0.03, 0.018, 'square');
          }
          b.cd = spec.rof / (1 + (b.lv - 1) * 0.25);
        }
      }
    }
  }

}
function advanceHero() {
  if(!tickPilot())return;
  const h=G.hero,m=G.map;
  const skin=G.gear[4];
  if(skin && Math.hypot(h.x-HMID,h.y-HMID)<=5 && m.coreHp<m.coreMax) {
    h.repairClock=(h.repairClock||0)+DT;
    if(h.repairClock>=1-1e-8) {
      h.repairClock=0;
      m.coreHp=Math.min(m.coreMax,m.coreHp+5*[0,1,1.2,1.35,1.55,1.8,2.2][skin]);
    }
  }
  // Hero cooldowns & movement
  h.cd = Math.max(0, h.cd - DT); h.rpCd = Math.max(0, h.rpCd - DT);
  h.legCd = Math.max(0, h.legCd - DT); h.orbCd = Math.max(0, h.orbCd - DT);
  h.drCd = Math.max(0, h.drCd - DT); h.atkAnim = Math.max(0, (h.atkAnim || 0) - DT); h.mineAnim = Math.max(0, (h.mineAnim || 0) - DT);

  // Jump Pack arc
  if (h.jump) {
    h.moving=false;
    h.jump.t += DT;
    let p = Math.min(1, h.jump.t / h.jump.dur);
    h.x = h.jump.sx + (h.jump.tx - h.jump.sx) * p;
    h.y = h.jump.sy + (h.jump.ty - h.jump.sy) * p;
    if (p >= 1) {
      let dmg = 95 + G.evo * 22;
      for (let en of m.enemies) {
        let dd = dist(h, en);
        if (dd <= 2.9) {
          hitEnemy(en, dmg, '#ffaa44');
          let f = 1.8 / Math.max(0.2, dd);
          en.x = clamp(en.x + (en.x - h.x) * f, 1, N - 2); en.y = clamp(en.y + (en.y - h.y) * f, 1, N - 2);
        }
      }
      fxList.push({ type: 'ring', x: h.x, y: h.y, r: 2.9, col: '#ffaa44', t: 0.3, max: 0.3 });
      h.jump = null; updateFog();
    }
  } else {
    let spd = (4.2 + G.evo * 0.35 + [0, 0.9, 1.4, 1.9, 2.4, 2.9, 3.6, 2.2, 2.5, 2.8, 1.0, 1.7, 0.6][G.gear[3] || 0]) * (h.siege ? 0 : 1);
    let dx = (keysDown.has('KeyD') || keysDown.has('ArrowRight') ? 1 : 0) - (keysDown.has('KeyA') || keysDown.has('ArrowLeft') ? 1 : 0);
    let dy = (keysDown.has('KeyS') || keysDown.has('ArrowDown') ? 1 : 0) - (keysDown.has('KeyW') || keysDown.has('ArrowUp') ? 1 : 0);
    h.moving = false;
    if ((dx || dy) && spd > 0) {
      let l = Math.hypot(dx, dy);
      h.x = clamp(h.x + dx / l * spd * DT, 1, N - 2);
      h.y = clamp(h.y + dy / l * spd * DT, 1, N - 2);
      h.tx = null; h.ty = null; h.moving = true;
      if (dx) h.face = Math.sign(dx);
      updateFog();
    } else if (h.tx != null && spd > 0) {
      let d = Math.hypot(h.tx - h.x, h.ty - h.y);
      if (d <= Math.max(.18,spd*DT)) { h.x=h.tx;h.y=h.ty;h.tx=null;h.ty=null;updateFog(); }
      else {
        h.x = clamp(h.x + (h.tx - h.x) / d * spd * DT, 1, N - 2);
        h.y = clamp(h.y + (h.ty - h.y) / d * spd * DT, 1, N - 2);
        h.moving = true; if (Math.abs(h.tx - h.x) > 0.05) h.face = h.tx > h.x ? 1 : -1;
        updateFog();
      }
    }
  }

  // Rocket Punch projectile
  if (h.rp) {
    let rp = h.rp;
    if (rp.state === 'fly') {
      let d = Math.hypot(rp.tx - rp.x, rp.ty - rp.y);
      if (d <= 16*DT) {
        rp.x=rp.tx;rp.y=rp.ty;
        for (let en of m.enemies) if (Math.hypot(en.x - rp.x, en.y - rp.y) <= 2.2) {
          hitEnemy(en,rp.dmg,'#ffaa44');
          if(rp.auto) {
            let a=Math.atan2(en.y-rp.y,en.x-rp.x), f=en.boss?.3:1.2;
            en.x=clamp(en.x+Math.cos(a)*f,1,N-2);en.y=clamp(en.y+Math.sin(a)*f,1,N-2);
          }
        }
        fxList.push({ type: 'ring', x: rp.x, y: rp.y, r: 2.2, col: '#ffaa44', t: 0.25, max: 0.25 });
        rp.state = rp.auto ? 'return' : 'drop';
      } else {
        rp.x += (rp.tx - rp.x) / d * 16 * DT; rp.y += (rp.ty - rp.y) / d * 16 * DT;
      }
    } else if (rp.state === 'return') {
      const home=pilotMuzzle(h,h.atkAng);
      const d=Math.hypot(home.x-rp.x,home.y-rp.y);
      if(d<=17*DT)h.rp=null;
      else{rp.x+=(home.x-rp.x)/d*17*DT;rp.y+=(home.y-rp.y)/d*17*DT;}
    } else if (rp.state === 'drop' && Math.hypot(h.x - rp.x, h.y - rp.y) <= 1.2) {
      h.rp = null; toast('로켓 펀치 회수 완료!');
    }
  }

  // Escort Drones (gear[0] >= 2)
  if (G.gear[0] >= 2 && h.drCd <= 0 && m.enemies.length) {
    let e = closestEnemy(h, 7.5), cnt = G.gear[0] === 3 ? 2 : 1;
    if (e) {
      for (let k = 0; k < cnt; k++) {
        const {x:ox,y:oy}=dronePoint(h,k);
        hitEnemy(e, 18 + G.evo * 6, '#7ef6ff');
        fxList.push({ type: 'beam', x: ox, y: oy, tx: e.x, ty: e.y, col: '#7ef6ff', w: 2.2, t: 0.12, max: 0.12 });
      }
      h.drCd = G.gear[0] === 3 ? 0.45 : 0.65;
    }
  }

  // Alice Auto-Harvest nearby Wrecks & Attack Nests / Enemies
  for (let [wi, w] of Object.entries(m.wrecks)) {
    if(m.enemies.length && closestEnemy(h,3)) break;
    let wx = X(+wi), wy = Y(+wi);
    if (Math.hypot(wx - h.x, wy - h.y) <= 1.9 && h.cd <= 0) {
      w.hp--; h.cd = 0.38; h.mineAnim = 0.28; h.face = wx >= h.x ? 1 : -1;
      for (let sp = 0; sp < 4; sp++) fxList.push({ type: 'chip', x: wx, y: wy, vx: (Math.random() - 0.5) * 3.5, vy: -1.6 - Math.random() * 2.2, col: sp % 2 ? '#75f7ff' : '#ffd275', t: 0.35, max: 0.35 });
      if (w.hp <= 0) {
        delete m.wrecks[wi]; m.ground[+wi] = 'land';
        let dGain = 4 + m.id * 2, sGain = 25 + m.id * 10, pGain = 45 + m.id * 15;
        addRes('data', dGain); G.scrap += sGain; G.pt += pGain;
        toast(`💎 잔해 회수! 데이터 +${dGain} · 스크랩 +${sGain} · +${pGain} PT`);
        sfx(680, 0.16, 0.05, 'sine');
      }
    }
  }

  // Hero Combat
  let head = G.gear[0] || 0, arm = G.gear[1] || 0, eye = G.gear[5] || 0;
  let isKat = arm >= 6 && arm <= 10, isFist = arm === 11, melee = arm <= 2 || isKat || isFist;
  let range = (isKat ? 2.4 : isFist ? 2.0 : arm <= 2 ? 1.9 : 5.8) + ([0, 2.0, 2.5, 3.2][head] || 0) * (melee ? 0.45 : 1) + ([0, 0.5, 0.9, 1.4, 2.0][eye] || 0) * (melee ? 0.5 : 1) + (h.siege ? 3.5 : 0) + (G.gear[3]===10 && !h.moving && !melee ? 1.2 : 0);
  let target = closestEnemy(h, range);
  // Assisted movement
  if (G.gear[3]===8 && melee && h.legCd<=0 && !h.jump && !target) {
    const en=closestEnemy(h,range+2.6);
    if(en) {
      const a=Math.atan2(en.y-h.y,en.x-h.x), d=dist(h,en)-range*.65;
      h.x=clamp(h.x+Math.cos(a)*d,1,N-2); h.y=clamp(h.y+Math.sin(a)*d,1,N-2);
      h.legCd=3.2*cdMul(); target=en; updateFog();
    }
  }
  if ((G.gear[3] === 11 || G.gear[3]===6 && !melee) && h.legCd <= 0 && target && dist(h, target) < 2.8) {
    let ang = Math.atan2(h.y - target.y, h.x - target.x);
    h.x = clamp(h.x + Math.cos(ang) * 2.6, 1, N - 2); h.y = clamp(h.y + Math.sin(ang) * 2.6, 1, N - 2);
    h.legCd = 3.0 * cdMul(); updateFog(); target=closestEnemy(h,range);
  }
  if (target && h.cd <= 0) {
    let armB = isKat ? [14, 24, 36, 52, 74][arm - 6] : isFist ? 12 : [0, 6, 10, 14, 24, 38][arm] || 0;
    let dmg = (20 + G.evo * 10 + armB) * (h.siege && !melee ? 1.5 : 1);
    let crit = Math.min(0.75, ([0, 0.15, 0.25, 0.35, 0.50][eye] || 0) + ([0, 0.1, 0.15, 0.2][head] || 0));
    if (Math.random() < crit) dmg *= 1.75;
    let col = isKat ? ['#e0f0ff', '#78ecff', '#ff9447', '#6bf8ff', '#ff3b72'][arm - 6] : '#7ef6ff';
    hitEnemy(target, dmg, col, Math.atan2(target.y - h.y, target.x - h.x), isKat ? 0.32 : 0.22);
    if (isKat) for (let en of m.enemies) if (en !== target && dist(en, target) <= 1.8) hitEnemy(en, dmg * 0.7, col);
    let atkAng = Math.atan2(target.y - h.y, target.x - h.x);
    h.atkAnim = 0.22; h.atkAng = atkAng; h.face=target.x>=h.x?1:-1;
    if (melee) {
      fxList.push({ type: 'slash', x: h.x + Math.cos(atkAng) * 0.45, y: h.y + Math.sin(atkAng) * 0.45, ang: atkAng, r: isKat ? 1.55 : 1.05, col: isKat ? col : '#ffe6a3', t: 0.22, max: 0.22 });
    } else {
      const origin=pilotMuzzle(h,atkAng);
      fxList.push({ type: 'muzzle', ...origin, col: '#ffe078', t: 0.09, max: 0.09 });
      fxList.push({ type: 'bullet', ...origin, tx: target.x, ty: target.y, col: arm >= 4 ? '#9ef9ff' : '#ffd966', t: 0.14, max: 0.14 });
    }
    h.cd = (isKat ? 0.34 : 0.46) / ([1,1.05,1.12,1.15,1.25,1.30][G.gear[2]] * (G.gear[3] === 10 && !melee && !h.moving ? 1.35 : 1));
    h.face = target.x >= h.x ? 1 : -1;
  } else if (h.cd <= 0) {
    // Hand-mine ore vein under/near Alice (anti-softlock!)
    let hi = ix(Math.round(h.x), Math.round(h.y)), hg = hi >= 0 ? m.ground[hi] : '';
    if (['fe', 'cu', 'coal', 'quartz', 'uranium'].includes(hg)) {
      addRes(hg, 1); h.cd = 0.72; h.mineAnim = 0.34;
      for (let sp = 0; sp < 4; sp++) fxList.push({ type: 'chip', x: h.x + h.face * 0.35, y: h.y + 0.1, vx: (Math.random() - 0.5) * 3.2, vy: -1.8 - Math.random() * 1.8, col: hg === 'cu' ? '#ff9d52' : hg === 'coal' ? '#666b75' : '#cce4ff', t: 0.38, max: 0.38 });
      fxList.push({ type: 'pop', x: h.x, y: h.y - 0.5, txt: `+1 ${RES[hg].name}`, col: '#ffd97a', t: 0.65, max: 0.65 });
    }
    // Attack nearby Nest!
    for (let [ni, ns] of Object.entries(m.nests)) {
      let nx = X(+ni), ny = Y(+ni);
      if (Math.hypot(nx - h.x, ny - h.y) <= range + 0.8) {
        ns.hp -= (24 + G.evo * 10); h.cd = 0.42;
        let nang = Math.atan2(ny - h.y, nx - h.x); h.atkAnim = 0.22; h.atkAng = nang;
        if (melee) fxList.push({ type: 'slash', x: h.x + Math.cos(nang) * 0.5, y: h.y + Math.sin(nang) * 0.5, ang: nang, r: 1.25, col: '#ffaa70', t: 0.22, max: 0.22 });
        else fxList.push({ type: 'bullet', x: h.x, y: h.y - 0.1, tx: nx, ty: ny, col: '#ffd966', t: 0.15, max: 0.15 });
        if (ns.hp <= 0) {
          delete m.nests[ni]; m.ground[+ni] = 'land';
          G.scrap += 60; G.pt += 100; addRes('data', 6);
          toast('💥 적 둥지 파괴! 스크랩 +60 · +100 PT · 데이터 +6');
          sfx(180, 0.3, 0.06, 'sawtooth');
        }
        break;
      }
    }
  }

}
function marchEnemies(m,here) {
  const h=G.hero;
  const damage=(dmg,x,y)=>{
    if(!here) return dmg;
    const gap=Math.hypot(x-h.x,y-h.y);
    if(h.down<=0&&G.gear[4]===6&&gap<=3) return Math.ceil(dmg*.85);
    return dmg;
  };
  // Enemies march toward Core (attacking blocking buildings along the way)
  let spawnEnemyAtkFx = (en, tx, ty) => {
    if(!here) return;
    let ang = Math.atan2(ty - en.y, tx - en.x);
    en.atkAnim = 0.26; en.atkAng = ang; en.face = tx >= en.x ? 1 : -1;
    if (en.boss) {
      fxList.push({ type: 'claw', x: tx, y: ty, ang, r: 1.35, col: '#ff3b6b', t: 0.24, max: 0.24 });
      fxList.push({ type: 'ring', x: tx, y: ty, r: 1.5, col: '#ff5268', t: 0.28, max: 0.28 });
      for (let k = 0; k < 4; k++) fxList.push({ type: 'chip', x: tx, y: ty, vx: (Math.random() - 0.5) * 4.2, vy: -1.6 - Math.random() * 2.2, col: '#ff8ea3', t: 0.32, max: 0.32 });
    } else if (en.type === 2) {
      fxList.push({ type: 'ring', x: tx, y: ty, r: 0.95, col: '#ff9652', t: 0.24, max: 0.24 });
      for (let k = 0; k < 3; k++) fxList.push({ type: 'chip', x: tx, y: ty, vx: (Math.random() - 0.5) * 3.0, vy: -1.2 - Math.random() * 1.8, col: '#ffb87a', t: 0.28, max: 0.28 });
    } else {
      fxList.push({ type: 'claw', x: tx, y: ty, ang, r: en.type === 1 ? 0.8 : 0.65, col: en.type === 1 ? '#ff7b47' : '#ff5a68', t: 0.18, max: 0.18 });
    }
    fxList.push({ type: 'spark', x: tx, y: ty, col: en.boss ? '#ff3b6b' : '#ff7855', t: 0.15, max: 0.15 });
  };
  for (let en of m.enemies) {
    if (en.dead) continue;
    en.cd = Math.max(0, en.cd - DT);
    en.atkAnim = Math.max(0, (en.atkAnim || 0) - DT);
    en.hitFlash = Math.max(0, (en.hitFlash || 0) - DT);
    if (en.kbx || en.kby) { en.kbx *= Math.pow(0.002, DT); en.kby *= Math.pow(0.002, DT); if (Math.abs(en.kbx) < 0.004) en.kbx = 0; if (Math.abs(en.kby) < 0.004) en.kby = 0; }
    // Find closest building within 1.4 tiles or Core
    let hitBld = null, bd = 1.4;
    for (let b of Object.values(m.blds)) {
      let dd = Math.hypot(X(b.i) - en.x, Y(b.i) - en.y);
      if (dd < bd) { bd = dd; hitBld = b; }
    }
    let dc = Math.hypot(HMID - en.x, HMID - en.y);
    if(here&&h.down<=0&&dc>1.85&&!hitBld){
      let gap=dist(h,en);
      if(en.spitter&&gap<=5.6){
        en.moving=false;
        if(en.cd<=0)fireAcid(m,en,h);
        continue;
      }
      if(gap<=(en.boss?1.35:1.02)&&!h.jump){
        en.moving=false;
        if(en.cd<=0){
          en.cd=en.boss?1.1:.92;
          spawnEnemyAtkFx(en,h.x,h.y);
          takePilotHit(en.dmg,en.x,en.y);
        }
        continue;
      }
    }
    if (dc <= 1.85) {
      en.moving = false;
      if (en.cd <= 0) {
        m.coreHp = Math.max(0, m.coreHp - damage(en.dmg,HMID,HMID)); m.coreShake = 0.18;
        en.cd = en.boss ? 1.0 : en.type === 2 ? 1.05 : 0.82;
        spawnEnemyAtkFx(en, HMID, HMID);
        if (m.coreHp <= 0) {
          loseMap(m);
          return;
        }
      }
    } else if (hitBld) {
      en.moving = false;
      if (en.cd <= 0) {
        hitBld.hp -= damage(en.dmg,X(hitBld.i),Y(hitBld.i)); hitBld.hitAnim = 0.16; en.cd = en.boss ? 1.0 : en.type === 2 ? 1.05 : 0.82;
        spawnEnemyAtkFx(en, X(hitBld.i), Y(hitBld.i));
        if (hitBld.hp <= 0) { delete m.blds[hitBld.i]; if(here) updateFog(); if (here && selBld === hitBld.i) { selBld = -1; $('bldCard').hidden = true; } }
      }
    } else {
      en.moving = true;
      let vx = (HMID - en.x) / dc * en.spd * DT, vy = (HMID - en.y) / dc * en.spd * DT;
      en.x += vx; en.y += vy; en.face = vx >= 0 ? 1 : -1;
      let pSpd = en.boss ? 4.2 : en.type === 2 ? 5.2 : en.type === 1 ? 15 : 11;
      en.phase = (en.phase || 0) + DT * pSpd;
      if (here && en.type === 1 && Math.random() < 0.08 && fogVis[ix(Math.round(en.x), Math.round(en.y))] === 2) {
        fxList.push({ type: 'dust', x: en.x - (HMID - en.x) / dc * 0.2, y: en.y + 0.16, r: 0.16, t: 0.28, max: 0.28 });
      }
    }
  }
  m.enemies = m.enemies.filter(e => !e.dead);

}
function finishWave(m,here) {
  const st=STAGES[m.id];
  // Check wave completion
  if (m.waveActive && !m.enemies.length) {
    m.waveActive = false;
    if (m.surge && m.surge.waves > 0) {
      m.surge.waves--; m.surgeRollT=30;
      G.scrap += 45 + m.id * 20; G.pt += 120 + m.id * 45;
      toast(`🎉 적 공세 이상 격퇴! 스크랩 +${45 + m.id * 20} · +${120 + m.id * 45} PT`);
      if (m.surge.waves <= 0) m.surge = null;
      save();
    } else if (m.wave >= st.waves) {
      m.cleared = true; m.surgeRollT=30;
      G.unlocked=Math.max(G.unlocked,Math.min(STAGES.length-1,m.id+1));
      G.cleared[m.id] = 1;
      G.pt += 180 + m.id * 80; G.scrap += 80;
      sfx(523, 0.15, 0.05, 'sine'); sfx(659, 0.15, 0.05, 'sine', 0.14); sfx(784, 0.28, 0.06, 'sine', 0.28);
      toast(`🎉 ${st.name} 자동 방어 체계 안정화 완료! +${180 + m.id * 80} PT`);
      if(here) openModal('clear');
      save();
    } else {
      m.waveTimer = 26;
      G.pt += 40 + m.wave * 10;
      toast(`✓ ${st.name} ${m.wave}파 방어 성공! 보너스 +${40 + m.wave * 10} PT`);
      save();
    }
  }

}
function advanceFx() {
  G.map.coreShake=Math.max(0,(G.map.coreShake||0)-DT);
  // Update FX & Hovering Supply Trucks
  const h=G.hero;
  if(h.moving&&G.evo>0&&Math.random()<.2) fxList.push({type:'dust',x:h.x-h.face*.18,y:h.y+.32,r:.14,t:.26,max:.26});
  for (let f of fxList) { f.t -= DT; if (f.type === 'chip' || f.type === 'shell') { f.x += f.vx * DT; f.y += f.vy * DT; f.vy += 9.5 * DT; if (f.type === 'shell') f.rot += DT * 16; } else if (f.type === 'trail') { f.x += f.vx * DT; f.y += f.vy * DT; } }
  fxList = fxList.filter(f => f.t > 0);
  for (let tr of trucks) {
    tr.t += DT;
    let p = Math.min(1, tr.t / tr.dur);
    let boost = Math.pow(p, 2.15);
    let wx = tr.x + boost * 22, wy = tr.y - boost * 9.5 + (tr.lane || 0) * p;
    let alt = Math.min(1, p * 3.5) * 1.35 + 0.35;
    if (Math.random() < 0.75) {
      fxList.push({
        type: 'trail', x: wx - 0.55, y: wy - alt * 0.65 + 0.16,
        vx: -2.2 - Math.random() * 1.8, vy: 0.7 + (Math.random() - 0.5) * 0.8,
        col: p > 0.22 ? (Math.random() < 0.45 ? '#ffe078' : '#70f8ff') : '#cbd8e2',
        r: p > 0.22 ? 0.19 : 0.22, t: 0.30, max: 0.30
      });
    }
  }
  trucks = trucks.filter(tr => tr.t < tr.dur);
}

// ==========================================================
// Rendering
function drawGlow(c, x, y, r, col) {
  let g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}

// Pose coordinates originate at the neck. Shoulder names are anatomical.
// Facing changes which elbow is in front. The launcher is always on the right.
const headTop=[0,-133,-125,-128,-127,-141];
const rawHeadTop=[0,-148,-139,-143,-142,-158];
const crownX=[0,-3,-8,-14,-8,4];
const pilotSize=stage=>1.31+stage*.055;
const muzzleProfiles={
  // width, trigger wrist (x,y), support palm (x,y), muzzle center, height/width
  3:[250,.194,.743,.659,.69,.461,195/403],
  4:[259,.170,.742,.648,.69,.425,190/405],
  5:[265,.169,.757,.644,.69,.451,188/417]
};
function item(c,id,x,y,w,fx=.5,fy=.5,rot=0){
  const m=ART[id];if(!m?.width)return;
  const h=w*m.height/m.width;
  c.save();c.translate(x,y);if(rot)c.rotate(rot);
  c.drawImage(m,-fx*w,-fy*h,w,h);c.restore();
}
function panel(c,id,x,y,w,h){
  const m=ART[id];if(m?.width)c.drawImage(m,x-w/2,y,w,h);
}
function offset(origin,dx,dy,rot){
  return {x:origin.x+dx*Math.cos(rot)-dy*Math.sin(rot),y:origin.y+dx*Math.sin(rot)+dy*Math.cos(rot)};
}
// Far-side views have different wrist sockets and a visible supporting palm.
const reverseGuns={
  3:[250,.184,.878,.579,.906,.445,207/438],
  4:[250,.161,.874,.549,.910,.438,201/438],
  5:[256,.174,.880,.543,.915,.462,196/438]
};
function reachArm(j,wrist,mode,pole=1,upper=60,fore=62){
  const dx=wrist.x-j.x,dy=wrist.y-j.y,d=Math.max(.001,Math.hypot(dx,dy));
  // Two-link elbow. Fold toward the selected pole, preserving both contact points.
  const along=clamp((d*d+upper*upper-fore*fore)/(2*d),0,d);
  const bend=Math.sqrt(Math.max(0,upper*upper-along*along))*pole;
  j.elbow={x:j.x+(dx*along-dy*bend)/d,y:j.y+(dy*along+dx*bend)/d};
  j.mode=mode;j.wrist=wrist;
}
function getPose(stage,gear,mv={}){
  const arm=gear[1],attack=clamp(mv.attack||0,0,1),face=mv.face<0?-1:1;
  const dir=mv.ang||0,phase=mv.phase||0,moving=!!mv.moving,walk=moving?Math.sin(phase):0;
  const swing=Math.sin(Math.PI*Math.pow(attack,1.36)),sole=stage<=2?364:388,height=sole-headTop[stage];
  const aim=Math.atan2(Math.sin(dir),Math.abs(Math.cos(dir))),rightNear=face===1;
  const gun=(rightNear?muzzleProfiles:reverseGuns)[arm];
  const stride=moving&&gear[3]!==10,step=stride?walk:0;
  const shift=step*2.5;
  const bob=stride?1.7*Math.cos(2*phase):0;
  const lean=(gun?0:swing*.072)+step*.026+(mv.mine||0);
  const near={x:-35,y:33,side:-1},far={x:37,y:31,side:1};
  const right=rightNear?near:far,left=rightNear?far:near;
  right.hand='R';left.hand='L';
  for(const j of [near,far]){
    const s=j.side,pump=-step*s;
    j.elbow={x:s*50-3+pump*7,y:95-2*Math.abs(pump)};
    j.wrist={x:s*56+pump*15,y:158-8*Math.abs(pump)};
    j.mode='rest';
  }
  let tilt=0,tip={x:0,y:96},anchor,span=0;
  if(gun){
    const [w,tx,ty,px,py,my,ar]=gun;
    tilt=attack?clamp(aim,-.52,.46)-.05*swing:-.063+step*.016;
    anchor={x:(rightNear?2-attack*6:-21+attack*15)+Math.abs(tilt)*5,y:(rightNear?92:103)+step*2-tilt*39};
    const rest=offset(anchor,(px-tx)*w,(py-ty)*w*ar+(rightNear?6:0),tilt);
    reachArm(right,anchor,'trigger',rightNear?1:-1,61,64);
    reachArm(left,rest,'support',1,62,65);
    if(!rightNear)left.elbow={x:2+20*attack,y:106+12*tilt+step*2};
    tip=offset(anchor,(.992-tx)*w,(my-ty)*w*ar,tilt);
  }else if(isBlade(arm)){
    // Anatomical right regardless of facing. Shoulder remains pinned to the socket
    // so long-sleeve jackets and cardigans never detach or expose armholes.
    tilt=(rightNear?-.76:-.88)+.035*step+1.02*swing-.08*attack;
    const wrist={x:(rightNear?43:108)+(rightNear?15:18)*swing+step*2.5,
      y:(rightNear?66:63)+21*swing-4*attack+step*2.5};
    reachArm(right,wrist,'katana',1,60,62);
    anchor=offset(wrist,19.5,-5,tilt+Math.PI/2);
    left.wrist.x=left.side*(58+6*swing)+step*7;
    left.wrist.y=152-15*swing;
    tip=offset(anchor,(arm===10?179:168)+33,0,tilt);
  }else if(arm===1||arm===2||arm===11){
    span=arm===11?92:arm===2?118:114;
    const extend=mv.rocket?1:swing;
    tilt=attack||mv.rocket?clamp(aim,-.47,.55):-.195+step*.036;
    const origin={x:(rightNear?-18:96)+(rightNear?70:39)*extend,
      y:(rightNear?90:75)-(rightNear?34:24)*extend+step*3};
    if(rightNear){
      // In guard the massive glove rests on a folded elbow, not the waist.
      right.mode='launcher';right.wrist=origin;
      right.elbow={x:-60+62*extend,y:84-15*extend};
    }else reachArm(right,origin,'launcher',1,56,60);
    anchor=right.wrist;
    left.elbow={x:left.side*55,y:88};left.wrist={x:left.side*70,y:136-22*swing};
    tip=offset(origin,span*.29,0,tilt);
  }else if(attack){
    reachArm(right,{x:(rightNear?-32:76)+(rightNear?86:64)*swing,y:108-49*swing},'jab',1,60,62);
  }
  // World/projectile effects use the very same pivot as the avatar renderer.
  const worldTip=offset({x:shift,y:PELVIS+bob},tip.x,tip.y-PELVIS,lean);
  return {sole,height,tilt,arm,gun,span,attack,walk,swing,anchor,tip:worldTip,near,far,left,right,
    moving,phase,face,shift,bob,lean};
}

function pilotMuzzle(h,ang){
  if(!G.evo)return {x:h.x,y:h.y};
  const pose=getPose(G.evo,G.gear,{ang,face:h.face,attack:1,rocket:G.gear[1]<=2});
  const scale=pilotSize(G.evo)/pose.height;
  return {x:h.x+h.face*pose.tip.x*scale,y:h.y+.35+(pose.tip.y-pose.sole)*scale};
}


function drawHelmetDetail(c,stage,id,t){
  const cx=crownX[stage],top=rawHeadTop[stage]+(stage>=5?23:0);
  if(id==='h_cat')item(c,id,cx-5,top-46,stage===1?212:198,.5,0,-.016);
  if(id==='h_halo')item(c,id,cx-9,rawHeadTop[stage]-34+5*Math.sin(t*2.8),145,.5,.61,-.03);
  if(id==='h_valk')item(c,id,cx+16,top+39,stage===1?228:198,.5,.68,.014);
  if(id==='h_ribbon')item(c,id,cx-62,top+22,88,.5,.49,-.26);
}
function drawBack(c,cos,t,walk){
  let id=cos.aura;
  if(id&&id!=='a_none'){
    const m=ART[id];if(!m?.width)return;
    const w=id==='a_spark'?476:id==='a_wings'?474:448, h=w*m.height/m.width*.71;
    c.save();c.translate(-24,69+Math.sin(t*2)*3);
    for(let side of [-1,1]){
      c.save();c.rotate(side*(-.06+.055*Math.sin(t*2.85)+walk*.035));
      c.drawImage(m,side<0?0:m.width/2,0,m.width/2,m.height,side<0?-w/2:0,-h*(id==='a_petal'?.47:.36),w/2,h);
      c.restore();
    }
    c.restore();
  }
}
function drawCloth(c,id,t,walk){
  c.save();c.translate(-39,15);c.rotate(.16+.055*Math.sin(t*3)+.07*walk);
  c.scale(1,.76);item(c,id||'s_none',0,0,id==='s_none'?162:186,.95,.1);c.restore();
}
// Palette operations are cached at sprite resolution. The visor is never
// painted over the eyelids. Only the two lens/iris masks change on upgrade.
const eyesXY=[null,[216,138,262,139],[211,134,255,136],[204,133,239,135],[204,130,243,133],[207,133,244,135]];
const HEAD_EYES={wh_b4:[221.5,186.1,260.2,185.9],wh_h4:[214.6,189.9,249.1,192],wh_p4:[214.2,188.2,248.1,190.8]};
const lensRGB=[[24,225,251],[34,245,245],[140,251,55],[255,170,23],[189,92,255]];
const WORN_HATS={cap1:'wh_cap1',cap2:'wh_cap2',cap3:'wh_cap3',h_cat:'wh_cat',h_valk:'wh_valk',h_ribbon:'wh_ribbon'};
function wornHeadId(stage,sh,hatId){
  if(sh){
    if(stage<3)return sh===1?'face1':'wh_b'+sh;
    if(stage===5&&sh===4)return 'wh_p4';
    return 'wh_h'+sh;
  }
  if(stage>=3&&WORN_HATS[hatId])return WORN_HATS[hatId];
  if(stage===1&&hatId?.startsWith('cap'))return 'face2';
  return 'face'+stage;
}
const faces13=new Map();
function faceSurface(stage,eye,skin,headId='face'+stage){
  const base=ART[headId]||ART['face'+stage];if(!base)return;
  const key=[headId,stage,eye,skin].join('-');
  if(faces13.has(key))return faces13.get(key);
  const isWorn=headId.startsWith('wh_'),ox=isWorn?8:0,oy=isWorn?51:0;
  const refStage=isWorn?(stage<3?2:4):(headId==='face1'?1:headId==='face2'?2:stage);
  const rawEyes=eyesXY[refStage],eyes=HEAD_EYES[headId]||[rawEyes[0]+ox,rawEyes[1]+oy,rawEyes[2]+ox,rawEyes[3]+oy];
  const out=document.createElement('canvas');out.width=base.width;out.height=base.height;
  const c=out.getContext('2d');c.drawImage(base,0,0);
  const box=c.getImageData(0,0,out.width,out.height),p=box.data,bot=stage<3;
  const col=lensRGB[eye]||lensRGB[0];
  const rx0=bot?(isWorn?16:15):(isWorn?11:8.8),rx1=bot?(isWorn?13:11):(isWorn?9.5:7),ry=bot?17:(isWorn?11.5:9.4);
  for(let y=Math.max(0,99+oy);y<Math.min(out.height,181+oy);y++)for(let x=Math.max(0,159+ox);x<Math.min(out.width,296+ox);x++){
    const o=4*(y*out.width+x),r=p[o],g=p[o+1],b=p[o+2];
    if(!p[o+3])continue;
    const l=(r*.25+g*.55+b*.20);
    const range=(j)=>((x-eyes[j])/(j?rx1:rx0))**2+((y-eyes[j+1])/ry)**2;
    const d0=range(0),d1=range(2);
    const tint=bot?(g>r+5&&b>r||l>166):(g>r+4&&b>r-12);
    if((d0<=1||d1<=1)&&tint){
      if(d1<1&&eye===0){
        if(bot){p[o]=19+(143+oy-y)*.17;p[o+1]=23+(143+oy-y)*.18;p[o+2]=27+(143+oy-y)*.19;}
        else {p[o]=l*.38;p[o+1]=l*.45;p[o+2]=l*.51;}
      } else for(let i=0;i<3;i++){
        const brightness=bot?Math.min(1,l/183):Math.min(1,l/125);
        const white=bot?clamp((l-173)/100,0,.75):clamp((l-142)/115,0,.81);
        p[o+i]=col[i]*brightness*(1-white)+255*white;
      }
    }else if(!bot&&skin&&r>g+7&&g>b+5&&r>140&&x>=177+ox&&x<=263+ox){
      const tones=[[1,1,1],[.95,.97,1],[.96,.98,1.01],[.98,1,1.02],[1,.995,.99],[1,1,1],[1,1,1]][skin];
      for(let i=0;i<3;i++)p[o+i]*=tones[i];
    }
  }
  c.putImageData(box,0,0);faces13.set(key,out);
  if(faces13.size>64)faces13.delete(faces13.keys().next().value);
  return out;
}
function drawBallisticScope(c,ex,ey){
  // Sleek holographic targeting monocle positioned directly in front of the primary eye.
  c.save();
  c.translate(ex+3,ey+1);
  // Temple micro-mount arm
  c.strokeStyle='#151822';c.lineWidth=4.2;c.lineCap='round';
  c.beginPath();c.moveTo(-25,-4);c.lineTo(-12,-2);c.stroke();
  c.strokeStyle='#8ea4ba';c.lineWidth=2;
  c.beginPath();c.moveTo(-24,-4);c.lineTo(-12,-2);c.stroke();
  // Holographic projection lens
  drawGlow(c,1,0,18,'rgba(64,242,255,0.28)');
  c.rotate(.06);
  c.fillStyle='rgba(36,232,255,0.22)';
  c.strokeStyle='#72f8ff';c.lineWidth=1.9;
  c.beginPath();c.ellipse(1,0,13.5,11.5,0,0,Math.PI*2);c.fill();c.stroke();
  // Inner HUD reticle ring & cardinal ticks
  c.strokeStyle='rgba(195,253,255,0.86)';c.lineWidth=1.15;
  c.beginPath();c.arc(1,0,6.8,-.75,1.25);c.stroke();
  c.beginPath();c.arc(1,0,6.8,2.35,3.85);c.stroke();
  for(const [ax,ay,bx,by] of [[-13,0,-8.5,0],[10.5,0,15,0],[1,-12,1,-8],[1,8,1,12]]){
    c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.stroke();
  }
  c.fillStyle='#d8ffff';c.beginPath();c.arc(1,0,1.4,0,Math.PI*2);c.fill();
  c.restore();
}
function drawVisor(c,stage,gear,cos,t){
  const sh=cos.hideHelmet?0:gear[9],id=cos.hideHat?'h_none':cos.head;
  const eye=gear[5]||0,headId=wornHeadId(stage,sh,id),isWorn=headId.startsWith('wh_');
  const im=faceSurface(stage,eye,gear[4]||0,headId);
  const refStage=isWorn?(stage<3?2:4):(headId==='face1'?1:headId==='face2'?2:stage);
  const [xa,ya,xb,yb]=eyesXY[refStage],top=Math.min(ya,yb)-171;
  const he=HEAD_EYES[headId];
  if(stage===5&&isWorn&&headId!=='wh_p4'&&ART.wh_pony?.width){
    c.drawImage(ART.wh_pony,-216,-222);
  }
  if(im){
    c.drawImage(im,isWorn?-216:-208,isWorn?-222:-171);
  }
  const color=lensRGB[eye];
  if(stage<=2){
    const pts=he?(eye?[[he[0]-216,he[1]-222],[he[2]-216,he[3]-222]]:[[he[0]-216,he[1]-222]]):(eye?[[xa-208,ya-171],[xb-208,yb-171]]:[[xa-208,ya-171]]);
    for(const [gx,gy] of pts)drawGlow(c,gx,gy,20,'rgba('+color.join(',')+',.46)');
  }
  if(!sh&&!isWorn){
    if(id==='cap1')panel(c,id,crownX[2]-4,top-118,182,108);
    else if(id==='cap2')panel(c,id,crownX[2]+8,top-126,254,124);
    else if(id==='cap3')panel(c,id,crownX[2]+12,top-118,206,102);
    else drawHelmetDetail(c,stage,id,t);
  }
  // Option 1: Tier-1 ballistic scope projects an optical HUD monocle over the primary eye;
  // higher-tier fire-control modules operate internally and deploy escort drones externally.
  if(gear[0]===1){
    drawBallisticScope(c,he?he[0]-216:xa-208,he?he[1]-222:ya-171);
  }
}
function joint(c,x,y,r,col='#8b97ac'){
  const g=c.createRadialGradient(x-r*.32,y-r*.4,r*.08,x,y,r);
  g.addColorStop(0,'#fff9dc');g.addColorStop(.24,col);g.addColorStop(.73,'#44404a');g.addColorStop(1,'#17141e');
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=g;c.fill();c.strokeStyle='#130f19';c.lineWidth=3.3;c.stroke();
}
// Anchor the two painted socket centers, not the image corners. Only the
// distance between joints is foreshortened, the limb gauge is independent.
function joinPiece(c,im,a,b,width,u0,v0,u1,v1,mirror=false,cropTop=0){
  if(!im?.width)return;
  const d=Math.hypot(b.x-a.x,b.y-a.y),w=mirror?-width:width,dx=(u1-u0)*w;
  const h=Math.sqrt(Math.max(1,d*d-dx*dx))/(v1-v0);
  c.save();c.translate(a.x,a.y);
  c.rotate(Math.atan2(b.y-a.y,b.x-a.x)-Math.atan2((v1-v0)*h,dx));
  if(mirror)c.scale(-1,1);
  if(cropTop>0)c.drawImage(im,0,im.height*cropTop,im.width,im.height*(1-cropTop),-u0*width,(cropTop-v0)*h,width,h*(1-cropTop));
  else c.drawImage(im,-u0*width,-v0*h,width,h);
  c.restore();
}
const frameColors=['#9d9393','#cb8e5a','#efaf43','#76cfe0','#e2f8ff','#ee735e','#ac89ff'];
const LONG_DRESS=new Set(['d1','d2','d3','d7']);
function sleeveMount(c,j,g,stage,layer){
  const {skin,shell,dress}=layer,near=j.side<0,frame=g[7],e=j.elbow;
  if(dress&&LONG_DRESS.has(dress)){
    const n=+dress.slice(1);
    joinPiece(c,ART['du'+n],j,e,near?37:34,.50,.23,.50,.87,!near);
    return;
  }
  const arm=shell?[0,1,2,3,2][shell]:frame?[0,3,1,2,4,3,5][frame]:stage;
  const w=frame===5?39:frame===3?33:36,puffCrop=dress?.48:0;
  if(skin&&!shell){
    if(skin>=5)joinPiece(c,ART['bicep'+skin],j,e,near?39:36,.55,.20,.40,.90,!near,puffCrop);
    else joinPiece(c,ART['bicep'+skin],j,e,near?29:26,.56,.24,.317,.895,!near,puffCrop);
  }else{
    const part=finishPart('upper'+arm,shell);
    joinPiece(c,part,j,e,shell?(near?42:38):w,.55,.247,.28,.88,!near,puffCrop);
  }
}
function lowerArm(c,j,g,stage,layer){
  const e=j.elbow,b=j.wrist,frame=g[7],{shell,skin,dress}=layer,near=j.side<0;
  const arm=shell?[0,1,2,3,2][shell]:frame?[0,3,1,2,4,3,5][frame]:stage;
  const direction=Math.atan2(b.y-e.y,b.x-e.x)-Math.PI/2;
  const longSleeve=dress&&LONG_DRESS.has(dress);
  if(!longSleeve){
    if(shell){
      joinPiece(c,finishPart('fore'+arm,shell),e,b,near?27:25,.49,.15,.51,.91,!near);
    }else if(skin>=5){
      joinPiece(c,ART['sleeve'+skin],e,b,near?32:29,.42,.12,.64,.91,!near);
    }else if(skin){
      joinPiece(c,ART['sleeve'+skin],e,b,near?21.5:19.5,.5,.086,.51,.928,!near);
    }else{
      joinPiece(c,ART.linkFore,e,b,frame===5?21:17.5,.44,.128,.537,.94,!near);
      joint(c,e.x,e.y,6.2,frameColors[frame]);
    }
  }
  if(j.mode==='rest'){
    // Near fingers show the back, far fingers show their pads. The two
    // opposing thumbs point toward the front, also when the view is flipped.
    c.save();c.translate(b.x,b.y);
    const size=near?1:.94;
    c.scale(size,size);
    if(!shell&&skin>=5){
      c.rotate(direction*.65+(near?.14:.10));
      const m=ART[(near?'glove':'lining')+skin];
      if(m)c.drawImage(m,-11.2,-3.5,27,34);
    }else if(!shell&&skin){
      c.rotate(direction*.65-(near?.32:.265));
      const m=ART[(near?'glove':'lining')+skin];
      if(m)c.drawImage(m,near?-17:-15,-4,26,35);
    }else{
      c.rotate(direction*.67+(near?-.10:-.19));
      const m=finishPart(near?'outHand':'inHand',shell);
      if(m)c.drawImage(m,-12.5,-6,27,39);
    }
    c.restore();
  }else if(j.mode==='jab'){
    item(c,'fist'+stage,b.x,b.y,36,.34,.48,-.11);
  }
  if(longSleeve){
    const n=+dress.slice(1);
    joinPiece(c,ART['df'+n],e,b,near?29:27,.50,.15,.50,.94,!near);
  }else if(dress){
    // Short puff sleeves rotate with the upper arm and wrap cleanly over the emerging bicep.
    const n=+dress.slice(1);
    const cuff={x:j.x+(e.x-j.x)*.74,y:j.y+(e.y-j.y)*.74};
    joinPiece(c,ART['du'+n],j,cuff,near?41:38,.50,.24,.50,.92,!near);
  }
}

// A common pelvis datum connects every upper/lower combination, including
// concealed armor, without switching the player's actual equipped drive.
const PELVIS=116;
function bodyLayers(gear,cos={}){
  const shell=cos.hideArmor?0:(gear[8]||0);
  const skin=gear[4]||0,drive=gear[3]||0;
  const dress=!shell&&!cos.hideDress&&cos.dress&&cos.dress!=='d_none'?cos.dress:'';
  const legs=shell?'lower'+shell:skin?'sheath'+skin:'drive'+drive;
  return {shell,skin,drive,dress,legs};
}
const driveWidths=[98,100,103,99,99,96,98,102,107,100,101,105,102];
const shellTrim=[[0,0,0],[255,177,42],[106,238,240],[241,75,59],[178,129,251]];
const surfaceCache=new Map();
// Dedicated torso and lower-armor suit sets keep their authored palette intact;
// shared arm and hand pieces are refinished to match the active armor suit.
function finishPart(id,shell){
  const src=ART[id];
  if(!shell||!src?.width||id.startsWith('shell')||id.startsWith('lower'))return src;
  const key=id+'-'+shell;
  if(surfaceCache.has(key))return surfaceCache.get(key);
  const img=document.createElement('canvas');img.width=src.width;img.height=src.height;
  const c=img.getContext('2d');c.drawImage(src,0,0);
  const pixels=c.getImageData(0,0,img.width,img.height),a=pixels.data;
  const large=[[0,0,0],[235,155,34],[225,222,211],[213,57,58],[156,178,224]][shell];
  const stripe=shellTrim[shell];
  for(let i=0;i<a.length;i+=4){
    if(a[i+3]<10)continue;
    const r=a[i],g=a[i+1],b=a[i+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b),sat=hi-lo;
    if(hi<50)continue;
    const t=clamp((sat-18)/38,0,1)*clamp((hi-44)/48,0,1);
    if(!t)continue;
    const glow=(g>r+27&&b>r+24||b>r+30&&r>g+15)&&hi>139;
    const pigment=glow?stripe:large;
    const white=clamp((lo-54)/160,0,.88),strength=hi/Math.max(...pigment);
    for(let j=0;j<3;j++){
      const tone=pigment[j]*strength*(1-white)+hi*white;
      a[i+j]=a[i+j]*(1-t)+tone*t;
    }
  }
  c.putImageData(pixels,0,0);surfaceCache.set(key,img);
  if(surfaceCache.size>28)surfaceCache.delete(surfaceCache.keys().next().value);
  return img;
}
function legSpec(stage,layer){
  const {shell,skin,drive:n,legs:id}=layer,rig=stage<3?1:.96;
  const track=!shell&&!skin&&n===10;
  if(shell){
    const w=134*rig;
    return {id,w,x:-1-w*.50,y:PELVIS-16,
      hip:.23,knee:.53,ankle:.84,split:.50,track:false,kind:3};
  }
  if(skin){
    const w=116*rig;
    return {id,w,x:-w*.50,y:PELVIS-18,hip:.24,knee:.52,ankle:.86,split:.505,track:false,kind:1};
  }
  const bRig=stage<3?1:.97,w=driveWidths[n]*bRig;
  return {id,w,x:3-w*(n?.524:.5),y:PELVIS-(n?19:24),hip:n?.177:.208,knee:.523,
    ankle:n?.868:.846,split:.51,track,kind:0};
}
// Pose the legs in three pieces around hip, knee and ankle. Both feet have a
// world-space stance and a lift phase. Overlap at the pivots hides cut edges.
// The upper cap remains locked to the belt regardless of walk or breathing.
function lowerRig(c,stage,p,layer){
  const cfg=legSpec(stage,layer);
  const {w,x,y,hip,knee,ankle,split,track,kind,id}=cfg;
  const m=finishPart(id,layer.shell);if(!m?.width)return;
  const h=p.sole-y+2,sw=m.width,sh=m.height;
  const {shift,bob,phase,moving}=p,step=moving&&!track;
  if(!step){
    c.drawImage(m,x+shift,y+bob,w,h-bob);return;
  }
  // Match motion to the projected camera. The heel stays planted while the
  // knee swings past. A slight turn in the air clears the leading toe.
  for(const side of [1,-1]){
    const back=side>0;
    const seam=kind===3?.49:kind===2?[0,.467,.488,.482,.478,.507,.487,.484,.475,.479,.474,.46,.479][layer.drive]:.49;
    const stride=side*Math.sin(phase),lift=Math.max(0,side*Math.cos(phase));
    const travel=stride*(kind===3?18:20);
    const hx=x+w*(kind===3?(back?.63:.37):kind===0?(back?.685:.332):back?.64:.36);
    const kx=x+w*(kind===3?(back?.65:.33):kind===0?(back?.794:.266):back?.67:.31);
    const ax=x+w*(kind===3?(back?.67:.28):kind===0?(back?.716:.125):back?.68:.24);
    const hy=y+h*hip,ky=y+h*knee,ay=y+h*ankle;
    const base={x:hx+shift,y:hy+bob};
    const foot={x:ax+travel,y:ay-lift*15};
    const joint={x:kx+travel*.52+lift*11+shift*.5,y:ky+bob*.5-lift*8};
    function segment(s0,s1,t0,t1,from,to,divide){
      const l=back?divide:0,r=back?1:divide;
      const natural=Math.atan2(s1.y-s0.y,s1.x-s0.x);
      const actual=Math.atan2(t1.y-t0.y,t1.x-t0.x);
      const turn=actual-natural;
      const ratio=Math.hypot(t1.x-t0.x,t1.y-t0.y)/Math.hypot(s1.x-s0.x,s1.y-s0.y);
      c.save();c.translate(t0.x,t0.y);c.rotate(turn);c.rotate(natural);c.scale(ratio,1);
      c.rotate(-natural);c.translate(-s0.x,-s0.y);
      c.drawImage(m,sw*l,sh*from,sw*(r-l),sh*(to-from),x+w*l,y+h*from,w*(r-l),h*(to-from));
      c.restore();
    }
    const a={x:ax,y:ay},k={x:kx,y:ky},u={x:hx,y:hy};
    const roll=lift*(.055-.13*stride);
    segment(a,{x:ax+1,y:ay},foot,{x:foot.x+Math.cos(roll),y:foot.y+Math.sin(roll)},ankle-.042,1,kind===3?.48:.48);
    segment(k,a,joint,foot,knee-.045,ankle+.015,seam);
    segment(u,k,base,joint,hip-.012,knee+.035,split);
    if([8,9,11].includes(layer.drive)&&lift>.48)
      drawGlow(c,foot.x-4,foot.y+12,lift*13,'#58ecff88');
  }
  const cap=hip+(kind?.078:.048);
  c.drawImage(m,0,0,sw,sh*cap,x+shift,y+bob,w,h*cap);
}


// Inboard cylinders. Coordinates are relative to the 106 x 130 skin panel.
// The lower ram has the moving sleeve near the belt, the load absorber higher up.
const ramMounts={
  2:{width:76,dx:2,y:82,travel:21,reach:3.0,radius:5.2,rails:[2.6,15.5],toe:.024},
  5:{width:76,dx:3,y:73,travel:25,reach:4.2,radius:6.2,rails:[0.5,15.5],toe:.11}
};
const skinFits=new Map();
function fittedSurface(frame,skin){
  const src=ART['dermis'+skin],m=ramMounts[frame];
  if(!m||!src?.width)return src;
  const key=frame*10+skin;
  if(skinFits.has(key))return skinFits.get(key);
  // Reproject only the rows around the sleeves. Unchanged shoulders, neck,
  // sternum and belt keep their sockets. This cache has at most 12 entries.
  const body=document.createElement('canvas'),w=body.width=src.width,h=body.height=src.height;
  const ctx=body.getContext('2d');
  ctx.drawImage(src,0,0);
  const image=ctx.getImageData(0,0,w,h),rgba=image.data,orig=rgba.slice();
  const softness=[0,.76,.83,1,.96,1.08,1.02][skin];
  const bell=d=>Math.exp(-d*d);
  for(let y=0;y<h;y++){
    const v=(y+.5)*130/h,along=(v-m.y)/m.travel;
    if(Math.abs(along)>=1)continue;
    const force=(.5+.5*Math.cos(along*Math.PI))*softness;
    const center=w*.50,expand=m.reach*force*w/106;
    for(let x=1;x<w-1;x++){
      const i=(y*w+x)*4,dx=x-center;
      const sx=x-Math.sign(dx)*expand*clamp(Math.abs(dx)/(w*.23),0,1);
      const k=4*(w*y+Math.floor(sx)),f=sx-Math.floor(sx);
      if(!orig[k+3]&&!orig[k+7]){rgba[i+3]=0;continue;}
      const u=(x+.5)*106/w-53;
      let contrast=0;
      for(let r=0;r<2;r++){
        const axis=m.rails[r]+(1-2*r)*m.toe*(v-m.y);
        const d=(u-axis)/m.radius;
        if(Math.abs(d)<2.1)contrast+=.17*bell((d+.32)*1.72)-.19*bell((d-.72)*1.95);
      }
      // Shade the same material as the skin, keeping metal completely enclosed.
      const lighting=1+force*contrast;
      for(let j=0;j<3;j++)rgba[i+j]=(orig[k+j]*(1-f)+orig[k+j+4]*f)*lighting;
      rgba[i+3]=orig[k+3]*(1-f)+orig[k+7]*f;
    }
  }
  ctx.putImageData(image,0,0);skinFits.set(key,body);
  return body;
}

function drawNeckColumn(c,stage,skin,shell,dress,rig){
  c.save();
  if(stage<3){
    // Sleek articulated mechanical neck cylinder for MK.01/02 robot frames
    const g=c.createLinearGradient(-13*rig,0,11*rig,0);
    g.addColorStop(0,'#242b37');g.addColorStop(.45,'#5d6b80');g.addColorStop(1,'#1b2029');
    c.fillStyle=g;c.strokeStyle='#14161f';c.lineWidth=2.3;
    c.beginPath();
    c.moveTo(-12*rig,-8);c.lineTo(-15*rig,22);c.lineTo(13*rig,22);c.lineTo(10*rig,-8);c.closePath();
    c.fill();c.stroke();
    c.strokeStyle='rgba(17,20,28,0.65)';c.lineWidth=1.4;
    for(const ny of [2,8]){c.beginPath();c.moveTo(-12.5*rig,ny);c.lineTo(10.5*rig,ny);c.stroke();}
  }else if(dress||skin>=5&&!shell){
    // Lifelike warm human neck & collarbone seated naturally inside open shirt/dress collars
    const g=c.createLinearGradient(0,-4,0,24);
    g.addColorStop(0,'#c6876b');g.addColorStop(.38,'#ebbaa0');g.addColorStop(1,'#f5cbb3');
    c.fillStyle=g;c.strokeStyle='#1b1622';c.lineWidth=2.3;
    c.beginPath();
    c.moveTo(-12.5*rig,-8);
    c.quadraticCurveTo(-11.5*rig,6,-23*rig,26);
    c.lineTo(21*rig,26);
    c.quadraticCurveTo(9.5*rig,8,9*rig,-8);
    c.closePath();
    c.fill();c.stroke();
    c.strokeStyle='rgba(173,108,82,0.42)';c.lineWidth=1.3;
    c.beginPath();c.moveTo(-3*rig,6);c.quadraticCurveTo(1*rig,15,6*rig,19);c.stroke();
  }else{
    // Humanoid head over tactical suit/frame: warm upper throat seated into a dark tech neck-gasket
    const gSeal=c.createLinearGradient(-14*rig,0,12*rig,0);
    gSeal.addColorStop(0,'#232936');gSeal.addColorStop(.48,'#4a556a');gSeal.addColorStop(1,'#181c26');
    c.fillStyle=gSeal;c.strokeStyle='#14161e';c.lineWidth=2.2;
    c.beginPath();
    c.moveTo(-12.5*rig,2);c.lineTo(-16*rig,20);c.lineTo(14*rig,20);c.lineTo(10*rig,2);c.closePath();
    c.fill();c.stroke();
    const gSkin=c.createLinearGradient(0,-6,0,7);
    gSkin.addColorStop(0,'#c4866a');gSkin.addColorStop(1,'#ecc0a6');
    c.fillStyle=gSkin;c.strokeStyle='#1b1622';c.lineWidth=2.1;
    c.beginPath();
    c.moveTo(-11.5*rig,-8);c.lineTo(-11.5*rig,5.5);
    c.quadraticCurveTo(-1*rig,8.5,9*rig,5.5);
    c.lineTo(8.8*rig,-8);c.closePath();
    c.fill();c.stroke();
  }
  c.restore();
}

function drawTorso(c,stage,p,g,cos,t){
  const frame=g[7]||0;
  const {shell,skin,dress}=bodyLayers(g,cos);
  const rig=stage<3?1:.96;
  drawNeckColumn(c,stage,skin,shell,dress,rig);
  if(!shell&&!dress){
    if(!skin){
      const mount=ramMounts[frame];
      if(mount)panel(c,'frame'+frame,rig*mount.dx,-2,rig*mount.width,124);
      else if(frame)panel(c,'frame'+frame,-1,-5,rig*102,128);
      else {
        panel(c,'factory'+stage,0,-4,rig*94,130);
      }
    }else{
      const outer=fittedSurface(frame,skin);
      if(outer?.width)c.drawImage(outer,-rig*53,-4,rig*106,130);
    }
  }
  if(shell)panel(c,'shell'+shell,-1,-6,122*rig,132);
  if(dress){
    const n=+dress.slice(1);
    const width=[0,124,130,126,162,168,164,162,152,164][n]||150;
    const h=[0,178,180,176,222,216,218,216,184,214][n]||180;
    const dx=[0,0,-9,0,-5,-2,-3,-2,-4,-9][n]||0;
    const dy=[0,-6,-11,-6,-6,-6,-6,-5,-5,-6][n]||-6;
    panel(c,'db'+n,dx*rig,dy,width*rig,h);
  }
  if(cos.scarf!=='s_off'){
    const ci=['s_none','s_crimson','s_sakura','s_galaxy'].indexOf(cos.scarf);
    panel(c,ci>0?'sc1'+ci:'neckband',-1,-10,82*rig,46);
  }
}
function heldWeapon(c,p,g,stage,mv,layer={}){
  const {arm,tilt,anchor,span,gun,face}=p;
  if(!arm||!anchor)return;
  c.save();c.translate(anchor.x,anchor.y);c.rotate(tilt);
  if(gun){
    const [w,tx,ty]=gun;
    item(c,(face<0?'backGun':'gun')+arm,0,0,w,tx,ty);
  }else if(isBlade(arm)){
    // Blade starts inside the guard. Cuffless angled grip matches the active
    // suit or skin material and joins directly to the forearm wrist socket.
    const art=ART['w'+arm],len=arm===10?179:168;
    const sy=[.60,.57,.567,.55,.558][arm-6],cut=.423;
    if(art?.width){
      const h=art.height/art.width*len/(1-cut);
      c.drawImage(art,cut*art.width,0,art.width*(1-cut),art.height,31,-h*sy,len,h);
    }
    const {shell=0,skin=0}=layer;
    const style=shell?2:skin?[2,3,1,2,3,2,2][skin]:(stage===1||g[7]===2?1:3);
    const grip=finishPart((face<0?'hold':'grip')+style,shell);
    if(grip){
      c.rotate(Math.PI/2);
      const w=50,h=76;
      c.drawImage(grip,0,grip.height*.091,grip.width,grip.height*.909,
        -w*.69,-h*.47,w,h*.909);
    }
  }else if(!mv.rocket){
    item(c,(face<0?'backFist':'rocket')+arm,0,0,span,.21,.48);
  }else{
    joint(c,0,0,12,'#73c5cb');drawGlow(c,0,0,15,'#74eaffca');
  }
  c.restore();
}

function drawAlice(c,stage,gear,cos,sz,mv={}){
  if(!ART.tin0)return;
  const t=mv.time??anim;
  c.save();
  if(!stage){
    c.scale(sz/414,sz/414);c.translate(0,-203);
    c.save();c.translate(14,-27);c.scale(.85,.85);drawBack(c,cos,t,0);c.restore();
    const idx=['s_none','s_crimson','s_sakura','s_galaxy'].indexOf(cos.scarf);
    if(idx>=0){c.save();c.translate(-25,-27);c.rotate(-.14);drawCloth(c,cos.scarf,t,0);c.restore();}
    if(idx<0){
      const im=ART.tin0,s=391/im.width;
      c.save();c.translate(-46,0);c.scale(s,s);c.translate(-im.width/2,-im.height/2);
      c.fillStyle='#17151c';c.fillRect(95,93,64,40);
      c.fillStyle='#5a4b44';c.fillRect(102,100,50,9);
      c.fillStyle='#998572';c.fillRect(106,102,41,3);
      c.drawImage(im,0,0,im.width,100,0,0,im.width,100);
      c.drawImage(im,0,126,im.width,im.height-126,0,116,im.width,im.height-126);c.restore();
    }else item(c,'tin'+idx,-46,0,391);
    c.translate(12,-35);c.scale(1.08,1.08);
    if(!cos.hideHat){
      if(cos.head?.startsWith('cap'))panel(c,cos.head,-9,-163,cos.head==='cap2'?279:215,107);
      else drawHelmetDetail(c,2,cos.head,t);
    }
    c.restore();return;
  }
  const p=getPose(stage,gear,mv),s=sz/p.height,layer=bodyLayers(gear,cos);
  const {walk,near,far}=p;
  c.scale(s,s);c.translate(0,-p.sole);
  function mount(){
    c.translate(p.shift,PELVIS+p.bob);
    c.rotate(p.lean);c.translate(0,-PELVIS);
  }
  // Both passes pivot on the same belt pin as the pelvis. Power cores are
  // internal modules and do not clutter the back silhouette.
  c.save();mount();
  drawBack(c,cos,t,walk);
  if(cos.scarf!=='s_off')drawCloth(c,cos.scarf,t,walk);
  c.restore();
  lowerRig(c,stage,p,layer);
  mount();
  sleeveMount(c,far,gear,stage,layer);
  if(!p.gun)lowerArm(c,far,gear,stage,layer);
  if(far.mode==='launcher'||far.mode==='katana')heldWeapon(c,p,gear,stage,mv,layer);
  drawTorso(c,stage,p,gear,cos,t);
  if(!(p.gun&&p.face<0))sleeveMount(c,near,gear,stage,layer);
  if(p.gun)lowerArm(c,far,gear,stage,layer);
  if(p.gun&&p.face<0){
    heldWeapon(c,p,gear,stage,mv,layer);
    sleeveMount(c,near,gear,stage,layer);
  }
  lowerArm(c,near,gear,stage,layer);
  c.save();c.translate(0,3+Math.sin(t*2.5)*.76);c.scale(.88,.88);c.rotate(walk*.013);
  drawVisor(c,stage,gear,cos,t);c.restore();
  if(p.gun&&p.face>0||near.mode==='launcher'||near.mode==='katana')heldWeapon(c,p,gear,stage,mv,layer);
  c.restore();
}

function showImpact(c,h,x,y,sz,tier=G.gear[6]){
  if(!(h.shieldFlash>0||h.hullFlash>0))return;
  c.save();c.translate(x,y);c.rotate(h.impact||0);
  if(h.shieldFlash>0){
    const pulse=['#aaffff','#aaffff','#92ffbf','#cfabff'][tier]||'#aaffff';
    c.globalAlpha=clamp(h.shieldFlash/.26,0,1);c.strokeStyle=pulse;c.lineWidth=Math.max(1.8,sz*.028);
    const r=sz*(.61-.19*h.shieldFlash);
    c.beginPath();c.arc(0,0,r,-1.08,1.08);c.stroke();c.lineWidth=1;
    c.beginPath();c.arc(0,0,r*1.08,-.6,.6);c.stroke();
    drawGlow(c,r,0,sz*.34,pulse+'b0');
  }
  if(h.hullFlash>0){c.globalAlpha=h.hullFlash*3;drawGlow(c,sz*.2,0,sz*.3,'#ff5f2abf');}
  c.restore();
}
function drawFieldPilot(c,h,ax,ay) {
  if(h.down>0)return;
  const sz=U*pilotSize(G.evo),jump=h.jump?Math.sin(Math.min(1,h.jump.t/h.jump.dur)*Math.PI)*U*1.4:0;
  if(G.gear[0]>=2&&ART.mp_dr){
    for(let k=0;k<G.gear[0]-1;k++){
      const pp=dronePoint(h,k),[dx,dy]=toScreen(pp.x,pp.y);
      c.save();c.translate(dx,dy);c.scale(h.face,1);item(c,'mp_dr',0,0,U*.395);c.restore();
    }
  }
  const y=ay+U*.35,phase=anim*11.5,attack=clamp(Math.max(h.atkAnim/.22,h.pose/.28),0,1);
  const lean=Math.sin(h.mineAnim*19.6)*.08;
  c.fillStyle='#190e1573';c.beginPath();c.ellipse(ax,y-.02*U,sz*(jump?.18:.23),sz*.06,0,0,Math.PI*2);c.fill();
  c.save();c.translate(ax,y-jump);c.scale(h.face,1);
  if(h.invul>0)c.globalAlpha=.77+.2*Math.cos(anim*24);
  drawAlice(c,G.evo,G.gear,G.cosEq,sz,{face:h.face,moving:h.moving&&!jump,phase,ang:h.atkAng,attack,rocket:!!h.rp,mine:lean});
  c.restore();
  showImpact(c,h,ax,y-jump-sz*.495,sz);
  if(h.siege){ c.save();c.setLineDash([5,4]);c.strokeStyle='#ffd966';c.lineWidth=2;
    c.beginPath();c.ellipse(ax,y,U*.61,U*.17,0,0,Math.PI*2);c.stroke();c.restore();}
}
let portraitCacheKey = '', portraitCacheURL = '';
function getAlicePortrait() {
  let key=G.evo+'_'+G.gear.join(',')+'_'+Object.values(G.cosEq).join('_');
  if(key===portraitCacheKey&&portraitCacheURL)return portraitCacheURL;
  if(!ART.tin0)return '';
  let thumb=document.createElement('canvas');thumb.width=thumb.height=240;
  let c=thumb.getContext('2d');c.translate(114,G.evo?355:301);
  drawAlice(c,G.evo,G.gear,G.cosEq,G.evo?326:270,{time:0});
  portraitCacheKey=key; portraitCacheURL=thumb.toDataURL('image/png');
  return portraitCacheURL;
}


const cv = $('world'), ctx = cv.getContext('2d'), mini = $('mini'), mctx = mini.getContext('2d');
const toScreen = (x, y) => [W / 2 + (x - cam.x) * U, H / 2 + (y - cam.y) * U];
const toTile = (sx, sy) => ix(Math.round(cam.x + (sx - W / 2) / U), Math.round(cam.y + (sy - H / 2) / U));

let uraniumArt;
function uraniumVein(){
  if(!uraniumArt){
    const src=ART.vein_quartz;
    uraniumArt=document.createElement('canvas');uraniumArt.width=src.width;uraniumArt.height=src.height;
    const c=uraniumArt.getContext('2d');c.filter='hue-rotate(-145deg) saturate(1.85)';c.drawImage(src,0,0);
  }
  return uraniumArt;
}
function drawWorld() {
  let m = G.map, st = STAGES[m.id], c = ctx;
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.fillStyle = st.theme; c.fillRect(0, 0, W, H);
  let [ox, oy] = toScreen(-0.5, -0.5), s = N * U;

  if(ART.land) {
    c.save();c.globalAlpha=m.id===0?.76:.38;c.drawImage(ART.land,ox,oy,s,s);
    c.globalAlpha=1;c.fillStyle=['#250f0a42','#23133262','#3805094a','#0d25366b'][m.id];c.fillRect(ox,oy,s,s);c.restore();
  }
  // Grid & Terrain
  let x0 = Math.max(0, Math.floor(-ox / U)), x1 = Math.min(N - 1, Math.ceil((W - ox) / U));
  let y0 = Math.max(0, Math.floor(-oy / U)), y1 = Math.min(N - 1, Math.ceil((H - oy) / U));
  c.strokeStyle = BLDS[tool] ? "#fff0c042" : "#fce6b014"; c.lineWidth = 1; c.beginPath();
  for (let x = x0; x <= x1 + 1; x++) { let px = Math.round(ox + x * U) + 0.5; c.moveTo(px, Math.max(0, oy)); c.lineTo(px, Math.min(H, oy + s)); }
  for (let y = y0; y <= y1 + 1; y++) { let py = Math.round(oy + y * U) + 0.5; c.moveTo(Math.max(0, ox), py); c.lineTo(Math.min(W, ox + s), py); }
  c.stroke();

  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    let i = y * N + x, gnd = m.ground[i];
    if (gnd === 'land') continue;
    let [px, py] = toScreen(x, y);
    let artKey = ['fe', 'cu', 'coal', 'quartz'].includes(gnd) ? 'vein_' + gnd : gnd;
    let im = gnd==='uranium'?uraniumVein():ART[artKey];
    if (im) c.drawImage(im, px - U * 0.52, py - U * 0.52, U * 1.04, U * 1.04);
    if(gnd==='uranium') {
      c.fillStyle='#b0ff68';c.font='bold 11px sans-serif';c.textAlign='center';c.fillText('U',px,py+3);
    }
    if (gnd === 'nest' && fogVis[i] > 0) {
      drawGlow(c, px, py, U * 0.85, 'rgba(255,55,45,.32)');
      let ns = m.nests[i];
      if (ns && ns.hp < ns.max) {
        c.fillStyle = '#181e24'; c.fillRect(px - U * 0.4, py - U * 0.58, U * 0.8, 5);
        c.fillStyle = '#ff5268'; c.fillRect(px - U * 0.4, py - U * 0.58, U * 0.8 * (ns.hp / ns.max), 5);
      }
    }
    if (gnd === 'wreck' && fogVis[i] > 0) drawGlow(c, px, py, U * 0.42, 'rgba(95,245,255,.28)');
  }

  // Identify each visible ore field once, not on every tile.
  fieldLabels(c,m);
  // Town Core (Hub)
  let [hx, hy] = toScreen(HMID, HMID);
  let csh = m.coreShake > 0 ? Math.sin(anim * 70) * U * 0.09 * (m.coreShake / 0.18) : 0;
  if (ART.hub) c.drawImage(ART.hub, hx - U * 1.25 + csh, hy - U * 1.35, U * 2.5, U * 2.5);
  c.fillStyle = '#0e141a'; c.fillRect(hx - U * 0.9, hy - U * 1.38, U * 1.8, 7);
  c.fillStyle = m.coreHp / m.coreMax < 0.35 ? '#ff5268' : '#5ef2c8';
  c.fillRect(hx - U * 0.9, hy - U * 1.38, U * 1.8 * (m.coreHp / m.coreMax), 7);
  c.fillStyle = 'rgba(12,18,24,.84)'; c.fillRect(hx - U * 0.72, hy + U * 0.76, U * 1.44, 15);
  c.fillStyle = '#7ef6ff'; c.font = 'bold 10px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans CJK KR",sans-serif'; c.textAlign = 'center';
  c.fillText(U>47?'코어 · 이송':'코어',hx,hy+U*.76+10.5);

  // Buildings
  for (let b of Object.values(m.blds)) {
    let [px, py] = toScreen(X(b.i), Y(b.i)), spec = BLDS[b.k], im = ART[spec.art];
    let bsh = b.hitAnim > 0 ? Math.sin(anim * 75) * U * 0.07 * (b.hitAnim / 0.16) : 0;
    if (b.k === 'turret') {
      // 1) FIXED grounded bunker base (4 legs locked to ground!)
      let baseIm = ART.turret_base || im;
      let bw = U * 0.98, bh = baseIm ? bw * (baseIm.height / baseIm.width) : U * 0.78;
      if (baseIm) c.drawImage(baseIm, px - bw / 2 + bsh, py - bh / 2 + U * 0.04, bw, bh);
      // 2) ROTATING hand-painted twin-autocannon turret head on the steel bearing ring
      let headIm = ART.turret_head;
      let ang = b.ang ?? 0, rec = b.recoil || 0, rL = b.recoilL || 0, rR = b.recoilR || 0;
      let kick = Math.max(rec * 0.75, rL, rR);
      if (headIm) {
        let hw = U * 0.88, hh = hw * (headIm.height / headIm.width);
        c.save();
        c.translate(px + bsh, py - U * 0.16);
        c.rotate(ang);
        c.drawImage(headIm, -hw * 0.31 - kick * U * 0.11, -hh * 0.50, hw, hh);
        c.restore();
      }
    } else if (b.k === 'laser') {
      im=ART.clean;
      // 1) Fixed grounded laser tower base
      if (im) c.drawImage(im, px - U * 0.48 + bsh, py - U * 0.48, U * 0.96, U * 0.96);
      // 2) ROTATING hand-painted heavy plasma-laser turret head on top
      let lIm = ART.laser_head;
      let ang = b.ang ?? 0, rec = b.recoil || 0;
      if (lIm) {
        let hw = U * 0.84, hh = hw * (lIm.height / lIm.width);
        c.save();
        c.translate(px + bsh, py - U * 0.14);
        c.rotate(ang);
        c.drawImage(lIm, -hw * 0.33 - rec * U * 0.09, -hh * 0.50, hw, hh);
        c.restore();
      }
    } else if (b.k === 'wall') {
      let wx = X(b.i), wy = Y(b.i);
      let isW = (tx, ty) => { let ti = ix(tx, ty); return ti >= 0 && m.blds[ti] && m.blds[ti].k === 'wall'; };
      let n = isW(wx, wy - 1), s = isW(wx, wy + 1), lf = isW(wx - 1, wy), rt = isW(wx + 1, wy);
      let vert = n || s, horiz = lf || rt;
      let vIm = ART.wall_v || im, hIm = ART.wall || im;
      if (vert && !horiz) {
        if (vIm) c.drawImage(vIm, px - U * 0.36 + bsh, py - U * 0.52, U * 0.72, U * 1.04);
      } else if (vert && horiz) {
        if (vIm) c.drawImage(vIm, px - U * 0.36 + bsh, py - U * 0.52, U * 0.72, U * 1.04);
        if (hIm) c.drawImage(hIm, px - U * 0.52 + bsh, py - U * 0.36, U * 1.04, U * 0.72);
      } else {
        if (hIm) c.drawImage(hIm, px - U * 0.52 + bsh, py - U * 0.38, U * 1.04, U * 0.76);
      }
    } else if (im) {
      c.drawImage(im, px - U * 0.48 + bsh, py - U * 0.48, U * 0.96, U * 0.96);
    }
    if (b.lv > 1) {
      c.fillStyle = '#ffe066'; c.font = 'bold 11px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans CJK KR",sans-serif'; c.textAlign = 'center';
      c.fillText('★'.repeat(b.lv - 1), px, py - U * 0.36);
    }
    if (b.k === 'reqpad') {
      let curR = b.rec || 'off', rObj = RECIPES.reqpad.find(x => x.id === curR);
      c.fillStyle = 'rgba(10,16,22,.86)'; c.fillRect(px - U * 0.40, py + U * 0.24, U * 0.80, 13);
      c.fillStyle = rObj?.col || '#6ef0ff'; c.font = 'bold 9.5px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans CJK KR",sans-serif'; c.textAlign = 'center';
      c.fillText('▼' + (rObj?.short || '정지'), px, py + U * 0.24 + 9.5);
    } else if (RECIPES[b.k]) {
      let curR = b.rec || RECIPES[b.k][0].id;
      let rObj = RECIPES[b.k].find(x => x.id === curR);
      if (rObj && rObj.short) {
        c.fillStyle = 'rgba(10,16,22,.82)';
        c.fillRect(px - U * 0.36, py + U * 0.22, U * 0.72, 13);
        c.fillStyle = rObj.col || '#ffe066';
        c.font = 'bold 9.5px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans CJK KR",sans-serif'; c.textAlign = 'center';
        c.fillText(rObj.short, px, py + U * 0.22 + 9.5);
      }
    }
    if (b.hp < b.max) {
      c.fillStyle = '#11161c'; c.fillRect(px - U * 0.38, py + U * 0.34, U * 0.76, 4);
      c.fillStyle = '#6af2c8'; c.fillRect(px - U * 0.38, py + U * 0.34, U * 0.76 * (b.hp / b.max), 4);
    }
    if (b.i === selBld) {
      c.strokeStyle = '#ffd966'; c.lineWidth = 2; c.strokeRect(px - U * 0.48, py - U * 0.48, U * 0.96, U * 0.96);
      if (spec.range) {
        c.beginPath(); c.arc(px, py, buildingRange(b.k,b.lv) * U, 0, Math.PI * 2);
        c.strokeStyle = 'rgba(110,240,255,.45)'; c.stroke();
      }
    }
  }

  // Placement ghost
  if (tool && tool !== 'pilot' && hover >= 0) {
    let [px, py] = toScreen(X(hover), Y(hover)), spec = BLDS[tool];
    c.save(); c.globalAlpha = 0.65;
    if (tool === 'wall') {
      let wx = X(hover), wy = Y(hover);
      let isW = (tx, ty) => { let ti = ix(tx, ty); return ti >= 0 && m.blds[ti] && m.blds[ti].k === 'wall'; };
      let vert = isW(wx, wy - 1) || isW(wx, wy + 1), horiz = isW(wx - 1, wy) || isW(wx + 1, wy);
      if (vert && !horiz && ART.wall_v) c.drawImage(ART.wall_v, px - U * 0.36, py - U * 0.52, U * 0.72, U * 1.04);
      else if (vert && horiz) { if (ART.wall_v) c.drawImage(ART.wall_v, px - U * 0.36, py - U * 0.52, U * 0.72, U * 1.04); if (ART.wall) c.drawImage(ART.wall, px - U * 0.52, py - U * 0.36, U * 1.04, U * 0.72); }
      else if (ART.wall) c.drawImage(ART.wall, px - U * 0.52, py - U * 0.38, U * 1.04, U * 0.76);
    } else if (ART[spec.art]) c.drawImage(ART[spec.art], px - U * 0.48, py - U * 0.48, U * 0.96, U * 0.96);
    c.strokeStyle=placementIssue(hover,tool)?'#ff505d':'#6effbd'; c.lineWidth = 2; c.strokeRect(px - U * 0.48, py - U * 0.48, U * 0.96, U * 0.96);
    if (spec.range) { c.beginPath(); c.arc(px, py, buildingRange(tool) * U, 0, Math.PI * 2); c.strokeStyle = 'rgba(110,240,255,.4)'; c.stroke(); }
    c.restore();
  }

  if(dragPan?.wall&&dragPan.moved&&hover>=0&&dragPan.start>=0) {
    let budget=G.stock.fe;
    for(const i of wallLine(dragPan.start,hover)){
      const [x,y]=toScreen(X(i),Y(i));const ok=!placementIssue(i,'wall')&&budget>=2;
      if(ok) budget-=2;c.fillStyle=ok?'#70ffc078':'#ff465875';c.fillRect(x-U*.44,y-U*.44,U*.88,U*.88);
    }
  }
  const h=G.hero,[ax,ay]=toScreen(h.x,h.y);
  drawAcid(c,m);
  // Rocket Punch on map
  if (h.rp && ART['rocket'+G.gear[1]]) {
    let [rx, ry] = toScreen(h.rp.x, h.rp.y);
    c.save(); c.translate(rx, ry); c.rotate(h.rp.ang);
    if(h.face<0)c.scale(1,-1);
    item(c,(h.face<0?'backFist':'rocket')+G.gear[1],0,0,U*.39); c.restore();
  }

  // Enemies (only visible inside live vision!)
  for (let en of m.enemies) {
    let ei = ix(Math.round(en.x), Math.round(en.y));
    if (ei >= 0 && fogVis[ei] < 2) continue;
    let [ex, ey] = toScreen(en.x + (en.kbx || 0), en.y + (en.kby || 0)), esz = U * (en.boss ? 1.55 : [0.7, 0.85, 1.05, 1.1][en.type]);
    if(en.shell>0) {
      c.save();c.strokeStyle='#7acbff';c.lineWidth=2.2;c.beginPath();
      c.arc(ex,ey,esz*.52,Math.PI*1.16,Math.PI*1.84);c.stroke();c.restore();
    }
    let ph = en.phase || 0;
    let bob = 0, tilt = 0, sx = 1, sy = 1;
    if (en.moving) {
      let s = Math.sin(ph), ab = Math.abs(s);
      if (en.boss) { bob = ab * esz * 0.08; tilt = s * 0.07; sx = 1 + (1 - ab) * 0.06; sy = 1 - (1 - ab) * 0.05; }
      else if (en.type === 2) { bob = ab * esz * 0.11; tilt = s * 0.09; sx = 1 + (1 - ab) * 0.08; sy = 1 - (1 - ab) * 0.07; }
      else if (en.type === 1) { bob = ab * esz * 0.13; tilt = 0.14 * en.face + s * 0.1; sx = 1.06 + ab * 0.06; sy = 0.94 - ab * 0.05; }
      else { bob = ab * esz * 0.12; tilt = s * 0.14; sx = 1 + (1 - ab) * 0.07; sy = 1 - (1 - ab) * 0.06; }
    } else {
      // Idle / combat breathing
      let br = Math.sin(anim * (en.boss ? 3.5 : 5) + ph);
      sx = 1 + br * 0.03; sy = 1 - br * 0.03;
    }
    let lx = 0, ly = 0;
    if ((en.atkAnim || 0) > 0) {
      let p = en.atkAnim / 0.26;
      // Brief anticipation pullback, then snap lunge forward
      let lunge = p > 0.65 ? -((p - 0.65) / 0.35) * 0.4 : Math.sin((p / 0.65) * Math.PI);
      lx = Math.cos(en.atkAng || 0) * lunge * esz * 0.38;
      ly = Math.sin(en.atkAng || 0) * lunge * esz * 0.28;
      tilt += lunge * 0.18 * en.face;
      sx *= 1 + Math.max(0, lunge) * 0.16;
      sy *= 1 - Math.max(0, lunge) * 0.10;
    }
    // Ground shadow
    let shScale = Math.max(0.75, 1 - bob / (esz * 0.6));
    c.fillStyle = en.boss ? 'rgba(40,6,14,.52)' : 'rgba(16,10,12,.42)';
    c.beginPath(); c.ellipse(ex + lx * 0.4, ey + esz * 0.34, esz * 0.34 * shScale, esz * 0.11 * shScale, 0, 0, Math.PI * 2); c.fill();
    if (en.boss) {
      let pulse = 0.32 + Math.sin(anim * 4.5) * 0.1;
      drawGlow(c, ex + lx, ey + ly, esz * 0.8, `rgba(255,55,80,${pulse})`);
    }
    let im = ART['bug' + en.type];
    if (im) {
      c.save();
      if(en.spitter)c.filter='hue-rotate(72deg) saturate(1.4)';
      c.translate(ex + lx, ey + ly - bob);
      c.rotate(tilt);
      if ((en.hitFlash || 0) > 0) {
        c.filter = 'brightness(2.3) saturate(0.5)';
        sx *= 1.08; sy *= 0.92;
      }
      c.scale((en.face > 0 ? -1 : 1) * sx, sy);
      c.drawImage(im, -esz / 2, -esz / 2, esz, esz);
      c.restore();
    }
    let by = ey - esz * 0.62 - bob * 0.5;
    c.fillStyle = '#18141a'; c.fillRect(ex - esz * 0.4, by, esz * 0.8, 5);
    c.fillStyle = en.spitter?'#beff62':en.boss ? '#ff3b6b' : '#ff6b52'; c.fillRect(ex - esz * 0.4, by, esz * 0.8 * Math.max(0, en.hp / en.max), 5);
  }

  drawFieldPilot(c,h,ax,ay);
  // Fog of War overlay
  c.drawImage(syncFogCanvas(), ox, oy, s, s);

  // Overhead Hovering Supply Trucks (boost launch + jet cones + speed lines!)
  for (let tr of trucks) {
    let p = Math.min(1, tr.t / tr.dur);
    let lift = Math.min(1, p * 3.5);
    let boost = Math.pow(p, 2.15); // Slow lift -> WHOOOSH boost acceleration!
    let wx = tr.x + boost * 22, wy = tr.y - boost * 9.5 + (tr.lane || 0) * p;
    let [tx, ty] = toScreen(wx, wy);
    let alt = U * (0.35 + lift * 1.35);
    let vib = Math.sin(anim * 48 + tr.x) * U * (p > 0.22 ? 0.035 : 0.02);
    let sc = 0.92 + lift * 0.28 + boost * 0.20;
    let tilt = -0.18 - Math.min(1, Math.max(0, (p - 0.16) * 2.5)) * 0.14;
    // Detached ground shadow far below the flying truck
    c.save(); c.fillStyle = `rgba(8,10,14,${0.38 - lift * 0.16})`;
    c.beginPath(); c.ellipse(tx + U * 0.12, ty + U * 0.26, U * 0.46 * (1 - lift * 0.25), U * 0.15 * (1 - lift * 0.25), 0, 0, Math.PI * 2); c.fill();
    c.restore();
    // Truck body with afterburner thruster cones!
    c.save();
    c.translate(tx, ty - alt + vib);
    c.rotate(tilt);
    c.scale(sc, sc);
    // Speed lines during full boost
    if (p > 0.22) {
      let sa = Math.min(0.7, (p - 0.22) * 1.5);
      c.strokeStyle = `rgba(180,250,255,${sa})`; c.lineWidth = 2; c.lineCap = 'round';
      for (let sy of [-0.24, 0.06, 0.24]) {
        let len = U * (0.65 + boost * 0.95);
        c.beginPath(); c.moveTo(-U * 0.48, sy * U); c.lineTo(-U * 0.48 - len, sy * U); c.stroke();
      }
    }
    // Pulsing dual afterburner flames!
    let fLen = U * (0.34 + (p > 0.2 ? 0.55 + Math.sin(anim * 65) * 0.16 : 0.15 + Math.sin(anim * 32) * 0.06));
    drawGlow(c, -U * 0.46, U * 0.04, fLen * 0.85, p > 0.2 ? 'rgba(255,190,70,.65)' : 'rgba(90,240,255,.55)');
    for (let fy of [-0.07, 0.09]) {
      let g = c.createLinearGradient(-U * 0.36, fy * U, -U * 0.36 - fLen, fy * U);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#72f8ff'); g.addColorStop(0.75, '#ffae42'); g.addColorStop(1, 'rgba(255,80,30,0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-U * 0.34, (fy - 0.07) * U);
      c.lineTo(-U * 0.34 - fLen, fy * U);
      c.lineTo(-U * 0.34, (fy + 0.07) * U);
      c.closePath(); c.fill();
    }
    // Hover lift glow beneath truck
    drawGlow(c, 0, U * 0.22, U * 0.44, 'rgba(100,240,255,.45)');
    if (ART.truck) c.drawImage(ART.truck, -U * 0.55, -U * 0.42, U * 1.1, U * 0.84);
    c.restore();
  }

  // FX
  for (let f of fxList) {
    let a = Math.max(0, f.t / f.max);
    if (f.type === 'bullet') {
      let p = 1 - a, bx = f.x + (f.tx - f.x) * p, by = f.y + (f.ty - f.y) * p;
      let tx2 = bx - (f.tx - f.x) * 0.18, ty2 = by - (f.ty - f.y) * 0.18;
      let [x1, y1] = toScreen(tx2, ty2), [x2, y2] = toScreen(bx, by);
      c.save(); c.strokeStyle = f.col; c.lineWidth = 3.2; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      c.fillStyle = '#fff9d6'; c.beginPath(); c.arc(x2, y2, 3.0, 0, Math.PI * 2); c.fill(); c.restore();
    } else if (f.type === 'muzzle') {
      let [x1, y1] = toScreen(f.x, f.y), rr = U * (f.r || 0.36) * (0.6 + a * 0.6);
      drawGlow(c, x1, y1, rr * 1.1, f.col);
      c.save(); c.translate(x1, y1); c.rotate(f.ang || 0); c.globalAlpha = a;
      c.fillStyle = '#fff9d6';
      c.beginPath(); c.moveTo(rr * 1.25, 0); c.lineTo(0, -rr * 0.36); c.lineTo(-rr * 0.25, 0); c.lineTo(0, rr * 0.36); c.closePath(); c.fill();
      c.restore();
    } else if (f.type === 'shell') {
      let [x1, y1] = toScreen(f.x, f.y);
      c.save(); c.translate(x1, y1); c.rotate(f.rot || 0); c.globalAlpha = Math.min(1, a * 1.4);
      c.fillStyle = '#f5c754'; c.fillRect(-3.5, -1.6, 7, 3.2);
      c.fillStyle = '#fff3b8'; c.fillRect(-3.5, -1.6, 3, 1.4);
      c.restore();
    } else if (f.type === 'laser') {
      let [x1, y1] = toScreen(f.x, f.y), [x2, y2] = toScreen(f.tx, f.ty);
      c.save(); c.globalAlpha = a; c.lineCap = 'round';
      c.strokeStyle = f.col; c.lineWidth = 7.5 * a; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      c.strokeStyle = '#ffffff'; c.lineWidth = 2.6 * a; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      c.restore();
    } else if (f.type === 'slash') {
      let [x1, y1] = toScreen(f.x, f.y), sweep = (1 - a) * 0.5;
      c.save(); c.globalAlpha = a; c.strokeStyle = f.col; c.lineWidth = 6 * a + 2; c.lineCap = 'round';
      c.beginPath(); c.arc(x1, y1, f.r * U * 0.65, f.ang - 0.9 + sweep, f.ang + 0.9 + sweep); c.stroke();
      c.strokeStyle = '#ffffff'; c.lineWidth = 2 * a;
      c.beginPath(); c.arc(x1, y1, f.r * U * 0.65, f.ang - 0.7 + sweep, f.ang + 0.7 + sweep); c.stroke();
      c.restore();
    } else if (f.type === 'claw') {
      let [x1, y1] = toScreen(f.x, f.y), rr = f.r * U * (0.65 + (1 - a) * 0.28);
      c.save(); c.translate(x1, y1); c.rotate(f.ang); c.globalAlpha = a; c.lineCap = 'round';
      for (let off of [-0.24, 0, 0.24]) {
        c.strokeStyle = f.col; c.lineWidth = (off === 0 ? 4.2 : 2.8) * a + 1;
        c.beginPath(); c.moveTo(-rr * 0.55, off * rr); c.quadraticCurveTo(0, off * rr - rr * 0.22, rr * 0.55, off * rr + rr * 0.14); c.stroke();
      }
      c.restore();
    } else if (f.type === 'dust') {
      let [x1, y1] = toScreen(f.x, f.y);
      c.save(); c.globalAlpha = a * 0.42; c.fillStyle = '#c8b8a4';
      c.beginPath(); c.arc(x1, y1, f.r * U * (1.2 - a * 0.5), 0, Math.PI * 2); c.fill(); c.restore();
    } else if (f.type === 'trail') {
      let [x1, y1] = toScreen(f.x, f.y);
      c.save(); c.globalAlpha = a * 0.65; c.fillStyle = f.col;
      c.beginPath(); c.arc(x1, y1, f.r * U * (1.35 - a * 0.55), 0, Math.PI * 2); c.fill(); c.restore();
    } else if (f.type === 'chip') {
      let [x1, y1] = toScreen(f.x, f.y);
      c.save(); c.globalAlpha = a; c.fillStyle = f.col;
      c.fillRect(x1 - 3, y1 - 3, 6, 6); c.restore();
    } else if (f.type === 'beam') {
      let [x1, y1] = toScreen(f.x, f.y), [x2, y2] = toScreen(f.tx, f.ty);
      c.save(); c.globalAlpha = a; c.strokeStyle = f.col; c.lineWidth = f.w; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.restore();
    } else if (f.type === 'ring') {
      let [x1, y1] = toScreen(f.x, f.y);
      c.save(); c.globalAlpha = a; c.strokeStyle = f.col; c.lineWidth = 3;
      c.beginPath(); c.arc(x1, y1, f.r * U * (1 - a * 0.35), 0, Math.PI * 2); c.stroke(); c.restore();
    } else if (f.type === 'orbital') {
      let [x1, y1] = toScreen(f.x, f.y);
      c.save(); c.globalAlpha = a; c.fillStyle = '#a8fbff'; c.fillRect(x1 - U * 0.7 * a, 0, U * 1.4 * a, y1); c.restore();
    } else if (f.type === 'spark') {
      let [x1, y1] = toScreen(f.x, f.y);
      drawGlow(c, x1, y1, U * 0.45 * a, f.col);
    } else if (f.type === 'pop') {
      let [x1, y1] = toScreen(f.x, f.y - (1 - a) * 0.8);
      c.save(); c.globalAlpha = a; c.font = 'bold 12px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans CJK KR",sans-serif'; c.textAlign = 'center';
      c.fillStyle = f.col; c.fillText(f.txt, x1, y1); c.restore();
    }
  }

  if(h.tx!=null){
    const [tx,ty]=toScreen(h.tx,h.ty);c.save();c.strokeStyle='#8ffaffaa';c.setLineDash([4,6]);
    c.beginPath();c.moveTo(ax,ay);c.lineTo(tx,ty);c.stroke();c.beginPath();c.arc(tx,ty,U*.29,0,Math.PI*2);c.stroke();c.restore();
  }
  // Minimap
  let mw = mini.width, mh = mini.height, dx = mw / N, dy = mh / N;
  mctx.fillStyle = st.theme; mctx.fillRect(0, 0, mw, mh);
  for (let i = 0; i < CELLS; i++) {
    let gnd = m.ground[i];
    if (gnd === 'fe') mctx.fillStyle = '#9ec9f0';
    else if (gnd === 'cu') mctx.fillStyle = '#f59242';
    else if (gnd === 'coal') mctx.fillStyle = '#25252b';
    else if (gnd === 'quartz') mctx.fillStyle = '#d194ff';
    else if (gnd === 'uranium') mctx.fillStyle = '#82ff5e';
    else if (gnd === 'nest') mctx.fillStyle = '#ff3b4f';
    else if (gnd === 'wreck') mctx.fillStyle = '#6ef0ff';
    else continue;
    mctx.fillRect(X(i) * dx, Y(i) * dy, dx + 0.6, dy + 0.6);
  }
  mctx.fillStyle = '#ffe588'; mctx.fillRect(HC * dx, HC * dy, dx * 2 + 1, dy * 2 + 1);
  for (let b of Object.values(m.blds)) { mctx.fillStyle = '#6af2c8'; mctx.fillRect(X(b.i) * dx, Y(b.i) * dy, dx + 1, dy + 1); }
  mctx.drawImage(syncFogCanvas(), 0, 0, mw, mh);
  for (let en of m.enemies) {
    let ei = ix(Math.round(en.x), Math.round(en.y)); if (ei >= 0 && fogVis[ei] < 2) continue;
    mctx.fillStyle = '#ff384c'; mctx.fillRect(en.x * dx - 1.5, en.y * dy - 1.5, 3.5, 3.5);
  }
  mctx.fillStyle = '#6ef0ff'; mctx.beginPath(); mctx.arc(h.x * dx, h.y * dy, 3.2, 0, Math.PI * 2); mctx.fill();
  mctx.strokeStyle = 'rgba(255,248,225,.85)'; mctx.lineWidth = 1.5;
  mctx.strokeRect((cam.x - W / (2 * U)) * dx, (cam.y - H / (2 * U)) * dy, W / U * dx, H / U * dy);
}

// ==========================================================
// HUD & MODALS
// ==========================================================
// Map labels and a compact, actionable objective.
const fieldCache=new WeakMap();
function fieldLabels(c,m) {
  if(!fieldCache.has(m)) {
    const visited=new Set(),fields=[];
    for(let i=0;i<CELLS;i++) {
      const k=m.ground[i];if(!ORES.includes(k)||visited.has(i))continue;
      let q=[i];visited.add(i);
      for(const j of q) for(const v of [j-1,j+1,j-N,j+N]) if(!visited.has(v)&&m.ground[v]===k) {q.push(v);visited.add(v);}
      fields.push({k,tiles:q});
    }
    fieldCache.set(m,fields);
  }
  const mining=tool==='mine';
  if(tool&&!mining&&tool!=='pilot')return;
  const colors={fe:'#bcdafd',cu:'#ffb570',coal:'#e5e6ec',quartz:'#f9c1ff',uranium:'#c8ff76'};
  c.save();c.textAlign='center';c.font='bold 11px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans CJK KR",sans-serif';
  for(const {k,tiles} of fieldCache.get(m)) {
    if(!tiles.some(i=>fogVis[i]===2)) continue;
    if(!mining&&tiles.some(i=>m.blds[i])) continue;
  
    let [x,y]=toScreen(tiles.reduce((sum,i)=>sum+X(i),0)/tiles.length,Y(tiles[0]));
    if(x<0||x>W||y<-20||y>H+40)continue;
    const title=RES[k].name, wid=c.measureText(title).width+16; y-=U*.48+11;
    c.fillStyle='#111820e6';c.beginPath();c.roundRect(x-wid/2,y-9,wid,18,5);c.fill();
    c.fillStyle=colors[k];c.fillText(title,x,y+4);
    if(mining){
      c.strokeStyle='#79ffb980';c.lineWidth=1;
      for(const i of tiles) if(fogVis[i]===2&&!m.blds[i]){
        const [px,py]=toScreen(X(i),Y(i));c.strokeRect(px-U*.46,py-U*.46,U*.92,U*.92);
      }
    }
  }
  c.restore();
}
function objective() {
  const m=G.map, b=Object.values(m.blds);
  const any=k=>b.some(v=>v.k===k), guns=b.filter(v=>v.k==='laser'||v.k==='turret').length;
  const mine=k=>b.some(v=>v.k==='mine'&&m.ground[v.i]===k);
  const threatened=Object.values(G.stageMaps).find(v=>v.surge||v.gameOver||v.coreHp<v.coreMax*.4);
  if(threatened) return ['modal:stages',STAGES[threatened.id].name+' · '+(threatened.gameOver?'거점 재건 가능':threatened.surge?'대공세 감지':'코어 위험')];
  const intel=waveProfile(m,m.wave+(m.waveActive?0:1));
  if(!m.cleared && intel.armor && (m.waveActive||m.waveTimer<=12)) return ['tool:laser',intel.label+' · 장갑종에 레이저 추천'];
  if(m.surge) return ['tool:turret','대공세 대응 · 코어 방어선 보강'];
  if(m.cleared) return ['modal:stages',G.stage===3?'거점별 방어 상태 확인':'다음 지역으로 출격'];
  if(m.waveActive && guns<4) return ['tool:turret',`코어 대각선에 기관포 ${guns} / 4`];
  if(!mine('fe')) return ['tool:mine','왼쪽 위 철광석에 채굴소 건설'];
  if(!mine('cu')) return ['tool:mine','오른쪽 아래 구리광석 채굴'];
  if(!any('forge')) return ['tool:forge','제련소 건설 · 평지에 배치'];
  if(guns<4) return ['tool:turret',`코어 대각선에 기관포 ${guns} / 4`];
  if(!any('repair')) return ['tool:repair','코어 근처에 수리 기지 건설'];
  if(!any('wall')) return ['tool:wall','기관포 앞에 방벽 드래그'];
  if(b.filter(v=>v.k==='forge').length<2)return ['tool:forge','제련소 2개로 공방 재료 확보'];
  if(!G.evo) return ['modal:alice','앨리스 MK.01 진화 준비'];
  if(!any('asm')) return ['tool:asm','회로 공방으로 연구 재료 생산'];
  if(!mine('coal')) return ['tool:mine','아래쪽 석탄 광맥 채굴'];
  if(G.stage>0&&!mine('quartz')) return ['tool:mine','규소 결정 채굴소 건설'];
  if(!G.facTech.turret)return ['modal:lab','포탑 화력 연구'];
  if(guns<8) return ['tool:turret','방어선 확장 · 기관포 추가'];
  return ['modal:guide','방어선 점검 · 작전 수첩'];
}
function buildingInfo(b) {
  const spec=BLDS[b.k], m=G.map;
  if(b.k==='reqpad'){
    const t=HQ_REQ_TIERS[G.hqReqLv];
    return b.rec==='off'?'수신 대기 · 아래에서 품목을 선택해 줘.':`${t.cd}초마다 최대 ${Math.floor(t.amt*(b.lv+1)/2)}개 수신 · 같은 품목 이송 보류`;
  }
  if(spec.dmg) {
    const dmg=spec.dmg*[0,1,1.7,2.6][b.lv]*(1+facLv('turret')*.22);
    return `피해 ${Math.round(dmg)} · 발사 간격 ${(Math.ceil((spec.rof/(1+(b.lv-1)*.25))/DT-1e-8)*DT).toFixed(2)}초 · 사거리 ${buildingRange(b.k,b.lv).toFixed(2)}칸`;
  }
  if(b.k==='repair') return `0.8초당 ${Math.round(18*b.lv*(1+facLv('repair')*.3))} 수리 · ${buildingRange('repair').toFixed(1)}칸 · 코어 ${centerDist(b)<=buildingRange('repair')?'포함':'범위 밖'}`;
  if(!spec.cd)return spec.desc;
  if(b.rec==='off')return '생산 정지';
  const list=formulasFor(m,b).map(([k,n,ins])=>{
    const need=Object.entries(ins);
    const low=need.filter(([key,amt])=>G.stock[key]<amt).map(([key])=>shortRes(key));
    return `${need.map(([key,amt])=>shortRes(key)+' '+amt*b.lv).join(' + ')}${need.length?' → ':''}${shortRes(k)} ${n*b.lv}${low.length?' <em>'+low.join('·')+' 부족</em>':''}`;
  });
  return `최대 생산량 · ${(spec.cd/prodMultiplier()).toFixed(2)}초마다<br>${list.join('<br>')}`;
}
function updateBar() {
  if(!$('resbar').dataset.ready) {
    $('resbar').dataset.ready='yes';
    $('resbar').innerHTML=Object.entries(RES).map(([k,r])=>`<button class="resitem r-${k}" data-do="modal:hqcfg" id="res-${k}" title="${r.name} · 창고 열기"><img src="${ART[r.art]?.src||''}" alt=""><span class="rtag">${shortRes(k)}</span><span id="val-${k}" class="rval"></span></button>`).join('')+
      '<button class="resitem scrap" data-do="modal:gacha">스크랩 <b id="scrapVal"></b></button><button class="resitem pt" data-do="modal:gacha">PT <b id="ptVal"></b></button>';
    const order=['mine','forge','asm','loom','turret','laser','repair','wall','reqpad','centrifuge','extractor'];
    $('buildBar').innerHTML=order.map(k=>{
      const b=BLDS[k], name=({reqpad:'요청 장치',centrifuge:'정제 시설',extractor:'헬륨 추출'}[k]||b.name);
      return `<button id="tool-${k}" class="btool" data-do="tool:${k}" title="${b.name} · ${b.desc}"><span class="hk">${b.hk}</span><img src="${ART[b.art]?.src||''}" alt=""><span>${name}</span></button>`;
    }).join('');
  }
  for(const k in RES) {
    $('res-'+k).hidden=!G.stock[k]&&!['fe','cu','coal','iron','copper','gear','chip','data'].includes(k);
    if($('val-'+k).textContent!==String(G.stock[k])) $('val-'+k).textContent=G.stock[k];
  }
  $('scrapVal').textContent=G.scrap;$('ptVal').textContent=G.pt;
  for(const k in BLDS) {
    const b=$('tool-'+k);b.classList.toggle('on',tool===k);
    b.classList.toggle('short',!canPay(BLDS[k].cost));b.setAttribute('aria-pressed',String(tool===k));
  }
}
function situation(m) {
  if(!m) return '<small>미진입 지역</small>';
  if(m.gameOver) return '<b class="bad">함락 · 재진입 시 재건</b>';
  const d=defenseReport(m);
  const status=m.waveActive?'교전 '+m.enemies.length+'기':m.surge?'대공세 '+Math.ceil(m.waveTimer)+'초':m.cleared?'안정화':(m.wave+1)+'파까지 '+Math.ceil(m.waveTimer)+'초';
  return `<div class="situation"><b>${status}</b> · 코어 ${Math.ceil(m.coreHp)} / ${m.coreMax}<br>
    자동 방어 <strong class="${d.strength>=d.surge?'good':d.strength>=d.normal?'mid':'bad'}">${d.strength}</strong> · 일반 ${d.normal} / 대공세 ${d.surge}</div>`;
}
function guide() {
  return `<div class="guide">
    <section><b>01　생산선부터</b><p>채굴소 [1]를 철광석과 구리광석에 하나씩 놓고 평지에 제련소 [2]를 건설해. 석탄은 추가 제련소와 연료 전지에 필요해. 광석이 모자라면 앨리스를 광맥 위에 세워 직접 캘 수 있어.</p></section>
    <section><b>02　첫 방어전</b><p>적은 네 모서리에서 접근해. 코어 대각선마다 기관포 [5]를 세우고, 바깥에 방벽 [8], 안에 수리 기지 [7]를 둬. 다음 공세 전에는 포탑을 늘리거나 강화해. 둥지 하나를 없앨 때마다 일반 적이 한 기씩 줄어. 2지역부터 파란 호가 표시된 장갑종은 기관포 피해를 20~50% 줄여. 레이저와 앨리스 무장은 장갑을 무시해.</p></section>
    <section><b>03　앨리스와 연구</b><p>잔해 옆으로 가면 코어 데이터를 회수해. MK.01부터 파츠 연구와 장착이 열려. 2단계 연구에는 생산·포탑 1레벨과 양안 센서가 필요해. 설비가 경쟁하면 회로 공방을 눌러 품목을 지정하거나 잠시 멈춰.</p></section>
    <section><b>04　근접전과 쉴드</b><p>초록색 산성탄은 바닥에 착탄 지점이 표시돼. 원을 벗어나거나 점프팩으로 뛰어 봐. 카타나 또는 충격 너클을 들면 별도 쉴드 슬롯이 열려. 쉴드가 피해를 먼저 받고 남은 피해만 HP에 들어와. 피격이 멎으면 기종에 따라 2.5~3.5초 뒤 충전이 시작되고, 빈 상태에서 5초면 가득 차. 쉴드를 바꿔도 충전율은 유지돼.</p></section>
    <section><b>05　프레임 정비</b><p>골조, 다리, 피부, 동력원, 센서가 각각 바뀌어. 투구와 갑옷을 숨겨도 성능은 유지돼. 모자나 의상을 입히면 해당 방호구가 자동으로 숨겨져. 기본 외피로 5초 동안 피해를 받지 않으면 HP가 회복돼. 코어 4칸 안에서는 더 빨라. HP가 바닥나면 6초 후 코어에서 재출격해. 그동안 설비가 기지를 지켜야 해.</p></section>
    <section><b>06　지역 간 이송</b><p>코어 [I]에서 여유분을 이송하고, 다른 기지에 요청 장치 [9]를 지어 품목을 골라. 게임 진행 중에는 다른 맵도 계속 가동돼. 보스 격퇴 후에는 5초마다 본국 보급, 30초마다 6% 확률로 대공세가 발생해. 떠나기 전 거점 [M]에서 자동 방어력을 확인해.</p></section>
  </div><div class="guideKeys">클릭 또는 WASD 이동　·　Q 앨리스 추적　·　Home 기지 복귀　·　드래그 화면 이동　·　휠 / 두 손가락 확대<br>숫자 1~0, H 건설　·　방벽 드래그 연속 설치　·　우클릭 / Esc 선택 해제　·　Space 일시정지　·　R 연구　·　V B N 스킬</div>`;
}


function costHtml(c) {
  return '<div class="cost-row">' + Object.entries(c).map(([k, v]) => {
    let ok = (G.stock[k] || 0) >= v, im = ART[RES[k].art]?.src || '';
    return `<span class="cost-chip${ok ? '' : ' no'}"><img src="${im}" alt="">${shortRes(k)} ${ok?v:(G.stock[k]||0)+'/'+v}</span>`;
  }).join('') + '</div>';
}

function updateHUD() {
  let m = G.map, st = STAGES[m.id], h = G.hero;
  $('stageBtn').textContent = `Stage ${m.id + 1} · ${st.name} ▾`;
  updateBar();
  $('waveTitle').textContent=m.gameOver?'함락':m.surge?'대공세':m.cleared?'방어 안정화':`${m.waveActive?'교전':'웨이브'} ${Math.min(st.waves,m.wave+(m.waveActive?0:1))} / ${st.waves}`;
  $('waveCard').classList.toggle('assault',!!m.surge||m.waveActive);
  $('pauseFlag').hidden=!paused;
  $('coreHpTxt').textContent = `코어 ${Math.ceil(m.coreHp)}/${m.coreMax}`;
  let hpPct = Math.max(0, Math.min(100, m.coreHp / m.coreMax * 100));
  $('coreHpFill').style.width = hpPct + '%';
  $('coreHpFill').parentElement.classList.toggle('danger', hpPct < 35);
  $('waveTimer').textContent = G.awaiting?'첫 건설·이동 후 36초': m.waveActive ? `적 ${m.enemies.length}기${m.enemies.some(e=>e.boss)?' · 보스':''}` :
    m.surge?`습격까지 ${Math.max(0,Math.ceil(m.waveTimer))}초`:m.cleared?'5초마다 본국 보급':`습격까지 ${Math.ceil(m.waveTimer)}초`;
  $('callWaveBtn').hidden=m.cleared||m.waveActive||m.gameOver;
  $('callWaveBtn').textContent=G.awaiting?'준비 시작':m.waveTimer>1?'조기 호출  +'+Math.max(10,Math.min(26,Math.ceil(m.waveTimer))*2)+' PT':'즉시 호출';
  const [action,hint]=objective();
  $('passiveRow').textContent=hint+'  ›'; $('passiveRow').dataset.do=action;
  $('passiveRow').classList.toggle('alert',!!m.surge||hint.includes('함락')||hint.includes('위험'));
  $('pilotMode').textContent=followPilot?'추적 중':'지휘';
  const portrait=getAlicePortrait(); if($('faceImg').src!==portrait) $('faceImg').src=portrait;
  $('faceBtn').classList.toggle('active', tool === 'pilot');
  $('pilotStage').textContent = 'MK.0' + G.evo;
  $('pilotSub').textContent = EVO_NAMES[G.evo];

  let arm = G.gear[1], sks = [];
  pilotMeters();
  if (arm >= 1&&h.down<=0) {
    let lbl = h.rp?.state === 'drop' ? '펀치 회수 [V]' : h.rpCd > 0 ? `충전 ${Math.ceil(h.rpCd)}s` : `${MODS[1][arm][0].slice(0, 6)} [V]`;
    sks.push(`<button class="skbtn${arm >= 6 && arm <= 10 ? ' katana' : ''}${h.rpCd <= 0 ? ' ready' : ''}" data-do="skill:v">${lbl}</button>`);
  }
  if (h.down<=0&&G.gear[3] === 9) sks.push(`<button class="skbtn${h.legCd <= 0 ? ' ready' : ''}" data-do="skill:b">${h.legCd > 0 ? Math.ceil(h.legCd) + 's' : '점프팩 [B]'}</button>`);
  if (h.down<=0&&G.gear[3] === 12) sks.push(`<button class="skbtn${h.siege ? ' warn' : ' ready'}" data-do="skill:b">${h.siege ? '시즈 해제 [B]' : '시즈 [B]'}</button>`);
  if (h.down<=0&&G.gear[0] === 3) sks.push(`<button class="skbtn${h.orbCd <= 0 ? ' ready' : ''}" data-do="skill:n">${h.orbCd > 0 ? Math.ceil(h.orbCd) + 's' : '궤도포격 [N]'}</button>`);
  const skills=sks.join('');
  if($('skillRow').dataset.content!==skills) {
    $('skillRow').dataset.content=skills;$('skillRow').innerHTML=skills;
  }
  $('speedBtn').textContent = speed + 'x';
  $('pauseBtn').textContent = paused ? '▶' : '⏸';
  $('soundBtn').textContent = audioOn ? '🔊' : '🔇';
}

let lastBldCardKey = '';
function showBldCard(force) {
  $('bldCard').classList.toggle('placement',!!BLDS[tool]);
  if (tool && tool !== 'pilot' && BLDS[tool]) {
    let spec = BLDS[tool], ok = canPay(spec.cost);
    let key = 't|' + tool + '|' + (ok ? 1 : 0) + '|' + JSON.stringify(Object.keys(spec.cost).map(k => G.stock[k] || 0));
    if (!force && key === lastBldCardKey && !$('bldCard').hidden) return;
    lastBldCardKey = key;
    $('bldCard').hidden = false;
    $('bldCard').innerHTML = `<div class="bld-head"><div style="display:flex;align-items:center;gap:7px"><img src="${ART[spec.art]?.src || ''}" alt="" style="width:26px;height:26px;object-fit:contain"><b>${spec.name}</b><span class="badge ${ok ? 'done' : 'lock'}">${ok ? '건설 가능' : '자원 부족'}</span></div><button class="iconbtn" data-do="canceltool" title="선택 해제">✕</button></div>
      <p style="font-size:12px;color:#b8c8d2">${spec.desc}</p>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap"><small style="color:#8fa3b0">건설 비용</small>${costHtml(spec.cost)}</div>`;
    return;
  }
  let b = G.map.blds[selBld];
  if (!b) { $('bldCard').hidden = true; lastBldCardKey = ''; return; }
  let spec = BLDS[b.k], up = upgradeCost(b), recs = RECIPES[b.k], curRec = recs ? (b.rec || recs[0].id) : '';
  let hqAmt = (G.hqStock?.[curRec] || 0), rTier = HQ_REQ_TIERS[(G.hqReqLv || 0) + 1];
  const key=JSON.stringify([b.i,b.lv,Math.ceil(b.hp),b.max,curRec,hqAmt,G.hqReqLv,buildingInfo(b),
    Object.entries(up).map(([k,n])=>Math.min(G.stock[k],n)),rTier&&canPay(rTier.cost)]);
  if (!force && key === lastBldCardKey && !$('bldCard').hidden) return;
  lastBldCardKey = key;
  let recHtml = '';
  if (b.k === 'reqpad') {
    let curObj = recs.find(x => x.id === curRec) || recs[0];
    let curT = HQ_REQ_TIERS[G.hqReqLv || 0] || HQ_REQ_TIERS[0];
    let nextT = HQ_REQ_TIERS[(G.hqReqLv || 0) + 1];
    recHtml = `<div class="rec-box">
      <small style="color:#9eb3c0;font-size:11px">수신 요청 품목 · <b style="color:${curObj.col || '#6ef0ff'}">${curObj.name}</b> · 본국 보유: <b style="color:#ffe066">${curRec === 'off' ? '-' : (G.hqStock?.[curRec] || 0) + '개'}</b></small>
      <div class="rec-row">${recs.map(r => `<button class="rec-btn${r.id === curRec ? ' on' : ''}" data-do="setrec:${b.i},${r.id}">${r.short}</button>`).join('')}</div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:4px;border-top:1px solid rgba(120,160,180,.18);padding-top:4px">
        <small style="color:#7ef6ff;font-size:10.5px">전송 연구 ${curT.label}</small>
        ${nextT ? `<button class="rec-btn on" data-do="uphqreq" ${canPay(nextT.cost) ? '' : 'disabled'}>연구 Lv.${(G.hqReqLv || 0) + 1}</button>` : '<small style="color:var(--mint);font-size:10.5px">최대 연구 완료!</small>'}
      </div>
      ${nextT ? costHtml(nextT.cost) : ''}
    </div>`;
  } else if (recs) {
    let curObj = recs.find(x => x.id === curRec) || recs[0];
    recHtml = `<div class="rec-box"><small style="color:#9eb3c0;font-size:11px">생산 품목 선택 · <b style="color:${curObj.col || '#ffe066'}">${curObj.name}</b></small><div class="rec-row">${recs.map(r => `<button class="rec-btn${r.id === curRec ? ' on' : ''}" data-do="setrec:${b.i},${r.id}">${r.short || '자동'}</button>`).join('')}</div></div>`;
  }
  $('bldCard').hidden = false;
  $('bldCard').innerHTML = `<div class="bld-head"><b>${spec.name} Lv.${b.lv}</b><small>HP ${Math.ceil(b.hp)}/${b.max}</small><button class="iconbtn" data-do="closebld">✕</button></div>
    <div class="throughput">${buildingInfo(b)}</div>
    ${recHtml}
    ${b.lv < 3 ? costHtml(up) : '<small style="color:var(--mint)">최대 레벨 달성!</small>'}
    <div class="bld-acts">
      ${b.lv < 3 ? `<button class="btn primary tight" data-do="upbld:${b.i}" ${canPay(up) ? '' : 'disabled'}>레벨 업 (Lv.${b.lv + 1})</button>` : ''}
      ${b.hp < b.max ? `<button class="btn accent tight" data-do="fixbld:${b.i}">수리 (철판 2)</button>` : ''}
      <button class="btn danger tight" data-do="sellbld:${b.i}">철거 · 75%</button>
    </div>`;
}

// The fitting room always works with copies. Only explicit equip/research actions touch G.
let fit;
// Profiles alter only the preview. The ordering is shared by the outfitter and its render tests.
const outfits=[
  [2,[0,6,2,3,3,1,1,2,2,2],'h_none','s_none','d_none','궤도 순찰'],
  [4,[1,5,4,7,4,3,0,5,3,3],'h_none','s_off','d_none','강습 사수'],
  [1,[0,1,1,2,2,0,0,1,1,1],'h_none','s_off','d_none','채굴반'],
  [5,[2,4,5,11,6,4,0,6,4,4],'h_none','s_off','d_none','이온 정찰'],
  [4,[0,0,0,5,5,2,0,3,0,0],'cap1','s_off','d3','카페 산책'],
  [5,[0,7,0,6,6,1,2,4,0,0],'cap2','s_off','d5','하늘 정원'],
  [3,[0,2,2,8,4,3,0,5,0,0],'cap3','s_off','d2','야간 정비'],
  [5,[0,0,0,5,5,4,0,6,0,0],'h_none','s_off','d6','별의 항로']
];
function styleSlot(c,slot,id,g){
  c[slot]=id;
  if(slot==='dress'){c.hideDress=false;if(g[8])c.hideArmor=id!=='d_none';}
  if(slot==='head'){c.hideHat=false;if(g[9])c.hideHelmet=id!=='h_none';}
}
function fittingLayers(){
  const changed=Object.keys(LAYERS).some(k=>G.cosEq[k]!==fit.cos[k]);
  const c=fit.cos;
  return `<section class="f-layers" aria-label="장비와 스킨 표시 설정">
    <div>외형 표시 <small>숨겨도 성능은 유지돼.</small>${fitBtn('retain','표시 설정 저장',changed,!changed)}</div>
    <div>${Object.entries(LAYERS).map(([k,n])=>fitBtn('vis:'+k,n+' '+(c[k]?'숨김':'표시'),!c[k])).join('')}</div>
  </section>`;
}
function resetFit(fresh=false){
  fit={gear:[...G.gear],cos:{...G.cosEq},compare:false,xray:false,inspect:0,plates:false,stage:G.evo,face:fresh?1:fit?.face||1,
    tab:fresh?'dress':fit?.tab||'dress',zoom:fresh?false:!!fit?.zoom,walk:false,attack:-10,hit:-12,clock:0,set:-1,results:[]};
  if(fresh||bodySlot===6&&!closeWeapon(fit.gear[1]))bodySlot=1;
}
const trying=()=>fit.stage!==G.evo||G.gear.some((v,i)=>fit.gear[i]!==v)||Object.keys(G.cosEq).some(k=>G.cosEq[k]!==fit.cos[k]);
const catNames={dress:'의상',head:'모자 · 장식',scarf:'머플러',aura:'등 장식'};
const fitThumb=(id,label='기본')=>ART[id]?.src?`<img src="${ART[id].src}" alt="">`:`<em>${label}</em>`;
function fitBtn(act,label,on=false,no=false,cn=''){
  return `<button type="button" data-do="fit:${act}" class="${on?'chosen ':''}${cn}" ${no?'disabled':''}>${label}</button>`;
}
function handleFit(action,key){
  if(!fit||!['alice','gacha'].includes(modal))return;
  const g=fit.gear,j=+key;
  switch(action){
    case 'actual':resetFit();break;
    case 'vis':
      if(!Object.hasOwn(LAYERS,key))return;
      fit.cos[key]=!fit.cos[key];break;
    case 'retain':
      for(const k of Object.keys(LAYERS))G.cosEq[k]=fit.cos[k];
      save();updateHUD();toast('표시 설정만 저장했어. 장비와 성능은 그대로야.');break;
    case 'mode':modal=key==='cos'?'gacha':'alice';$('modalBody').scrollTop=0;$('modalWrap').dataset.name=modal;break;
    case 'compare':
      if(modal!=='alice'||![3,4,7,8].includes(bodySlot))return;
      fit.compare=!fit.compare;fit.inspect=0;fit.plates=bodySlot===8;break;
    case 'inspect':
      if(!fit.compare||![0,1,2].includes(j))return;
      fit.inspect=j;break;
    case 'layer':
      if(!fit.compare)return;
      fit.plates=key==='plate';break;
    case 'xray':
      if(!fit.compare)return;
      fit.xray=!fit.xray;break;
    case 'view':fit.face*=-1;return;
    case 'walk':fit.walk=!fit.walk;break;
    case 'zoom':fit.zoom=!fit.zoom;break;
    case 'swing':fit.attack=fit.clock;return;
    case 'impact':if(shieldFor(g).max)fit.hit=fit.clock;return;
    case 'stage':
      if(!Number.isInteger(j)||j<0||j>5)return;
      fit.stage=j;
      if(!j){fit.gear=Array(SLOTS.length).fill(0);bodySlot=1;}
      fit.set=-1;
      break;
    case 'set':{
      fit.zoom=false;
      const n=(fit.set+1)%outfits.length;
      const [stage,profile,head,scarf,dress]=outfits[n];
      fit.set=n;fit.stage=stage;fit.gear=[...profile];fit.lastShield=0;
      fit.cos={head,scarf,dress,aura:'a_none',hideArmor:false,hideHelmet:false,hideHat:false,hideDress:false};
      bodySlot=1;fit.hit=-12;break;
    }
    case 'slot':if(!MODS[j]||(j===6&&!closeWeapon(g[1])))return;bodySlot=j;
      if(fit.compare&&(j===4||j===8))fit.plates=j===8;
      break;
    case 'try':
      fit.set=-1;
      if(!MODS[bodySlot]?.[j]||bodySlot===6&&!closeWeapon(g[1]))return;
      if(j&&!fit.stage)fit.stage=1;
      g[bodySlot]=j;
      if(fit.compare&&(bodySlot===4||bodySlot===8))fit.plates=bodySlot===8;
      if(j&&bodySlot===8)fit.cos.hideArmor=false;
      if(j&&bodySlot===9)fit.cos.hideHelmet=false;
      if(bodySlot===1){
        if(!closeWeapon(j)){fit.lastShield=g[6]||fit.lastShield;g[6]=0;}
        else if(!g[6])g[6]=fit.lastShield||G.parkedShield||0;
      }
      if(bodySlot===6){fit.lastShield=j;fit.hit=-12;}
      break;
    case 'ctab':if(!Object.hasOwn(catNames,key))return;fit.tab=key;break;
    case 'cos':{
      const item=COSMETICS.find(c=>c.id===key);if(!item)return;
      fit.set=-1;styleSlot(fit.cos,item.slot,item.id,g);fit.tab=item.slot;
      if(!fit.stage&&item.slot==='dress'&&item.id!=='d_none')fit.stage=1;break;
    }
    case 'lab':labTab='part';openModal('lab');return;
    default:return;
  }
  if(modal!=='alice'||![3,4,7,8].includes(bodySlot)||action==='set'||action==='stage'&&!j)fit.compare=false;
  if(!fit.compare)fit.xray=false;
  renderModal();
}
// Show mechanical construction, surface and armor in matching poses without
// altering the preview loadout, wardrobe toggles or save data.
function comparisonParts(){
  const stage=fit.stage||1,frame=fit.gear[7],skin=fit.gear[4]||1;
  const bare=[0,0,0,fit.gear[3],0,fit.gear[5],0,frame,0,0],clad=[...bare];
  clad[4]=skin;
  if(fit.plates)clad[8]=fit.gear[8]||2;
  const slot=fit.plates?8:4;
  const labels=[fit.inspect===2?'하체 골조':MODS[7][frame][0],MODS[slot][clad[slot]][0]+(fit.gear[slot]?'':' 예시')];
  return {stage,bare,clad,labels};
}
function comparisonStage(){
  const {stage,labels}=comparisonParts();
  return `<section class="f-stage">
    <div class="f-window f-compare">
      <canvas id="mannequin" width="800" height="640" aria-label="${labels.join(' / ')}"></canvas>
      <div class="f-comp-title"><b>MK.0${stage}</b><span>${fitBtn('layer:skin','외피',!fit.plates)}${fitBtn('layer:plate','갑옷',fit.plates)}</span></div>
      <div class="f-comp-labels"><span>${labels[0]}</span><span>${labels[1]}</span></div>
    </div>
    <div class="f-controls">${fitBtn('view','방향 전환')}${fitBtn('walk',fit.walk?'정지':'걷기',fit.walk)}${fitBtn('xray',fit.xray?'겹치기 끄기':'겹쳐 보기',fit.xray)}</div>
    <div class="f-controls">${['전신','상체 확대','하체 확대'].map((name,i)=>fitBtn('inspect:'+i,name,fit.inspect===i)).join('')}${fitBtn('compare','장착 모습',false,false,'f-return')}</div>
  </section>`;
}
let xrayBuffer;
function drawComparison(c,w,h){
  const {stage,bare,clad}=comparisonParts();
  const style={head:'h_none',scarf:'s_off',dress:'d_none',aura:'a_none'};
  const mv={face:fit.face,moving:fit.walk,phase:fit.clock*9,time:fit.clock};
  const scope=fit.inspect;
  function drawColumn(ctx,i,gear){
    const pose=getPose(stage,gear,mv);
    const size=scope===1?Math.min(w*.42/156,h*.625/154):scope===2?Math.min(w*.422/180,h*.626/296):Math.min(h*.644/pose.height,w*.404/311);
    ctx.save();
    ctx.beginPath();ctx.rect(w*.5*i,h*.186,w*.5,h*.69);ctx.clip();
    const mid=scope===1?61:scope===2?242:pose.sole-pose.height*.5;
    ctx.translate(w*(.25+i*.5),h*.529);ctx.scale(size*fit.face,size);ctx.translate(0,-mid);
    if(scope===1)drawTorso(ctx,stage,pose,gear,style,fit.clock);
    else if(scope===2){
      lowerRig(ctx,stage,pose,bodyLayers(gear,style));
      ctx.translate(pose.shift,PELVIS+pose.bob);ctx.rotate(pose.lean);ctx.translate(0,-PELVIS);
      drawTorso(ctx,stage,pose,gear,style,fit.clock);
    }else{
      ctx.translate(0,pose.sole);drawAlice(ctx,stage,gear,style,pose.height,mv);
    }
    ctx.restore();
  }
  drawColumn(c,0,bare);drawColumn(c,1,clad);
  if(fit.xray){
    xrayBuffer??=document.createElement('canvas');
    if(xrayBuffer.width!==w||xrayBuffer.height!==h){xrayBuffer.width=w;xrayBuffer.height=h;}
    const mask=xrayBuffer.getContext('2d');mask.clearRect(0,0,w,h);drawColumn(mask,1,bare);
    c.save();c.globalCompositeOperation='source-atop';c.globalAlpha=.70;c.drawImage(xrayBuffer,0,0);c.restore();
  }
}

function fitStage(){
  if(fit.compare&&modal==='alice'&&[3,4,7,8].includes(bodySlot))return comparisonStage();
  const g=fit.gear,sh=shieldFor(g),trial=trying();
  return `<section class="f-stage">
    <div class="f-window">
      <canvas id="mannequin" aria-label="앨리스 장착 모습" width="800" height="640"></canvas>
      <div class="f-tag"><strong>MK.0${fit.stage}</strong><span>${fit.set>=0?outfits[fit.set][5]+' · 미리보기':trial?'미리보기':'현재 장비'}</span></div>
      ${fitBtn('actual','현재로',false,!trial,'f-reset')}
      ${fitBtn('zoom',fit.zoom?'전체 보기':'확대',fit.zoom,false,'f-zoom')}
      <div class="f-spec"><span>HP ${hullCap(fit.stage,g)}</span>${suitDR(g)?`<span>피해 −${Math.round(suitDR(g)*100)}%</span>`:''}${sh.max?`<span id="fitShield">SP ${sh.max}</span>`:''}</div>
    </div>
    <div class="f-controls">${fitBtn('view','방향 전환')}${fitBtn('walk',fit.walk?'정지':'걷기',fit.walk)}${fitBtn('swing',g[1]===1||g[1]===2?'펀치 발사':'공격')}${sh.max?fitBtn('impact','피격 테스트',false,false,'test-hit'):''}</div>
    <div class="f-mk">${EVO_NAMES.map((v,i)=>fitBtn('stage:'+i,`<small>0${i}</small>`,fit.stage===i)).join('')}${fitBtn('set','추천 코디 ›',false,false,'f-set')}</div>
  </section>`;
}
function fitGear(){
  const g=fit.gear,slot=bodySlot,j=g[slot],m=MODS[slot][j],own=!j||G.owned[slot+'-'+j],active=G.gear[slot]===j;
  const req=partReq(slot,j),tier=partTier(slot,j);
  const locked=G.evo<1?'MK.01 진화 필요':!partReqMet(slot,j)?MODS[req[0]][req[1]][0]+' 연구 필요':!tierOpen(tier)?'연구 티어 T'+tier+' 필요':'';
  const order=slot===1?[0,6,7,8,9,10,11,1,2,3,4,5]:MODS[slot].map((_,i)=>i);
  const shieldLocked=slot===6&&!closeWeapon(G.gear[1]);
  const captions=['탄도 스코프는 눈앞에 홀로그램 조준경을 띄우고, 상위 관제기는 호위 드론을 전개해.','카타나와 충격 너클을 들면 쉴드 슬롯이 열려.','의체 내부에 장착하는 동력 코어야. 외형을 가리지 않고 충전과 생산 능력을 높여.','내부 구동계 골조를 골라. 외피나 갑옷을 입히면 각 세트의 일체형 외형이 표시돼.','팔과 손, 허리부터 발끝까지 같은 소재로 매끈하게 감싸. 단계마다 HP가 10 올라가.','단안은 한쪽만 켜져. 양안부터 두 눈의 색이 함께 바뀌어.','쉴드가 먼저 피해를 흡수해. 충전 중에 무기를 바꿔도 잔량은 같아.','상체와 관절을 잇는 골조야. 외피와 의상을 벗기면 구조가 보여.','상체와 하체 장갑을 일체형 세트로 함께 표시해. 숨겨도 방어 성능은 유지돼.','투구를 숨기면 머리 장식이 보여. 광학 센서와 별도로 장착해.'];
  return `<div class="f-slots">${[1,6,7,3,4,0,5,2,8,9].map(i=>{
    const off=i===6&&!closeWeapon(g[1]);
    const hidden=(i===8&&fit.cos.hideArmor||i===9&&fit.cos.hideHelmet)&&g[i];
    const text=off?'근접 전용':(hidden?'숨김 · ':'')+MODS[i][g[i]][0];
    return fitBtn('slot:'+i,`<span>${({0:'관제 장치',3:'하체',5:'센서',7:'상체',8:'갑옷'})[i]||SLOTS[i]}</span><small>${text}</small>`,slot===i,off);
  }).join('')}</div>
  ${[3,4,7,8].includes(slot)?`<div class="f-caption f-compare-tip">
      <span>${fit.compare?(g[fit.plates?8:4]?'왼쪽은 골조, 오른쪽은 장착 예시야. 아래에서 부품을 바꿔 봐.':fit.plates?'갑옷을 고르기 전에는 궤도 EVA 슈트로 보여 줘.':'외피를 고르기 전에는 합금 외피로 보여 줘.'):captions[slot]}</span>
      ${fit.compare?'':fitBtn('compare','전신 비교',false,false,'f-measure')}
    </div>`:`<div class="f-caption">${captions[slot]}</div>`}
  ${!fit.compare&&(slot===8||slot===9)?fittingLayers():''}
  <div class="f-strip" id="fitShelf">${order.map(k=>{
    const art=partArt(slot,k),known=!k||G.owned[slot+'-'+k];
    return fitBtn('try:'+k,`${fitThumb(art,k?'T'+partTier(slot,k):'기본')}<small>${MODS[slot][k][0]}</small><i>${G.gear[slot]===k?'장착 중':known?'보유':'T'+partTier(slot,k)+' 연구'}</i>`,j===k);
  }).join('')}</div>
  <div class="f-detail"><div><b>${m[0]}</b><p>${m[2]}</p>
  ${own?'':costHtml(m[1])}${!own&&locked?`<small class="f-warn">${locked}</small>`:''}
  ${shieldLocked?'<small class="f-warn">먼저 실제 근접 무기를 장착해 줘.</small>':''}</div>
  ${active?'<b class="f-on">장착 중</b>':own?`<button class="btn primary" data-do="equip:${slot}:${j}" ${shieldLocked?'disabled':''}>${j?'장착':'해제'}</button>`:
  `<button class="btn primary" data-do="respart:${slot}:${j}" ${locked||!canPay(m[1])?'disabled':''}>연구</button>`}</div>`;
}
function fitEvolve(){
  let n=G.evo+1;
  return `<div class="f-evo"><div><strong>${n<=5?'MK.0'+G.evo+' → 0'+n+'　'+EVO_NAMES[n]:'MK.05　최종 진화 완료'}</strong>
    ${n<=5?costHtml(EVO_COSTS[n]):`<p>${EVO_LINES[5]}</p>`}</div>
    ${n<=5?`<button class="btn accent" data-do="evolve" ${canPay(EVO_COSTS[n])?'':'disabled'}>진화</button>`:''}</div>`;
}
function fitWardrobe(){
  const tab=fit.tab,Eq=fit.cos[tab],sel=COSMETICS.find(k=>k.id===Eq),owned=G.cosOwned[Eq],on=G.cosEq[tab]===Eq;
  const covered=(tab==='dress'&&(fit.cos.hideDress||fit.gear[8]&&!fit.cos.hideArmor))||(tab==='head'&&(fit.cos.hideHat||fit.gear[9]&&!fit.cos.hideHelmet));
  return `${fittingLayers()}<div class="f-controls">${Object.entries(catNames).map(([k,v])=>fitBtn('ctab:'+k,v,k===tab)).join('')}</div>
    <div class="f-strip f-colors" id="fitShelf">${COSMETICS.filter(v=>v.slot===tab).map(v=>fitBtn('cos:'+v.id,`${fitThumb(v.id,'해제')}<small>${v.name}</small><i class="${v.rar}">${G.cosEq[tab]===v.id?'착용 중':G.cosOwned[v.id]?'보유':v.rar+' · 미보유'}</i>`,v.id===Eq)).join('')}</div>
    <div class="f-detail"><div><b>${sel.name}</b><p>${sel.desc}${covered?' · 표시 설정에 가려져 있어.':''}${!G.evo&&tab==='dress'?' · MK.01부터 보여. 지금도 착용 예약은 가능해.':''}</p></div>
      ${on?'<b class="f-on">착용 중</b>':owned?`<button data-do="eqcos:${tab}:${Eq}" class="btn primary">${['d_none','h_none','a_none','s_off'].includes(Eq)?'해제':'착용'}</button>`:'<small>미리보기</small>'}</div>
    <div class="f-draw"><div><b>${G.pt} PT</b><span>${10-G.pity}회 이내 SR 이상</span></div>
      <div class="f-controls">
        <button data-do="convscrap" ${G.scrap<10?'disabled':''}>스크랩 ${G.scrap}<small>10개 → 20 PT</small></button>
        <button data-do="pull:1" ${G.pt<100?'disabled':''}>1회 뽑기<small>100 PT</small></button>
        <button data-do="pull:5" class="chosen" ${G.pt<450?'disabled':''}>5회 뽑기<small>450 PT</small></button>
      </div>
      ${fit.results.length?`<div class="f-results">${fit.results.map(({pick,dup})=>fitBtn('cos:'+pick.id,`${fitThumb(pick.id)}<small>${dup?'+50 PT':'NEW'}</small>`)).join('')}</div>`:''}
      <details><summary>보급 확률과 포인트</summary><p>R 56% · SR 30% · SSR 14%. 9회 연속 R이면 다음 1회는 SR 65%, SSR 35%. 중복은 50 PT를 돌려줘. 4회 연속 중복되면 해당 등급의 미보유품을 우선해. 기지에서 생산한 자원은 본국에 1개 이송할 때마다 1 PT를 받아.</p></details>
    </div>`;
}
function showHangar(title,body,isCos){
  if(!fit)resetFit(true);
  title.textContent='A.L.I.C.E.　'+(isCos?'꾸미기':'개조실');
  const top=body.scrollTop,old=body.querySelector('#fitShelf')?.scrollLeft||0;
  body.innerHTML=`<div class="f-wrap">
      ${fitStage()}
      <section class="f-editor">
        <nav>${fitBtn('mode:arm','장비 개조',!isCos)}${fitBtn('mode:cos','꾸미기',isCos)}${fitBtn('lab','파츠 연구 ↗')}</nav>
        ${isCos?fitWardrobe():fitGear()+fitEvolve()}
      </section>
    </div>`;
  body.scrollTop=top;
  const strip=body.querySelector('#fitShelf'),sel=strip?.querySelector('.chosen');
  if(strip&&sel){
    strip.scrollLeft=old;
    const left=sel.offsetLeft,right=left+sel.offsetWidth;
    if(left<old||right>old+strip.clientWidth)strip.scrollLeft=Math.max(0,left-(strip.clientWidth-sel.offsetWidth)/2);
  }
}

// A visual hit rehearsal. This clock runs only on the mannequin, never on the map.
function drawFittingRoom(t){
  const canvas=$('mannequin');if(!canvas?.getContext||!fit)return;
  const bounds=canvas.getBoundingClientRect?.();
  const width=bounds?.width||400,height=bounds?.height||330,res=Math.max(1,Math.min(2.5,860/Math.max(width,height)));
  const w=Math.round(width*res),h=Math.round(height*res);
  if(!w||!h)return;
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const c=canvas.getContext('2d'),g=fit.gear,arm=g[1],sh=shieldFor(g);
  c.clearRect(0,0,w,h);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  fit.clock=t;
  if(fit.compare&&modal==='alice'&&[3,4,7,8].includes(bodySlot)){
    drawComparison(c,w,h);return;
  }
  const dt=t-fit.attack,attack=clamp(1-dt/.53,0,1),swing=Math.sin(Math.PI*attack),
    dtHit=t-fit.hit,shot=sh.max?Math.max(0,.29-dtHit):0;
  const normal=Math.min(h*(fit.cos.head==='h_halo'?.69:.751),w*(isBlade(arm)||muzzleProfiles[arm] ? .66 : .73));
  const z=fit.zoom?Math.min(h*1.39,w*1.22):normal;
  const x=w*.5-fit.face*z*(muzzleProfiles[arm] ? .11 : isBlade(arm) ? .066 : 0);
  const y=fit.zoom?(bodySlot===3&&modal==='alice'?h*.93:z+h*.117):h*.896;
  c.save();
  c.translate(x,y);
  for(const [rx,ry,col] of [[.59,.086,'#7fded74c'],[.65,.105,'#79dbde2e'],[.385,.059,'#71ecff30']]){
    c.beginPath();c.ellipse(0,0,z*rx,z*ry,0,0,Math.PI*2);c.strokeStyle=col;c.lineWidth=1.2*res;c.stroke();
  }
  c.fillStyle='#06131aad';c.beginPath();c.ellipse(0,0,z*.289,z*.054,0,0,Math.PI*2);c.fill();
  c.scale(fit.face,1);
  if(g[0]>=2){
    item(c,'mp_dr',-z*.535,-z*(.73+.04*Math.sin(t*2)),z*.245);
    if(g[0]===3)item(c,'mp_dr',-z*.54,-z*(.22+.04*Math.sin(t*2+.5)),z*.224);
  }
  const firing=(arm===1||arm===2)&&dt>=.12&&dt<.73;
  const preview={face:fit.face,moving:fit.walk,phase:t*9,attack,ang:-.09,time:t,rocket:firing};
  drawAlice(c,fit.stage,g,fit.cos,z,preview);
  if(firing){
    const pose=getPose(fit.stage,g,preview),v=z/pose.height;
    const flight=Math.sin(Math.PI*(dt-.12)/.61);
    c.save();c.scale(v,v);
    const gap=Math.min(fit.face<0?93:151,Math.max(0,(w*.5/v)-pose.tip.x-pose.span*.5-6));
    c.translate(pose.tip.x+gap*flight,pose.tip.y-pose.sole-35*flight);
    drawGlow(c,-pose.span*.42,3,42,'#7affffbd');
    item(c,(fit.face<0?'backFist':'rocket')+arm,0,0,pose.span,.5,.5,pose.tilt);c.restore();
  }
  if(attack>.28&&attack<.95&&muzzleProfiles[arm]){
    const {tip,height,sole}=getPose(fit.stage,g,preview);
    drawGlow(c,tip.x*z/height,(tip.y-sole)*z/height,z*.101,'#98fcffdb');
  }
  if(shot>0)showImpact(c,{shieldFlash:shot,hullFlash:0,impact:-.33},0,-z*.48,z,g[6]);
  if(sh.max){
    const node=$('fitShield');
    const value=Math.round(sh.max*clamp(.3+Math.max(0,dtHit-sh.delay)*sh.rate/sh.max,0,1));
    const label='SP '+value+(value===sh.max?'':dtHit<sh.delay?' · '+Math.ceil(sh.delay-dtHit)+'s':' ↑');
    if(node&&node.textContent!==label)node.textContent=label;
  }
  c.restore();
}


function openModal(name) {
  if(name==='alice'||name==='gacha'){resetFit(true);if(name==='gacha')fit.tab='dress';}
  keysDown.clear(); clearGesture(); modal=name; $('modalBody').scrollTop=0;
  $('modalWrap').dataset.name=name;
  for(const id of ['topbar','dock','waveCard','pauseFlag','zoomPad','bldCard','miniWrap']) $(id).inert=true;
  renderModal(); $('modalWrap').hidden=false; $('modalWrap').querySelector('button:not([disabled])')?.focus();
}
function closeModal() {
  for(const id of ['topbar','dock','waveCard','pauseFlag','zoomPad','bldCard','miniWrap']) $(id).inert=false;
  keysDown.clear();modal = ''; $('modalWrap').hidden = true; }

function renderModal() {
  if(!modal)return;
  const body=$('modalBody'),top=body.scrollTop;
  const offset=Array.from(body.querySelectorAll('.pchain'),el=>el.scrollLeft);
  const bulk=['bulkRate','bulkMin'].map(id=>$(id)?.value);
  fillModal();
  if(modal==='lab') {
    body.querySelectorAll('.pchain').forEach((el,i)=>{el.scrollLeft=offset[i]||0;});
    body.scrollTop=top;
  }
  if(modal==='hqcfg') ['bulkRate','bulkMin'].forEach((id,i)=>{if(bulk[i]!=null)$(id).value=bulk[i];});
}
function fillModal() {
  if (!modal) return;
  let title = $('modalTitle'), body = $('modalBody');
  if(modal==='guide'){title.textContent='작전 수첩';body.innerHTML=guide();return;}
  if (modal === 'alice') {
    showHangar(title,body,false);
  } else if (modal === 'lab') {
    title.textContent = '🔬 연구실 (설비 성능 & 파츠)';
    let groups = [
      { cls: 'common', title: '갑옷 · 투구 · 골조 · 센서 · 동력원 · 구동계 · 외피', sub: '안구 5단계 · 고급 핵융합 동력원 5단계 · 인공근육 구동계 6단계 · 메타물질/직조 피부 외피 6단계', br: [
        { s: 8, l: '동체 갑옷 · 의체 피해 감소', list:[1,2,3,4] },
        { s: 9, l: '투구 · 최대 HP', list:[1,2,3,4] },
        { s: 7, l: '상체 프레임 · 내부 골조와 최대 HP', list:[1,2,3,4,5,6] },
        { s: 5, l: '안구 · 광학 개조 (단안→양안→정밀→스마트→슈퍼)', list: [1, 2, 3, 4] },
        { s: 2, l: '동력원 (연료전지→리튬→핵분열로[U-235]→중수소→헬륨-3 핵융합로)', list: [1, 2, 3, 4, 5] },
        { s: 3, l: '하체 · 구동계 (유압→강화유압→엑추에이터→고성능→인공근육→나노인공근육)', list: [1, 2, 3, 4, 5, 6] },
        { s: 4, l: '외피 · 피부 소재 (합금→초합금→고장력→메타물질[인간 피부]→직조 피부→강화 직조 피부)', list: [1, 2, 3, 4, 5, 6] }
      ] },
      { cls: 'ranged', title: '원거리계 테크트리', sub: '로켓·레이저·레일건 무장 + 화력 관제 장치(안구와 공존) + 포격 하체', br: [{ s: 1, l: '팔 · 원거리 무장', list: [1, 2, 3, 4, 5] }, { s: 0, l: '머리 · 화력 관제 장치 (선행: 양안 센서)', list: [1, 2, 3] }, { s: 3, l: '하체 · 포격 지원', list: [10, 11, 12] }] },
      { cls: 'melee', title: '근거리계 테크트리', sub: '카타나 참격 · 보호 쉴드 · 돌격 매니퓰레이터/점프팩', br: [{ s: 1, l: '팔 · 카타나 무장', list: [6, 7, 8, 9, 10] }, { s: 1, l: '권격 무장', list:[11] }, { s: 6, l: '충전식 쉴드 · 카타나 또는 너클 전용', list: [1,2,3] }, { s: 3, l: '하체 · 돌격 기동', list: [7, 8, 9] }] }
    ];
    let chain = (s, list) => list.map((j, pos) => {
      let [name, cost, desc] = MODS[s][j], own = !!G.owned[s + '-' + j], req = partReq(s, j), evoOk = G.evo >= 1, pt = partTier(s, j), tOk = tierOpen(pt), keyP = isKeyPart(s, j), ok = evoOk && tOk && partReqMet(s, j), pa = partArt(s, j);
      let reqMsg = !evoOk ? '선행: MK.01 진화 필요' : (req && !partReqMet(s, j) ? `선행: ${MODS[req[0]][req[1]][0]}` : '');
      return (pos ? `<div class="parr${ok ? ' lit' : ''}">→</div>` : '') + `<div class="pnode ${own ? 'done' : ok ? 'avail' : 'lock'}">
        <div class="pnode-top">${pa && ART[pa] ? `<img src="${ART[pa].src}" alt="">` : ''}<b>${name}</b> <span class="badge ${tOk ? 'done' : 'lock'}">T${pt}</span>${keyP ? ' <span class="badge" style="background:#3a2b10;color:#ffe066;border:1px solid #d4a644">★핵심</span>' : ''}</div>
        <p>${desc}</p>
        ${reqMsg ? `<small style="color:#ff9e82">${reqMsg}</small>` : ''}
        ${own ? (s===6&&!closeWeapon(G.gear[1])?'<span class="badge lock">근접 무장 필요</span>':G.gear[s]===j?'<span class="badge done" style="margin-top:auto">장착 중</span>':`<button class="btn primary tight" style="margin-top:auto" data-do="equip:${s}:${j}">바로 장착</button>`) : `<div style="margin-top:auto">${costHtml(cost)}<button class="btn primary tight" style="margin-top:5px;width:100%" data-do="respart:${s}:${j}" ${ok && canPay(cost) ? '' : 'disabled'}>연구</button></div>`}
      </div>`;
    }).join('');
    let evoLockBanner = G.evo < 1 ? `<div style="background:#332419;border:1px solid #d99b3d;border-radius:8px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><span style="color:#ffe2a8;font-size:12.5px"><b>🔒 MK.01 인간형 진화 필요</b> — 깡통 로봇 상태에서는 안구·로켓 펀치 등 파츠를 장착할 수 없어. 먼저 MK.01로 진화시켜 줘!</span><button class="btn accent tight" data-do="modal:alice">앨리스 진화하기 →</button></div>` : '';
    let mT = maxOpenTier();
    let tierBar = [1, 2, 3, 4].map(t => {
      let op = tierOpen(t), chks = tierChecks(t);
      return `<div style="flex:1;min-width:120px;background:${op ? 'rgba(42,84,96,.38)' : 'rgba(18,22,28,.65)'};border:1px solid ${op ? 'var(--cyan)' : '#3a4652'};border-radius:7px;padding:5px 7px">
        <div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:11.5px;color:${op ? 'var(--cyan)' : '#8fa0ad'}">T${t}</b><span class="badge ${op ? 'done' : 'lock'}">${op ? '해금' : '잠김'}</span></div>
        ${t === 1 ? '<small style="font-size:10px;color:#b8c8d2">기초 개척 (기본)</small>' : chks.map(c => `<div style="font-size:9.5px;color:${c.ok ? '#6ef0b2' : '#9fb0bc'}">${c.ok ? '✓' : '·'} ${c.label}</div>`).join('')}
      </div>`;
    }).join('');
    let topNav = `<div style="display:flex;gap:6px;margin-bottom:8px">
      <button class="btn tight" style="flex:1;border-color:var(--amber);color:var(--amber)" data-do="modal:alice">← 🤖 앨리스 개조 화면</button>
      <button class="btn primary tight" style="flex:1" data-do="modal:lab">🔬 연구</button>
    </div>`;
    let tierBox = `<div class="rec-box" style="margin-bottom:8px;border-color:rgba(110,240,255,.45)">
      <div style="display:flex;justify-content:space-between;align-items:center"><b style="color:var(--cyan);font-size:12.5px">📊 통합 연구 티어 (현재 최대 T${mT})</b><small style="color:#9eb3c0;font-size:10.5px">★핵심 기술 연구 시 다음 티어 해금</small></div>
      <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:5px">${tierBar}</div>
    </div>`;
    let subTabs = `<div style="display:flex;gap:6px;margin-bottom:10px">
      <button class="btn ${labTab === 'fac' ? 'primary' : ''} tight" style="flex:1" data-do="labtab:fac">🏭 설비 연구</button>
      <button class="btn ${labTab === 'part' ? 'primary' : ''} tight" style="flex:1" data-do="labtab:part">🤖 파츠 연구</button>
    </div>`;
    let contentHtml = '';
    if (labTab === 'fac') {
      let cards = Object.entries(FAC_TECH).map(([id, ft]) => {
        let lv = facLv(id), isMax = lv >= ft.max, cost = isMax ? null : facCost(id, lv);
        let nt = isMax ? 0 : facNextTier(lv), tOk = isMax || tierOpen(nt);
        let isKey = (id === 'prod' && lv < 3) || (id === 'turret' && (lv === 0 || lv === 2));
        return `<div class="inv-row" style="align-items:center;gap:8px;padding:7px 9px;opacity:${tOk ? 1 : 0.72}">
          <div style="flex:1;min-width:0"><b>${ft.name} <span class="badge ${isMax ? 'done' : 'lock'}">Lv.${lv}/${ft.max}</span> ${!isMax ? `<span class="badge ${tOk ? 'done' : 'lock'}">T${nt}</span>` : ''} ${isKey && !isMax ? '<span class="badge" style="background:#3a2b10;color:#ffe066;border:1px solid #d4a644">★핵심</span>' : ''}</b><br><small style="color:#a8bac4">${ft.desc}</small>${!isMax ? costHtml(cost) : ''}</div>
          ${isMax ? '<span class="badge done">MAX</span>' : !tOk ? `<span class="badge lock">🔒 T${nt}</span>` : `<button class="btn primary tight" data-do="upfac:${id}" ${canPay(cost) ? '' : 'disabled'}>강화</button>`}
        </div>`;
      }).join('');
      let rLv = G.hqReqLv || 0, rNext = HQ_REQ_TIERS[rLv + 1], rnt = rNext ? reqNextTier(rLv) : 0, rtOk = !rNext || tierOpen(rnt);
      let reqRow = `<div class="inv-row" style="align-items:center;gap:8px;padding:7px 9px;opacity:${rtOk ? 1 : 0.72}">
        <div style="flex:1;min-width:0"><b>자원 요청 장치 전송률 <span class="badge ${!rNext ? 'done' : 'lock'}">Lv.${rLv}/4</span> ${rNext ? `<span class="badge ${rtOk ? 'done' : 'lock'}">T${rnt}</span>` : ''} ${rLv === 0 ? '<span class="badge" style="background:#3a2b10;color:#ffe066;border:1px solid #d4a644">★핵심</span>' : ''}</b><br><small style="color:#a8bac4">${HQ_REQ_TIERS[rLv].label}</small>${rNext ? costHtml(rNext.cost) : ''}</div>
        ${!rNext ? '<span class="badge done">MAX</span>' : !rtOk ? `<span class="badge lock">🔒 T${rnt}</span>` : `<button class="btn primary tight" data-do="uphqreq" ${canPay(rNext.cost) ? '' : 'disabled'}>강화</button>`}
      </div>`;
      contentHtml = `<div class="rec-box" style="border-color:rgba(244,188,88,.45)">
        <b style="color:var(--amber);font-size:13px">🏭 설비 성능 연구 (티어 연동)</b>
        <div style="display:flex;flex-direction:column;gap:5px;margin-top:4px">${cards}${reqRow}</div>
      </div>`;
    } else {
      contentHtml = evoLockBanner + groups.map(gr => `<div class="tgroup ${gr.cls}"><div class="tg-head"><h3>${gr.title}</h3><small>${gr.sub}</small></div><div class="tg-trunk">${gr.br.map(b => `<div><small style="color:var(--amber);font-weight:700">${b.l}</small><div class="pchain">${chain(b.s, b.list)}</div></div>`).join('')}</div></div>`).join('');
    }
    body.innerHTML = topNav + tierBox + subTabs + contentHtml;
  } else if (modal === 'gacha') {
    showHangar(title,body,true);
  } else if (modal === 'hqcfg') {
    title.textContent = `🏛 Stage ${G.stage + 1} 전초기지 · 본국 이송 설정`;
    if (!G.exportRules) G.exportRules = {};
    if (!G.exportRules[G.stage]) G.exportRules[G.stage] = {};
    let stR = G.exportRules[G.stage];
    const {gross,net:prod}=forecast();
    let rows = HQ_ITEMS.map(k => {
      let rl = stR[k] || { rate: 0, min: 0 };
      let pr=prod[k]||0, receiving=isReceiving(G.map,k);
      return `<tr>
        <td><div class="hq-name"><img src="${ART[RES[k].art]?.src || ''}" alt=""><b>${shortRes(k)}</b></div>${receiving?'<small class="mid">수신 우선</small>':''}</td>
        <td class="hq-num">${gross[k].toFixed(2)}</td>
        <td class="hq-num ${pr>0?'good':pr<0?'bad':''}">${pr>0?'+':''}${pr.toFixed(2)}</td>
        <td style="text-align:right;color:#dceaf2">${G.stock[k] || 0}</td>
        <td style="text-align:right;color:#ffe066">${G.hqStock?.[k] || 0}</td>
        <td style="text-align:right"><input class="hq-inp" aria-label="${RES[k].name} 초당 이송량" type="number" step="0.1" min="0" max="99" value="${rl.rate || 0}" data-hq-k="${k}" data-hq-f="rate"></td>
        <td style="text-align:right"><input class="hq-inp" aria-label="${RES[k].name} 최소 보유" type="number" step="1" min="0" max="99999" value="${rl.min || 0}" data-hq-k="${k}" data-hq-f="min"></td>
      </tr>`;
    }).join('');
    body.innerHTML = `<div class="rec-box" style="margin-bottom:8px;gap:6px">
      <div class="hq-info"><b>다음 60초의 초당 생산 예측</b>　순생산은 공장 소비를 뺀 값이야. 수작업과 본국 수신은 제외해. 자동 설정은 지금의 순생산에서 0.1 단위로 내림하고 아래 최소 재고를 적용해. 수신 중인 품목은 이송을 보류해.</div>
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;border-top:1px solid rgba(120,160,180,.18);padding-top:6px">
        <small style="color:#9eb3c0">일괄:</small>
        <input id="bulkRate" class="hq-inp" style="width:56px" type="number" step="0.1" min="0" max="99" value="0.5" title="일괄 초당 이송량">
        <small style="color:#9eb3c0">개/초 · 최소</small>
        <input id="bulkMin" class="hq-inp" style="width:56px" type="number" step="1" min="0" max="99999" value="20" title="일괄 최소 보유량">
        <button class="rec-btn on" data-do="hqbulk">전체 일괄 적용</button>
      </div>
      <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">
        <small style="color:#7ef6ff">순생산 비율</small>
        <button class="rec-btn" data-do="hqauto:0.5">50%</button>
        <button class="rec-btn" data-do="hqauto:0.8">80%</button>
        <button class="rec-btn" data-do="hqauto:1.0">100%</button>
      </div>
    </div>
    <div class="hq-scroll"><table class="hq-tbl">
      <thead><tr><th>자원</th><th style="text-align:right">생산/초</th><th class="hq-num">순생산/초</th><th style="text-align:right">기지</th><th style="text-align:right">본국</th><th style="text-align:right">이송/초</th><th style="text-align:right">최소보유</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
    <div class="rawStock">${Object.keys(RES).filter(k=>!HQ_ITEMS.includes(k)).map(k=>`<span>${RES[k].name}　${G.stock[k]} / ${G.hqStock[k]}</span>`).join('')} <small>기지 / 본국</small></div>
    <div style="display:flex;justify-content:flex-end;gap:6px;margin-top:10px">
      <button class="btn tight" data-do="hqclear">모두 0 초기화</button>
      <button class="btn primary tight" data-do="save">설정 저장</button>
    </div>`;
    return;
  } else if (modal === 'stages') {
    let hqLine = Object.keys(RES).filter(k => (G.hqStock?.[k] || 0) > 0).map(k => `<span class="badge done">${RES[k].name} ${G.hqStock[k]}</span>`).join(' ');
    title.textContent='개척 지도 · 원격 방어';
    body.innerHTML=`<div class="hq-info">전투 중에 이동해도 남은 적과 웨이브가 이어져. 안정화된 원격 거점은 30초마다 방어를 판정해. <b>자동 방어력</b>이 기준보다 낮으면 코어가 손상돼. 코어 주변에 포탑·방벽·수리 기지를 모아 두면 유리해.</div>
      <div class="stage-grid">${STAGES.map(st => {
        let unlocked = st.id<=G.unlocked;
        let cl = !!G.cleared[st.id], cur = G.stage === st.id;
        const map=cur?G.map:G.stageMaps[st.id];
        let passTxt = Object.entries(st.passive).map(([k, v]) => `${RES[k].name} +${v}`).join(' · ');
        return `<div class="st-card${cur ? ' cur' : ''}${cl ? ' clear' : ''}">
          <div style="display:flex;justify-content:space-between"><b>Stage ${st.id + 1} · ${st.name}</b>${cl ? '<span class="badge done">안정화됨</span>' : cur ? '<span class="badge avail">진행 중</span>' : ''}</div>
          <small style="color:#a8bac4">${st.sub}</small>
          <small style="color:var(--amber)">목표 ${st.waves}웨이브 · 보스 포함</small>${situation(map)}
          <small style="color:var(--mint)">안정화 보급(5초): ${passTxt}</small>
          <button class="btn ${cur ? '' : 'primary'} tight" style="margin-top:auto" data-do="gostage:${st.id}" ${!unlocked || cur ? 'disabled' : ''}>${cur ? '현재 전장' : unlocked ? (map?.gameOver?'재건하기':map?'복귀하기':'출격하기') : '이전 스테이지 클리어 필요'}</button>
        </div>`;
      }).join('')}</div>
      <div class="inv-box"><b>본국 공용 창고</b><div class="rawStock">${hqLine||'저장된 물자가 없어.'}</div><button class="btn primary" data-do="modal:hqcfg">현재 기지 이송 설정</button></div>`;
  } else if (modal === 'gameover') {
    title.textContent = '💥 타운 코어 파괴 · GAME OVER';
    body.innerHTML = `<div class="go-box">
      <h3>타운이 함락되었습니다</h3>
      <p style="color:#c4d2db">앨리스의 진화 단계, 연구한 파츠, 꾸미기 아이템은 그대로 유지한 채 현재 기지만 시작 물자로 재건해. 본국 재고와 다른 기지도 유지돼.</p>
      <div style="display:flex;gap:10px">
        <button class="btn primary" data-do="retry">현재 스테이지 재도전</button>
        <button class="btn" data-do="modal:stages">다른 기지 보기</button>
      </div>
    </div>`;
  } else if (modal === 'clear') {
    let st = STAGES[G.stage], nextSt = STAGES[G.stage + 1];
    title.textContent = `🎉 Stage ${st.id + 1} · ${st.name} 자동 방어 완료!`;
    body.innerHTML = `<div class="go-box">
      <h3 style="color:var(--mint)">전초기지 안정화!</h3>${situation(G.map)}
      <p style="color:#c4d2db">이제 ${st.name}에서 5초마다 보급 자원이 자동으로 들어와. ${nextSt ? `다음 전장 <b>${nextSt.name}</b>으로 진출해 새로운 자원과 상위 파츠를 개척해 보자!` : '모든 프론티어 스테이지를 제패했어! 가챠와 최종 개조를 즐겨 봐!'}</p>
      <div style="display:flex;gap:10px">
        ${nextSt ? `<button class="btn primary" data-do="gostage:${nextSt.id}">Stage ${nextSt.id + 1} · ${nextSt.name} 출격</button>` : ''}
        <button class="btn accent" data-do="modal:gacha">✨ 보너스 PT로 가챠 돌리기</button>
        <button class="btn" data-do="close">계속 머무르기</button>
      </div>
    </div>`;
  } else if (modal === 'save') {
    title.textContent = '⚙ 저장 · 백업 · 테스트 설정';
    body.innerHTML=`<p class="hq-info">${saveBlocked?'기존 저장 손상으로 자동 저장 중지 · 코드를 복원하거나 백업 후 초기화해 줘.':failedSave?'현재 브라우저 저장 불가 · 코드를 백업해 줘.':'12초마다 자동 저장 · 파일 이름이나 위치를 바꿀 때는 먼저 세이브 코드를 백업해 줘.'}</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
        <button class="btn primary" data-do="save">지금 수동 저장</button>
        <button class="btn danger" data-do="hardreset">세이브 초기화</button>
      </div>
      <div style="background:#142029;border:1px solid #2b4454;border-radius:10px;padding:10px 12px;margin-bottom:12px">
        <b style="color:var(--cyan);font-size:13px">💾 세이브 코드 백업 / 복원 (업데이트 초기화 방지)</b>
        <p style="color:#9eb3bf;font-size:12px;margin:4px 0 8px">업데이트할 때 화면이 새로 로드되어 자동 저장이 비워질 수 있어. 아래 코드로 현재 기지·연구·자원을 복사해 두었다가 새 버전에 붙여넣으면 1초 만에 복원돼!</p>
        <textarea id="saveCodeBox" rows="3" placeholder="여기에 세이브 코드가 표시되거나, 복사한 코드를 붙여넣어 불러오세요." style="width:100%;box-sizing:border-box;background:#0b1318;color:#d6e9f2;border:1px solid #355264;border-radius:8px;padding:7px 9px;font-family:monospace;font-size:11px;resize:vertical"></textarea>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
          <button class="btn primary tight" data-do="expcode">📤 코드 생성</button>
          <button class="btn tight" data-do="copycode">📋 코드 복사</button>
          <button class="btn accent tight" data-do="impcode">📥 코드 불러오기</button>
        </div>
      </div>
      <details style="background:#1d1b12;border:1px solid #6b5426;border-radius:10px;padding:10px 12px">
        <summary style="color:var(--gold);font-size:13px;cursor:pointer">테스트 지원 · 현재 저장에 반영됨</summary>
        <p style="color:#c9bfa0;font-size:12px;margin:4px 0 8px">새 기능이나 상위 티어를 반복 노가다 없이 바로 확인할 수 있는 버튼이야.</p>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn tight" data-do="testres">📦 기지 자원 +200 · PT +1000</button>
          <button class="btn tight" data-do="testhq">🏛 본국 공용 자원 +100</button>
          <button class="btn tight" data-do="testevo">✨ 앨리스 +1 진화</button>
          <button class="btn tight" data-do="testunlock">🔓 전 티어·설비·파츠 해금</button>
          <button class="btn tight" data-do="teststages">🗺 전 스테이지 해금</button>
        </div>
      </details>`;
  }
}

function doPull(count) {
  let cost = count === 5 ? 450 : 100;
  if (G.pt < cost) return;
  G.pt -= cost;
  let results = [];
  for (let n = 0; n < count; n++) {
    G.pity++;
    let roll = Math.random(), rar = G.pity >= 10 ? (roll < 0.35 ? 'SSR' : 'SR') : (roll < 0.14 ? 'SSR' : roll < 0.44 ? 'SR' : 'R');
    if (rar === 'SSR' || rar === 'SR') G.pity = 0;
    let pool = GACHA_POOL.filter(c => c.rar === rar);
    const unseen=pool.filter(item=>!G.cosOwned[item.id]);
    if(unseen.length && G.duplicateRun>=4) pool=unseen;
    let pick = pool[Math.floor(Math.random() * pool.length)];
    let dup = !!G.cosOwned[pick.id];
    G.duplicateRun=dup?(G.duplicateRun||0)+1:0;
    if (dup) G.pt += 50;
    else G.cosOwned[pick.id] = 1;
    results.push({ pick, dup });
  }
  sfx(587, 0.12, 0.05, 'sine'); sfx(880, 0.25, 0.06, 'sine', 0.12);
  save(); updateHUD();
  fit.results=results;const chosen=results.find(r=>!r.dup)||results[0];
  styleSlot(fit.cos,chosen.pick.slot,chosen.pick.id,fit.gear);fit.set=-1;fit.tab=chosen.pick.slot;renderModal();

}

// Actions
document.addEventListener('click', e => {
  enableAudio();
  let btn = e.target.closest('[data-do]');
  if (!btn) return;
  let [cmd, a, b] = btn.dataset.do.split(':');
  if(!G || btn.disabled) return;
  if(btn.id==='passiveRow'&&cmd==='tool'&&tool===a) {showBldCard(true);return;}
  if(modal && !btn.closest('#modalWrap')) return;
  if(cmd==='close'&&G.map.gameOver) {openModal('gameover');return;}
  if(cmd==='manual') openModal('guide');
  else if (cmd === 'modal') openModal(a);
  else if (cmd === 'close') closeModal();
  else if (cmd === 'closebld') { selBld = -1; $('bldCard').hidden = true; }
  else if (cmd === 'canceltool') { tool = ''; $('bldCard').hidden = true; updateHUD(); }
  else if (cmd === 'speed') { speed = speed === 1 ? 2 : speed === 2 ? 3 : 1; updateHUD(); }
  else if (cmd === 'pause') { paused = !paused; updateHUD(); }
  else if (cmd === 'sound') { audioOn = !audioOn; updateHUD(); }
  else if (cmd === 'home') fitBase();
  else if (cmd === 'zoom') { setZoom(cam.z * (+a)); }
  else if (cmd === 'zoomreset') { setZoom(1.0); }
  else if (cmd==='callwave') {
    if(G.awaiting){G.awaiting=false;updateHUD();save();}
    else spawnWave(true);
  }
  else if (cmd==='pilot') selectTool('pilot');
  else if (cmd==='tool') selectTool(a);
  else if (cmd === 'skill') { if(paused){toast('일시정지를 해제해 줘.');return;} if (a === 'v') castV(); if (a === 'b') castB(); if (a === 'n') castN(); updateHUD(); }
  else if (cmd==='fit')handleFit(a,b);
  else if (cmd === 'labtab') { labTab = a === 'part' ? 'part' : 'fac'; renderModal(); }
  else if (cmd === 'evolve') {
    let n = G.evo + 1; if (n <= 5 && canPay(EVO_COSTS[n])) {
      doPay(EVO_COSTS[n]); G.evo = n;
      if(modal==="alice")resetFit();
      sfx(523, 0.14, 0.05, 'sine'); sfx(784, 0.28, 0.06, 'sine', 0.14);
      toast(`✨ A.L.I.C.E. MK.0${n} ${EVO_NAMES[n]} 진화 완료!`);
      updateFog(); save(); renderModal(); updateHUD();
    }
  } else if (cmd === 'respart') {
    let i = +a, j = +b;
    let rpt = partTier(i, j);
    if (!tierOpen(rpt)) { toast(`🔒 T${rpt} 티어가 아직 잠겨 있습니다! 이전 티어 핵심 기술을 먼저 연구하세요.`); return; }
    if (G.evo < 1) { toast('먼저 앨리스를 MK.01 인간형(산업용 작업체) 이상으로 진화시켜 줘!'); return; }
    if (!G.owned[i + '-' + j] && partReqMet(i, j) && canPay(MODS[i][j][1])) {
      doPay(MODS[i][j][1]); G.owned[i + '-' + j] = 1;
      toast(`🔬 ${MODS[i][j][0]} 연구 완료${i===6&&!closeWeapon(G.gear[1])?' · 근접 무장 필요':' · 장착 가능'}`);
      sfx(620, 0.12, 0.04, 'triangle'); save(); renderModal(); updateHUD();
    }
  } else if (cmd === 'equip') {
    let i = +a, j = +b;
    if(j && !G.owned[i+'-'+j]) return;
    if (j > 0 && G.evo < 1) { toast('MK.01 진화 후부터 파츠를 장착할 수 있어!'); return; }
    if(!equipPart(i,j))return;
    if(modal==='alice')resetFit();
    toast(j?MODS[i][j][0]+' 장착':SLOTS[i]+' 기본 상태로 복귀');
    save(); renderModal(); updateHUD();
  } else if (cmd === 'upbld') {
    let bl = G.map.blds[+a]; if (bl && bl.lv < 3) {
      let c = upgradeCost(bl); if (canPay(c)) {
        doPay(c); bl.lv++; bl.max = Math.round(bl.max * 1.45); bl.hp = bl.max;
        sfx(580, 0.1, 0.04, 'triangle'); toast(`${BLDS[bl.k].name} Lv.${bl.lv} 업그레이드!`);
        save(); showBldCard(); updateHUD();
      }
    }
  } else if (cmd === 'upfac') {
    let ft = FAC_TECH[a];
    if (ft) {
      let lv = facLv(a);
      if (lv >= ft.max) return;
      let needT = facNextTier(lv);
      if (!tierOpen(needT)) { toast(`🔒 ${ft.name} Lv.${lv + 1}은(는) T${needT} 해금 후 연구할 수 있습니다.`); return; }
      let cost = facCost(a, lv);
      if (canPay(cost)) {
        doPay(cost);
        if (!G.facTech) G.facTech = { prod: 0, turret: 0, armor: 0, repair: 0 };
        G.facTech[a] = lv + 1;
        if(a==='armor') syncArmor();
        toast(`🏭 ${ft.name} Lv.${lv + 1} 연구 완료!`);
        save(); renderModal(); updateHUD();
      }
    }
  } else if (cmd === 'uphqreq') {
    let nxt = HQ_REQ_TIERS[(G.hqReqLv || 0) + 1];
    let needT = reqNextTier(G.hqReqLv || 0);
    if (nxt && !tierOpen(needT)) { toast(`🔒 자원 요청 장치 Lv.${(G.hqReqLv || 0) + 1}은(는) T${needT} 해금 후 연구할 수 있습니다.`); return; }
    if (nxt && canPay(nxt.cost)) {
      doPay(nxt.cost);
      G.hqReqLv = (G.hqReqLv || 0) + 1;
      toast(`📡 자원 요청 장치 전송 연구 완료! ${nxt.label}`);
      save(); showBldCard(true); if (modal === 'lab') renderModal(); updateHUD();
    }
  } else if (cmd === 'setrec') {
    let [bi, rid] = a.split(',');
    let bl = G.map.blds[+bi];
    if (bl && RECIPES[bl.k]?.some(r=>r.id===rid) && rid!==bl.rec) {
      bl.rec = rid; bl.t = 0;
      let rObj = RECIPES[bl.k].find(x => x.id === rid);
      toast(`⚙ ${BLDS[bl.k].name} 생산 변경: ${rObj ? rObj.name : rid}`);
      save(); showBldCard(true);
    }
  } else if (cmd === 'fixbld') {
    let bl = G.map.blds[+a]; if (bl && canPay({ iron: 2 })) { doPay({ iron: 2 }); bl.hp = bl.max; save(); showBldCard(); updateHUD(); }
  } else if (cmd === 'sellbld') {
    let bl = G.map.blds[+a]; if (bl) {
      for (let [k,v] of Object.entries(BLDS[bl.k].cost)) addRes(k,Math.max(1,Math.floor(v*[0,1,3,7][bl.lv]*.75)));
      delete G.map.blds[+a]; save(); selBld = -1; $('bldCard').hidden = true; updateFog(); updateHUD();
    }
  } else if (cmd === 'convscrap') {
    if (G.scrap >= 10) { G.scrap -= 10; G.pt += 20; save(); renderModal(); updateHUD(); }
  } else if (cmd === 'pull') doPull(+a);
  else if (cmd === 'eqcos') {
    if(!G.cosOwned[b]||!COSMETICS.some(v=>v.slot===a&&v.id===b))return;
    styleSlot(G.cosEq,a,b,G.gear);
    if(fit)styleSlot(fit.cos,a,b,fit.gear);
    save();renderModal();updateHUD();
  }
  else if(cmd==='gostage') changeSector(+a);
  else if(cmd==='retry') {changeSector(G.stage,true);
  } else if (cmd === 'hqbulk') {
    let br = safeRule($('bulkRate').value,'rate'), bm=safeRule($('bulkMin').value,'min');
    if (!G.exportRules) G.exportRules = {};
    G.exportRules[G.stage] = {};
    for (let k of HQ_ITEMS) G.exportRules[G.stage][k] = { rate: br, min: bm };
    save(); renderModal();
    toast(`전체 일괄 적용 완료! (${br}/초 · 최소 보유 ${bm})`);
  } else if (cmd === 'hqauto') {
    let ratio = parseFloat(a) || 0.5;
    let bm=safeRule($('bulkMin').value,'min');
    let prod = calcProdRates();
    if (!G.exportRules) G.exportRules = {};
    if (!G.exportRules[G.stage]) G.exportRules[G.stage] = {};
    let cnt = 0;
    for (let k of HQ_ITEMS) {
      let pr = prod[k] || 0;
      let rate=isReceiving(G.map,k)?0:clamp(Math.floor(pr*ratio*10+1e-8)/10,0,99);
      G.exportRules[G.stage][k]={rate,min:bm};
      if (rate > 0) cnt++;
    }
    save(); renderModal();
    toast(`생산량 ${Math.round(ratio * 100)}% 기준 자동 설정 완료! (${cnt}종 활성)`);
  } else if (cmd === 'hqclear') {
    if (!G.exportRules) G.exportRules = {};
    G.exportRules[G.stage] = {}; G.map.credit={};
    save(); renderModal(); toast('현재 스테이지 이송 설정을 모두 0으로 초기화했습니다.');
  } else if (cmd === 'save') {
    if(save()) {toast('저장 완료'); if(modal==='hqcfg') closeModal();}
    else toast('저장 불가 · 세이브 코드를 별도로 보관해 줘.');
  }
  else if (cmd === 'expcode') {
    save();
    try {
      let code = btoa(unescape(encodeURIComponent(JSON.stringify(G))));
      let box = $('saveCodeBox');
      if (box) { box.value = code; box.select(); }
      toast(`📤 세이브 코드 생성 완료! (${Math.round(code.length / 1024 * 10) / 10}KB) 복사 버튼을 눌러 보관하세요.`);
    } catch { toast('세이브 코드 생성에 실패했습니다.'); }
  } else if (cmd === 'copycode') {
    let box = $('saveCodeBox');
    if (!box || !box.value.trim()) { toast('먼저 [📤 코드 생성]을 눌러 주세요.'); return; }
    box.select();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(box.value.trim()).then(() => toast('📋 세이브 코드가 클립보드에 복사되었습니다!')).catch(() => { try { document.execCommand('copy'); toast('📋 세이브 코드 복사 완료!'); } catch { toast('입력창 내용을 Ctrl+C로 복사해 주세요.'); } });
    } else {
      try { document.execCommand('copy'); toast('📋 세이브 코드 복사 완료!'); } catch { toast('입력창 내용을 Ctrl+C로 복사해 주세요.'); }
    }
  } else if (cmd === 'impcode') {
    let box = $('saveCodeBox');
    let code = box ? box.value.trim() : '';
    if (!code) { toast('붙여넣은 세이브 코드가 없습니다.'); return; }
    acceptSave(code);
  } else if (cmd === 'testres') {
    for (let k of Object.keys(RES)) G.stock[k] = (G.stock[k] || 0) + 200;
    G.scrap = (G.scrap || 0) + 500;
    G.pt = (G.pt || 0) + 1000;
    save(); updateHUD(); toast('🧪 기지 자원 +200 · 스크랩 +500 · PT +1000 지급 완료!');
  } else if (cmd === 'testhq') {
    if (!G.hqStock) G.hqStock = {};
    for (let k of HQ_ITEMS) G.hqStock[k] = (G.hqStock[k] || 0) + 100;
    save(); updateHUD(); toast('🧪 본국 공용 자원 전 품목 +100 지급 완료!');
  } else if (cmd === 'testevo') {
    if (G.evo >= 5) { toast('이미 최종 MK.05 진화 상태입니다.'); return; }
    G.evo = Math.min(5, (G.evo || 0) + 1);
    updateFog(); save(); updateHUD();
    toast(`🧪 앨리스 MK.0${G.evo} ${EVO_NAMES[G.evo]} 즉시 진화 완료!`);
  } else if (cmd === 'testunlock') {
    G.evo = Math.max(G.evo || 0, 1);
    if (!G.facTech) G.facTech = { prod: 0, turret: 0, armor: 0, repair: 0 };
    for (let k of Object.keys(FAC_TECH)) G.facTech[k] = FAC_TECH[k].max;
    syncArmor();
    G.hqReqLv = HQ_REQ_TIERS.length - 1;
    if (!G.owned) G.owned = {};
    for (let s = 0; s < MODS.length; s++) {
      for (let j = 1; j < MODS[s].length; j++) G.owned[s + '-' + j] = 1;
    }
    updateFog(); save(); updateHUD();
    toast('🧪 전 티어 · 설비 연구 MAX · 모든 앨리스 파츠 해금 완료!');
  } else if (cmd === 'teststages') {
    G.unlocked = STAGES.length - 1;
    if (!G.cleared) G.cleared = {};
    save(); updateHUD();
    toast('🧪 모든 스테이지 출격 해금 완료!');
  } else if (cmd === 'hardreset') {
    if(!confirm('모든 기지, 연구와 꾸미기까지 초기화할까? 복구하려면 미리 세이브 코드를 백업해야 해.')) return;
    G=freshGame();G.awaiting=true;saveBlocked=false;speed=1;paused=false;resetView();
    if(save()) toast('초기화 완료');
  }
});

// World Mouse / Touch / Keyboard
// One pointer state machine for mice and touch. A pinch never ends as a tap.
const touches=new Map();
let pinch=null;
function clearGesture(){dragPan=null;touches.clear();pinch=null;hover=-1;}
function selectTool(next=''){
  tool=next===tool?'':next;selBld=-1;hover=-1;
  if(tool==='pilot') { followPilot=true;cam.x=G.hero.x;cam.y=G.hero.y; }
  else followPilot=false;
  showBldCard(true); updateHUD();
  if(tool && BLDS[tool]) $('buildBar').querySelector('[data-do="tool:'+tool+'"]')?.scrollIntoView({block:'nearest',inline:'nearest'});
}
function setZoom(z,sx=W/2,sy=H/2) {
  const old=U;
  cam.z=clamp(z,.35,2.4);U=54*cam.z;
  if(!followPilot && old) {
    cam.x=clamp(cam.x+(sx-W/2)*(1/old-1/U),1,N-2);
    cam.y=clamp(cam.y+(sy-H/2)*(1/old-1/U),1,N-2);
  }
  $('zoomPct').textContent=Math.round(cam.z*100)+'%';
}
function fitBase(){
  followPilot=false;cam.x=cam.y=HMID;
  setZoom(Math.min(1,Math.max(.35,Math.min((W-24)/810,(H-50)/900))));
}
function directHero(i){
  const h=G.hero;
  if(h.down>0) return;
  if(h.siege){toast('시즈 모드 해제 후 이동할 수 있어. [B]');return;}
  G.awaiting=false;
  h.tx=clamp(X(i),1,N-2);h.ty=clamp(Y(i),1,N-2);
  fxList.push({type:'ring',x:h.tx,y:h.ty,r:.56,col:'#6ef0ff',t:.35,max:.35});
}
function tapTile(i) {
  if(i<0 || G.map.gameOver || modal) return;
  if(BLDS[tool]) {placeBuilding(i,tool);return;}
  if(tool==='pilot'){directHero(i);return;}
  selBld=G.map.blds[i]?i:-1;
  showBldCard(true);
  if(hubTile(i)) openModal('hqcfg');
  else if(selBld===-1) directHero(i);
}
function wallLine(from,to) {
  const a=[],x=X(from),y=Y(from),dx=X(to)-x,dy=Y(to)-y;
  for(let j=0;j<=Math.abs(dx);j++) a.push(ix(x+j*Math.sign(dx),y));
  for(let j=1;j<=Math.abs(dy);j++) a.push(ix(x+dx,y+j*Math.sign(dy)));
  return a;
}
cv.addEventListener('contextmenu',e=>{e.preventDefault();clearGesture();selectTool();});
cv.addEventListener('pointerdown',e=>{
  if(!G||modal||e.button===2) return;
  enableAudio(); cv.setPointerCapture(e.pointerId);touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(touches.size>1) {
    const [p,q]=touches.values();
    pinch={d:Math.max(1,dist(p,q)),z:cam.z};dragPan=null;hover=-1;return;
  }
  dragPan={id:e.pointerId,x:e.clientX,y:e.clientY,cx:cam.x,cy:cam.y,start:toTile(e.clientX,e.clientY),moved:false,wall:tool==='wall'&&e.button===0&&!e.shiftKey};
});
cv.addEventListener('pointermove',e=>{
  if(!G||modal) return;
  if(touches.has(e.pointerId)) touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch) {
    if(touches.size===2) {
      const [p,q]=touches.values();
      const z=clamp(pinch.z*dist(p,q)/pinch.d,.35,2.4);
      setZoom(z,(p.x+q.x)/2,(p.y+q.y)/2);
    }
    return;
  }
  hover=toTile(e.clientX,e.clientY);
  if(!dragPan||dragPan.id!==e.pointerId) return;
  let dx=e.clientX-dragPan.x,dy=e.clientY-dragPan.y;
  if(Math.hypot(dx,dy)>6) dragPan.moved=true;
  if(dragPan.moved&&!dragPan.wall) {
    followPilot=false;
    cam.x=clamp(dragPan.cx-dx/U,1,N-2);cam.y=clamp(dragPan.cy-dy/U,1,N-2);
  }
});
cv.addEventListener('pointerup',e=>{
  touches.delete(e.pointerId);
  if(pinch) {if(!touches.size)pinch=null;return;}
  const drag=dragPan;
  if(!drag||drag.id!==e.pointerId||modal) return;
  const i=toTile(e.clientX,e.clientY);dragPan=null;
  if(e.pointerType==='touch')hover=-1;
  if(drag.moved&&drag.wall&&drag.start>=0&&i>=0) {
    let n=0;
    for(const p of wallLine(drag.start,i)) if(!placementIssue(p,'wall')&&placeBuilding(p,'wall',true)) n++;
    if(n) {save();updateHUD();sfx(440,.13,.03,'triangle');}
    toast(n?`방벽 ${n}칸 건설 · 철광석 −${n*2}`:'비어 있는 평지와 철광석이 필요해.');
  } else if(!drag.moved) tapTile(i);
});
cv.addEventListener('pointercancel',clearGesture);
cv.addEventListener('pointerleave',()=>{if(!dragPan) hover=-1;});
cv.addEventListener('wheel',e=>{
  e.preventDefault();if(!modal)setZoom(cam.z*(e.deltaY<0?1.12:1/1.12),e.clientX,e.clientY);
},{passive:false});
mini.addEventListener('pointerdown',e=>{
  const r=mini.getBoundingClientRect();followPilot=false;
  cam.x=clamp((e.clientX-r.left)/r.width*N-.5,1,N-2);
  cam.y=clamp((e.clientY-r.top)/r.height*N-.5,1,N-2);
});
for(const el of [$('buildBar'),$('resbar')]) el.addEventListener('wheel',e=>{
  if(el.scrollWidth<=el.clientWidth)return;
  e.preventDefault();el.scrollLeft+=e.deltaY||e.deltaX;
},{passive:false});
window.addEventListener('blur',()=>{keysDown.clear();clearGesture();});
window.addEventListener('keydown',e=>{
  if(!G||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
  if(modal) {
    if(e.code==='Escape') {if(G.map.gameOver)openModal('gameover');else closeModal();e.preventDefault();}
    return;
  }
  if(e.target?.matches?.('input,textarea,select,[contenteditable=true]'))return;
  if(e.code==='Space') {e.preventDefault();if(!e.repeat){paused=!paused;updateHUD();}return;}
  if(['ArrowUp','ArrowDown','ArrowRight','ArrowLeft','KeyW','KeyA','KeyS','KeyD'].includes(e.code)) {
    e.preventDefault();G.awaiting=false;keysDown.add(e.code);followPilot=true;return;
  }
  if(e.repeat) return;
  if(e.code==='Escape') {clearGesture();selectTool();return;}
  if(e.code==='Home'){fitBase();return;}
  if(e.code==='Equal'||e.code==='NumpadAdd')setZoom(cam.z*1.15);
  if(e.code==='Minus'||e.code==='NumpadSubtract')setZoom(cam.z/1.15);
  const hk=e.code==='KeyH'?'H':e.code.match(/^(?:Digit|Numpad)(\d)$/)?.[1];
  if(hk) {const match=Object.keys(BLDS).find(k=>BLDS[k].hk===hk);if(match)selectTool(match);}
  if(e.code==='KeyQ')selectTool('pilot');
  if(e.code==='KeyR')openModal('lab');
  if(e.code==='KeyM')openModal('stages');
  if(e.code==='KeyI')openModal('hqcfg');
  if(!paused && !G.map.gameOver) {
    if(e.code==='KeyV')castV();
    if(e.code==='KeyB')castB();
    if(e.code==='KeyN')castN();
  }
});
window.addEventListener('keyup',e=>keysDown.delete(e.code));
document.addEventListener('change',e=>{
  if(e.target.dataset.hqK) e.target.value=safeRule(e.target.value,e.target.dataset.hqF);
});


// Save / Load
// Sector ownership is exclusive. Only inactive maps live in stageMaps.
function newSector(id) {
  const m=makeMap(id);
  armorMap(m,facLv('armor'));
  return m;
}
function resetView() {
  keysDown.clear(); dragPan=null; hover=-1; tool=''; selBld=-1;
  fxList=[];trucks=[];acc=0;lastBldCardKey='';
  $('bldCard').hidden=true;
  cam.x=cam.y=HMID; followPilot=false;
  updateFog(); closeModal(); updateHUD();
  if(G.map.gameOver) openModal('gameover');
}
function changeSector(id,rebuild=false) {
  if(!Number.isInteger(id)||!STAGES[id]||id>G.unlocked) return;
  const here=id===G.stage;
  if(here&&!(G.map.gameOver&&rebuild)) {if(G.map.gameOver)openModal("gameover");else closeModal();return;}
  if(!here) {G.map.acid=[];G.stageMaps[G.stage]=G.map; G.stageStocks[G.stage]=G.stock;}
  const prev=here?G.map:G.stageMaps[id], lost=!!prev?.gameOver;
  G.awaiting=false;G.stage=id;
  if(!prev||lost) {
    G.map=newSector(id); G.stock=starterStock();
    delete G.cleared[id];delete G.exportRules[id];
  } else {
    G.map=prev;G.stock=G.stageStocks[id];
  }
  delete G.stageMaps[id];delete G.stageStocks[id];
  Object.assign(G.hero,{x:HC2+1.2,y:HC2+1.2,tx:null,ty:null,moving:false,rp:null,jump:null,siege:false,shieldFlash:0,hullFlash:0,pose:0,atkAnim:0,mineAnim:0,...(lost?readyState():{})});
  resetView(); save();
  toast(`${STAGES[id].name} · ${lost?'재건 시작':prev?'기지 복귀':'첫 출격'}`);
}
let saveBlocked=false,failedSave=false,autoSaveT=0;
function save() {
  if(!G||saveBlocked) return false;
  try {
    localStorage.setItem(SAVE_KEY,JSON.stringify(G));
    failedSave=false;autoSaveT=0;return true;
  } catch {
    if(!failedSave) toast('브라우저 저장 실패 · 설정에서 코드를 백업해 줘.');
    failedSave=true;return false;
  }
}
function readGame(raw) {
  function check(ok){ if(!ok) throw Error('Invalid save'); }
  function obj(o){return !!o&&typeof o==='object'&&!Array.isArray(o);}
  function integer(v,limit=1e12){return Number.isSafeInteger(v)&&v>=0&&v<=limit;}
  check(typeof raw==='string'&&raw.length<=5e6);
  const d=JSON.parse(raw,(key,v)=>{
    check(!['__proto__','constructor','prototype'].includes(key));
    if(typeof v==='number') check(Number.isFinite(v));
    return v;
  });
  check(obj(d)&&obj(d.map)&&obj(d.hero)&&integer(d.stage,3)&&integer(d.evo,5));
  check(Array.isArray(d.gear)&&[6,8,10].includes(d.gear.length)&&integer(d.scrap)&&integer(d.pt)&&integer(d.pity??0,9));
  d.owned??={};check(obj(d.owned));migrateParts(d);
  while(d.gear.length<SLOTS.length)d.gear.push(0);
  const clean=freshGame(), out={...clean,...d};
  out.awaiting=!!d.awaiting && d.stage===0 && d.map.wave===0 && !d.map.gameOver;
  const stock=o=>{
    check(obj(o)); const cleanStock={};
    for(const k of Object.keys(RES)){const n=o[k]??0;check(integer(n));cleanStock[k]=n;}
    return cleanStock;
  };
  out.stock=stock(d.stock);out.hqStock=stock(d.hqStock||{});
  out.gear=d.gear.map((v,i)=>d.evo&&integer(v,MODS[i].length-1)?v:0);
  for(const k of ['owned','cosOwned','cosEq','stageMaps','stageStocks','exportRules','facTech']) check(obj(out[k]));
  if(!integer(out.parkedShield,3)||!out.owned['6-'+out.parkedShield])out.parkedShield=0;
  if(!closeWeapon(out.gear[1])) {
    if(out.gear[6]&&out.owned['6-'+out.gear[6]])out.parkedShield=out.gear[6];
    out.gear[6]=0;
  }else out.parkedShield=0;
  out.cosOwned={...clean.cosOwned,...out.cosOwned};
  out.cosEq={...clean.cosEq,...out.cosEq};
  for(const k of Object.keys(LAYERS))out.cosEq[k]=out.cosEq[k]===true;
  for(const k of ['head','scarf','aura','dress']) if (!COSMETICS.some(c=>c.id===out.cosEq[k]&&c.slot===k&&out.cosOwned[c.id])) out.cosEq[k]=clean.cosEq[k];
  out.hero={...clean.hero,...d.hero};
  const h=out.hero;
  for(const k of ['x','y','cd','rpCd','legCd','orbCd','drCd','face','atkAnim','atkAng','mineAnim']) check(Number.isFinite(h[k]));
  delete h.shieldT;
  for(const [k,limit] of Object.entries({integrity:1,charge:1,safeFor:60,down:6,invul:1.5,pose:.28,shieldFlash:.29,hullFlash:.24,impact:Math.PI})) {
    check(Number.isFinite(h[k]));h[k]=clamp(h[k],k==='impact'?-limit:0,limit);
  }
  if(!h.integrity&&!h.down)h.down=6;
  if(!shieldFor(out.gear).max)h.shieldFlash=0;
  if(out.gear[1]!==1&&out.gear[1]!==2)h.rp=null;
  h.face=h.face<0?-1:1;
  check(h.x>=0&&h.x<N&&h.y>=0&&h.y<N);
  if(h.tx!=null) check(Number.isFinite(h.tx)&&Number.isFinite(h.ty));
  if(h.rp) check(['x','y','tx','ty','ang','dmg'].every(k=>Number.isFinite(h.rp[k]))&&['fly','return','drop'].includes(h.rp.state));
  if(h.jump) check(['sx','sy','tx','ty','t','dur'].every(k=>Number.isFinite(h.jump[k]))&&h.jump.dur>0);
  check(integer(out.hqReqLv,4)&&Number.isFinite(out.passiveT));
  out.facTech={...clean.facTech,...d.facTech};
  for(const k of Object.keys(FAC_TECH)) check(integer(out.facTech[k],FAC_TECH[k].max));
  const maps=out.stageMaps,stocks=out.stageStocks;
  delete maps[d.stage]; delete stocks[d.stage];
  out.cleared={};out.unlocked=Math.max(d.stage,integer(d.unlocked,3)?d.unlocked:0);
  for(const sid of Object.keys(maps)) {
    check(/^[0-3]$/.test(sid)); stocks[sid]=stock(stocks[sid]);
  }
  const validIndex=n=>integer(n,CELLS-1);
  for(const [sid,m] of Object.entries({...maps,[d.stage]:d.map})) {
    const id=+sid;
    check(obj(m)&&m.id===id&&obj(m.blds)&&obj(m.nests)&&obj(m.wrecks));
    check(Array.isArray(m.ground)&&m.ground.length===CELLS&&m.ground.every(k=>['land','rock','nest','wreck',...ORES].includes(k)));
    check(Array.isArray(m.seen)&&m.seen.length===CELLS&&Array.isArray(m.ports)&&m.ports.length===4&&m.ports.every(validIndex));
    check(Number.isFinite(m.coreMax)&&m.coreMax>0&&Number.isFinite(m.coreHp)&&Number.isFinite(m.waveTimer)&&integer(m.wave));
    m.acid??=[];check(Array.isArray(m.acid)&&m.acid.length<=512);
    for(const p of m.acid)check(obj(p)&&['x','y','tx','ty','wind','travel','t','damage'].every(k=>Number.isFinite(p[k]))&&p.travel>0&&p.t>=0&&p.damage>0);
    check(Array.isArray(m.enemies)&&m.enemies.length<=512);
    for(const e of m.enemies) check(obj(e)&&['x','y','hp','max','spd','cd','dmg'].every(k=>Number.isFinite(e[k]))&&integer(e.type,3));
    for(const [i,b] of Object.entries(m.blds)) {
      check(obj(b)&&validIndex(b.i)&&String(b.i)===i&&Object.hasOwn(BLDS,b.k)&&integer(b.lv,3)&&b.lv>0&&Number.isFinite(b.max)&&b.max>0&&Number.isFinite(b.hp));
      if(b.k==='mine') check(ORES.includes(m.ground[b.i]));
      if(!Number.isFinite(b.t)) b.t=0;
      if(!Number.isFinite(b.cd)) b.cd=0;
      if(b.k==='reqpad'&&!b.rec) b.rec='iron';
      if(b.rec) check(RECIPES[b.k]?.some(r=>r.id===b.rec));
    }
    out.unlocked=Math.max(out.unlocked,id);
    m.gameOver=!!m.gameOver||m.coreHp<=0;
    m.cleared=!!m.cleared&&!m.gameOver;
    if(m.cleared) {out.cleared[id]=1;out.unlocked=Math.max(out.unlocked,Math.min(3,id+1));}
    m.wave=Math.min(m.wave,STAGES[id].waves);
    m.waveActive=m.enemies.length>0;
    m.surge=m.cleared&&m.surge?.waves?{waves:1,name:'대공세'}:null;
    if(m.surge&&!m.waveActive&&m.waveTimer<=0) m.waveTimer=10;
    if(!Number.isFinite(m.surgeRollT)) m.surgeRollT=30;
    const oldCredit=m.credit||(id===d.stage?d.exportAcc:d.bgExportAcc?.[id])||{};
    m.credit={}; m.imports=stock(m.imports||{});
    const rules=out.exportRules[id]||{}; out.exportRules[id]={};
    for(const k of HQ_ITEMS) {
      if(rules[k]) out.exportRules[id][k]={rate:safeRule(rules[k].rate,'rate'),min:safeRule(rules[k].min,'min')};
      m.credit[k]=Number.isFinite(oldCredit[k])?clamp(oldCredit[k],0,.99999999):0;
    }
    armorMap(m,out.facTech.armor);
  }
  delete out.exportAcc;delete out.bgExportAcc;out.revision=13;
  return out;
}
function load() {
  let raw;
  try { raw=localStorage.getItem(SAVE_KEY)??localStorage.getItem(PREVIOUS_SAVE_KEY)??localStorage.getItem('alice.outpost.v1'); }
  catch { toast('자동 저장 사용 불가 · 설정에서 세이브 코드를 백업해 줘.'); }
  if(!raw) return {...freshGame(),awaiting:true};
  try {return readGame(raw);}
  catch {saveBlocked=true;toast('기존 저장을 읽지 못해 자동 저장을 중단했어. 설정에서 복원해 줘.');return freshGame();}
}
function acceptSave(code) {
  let incoming;
  try {
    const raw=code.startsWith('{')?code:decodeURIComponent(escape(atob(code.replace(/\s/g,''))));
    incoming=readGame(raw);
  } catch {toast('불러오기 실패 · 코드가 잘렸거나 형식이 달라. 현재 진행은 유지했어.');return;}
  if(!confirm(`${STAGES[incoming.stage].name} · MK.0${incoming.evo} 진행을 불러올까? 현재 진행을 교체해.`)) return;
  G=incoming; saveBlocked=false;resetView();
  if(save()) toast('저장 복원 완료');
}
window.addEventListener('pagehide',save);
document.addEventListener('visibilitychange',()=>{if(document.hidden){keysDown.clear();save();}});


// Resize & Main Loop
function onResize() {
  W = innerWidth; H = innerHeight; ratio = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(W * ratio); cv.height = Math.round(H * ratio);
  U = 54 * cam.z;
  clearGesture();
}
window.addEventListener('resize', onResize);

let acc = 0, lastT = 0, hudAcc = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  let dt = Math.min(0.1, (ts - lastT) / 1000 || 0); lastT = ts;
  if (!paused && !modal && !G.awaiting) {
    anim += dt * speed;
    acc += dt * speed;
    while (acc>=DT && !modal) {stepSim();acc-=DT;}
    if(modal) acc=0;
    autoSaveT+=dt;
    if(autoSaveT>=12){autoSaveT=0;save();}
  }
  if(followPilot) {cam.x=G.hero.x;cam.y=G.hero.y;}
  drawWorld();
  if(modal==='alice'||modal==='gacha')drawFittingRoom(ts/1000);
  hudAcc += dt;
  if (hudAcc >= 0.18) { hudAcc = 0; updateHUD(); if (selBld >= 0 || (tool && tool !== 'pilot')) showBldCard(); }
}

window.onload = async () => {
  onResize();
  await Promise.all(ART_NAMES.map(k => new Promise(res => {
    let im = ART[k] = new Image(); im.onload = im.onerror = res; im.src = 'art/' + k + '.webp';
  })));
  G = load();fitBase();
  if(G.map.gameOver) openModal('gameover');
  updateFog();
  updateHUD();
  requestAnimationFrame(loop);
};

document.addEventListener('input', e => {
  let el = e.target;
  if (!el || !el.dataset || !el.dataset.hqK) return;
  if (!G.exportRules) G.exportRules = {};
  if (!G.exportRules[G.stage]) G.exportRules[G.stage] = {};
  let k = el.dataset.hqK, f = el.dataset.hqF;
  if (!G.exportRules[G.stage][k]) G.exportRules[G.stage][k] = { rate: 0, min: 0 };
  G.exportRules[G.stage][k][f]=safeRule(el.value,f);
  if(f==='rate'&&!G.exportRules[G.stage][k].rate && G.map.credit) G.map.credit[k]=0;
  save();
});
