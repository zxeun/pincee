'use strict';
const C=Campus,{W,H,T,grid,rooms,solid,walk,spawn,pathfind,legalStep}=C;
const NPCS=[...SchoolLife.NPCS,SchoolLife.HOMEROOM_TEACHER,SchoolLife.MATH_TEACHER,SchoolLife.SOCIAL_TEACHER,SchoolLife.VENDING_NPC,SchoolLife.SCHOOL_EXIT];let paused=false,pendingNpc=null;const npcAt=(x,y)=>NPCS.find(n=>n.x===x&&n.y===y);const npcBlock=(x,y)=>!!npcAt(x,y);const adjacent=(p,n)=>Math.abs(p.x-n.x)+Math.abs(p.y-n.y)===1;
const canvas=document.getElementById('game'),mini=document.getElementById('minimap'),mc=mini.getContext('2d');let ctx=canvas.getContext('2d');
let player={...spawn},visual={...spawn},move=null,route=[],destination=null,face='down',debug=false,visited=new Set(),lastLoc='',lastTime=performance.now(),camera={x:0,y:0},desiredCamera={x:0,y:0},pressed=new Map(),toastTimer=0,stepCount=0;
const btns=new Map(),deltas={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]},keyDir={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right'};
const colors={grass:'#83a674',path:'#d6c9a5',floor:'#d4b48b',hall:'#e5dbbd',office:'#cbbaaa',library:'#c8b695',lab:'#aac7c7',cafeteria:'#dcc29e',gym:'#c9a97c',field:'#8cad73',wall:'#617c80',door:'#ddc28f',desk:'#9a684b',board:'#497267',shelf:'#725c4b',counter:'#8aa4a5',tree:'#487e52',bench:'#956f4d',stage:'#aa7356',fence:'#b4c2a0',machine:'#718888',net:'#e9f0d5',connector:'#c7d3cd',windowwall:'#668f9e',dining:'#b58459',serving:'#9aafad',hoop:'#b2634b',ballrack:'#ca8354',mat:'#426e90',goal:'#e1e9d1'};
const facIcons={office:'▣',library:'▤',lab:'⚗',cafeteria:'♨',auditorium:'♫',field:'⚑'};
function showToast(s){const el=document.getElementById('toast');el.textContent=s;el.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('visible'),1800)}
function updateLocation(){const r=C.roomAt(player.x,player.y),loc=C.locationAt(player.x,player.y);document.getElementById('location').textContent=loc;
 if(r&&!visited.has(r.id)){visited.add(r.id);if(lastLoc)showToast(r.name+' 발견!')}
 if(lastLoc!==loc){lastLoc=loc;for(const [id,b] of btns){b.classList.toggle('visited-btn',visited.has(id));b.classList.toggle('active',r?.id===id)}document.getElementById('progress').textContent=visited.size+' / '+rooms.length;drawMini()}
}
function createButtons(){const order=rooms.filter(r=>r.kind==='class').sort((a,b)=>parseInt(a.name)-parseInt(b.name)).concat(rooms.filter(r=>r.kind!=='class').sort((a,b)=>['field','auditorium','cafeteria','lab','library','office'].indexOf(a.kind)-['field','auditorium','cafeteria','lab','library','office'].indexOf(b.kind)));for(const r of order){let b=document.createElement('button');b.textContent=(r.kind==='class'?'':(facIcons[r.kind]||'')+' ')+r.name;b.title=r.name+'까지 이동';b.addEventListener('click',()=>{goTo(r.target,r.name);canvas.focus({preventScroll:true})});btns.set(r.id,b);document.getElementById(r.kind==='class'?'rooms':'facilities').appendChild(b)}}
function resize(){const r=canvas.getBoundingClientRect(),scale=r.width<500?1.12:1.28;canvas.width=Math.max(180,Math.round(r.width/scale));canvas.height=Math.max(180,Math.round(r.height/scale));ctx.imageSmoothingEnabled=false;updateCamera(true);draw()}
function updateCamera(immediate=false){desiredCamera.x=Math.max(0,Math.min(W*T-canvas.width,(visual.x+.5)*T-canvas.width/2));desiredCamera.y=Math.max(0,Math.min(H*T-canvas.height,(visual.y+.5)*T-canvas.height/2));if(immediate){camera={...desiredCamera}}else{camera.x+=(desiredCamera.x-camera.x)*.24;camera.y+=(desiredCamera.y-camera.y)*.24}}
function goTo(p,label){if(paused)return;pendingNpc=null;const start=move?move.to:player;const next=pathfind(start,p,npcBlock);if(next===null){showToast('이곳은 이동할 수 없어요.');return}pressed.clear();route=next;destination=next.length?{...p}:null;if(label&&next.length)showToast(label+'(으)로 이동 중');if(!next.length&&!move)showToast('이미 도착했어요.')}
function beginStep(to,now){if(!legalStep(player,to)||npcBlock(to.x,to.y)){route=[];destination=null;return false}face=to.x>player.x?'right':to.x<player.x?'left':to.y>player.y?'down':'up';move={from:{...player},to:{...to},start:now};return true}
function approachNpc(id){
 if(paused)return;
 const n=NPCS.find(n=>n.id===id);if(!n)return;
 const start=move?move.to:player;const choices=C.directions.map(([dx,dy])=>({x:n.x+dx,y:n.y+dy})).map(p=>({p,path:pathfind(start,p,npcBlock)})).filter(a=>a.path!==null).sort((a,b)=>a.path.length-b.path.length);
 if(!choices.length){showToast(n.name+'에게 접근할 길이 없어요.');return}
 pressed.clear();route=choices[0].path;destination=route.length?choices[0].p:null;pendingNpc=n.id;
 if(!move&&!route.length){pendingNpc=null;window.GameLifeUI?.openNpc(n.id);return}
 showToast(n.name+'에게 이동 중');canvas.focus({preventScroll:true});
}
function tryTalk(){const n=NPCS.find(n=>adjacent(player,n));if(n){pendingNpc=null;window.GameLifeUI?.openNpc(n.id)}else showToast('학생이나 외부 출구에 한 칸 더 가까이 다가가세요.')}
function advance(now){
 if(paused)return;
 let stepTime=now;
 for(let n=0;n<15;n++){
   if(move){
     const t=Math.min(1,Math.max(0,(now-move.start)/93));
     visual.x=move.from.x+(move.to.x-move.from.x)*t;visual.y=move.from.y+(move.to.y-move.from.y)*t;
     if(t<1)return;
     stepTime=Math.max(now-600,move.start+93);player={...move.to};visual={...player};move=null;stepCount++;updateLocation();
     if(route.length===0&&destination){destination=null;drawMini()}
   }
   if(!move&&!route.length&&pendingNpc){const n=NPCS.find(n=>n.id===pendingNpc);pendingNpc=null;destination=null;if(n&&adjacent(player,n)){window.GameLifeUI?.openNpc(n.id);return}}
   const held=Array.from(pressed.values()).pop();
   if(held){const[dX,dY]=deltas[held];if(!beginStep({x:player.x+dX,y:player.y+dY},now))return}
   else if(route.length){const next=route.shift();if(!beginStep(next,stepTime))return}
   else return;
   if(now<move.start+93)return;
 }
}
function setKey(id,dir){if(paused)return;if(!pressed.has(id)){pressed.set(id,dir);route=[];destination=null;pendingNpc=null;if(!move){const [dx,dy]=deltas[dir];beginStep({x:player.x+dx,y:player.y+dy},performance.now())}}}
window.addEventListener('keydown',e=>{if(paused||e.target?.matches?.('input,select,textarea'))return;const k=e.key.toLowerCase();if(k==='e'&&!e.repeat){e.preventDefault();tryTalk();return}const d=keyDir[e.key]||keyDir[k];if(d&&!e.altKey&&!e.ctrlKey&&!e.metaKey){e.preventDefault();setKey('key:'+k,d)}});
window.addEventListener('keyup',e=>pressed.delete('key:'+e.key.toLowerCase()));
window.addEventListener('blur',()=>pressed.clear());
document.addEventListener('visibilitychange',()=>{if(document.hidden)pressed.clear()});
document.querySelectorAll('[data-dir]').forEach(b=>{const id='touch:'+b.dataset.dir;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);setKey(id,b.dataset.dir)});['pointerup','pointercancel','lostpointercapture'].forEach(type=>b.addEventListener(type,()=>pressed.delete(id)))});
function approachSchoolExit(){
 if(paused)return;
 const exitButton=document.getElementById('outside-link');
 if(exitButton?.disabled){showToast(exitButton.title||'지금은 외부로 나갈 수 없어요.');return;}
 approachNpc(SchoolLife.SCHOOL_EXIT.id);
}
canvas.addEventListener('pointerdown',e=>{
 const r=canvas.getBoundingClientRect(),wx=camera.x+(e.clientX-r.left)*canvas.width/r.width,wy=camera.y+(e.clientY-r.top)*canvas.height/r.height,exit=SchoolLife.SCHOOL_EXIT;
 const gx=exit.x*T+16,gy=exit.y*T+16;
 if(Math.abs(wx-gx)<=38&&wy>=gy-40&&wy<=gy+16){approachSchoolExit();return;}
 const x=Math.floor(wx/T),y=Math.floor(wy/T),n=npcAt(x,y)||npcAt(x,y+1);
 if(n){approachNpc(n.id)}else{goTo({x,y});canvas.focus({preventScroll:true})}
});
function miniPointer(e){const r=mini.getBoundingClientRect();return {x:(e.clientX-r.left)*mini.width/r.width,y:(e.clientY-r.top)*mini.height/r.height};}
mini.addEventListener('pointerdown',e=>{
 const p=miniPointer(e);
 if(C.miniExitHit(p.x,p.y,SchoolLife.SCHOOL_EXIT)){approachSchoolExit();return;}
 const x=Math.floor(p.x/4),y=Math.floor(p.y/4),student=npcAt(x,y);
 if(student){approachNpc(student.id);return}
 const room=rooms.find(a=>x>=a.x&&x<a.x+a.w&&y>=a.y&&y<a.y+a.h);
 if(room)goTo(room.target,room.name);else goTo({x,y});
});
document.getElementById('debug').addEventListener('click',e=>{debug=!debug;e.currentTarget.setAttribute('aria-pressed',debug);showToast(debug?'빨간색: 통과 불가 · 초록색: 캐릭터':'충돌 영역 표시를 껐어요.');canvas.focus({preventScroll:true})});
function resetPosition(){pressed.clear();route=[];move=null;destination=null;pendingNpc=null;player={...spawn};visual={...spawn};visited.clear();lastLoc='';updateLocation();updateCamera(true);showToast('12반에서 다시 시작!');canvas.focus({preventScroll:true})}
document.getElementById('reset').addEventListener('click',()=>{if(!paused)resetPosition()});
window.GameMap={
 approachNpc,
 pause(){paused=true;pressed.clear();route=[];destination=null;pendingNpc=null;move=null;visual={...player};updateCamera(true)},
 resume(){paused=false;canvas.focus({preventScroll:true})},
 reset:resetPosition,
 homeForExam(){pressed.clear();route=[];move=null;destination=null;pendingNpc=null;player={...spawn};visual={...spawn};lastLoc='';updateLocation();updateCamera(true);draw();drawMini()}
};
const rnd=(x,y,s=0)=>((x*92837111+y*689287499+s*283923481)>>>0)%997/997;
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.floor(x),Math.floor(y),w,h)}
function floor(x,y,base,kind){rect(x,y,T,T,base);if(kind==='floor'||kind==='library'||kind==='office'||kind==='gym'){rect(x,y+15,32,1,'#87694d22');rect(x+(Math.floor(x/T+y/T)%2?16:8),y,1,15,'#87694d28')}else{rect(x,y,32,1,'#3855481c');rect(x,y,1,32,'#3855481c')}}
function wideLine(x1,y1,x2,y2,c,w=2){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
function circle(cx,cy,r,c,w=2){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke()}
function yardFloor(x,y,ix,iy){
  const track=ix<=3||ix>=24||iy<=49||iy>=62;
  rect(x,y,T,T,track?(ix+iy)%2?'#bc8b72':'#c69176':ix%2?'#90af76':'#86a86e');
  ctx.save();ctx.beginPath();ctx.rect(x,y,T,T);ctx.clip();
  // Running lanes and football pitch markings. Draw only on ground tiles.
  ctx.strokeStyle='#f0dfbd';ctx.lineWidth=1.5;
  ctx.strokeRect(2.5*T,48.5*T,23*T,15*T);ctx.strokeRect(3.5*T,49.5*T,21*T,13*T);
  ctx.strokeStyle='#e1edcb';ctx.lineWidth=2;ctx.strokeRect(4.5*T,50.2*T,19*T,11.6*T);
  wideLine(4.5*T,56*T,23.5*T,56*T,'#e1edcb');
  circle(14*T,56*T,2*T,'#e1edcb');
  ctx.strokeStyle='#e1edcb';ctx.lineWidth=2;ctx.strokeRect(10*T,50.2*T,8*T,2.4*T);ctx.strokeRect(10*T,59.4*T,8*T,2.4*T);
  ctx.restore();
}
function courtFloor(x,y){
  floor(x,y,'#cfaa78','gym');
  ctx.save();ctx.beginPath();ctx.rect(x,y,T,T);ctx.clip();
  ctx.strokeStyle='#f5ead4';ctx.lineWidth=2;
  ctx.strokeRect(53.5*T,40.5*T,7*T,9*T);
  wideLine(53.5*T,45*T,60.5*T,45*T,'#f5ead4');circle(57*T,45*T,1.3*T,'#f5ead4');
  ctx.strokeRect(55.5*T,40.5*T,3*T,2*T);ctx.strokeRect(55.5*T,47.5*T,3*T,2*T);
  ctx.restore();
}
function decoration(t,x,y,ix,iy){
 let shade=rnd(ix,iy);
 if(t==='grass'){rect(x,y,T,T,shade<.25?'#8bab7a':shade<.55?'#82a775':'#87aa78');for(let i=0;i<3;i++){const a=3+Math.floor(rnd(ix,iy,i+4)*25),b=3+Math.floor(rnd(ix,iy,i+9)*25);rect(x+a,y+b,2,3,'#6d9366');rect(x+a-2,y+b+2,2,1,'#a1bd88')}if(shade>.91){rect(x+9,y+19,3,3,'#edd7a0');rect(x+12,y+18,2,2,'#ecd6a0')}}
 else if(t==='path'){floor(x,y,shade>.5?'#d5caa8':'#d9cead','tile');rect(x+5,y+8,3,1,'#bdb18f');if(shade>.7)rect(x+20,y+25,2,2,'#bdb18f')}
 else if(t==='wall'){rect(x,y,T,T,'#45616a');rect(x+1,y+1,30,22,'#91a4a0');rect(x+1,y+1,30,4,'#d4dcd0');rect(x+1,y+6,30,2,'#7d9593');rect(x+1,y+24,30,6,'#506b73');rect(x,y+31,T,1,'#354d56');if((ix%3===1)&&grid[iy+1]?.[ix]!=='wall'&&grid[iy-1]?.[ix]!=='wall'){rect(x+6,y+8,20,12,'#d0dcdb');rect(x+8,y+10,16,8,'#6899ae');rect(x+14,y+10,2,8,'#c2ced0')}}
 else if(t==='door'){floor(x,y,'#e3cda2','tile');rect(x,y,3,32,'#8d6c4c');rect(x+29,y,3,32,'#8d6c4c');rect(x+3,y+1,26,3,'#946b46');rect(x+3,y+28,26,3,'#c7a876');rect(x+3,y+4,5,19,'#b08154');rect(x+6,y+13,2,3,'#f0dba6')}
 else if(t==='connector'){floor(x,y,'#c6d4d0','tile');rect(x,y+1,32,2,'#e6efdf');if(ix===29||ix===34)rect(x+(ix===29?3:27),y,2,32,'#9db6ba')}
 else if(t==='windowwall'){rect(x,y,T,T,'#45616a');rect(x+1,y+1,30,24,'#b5c6c0');rect(x+3,y+3,26,18,'#5e94aa');rect(x+5,y+5,22,5,'#b4dbe0');rect(x+14,y+3,3,18,'#e1e7dd');rect(x+1,y+24,30,6,'#68858c');rect(x+1,y+1,30,2,'#e1e8dc')}
 else if(t==='dining'){
   floor(x,y,'#dcc29e','tile');const left=grid[iy][ix-1]==='dining',right=grid[iy][ix+1]==='dining';
   rect(x+11,y+1,10,4,'#667d74');rect(x+11,y+27,10,4,'#667d74');
   rect(x+(left?0:2),y+6,left&&right?32:left?30:right?30:28,21,'#90633f');
   rect(x+(left?0:2),y+5,left&&right?32:left?30:right?30:28,19,'#dcae73');rect(x+(left?0:2),y+5,left&&right?32:left?30:right?30:28,3,'#f3d298');
   // Stainless meal tray, white rice, soup, side dishes and an apple — no books.
   rect(x+5,y+9,16,12,'#758e8a');rect(x+6,y+10,14,10,'#dce4dc');
   rect(x+7,y+11,6,5,'#fff4d9');rect(x+14,y+11,5,4,'#ac7146');
   rect(x+7,y+17,5,2,'#76a354');rect(x+14,y+16,5,3,'#d78653');
   rect(x+23,y+13,6,6,'#a4443b');rect(x+24,y+12,4,8,'#d76b54');rect(x+23,y+15,6,4,'#c75043');rect(x+26,y+10,1,3,'#75543a');rect(x+27,y+10,2,2,'#6e9d59');
 }
 else if(t==='serving'){
   floor(x,y,'#dcc29e','tile');rect(x,y+6,32,24,'#7d928f');rect(x,y+4,32,18,'#d1dedb');rect(x+2,y+7,28,12,'#889b96');rect(x+4,y+9,11,8,'#e2d4a6');rect(x+17,y+9,11,8,'#ad7848');
   for(let i=0;i<3;i++){rect(x+6+i*3,y+11,2,3,'#f0ecd0');rect(x+18+i*3,y+11,2,3,'#699254')}
   rect(x,y+21,32,3,'#e6eee6');
 }
 else if(t==='hoop'){
   courtFloor(x,y);rect(x+13,y+10,6,20,'#657981');rect(x+9,y+26,14,4,'#506872');rect(x+4,y+3,24,13,'#e8e9de');rect(x+5,y+4,22,10,'#b7d1d2');rect(x+11,y+7,10,6,'#f3f0df');
   rect(x+11,y+15,10,3,'#bc533d');rect(x+12,y+18,1,5,'#f5e9ca');rect(x+16,y+18,1,6,'#f5e9ca');rect(x+20,y+18,1,5,'#f5e9ca');rect(x+12,y+22,9,1,'#f5e9ca');
 }
 else if(t==='ballrack'){
   courtFloor(x,y);rect(x+3,y+23,26,4,'#485c65');rect(x+5,y+7,2,19,'#526870');rect(x+25,y+7,2,19,'#526870');rect(x+4,y+11,24,2,'#647b80');
   for(const [a,b,col] of [[6,4,'#d58344'],[17,4,'#d58344'],[12,15,'#e7e9dc']]){rect(x+a+2,y+b,7,10,col);rect(x+a,y+b+2,11,6,col);rect(x+a+5,y+b+1,1,8,'#725b4d');rect(x+a+1,y+b+5,9,1,'#725b4d')}
 }
 else if(t==='mat'){
   courtFloor(x,y);rect(x+3,y+4,26,25,'#274b70');rect(x+4,y+3,24,23,'#4d84ac');rect(x+4,y+3,24,3,'#8eb0c5');rect(x+15,y+7,1,19,'#335f86');rect(x+6,y+25,20,2,'#203f60');
 }
 else if(t==='goal'){
   yardFloor(x,y,ix,iy);rect(x+2,y+6,28,20,'#c1d8bb');for(let i=5;i<28;i+=5)rect(x+i,y+8,1,16,'#e8f0dc');for(let i=10;i<25;i+=5)rect(x+4,y+i,24,1,'#e8f0dc');rect(x+2,y+6,28,3,'#f9f5da');rect(x+2,y+6,3,22,'#f9f5da');rect(x+27,y+6,3,22,'#f9f5da');
 }
 else if(t==='field'){yardFloor(x,y,ix,iy)}
 else if(t==='gym'){courtFloor(x,y)}
 else if(t==='desk'){floor(x,y,'#d4b48b','floor');rect(x+7,y+24,18,4,'#876243');rect(x+6,y+9,3,17,'#674e3b');rect(x+23,y+9,3,17,'#674e3b');rect(x+3,y+3,26,20,'#a4714e');rect(x+4,y+3,24,3,'#e3bc83');rect(x+5,y+7,22,14,'#c99665');rect(x+6,y+9,12,8,'#eae5cc');rect(x+12,y+9,1,8,'#b9ab91');rect(x+21,y+10,2,9,'#536b7a');rect(x+12,y+26,8,5,'#647e83')}
 else if(t==='board'){floor(x,y,'#d4b48b','floor');rect(x,y+2,32,23,'#725838');rect(x,y+4,32,18,'#396b53');rect(x+1,y+5,30,2,'#6c9770');rect(x+3,y+10,10,1,'#d7e4ca');rect(x+8,y+14,13,1,'#d7e4ca');rect(x+18,y+17,6,1,'#c9dabd');rect(x,y+23,32,3,'#b88d58')}
 else if(t==='shelf'){floor(x,y,'#c9b08b','floor');rect(x+2,y+2,28,28,'#654e3b');rect(x+3,y+3,26,3,'#b99363');for(let a=0;a<2;a++){rect(x+4,y+7+a*12,24,9,'#92714c');for(let i=0;i<6;i++)rect(x+5+i*4,y+7+a*12,3,8,['#c58069','#e0d1a2','#83a8a6','#809073','#c5a26e','#a797bb'][i]);rect(x+4,y+16+a*12,24,2,'#ddb785')}}
 else if(t==='counter'){floor(x,y,'#aac7c7','tile');rect(x+2,y+7,28,23,'#758b8b');rect(x+1,y+4,30,18,'#c4d6d2');rect(x+2,y+4,28,2,'#e6eae1');rect(x+8,y+9,13,9,'#6d8c91');rect(x+10,y+10,9,6,'#a9c5c5');rect(x+19,y+7,2,6,'#637a80')}
 else if(t==='tree'){floor(x,y,'#82a775','grass');rect(x+8,y+25,16,5,'#567a55');rect(x+13,y+18,6,13,'#846141');rect(x+4,y+7,24,19,'#4c8254');rect(x+7,y+3,19,20,'#61975e');rect(x+10,y,13,6,'#7ba66a');rect(x+2,y+10,6,10,'#5b905b');rect(x+24,y+10,6,10,'#417a4d');rect(x+9,y+6,10,4,'#8eb47a');rect(x+19,y+14,4,4,'#729b64')}
 else if(t==='bench'){floor(x,y,'#c1b79b','floor');rect(x+5,y+18,3,10,'#5d6f70');rect(x+25,y+18,3,10,'#5d6f70');rect(x+3,y+8,26,4,'#8b5f45');rect(x+3,y+14,26,8,'#b58b60');rect(x+4,y+14,24,2,'#d8b47f')}
 else if(t==='stage'){rect(x,y,T,T,'#9a684d');rect(x,y,32,3,'#d5af81');rect(x,y+27,32,3,'#76503e');rect(x+15,y+3,1,24,'#b88b63')}
 else if(t==='fence'){floor(x,y,'#8cad73','grass');rect(x,y+7,32,3,'#e6e9d3');rect(x,y+19,32,3,'#c1c9ae');rect(x+4,y+4,4,24,'#f0ead4');rect(x+22,y+4,4,24,'#f0ead4')}
 else{floor(x,y,colors[t]||'#c7b995',t)}
}
const mapTexture=document.createElement('canvas');mapTexture.width=W*T;mapTexture.height=H*T;
const displayContext=ctx;ctx=mapTexture.getContext('2d');for(let y=0;y<H;y++)for(let x=0;x<W;x++)decoration(grid[y][x],x*T,y*T,x,y);ctx=displayContext;
function drawSprite(x,y,walking){
 const px=Math.round(x*T+T/2),py=Math.round(y*T+T/2),step=walking?1+Math.floor(performance.now()/100)%2:0;
 ctx.fillStyle='#1d34354d';ctx.beginPath();ctx.ellipse(px,py+11,10,4,0,0,2*Math.PI);ctx.fill();
 PlayerStyle.draw(ctx,px-16,py-29-(step===1?1:0),window.GameLifeUI?.playerOutfit?.()||PlayerStyle.DEFAULT_OUTFIT,face,step);
}
function drawNpc(n){
 const px=n.x*T+16,py=n.y*T+16;
 ctx.fillStyle='#213a3a50';ctx.beginPath();ctx.ellipse(px,py+11,10,4,0,0,Math.PI*2);ctx.fill();
 if(n.exit){
  // Original map exit sign at the south gate; solid NPC tile so E/click works.
  const y=py-18;
  rect(px-14,y+2,28,28,'#7b5056');rect(px-11,y+5,22,25,'#f0d9b9');
  rect(px-9,y+9,18,20,'#9e6a58');rect(px-6,y+11,12,15,'#c5a889');
  rect(px-2,y+22,4,4,'#572f37');rect(px-17,y,34,7,'#a34350');rect(px-15,y-2,30,3,'#e4a27e');
  ctx.font='bold 11px system-ui';ctx.textAlign='center';rect(px-38,py-39,76,15,'#a34350');ctx.fillStyle='#fff4da';ctx.fillText('외부로 나가기',px,py-28);return;
 }
 if(n.vendor){
  const y=py-17;
  // Antenna, vending-display head, and dark business suit.
  rect(px-7,y+27,5,6,'#302e38');rect(px+2,y+27,5,6,'#302e38');
  rect(px-8,y+19,16,11,'#302e38');rect(px-10,y+13,20,8,'#44434e');
  rect(px-4,y+13,8,5,'#bcbbc3');rect(px-1,y+15,2,5,'#302b38');
  rect(px-11,y+15,3,7,'#373641');rect(px+8,y+15,3,7,'#373641');
  rect(px-10,y-3,20,16,'#4d4a58');rect(px-9,y-2,18,14,'#aaa6b4');
  rect(px-8,y-1,14,11,'#575362');rect(px-7,y,12,5,'#777382');
  for(let i=0;i<3;i++){rect(px-6+i*4,y+1,2,3,['#a8c7cf','#d9a5aa','#a8a5cc'][i])}
  rect(px-7,y+6,12,4,'#262b37');rect(px-5,y+7,2,2,'#d1f3fb');rect(px+1,y+7,2,2,'#d1f3fb');
  rect(px+7,y,2,3,'#5b5767');rect(px+7,y+4,2,3,'#625a71');rect(px+7,y+8,2,2,'#5b5767');
  rect(px-6,y-7,1,5,'#585563');rect(px-8,y-9,5,4,'#706d7e');rect(px-7,y-8,2,1,'#c9c6d0');
  ctx.font='bold 10px system-ui';ctx.textAlign='center';rect(px-25,py-39,50,14,'#8b567d');ctx.fillStyle='#fff5ee';ctx.fillText('자판기',px,py-28);return;
 }
 if(n.math){
  const y=py-15;
  rect(px-6,y+26,5,5,'#f3e9de');rect(px+1,y+26,5,5,'#f3e9de');
  rect(px-7,y+18,14,10,'#4d4850');rect(px-10,y+12,20,10,'#706b70');rect(px-7,y+12,14,10,'#48434a');
  rect(px-3,y+12,6,4,'#ad9d9c');rect(px-10,y+17,3,6,'#e2b7a4');rect(px+7,y+17,3,6,'#e2b7a4');
  rect(px-9,y-1,18,14,'#37313a');rect(px-6,y+3,12,10,'#eac2af');
  rect(px-9,y+1,5,5,'#37313a');rect(px-3,y-2,7,7,'#37313a');rect(px+4,y,5,6,'#37313a');
  rect(px-6,y+7,5,3,'#514654');rect(px+1,y+7,5,3,'#514654');rect(px-1,y+8,2,1,'#514654');
  ctx.font='bold 10px system-ui';ctx.textAlign='center';rect(px-23,py-31,46,14,'#8b5682');ctx.fillStyle='#fff5ee';ctx.fillText('수학쌤',px,py-20);return;
 }
 if(n.social){
  const y=py-15;
  rect(px-6,y+26,5,5,'#342c39');rect(px+1,y+26,5,5,'#342c39');
  rect(px-7,y+18,14,10,'#4f4d62');rect(px-10,y+12,20,10,'#7d7a9a');
  rect(px-3,y+12,6,4,'#f2e5dd');rect(px-10,y+17,3,6,'#e6bca6');rect(px+7,y+17,3,6,'#e6bca6');
  rect(px-9,y-1,18,14,'#493e40');rect(px-6,y+3,12,10,'#efc6ad');rect(px-8,y,16,4,'#493e40');
  rect(px-6,y+7,4,2,'#493e40');rect(px+2,y+7,4,2,'#493e40');rect(px+5,y+17,7,7,'#9fc7cd');rect(px+6,y+18,5,5,'#e8dfae');
  ctx.font='bold 10px system-ui';ctx.textAlign='center';rect(px-23,py-31,46,14,'#625b91');ctx.fillStyle='#fff5ee';ctx.fillText('사회쌤',px,py-20);return;
 }
 if(n.teacher){
  const y=py-15;
  rect(px-5,y+26,4,5,'#695364');rect(px+1,y+26,4,5,'#695364');
  rect(px-10,y+18,20,9,'#c78baf');rect(px-12,y+23,24,5,'#f1bbd1');rect(px-8,y+12,16,9,'#e6a7c3');
  rect(px-10,y+12,4,7,'#f3c8d9');rect(px+6,y+12,4,7,'#f3c8d9');rect(px-2,y+15,4,5,'#b96d9d');
  rect(px-9,y-1,18,15,'#483d45');rect(px-6,y+3,12,10,'#eac2af');rect(px-8,y,16,5,'#483d45');
  rect(px-6,y+7,5,3,'#564855');rect(px+1,y+7,5,3,'#564855');rect(px-1,y+8,2,1,'#564855');
  rect(px-5,y-3,10,2,'#fae5bd');rect(px-2,y-6,4,5,'#d782b5');
  ctx.font='bold 10px system-ui';ctx.textAlign='center';rect(px-23,py-31,46,14,'#9c4d76');ctx.fillStyle='#ffe9ed';ctx.fillText('담임쌤',px,py-20);return;
 }
 const y=py-15,hair=['#5d4942','#4b3c37','#5d493e'][n.appearance-1],uniform=n.appearance===2?'#6b645d':'#72615b';
 rect(px-5,y+26,4,5,'#4c4546');rect(px+1,y+26,4,5,'#4c4546');rect(px-7,y+18,14,9,'#504b4b');rect(px-9,y+12,18,9,uniform);rect(px-3,y+12,6,5,'#f1e5d5');rect(px-10,y+16,3,6,'#ebc6ad');rect(px+7,y+16,3,6,'#ebc6ad');
 if(n.appearance===3)rect(px-9,y+7,5,16,hair);
 rect(px-8,y-1,16,16,hair);rect(px-9,y+2,18,11,hair);rect(px-6,y+3,12,11,'#eac6ae');
 rect(px-8,y,16,5,hair);rect(px-7,y+3,n.appearance===2?14:5,n.appearance===2?6:5,hair);rect(px+5,y+3,3,5,hair);
 if(n.appearance===1){rect(px-9,y+9,3,8,hair);rect(px+6,y+9,3,8,hair)}
 rect(px-1,y+11,2,1,'#ad7867');
 // Student NPCs face the viewer; the school crest sits on their left chest.
 PlayerStyle.drawSchoolCrest(ctx,px+3,y+17);
 const role=window.GameLifeUI?.role(n.id),ally=!!role;ctx.font='bold 10px system-ui';ctx.textAlign='center';
 const short=n.shortName||n.name;const label=ally?role+' · '+short:short;const tw=ctx.measureText(label).width+8;rect(px-tw/2,py-31,tw,14,role==='따까리'?'#945f48':ally?'#6a8165':'#80506c');ctx.fillStyle=role==='따까리'?'#fff0d9':ally?'#effae3':'#fff3ec';ctx.fillText(label,px,py-20);
}
function draw(){ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#83a674';ctx.fillRect(0,0,canvas.width,canvas.height);const ox=Math.round(camera.x),oy=Math.round(camera.y);ctx.translate(-ox,-oy);const x0=Math.max(0,Math.floor(ox/T)),x1=Math.min(W,Math.ceil((ox+canvas.width)/T)+1),y0=Math.max(0,Math.floor(oy/T)),y1=Math.min(H,Math.ceil((oy+canvas.height)/T)+1);
 ctx.drawImage(mapTexture,0,0);
 for(const r of rooms){const tx=(r.x+r.w/2)*T,ty=(r.kind==='class'?(r.y<15?r.y+r.h-1:r.y):r.y)*T+(r.kind==='field'?12:12);if(tx>=ox-100&&tx<=ox+canvas.width+100&&ty>=oy-50&&ty<=oy+canvas.height+50){ctx.font='bold 13px system-ui, sans-serif';ctx.textAlign='center';const w=ctx.measureText(r.name).width+9;rect(tx-w/2,ty-9,w,17,'#784763');ctx.fillStyle='#fff2d8';ctx.fillText(r.name,tx,ty+4)}}
 if(oy<23*T&&oy+canvas.height>15*T){const x=32*T,y=19*T;ctx.font='bold 13px system-ui,sans-serif';ctx.textAlign='center';rect(x-38,y-10,76,19,'#784763');ctx.fillStyle='#fff2d8';ctx.fillText('연결 통로',x,y+4)}
 if(destination){const x=destination.x*T+16,y=destination.y*T+16;ctx.strokeStyle='#f9e4a1';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,8+Math.sin(performance.now()/150)*2,0,Math.PI*2);ctx.stroke()}
 if(debug){for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){if(!walk(x,y)||npcBlock(x,y))rect(x*T,y*T,T,T,'#f044446c');ctx.strokeStyle='#182a3238';ctx.lineWidth=.6;ctx.strokeRect(x*T,y*T,T,T)}rect(player.x*T,player.y*T,T,T,'#40f7955b');ctx.strokeStyle='#43ec8c';ctx.lineWidth=2;ctx.strokeRect(player.x*T+1,player.y*T+1,T-2,T-2)}
 for(const n of NPCS){if(n.x>=x0-1&&n.x<=x1&&n.y>=y0-1&&n.y<=y1)drawNpc(n)}
 drawSprite(visual.x,visual.y,!!move);
 const playerName=window.GameLifeUI?.playerName();if(playerName){const x=visual.x*T+16,y=visual.y*T+16;ctx.font='bold 10px system-ui';ctx.textAlign='center';const tw=ctx.measureText(playerName).width+8;rect(x-tw/2,y-44,tw,14,'#a33c6b');ctx.fillStyle='#fff4e9';ctx.fillText(playerName,x,y-33)}
 ctx.setTransform(1,0,0,1,0,0);
}
mini.width=W*4;mini.height=H*4;
const miniTexture=document.createElement('canvas');miniTexture.width=mini.width;miniTexture.height=mini.height;const miniCtx=miniTexture.getContext('2d');for(let y=0;y<H;y++)for(let x=0;x<W;x++){miniCtx.fillStyle=colors[grid[y][x]]||'#9da893';miniCtx.fillRect(x*4,y*4,4,4)}
function drawMini(){mc.drawImage(miniTexture,0,0);
 for(const r of rooms){if(visited.has(r.id)){mc.fillStyle='#52b28b40';mc.fillRect((r.x+1)*4,(r.y+1)*4,(r.w-2)*4,(r.h-2)*4)}mc.fillStyle='#20363b';mc.textAlign='center';mc.font='bold 7px system-ui';mc.fillText(r.kind==='class'?r.name.replace('반',''):r.name,(r.x+r.w/2)*4,(r.y+r.h/2)*4+2)}
 mc.fillStyle='#20363b';mc.textAlign='center';mc.font='bold 7px system-ui';mc.fillText('연결 통로',32*4,19*4);
 for(const n of NPCS){mc.fillStyle=n.exit?'#fcce55':n.vendor?'#8cd7f4':n.teacher?'#e4a5d6':window.GameLifeUI?.role(n.id)==='따까리'?'#f4c089':window.GameLifeUI?.isAlly(n.id)?'#9bf3ab':'#f3a26b';mc.fillRect(n.x*4+1,n.y*4+1,3,3)}
 const px=(visual.x+.5)*4,py=(visual.y+.5)*4;mc.fillStyle='#79364f';mc.fillRect(px-3,py-3,6,6);mc.fillStyle='#ffe2ad';mc.fillRect(px-2,py-2,4,4);mc.strokeStyle='#fff0bf';mc.lineWidth=1;mc.strokeRect(Math.round(camera.x/T*4)+.5,Math.round(camera.y/T*4)+.5,Math.min(mini.width-1,canvas.width/T*4),Math.min(mini.height-1,canvas.height/T*4));
 // Draw above the normal map and camera guide, with a large matching click target.
 const m=C.miniExitMarker(SchoolLife.SCHOOL_EXIT),disabled=document.getElementById('outside-link')?.disabled;
 mc.fillStyle=disabled?'#8d807e':'#b64757';mc.fillRect(m.gateX-6,m.gateY-6,12,12);mc.fillRect(m.x,m.y,m.w,m.h);
 mc.strokeStyle='#fff4d7';mc.lineWidth=1;mc.strokeRect(m.x+.5,m.y+.5,m.w-1,m.h-1);mc.strokeRect(m.gateX-5.5,m.gateY-5.5,11,11);
 mc.fillStyle='#fff7e9';mc.fillRect(m.gateX-2,m.gateY-3,5,7);
 mc.font='bold 10px system-ui';mc.textAlign='center';mc.fillText('외부로 나가기',m.x+m.w/2,m.y+16);
}
function tick(now){advance(now);updateCamera();draw();drawMini();lastTime=now;requestAnimationFrame(tick)}
createButtons();updateLocation();new ResizeObserver(resize).observe(canvas);resize();requestAnimationFrame(tick);
