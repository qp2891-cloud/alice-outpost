Object.assign(ART,imgs);G=freshGame();onResize();fitBase();updateFog();updateHUD();
const out=createCanvas(1280,720),p=out.getContext('2d');
p.imageSmoothingEnabled=true;p.imageSmoothingQuality="high";
function write(msg,x,y,size,color,weight=500,align='left'){
 p.textAlign=align;p.fillStyle=color;p.font=weight+' '+size+'px "Noto Sans CJK KR", "Noto", sans-serif';p.fillText(msg,x,y);
}
function rect(x,y,w,h,color,r=0,line=false){
 p.beginPath();p.roundRect(x,y,w,h,r);if(line){p.strokeStyle=color;p.lineWidth=1.5;p.stroke();}else{p.fillStyle=color;p.fill();}
}
function stroke(x1,y1,x2,y2,color,width=1){
 p.strokeStyle=color;p.lineWidth=width;p.beginPath();p.moveTo(x1,y1);p.lineTo(x2,y2);p.stroke();
}

const light='#edf6ff',mute='#9eb7cb',mint='#86efdd';
const rich=['#ffcc72','#83efec','#baa8ff'],wash=['#4c3b2d','#234856','#34345b'];
const baseStyle={...G.cosEq,scarf:'s_off',head:'h_none',aura:'a_none',dress:'d_none'};
function bed(x,y,w,h,col,accent,op=.91){
 p.save();p.beginPath();p.roundRect(x,y,w,h,20);p.clip();
 const grad=p.createRadialGradient(x+w*.5,y+h*.44,1,x+w*.5,y+h*.44,h*.66);
 grad.addColorStop(0,col);grad.addColorStop(1,'#101c2a');rect(x,y,w,h,grad);
 for(let i=x+11;i<x+w;i+=40)stroke(i,y,i,y+h,'#ccecff09');
 for(let j=y+16;j<y+h;j+=40)stroke(x,j,x+w,j,'#ccecff09');
 p.restore();rect(x,y,w,h,'#293b50',20,true);
}
function stand(x,y,color,rad){
 for(const [s,ink] of [[1.26,'44'],[1,'89'],[.86,'00']]){
 p.beginPath();p.ellipse(x,y-2,s*rad,s*rad*.205,0,0,2*Math.PI);
 if(ink==='00'){p.fillStyle='#050c16a8';p.fill()}else {p.strokeStyle=color+ink;p.lineWidth=1.4;p.stroke();}
 }
}
function model(x,y,h,stage,g,face,t,phase,motion,attack=0,cos=baseStyle){
 p.save();p.translate(x,y);p.scale(face,1);
 drawAlice(p,stage,g,cos,h,{time:t,phase,moving:motion,face,attack,ang:-.08});
 p.restore();
}
function headline(label,n){
 rect(0,0,1280,720,'#091320');
 write('A.L.I.C.E.',36,61,39,'#ffcb75',800);write(label,257,58,26,light,700);
 write('v1.4     /     0'+n+'   –   04',1244,57,19,mute,600,'right');
}
const fpsFilm=24;
const heads=['골조부터 갑옷까지','오른손 카타나','양손 사격','오른팔 로켓 펀치'];
const footers=['같은 프레임과 구동계로 걸을 때','손잡이를 감싼 손가락과 칼날이 함께 회전해.','오른손은 방아쇠를 잡고 왼손은 총열 아래를 받쳐.','방향을 바꿔도 같은 팔에 장착돼.'];
const limits=[0,108,204,276,348];
function shot(frame){
 let n=0;while(n<3&&frame>=limits[n+1])n++;
 const sec=(frame-limits[n])/fpsFilm,t=frame/fpsFilm;
 headline(heads[n],n+1);
 if(n===0){
   const moving=sec>=.5&&sec<4.14;
   const phase=(sec-.5)*Math.PI*6/3.64;
   for(let i=0;i<3;i++){
     const x=32+i*410,mid=x+198,feet=556;
     bed(x,90,396,572,wash[i],rich[i]);
     const g=[0,0,0,6,i>0?3:0,1,0,2,i===2?2:0,0];
     stand(mid,feet,rich[i],99);
     model(mid,feet,433,4,g,1,t,phase,moving);
     write(['골조','외피','갑옷'][i],mid,607,26,rich[i],700,'center');
     write(['유압 프레임 · 나노테크 인공근육','고장력 합성 외피','궤도 EVA 슈트'][i],mid,640,17,light,500,'center');
   }
 }else{
   for(const i of [0,1]){
     const x=33+i*619,mid=x+298,face=i?-1:1;
     const weapon=[0,7,5,2][n];
     const g=[0,weapon,0,n===3?11:6,n===1?3:n===2?4:6,n===3?4:1,0,2,n===3?4:0,n===3?4:0];
     bed(x,90,596,572,wash[n-1],rich[n-1]);
     const ax=mid-(n===1?88:n===2?53:38)*face,ay=574;
     stand(ax,ay,rich[n-1],96);
     const starts=n===1?[.80,2.40]:[.64,1.9];
     const d=sec-(sec<starts[1]?starts[0]:starts[1]);
     const attack=d<0?0:clamp(1-d/(n===1?.72:.55),0,1);
     model(ax,ay,439,4,g,face,t,sec*7,false,attack);
     write(i?'왼쪽을 볼 때':'오른쪽을 볼 때',mid,634,23,rich[n-1],700,'center');
   }
 }
 write(footers[n],640,698,17,'#b6c9dc',500,'center');
 rect(0,716,1280*(frame+1)/348,4,rich[n===0?0:n-1]);
}
if(process.argv[2]==='run'){
 const file=fs.openSync('anim14.rgba','w');
 for(let k=0;k<348;k++){shot(k);fs.writeSync(file,out.data());}
 fs.closeSync(file);
}else for(const k of [0,34,124,134,209,276]){shot(k);fs.writeFileSync('vm14_'+k+'.png',out.toBuffer('image/png'))}

