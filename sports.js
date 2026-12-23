'use strict';
window.createSportsUI=function({getState,openPanel,closePanel,save,renderHud}){
const $=id=>document.getElementById(id), c=$('sports-canvas'),g=c.getContext('2d'), next=$('sports-next'), controls=$('sports-controls');
const names=['배구','줄다리기','단체 줄넘기','체육쌤과 케이크 타자 대결'];let cake=[],cakeHits=0,cakeMiss=0,cakeNext=0;const words=["cake","jump","sport","run","power","team","school","win","ball","speed","goal","fight"];let active=false,raf=0,last=0,t=0,mode=0,keys=new Set(),p,a,b,score,enemy,pull,jumps,miss,beat,serve,stamina,strength,lastCheckpoint=0,typingInput=null;
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));const txt=(s,x,y,size=20,color='#fff5ed')=>{g.fillStyle=color;g.font=`bold ${size}px sans-serif`;g.textAlign='center';g.fillText(s,x,y)};
function button(label,key){const el=document.createElement('button');el.className='primary';el.textContent=label;el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture(e.pointerId);if(key===' ')action();else keys.add(key)};el.onpointerup=el.onpointercancel=el.onlostpointercapture=()=>keys.delete(key);controls.append(el)}
function open(){const s=getState();s.sports??={round:0,points:0,results:[],done:false};if(s.sports.done)return;openPanel('sports-modal');if(savedMatch(s.sports))intro();else overview()}
// Store the current simulation, not just the completed rounds. On reload the
// player can resume the same match, with the same remaining time and score.
const CHECKPOINT_MS=250;
function savedMatch(s){
 const m=s?.match,finite=Number.isFinite;
 if(!m||m.version!==1||m.mode!==s.round||s.done||m.mode<0||m.mode>3)return null;
 if(!['t','score','enemy','jumps','miss','pull','beat','serve','stamina','strength','cakeHits','cakeMiss','cakeNext'].every(k=>finite(m[k])))return null;
 if(m.t<0||m.t>101||m.stamina<0||m.stamina>100||m.strength<0||m.strength>100)return null;
 if(![m.p,m.a].every(q=>q&&['x','y','vy'].every(k=>finite(q[k])))||!m.b||!['x','y','vx','vy'].every(k=>finite(m.b[k])))return null;
 if(!Array.isArray(m.cake)||m.cake.length>100||!m.cake.every(q=>q&&words.includes(q.word)&&finite(q.x)&&finite(q.y)))return null;
 return m;
}
function checkpoint(){
 const st=getState(),s=st.sports;
 if(!active||st.ending||!s||s.done||s.round!==mode)return;
 s.match={version:1,mode,t,score,enemy,jumps,miss,pull,beat,serve,stamina,strength,p:{...p},a:{...a},b:{...b},
  cake:cake.map(q=>({...q})),cakeHits,cakeMiss,cakeNext,typed:typingInput?.value||''};
 lastCheckpoint=performance.now();save();
}
window.addEventListener('pagehide',checkpoint);
window.addEventListener('blur',checkpoint);
document.addEventListener('visibilitychange',()=>{if(document.hidden)checkpoint()});
const instructions=[
 '방향키 또는 A/D로 이동, ↑ 또는 W로 점프, 공 근처에서 스페이스바를 눌러 스파이크하세요. 먼저 5점이면 승리하며 100초가 지나면 점수가 높은 쪽이 승리해요. 체력이 높을수록 이동·점프가 좋고, 근력이 높을수록 스파이크가 강해져요.',
 '스페이스바를 빠르게 연타하세요. 힘이 100에 도달하거나 12초 뒤 35 이상이면 승리해요. 근력이 높을수록 한 번에 더 강하게 당기고, 체력이 높을수록 밀리는 속도가 느려져요.',
 '표시가 초록색 구간에 들어올 때 스페이스바를 누르세요. 12번 중 9번 이상 성공하면 승리! 체력이 높으면 성공 구간이 넓어져요.',
 '다가오는 케이크 단어를 입력하고 Enter 또는 Space를 누르세요. 25초 동안 12개 이상 맞히면 승리! 7개를 놓치면 일찍 종료돼요. 체력이 높으면 케이크 이동 속도가 느려져요. 실패하면 결과가 바로 확정되어 재도전할 수 없어요.'
];
const openingLines=[
 '자, 여러분. 기다리던 체육대회입니다! 첫 번째 종목은 배구입니다. 무리하지 말고 팀워크를 발휘해 봅시다.',
 '다음은 줄다리기입니다. 서로 호흡을 맞추는 게 중요해요. 준비됐죠? 하나, 둘, 셋!',
 '자, 이번엔 단체 줄넘기입니다. 줄이 발밑을 지날 때 정확하게 점프하세요. 박자를 놓치지 말고요!',
 '마지막 종목은 저와 함께하는 케이크 타자 대결입니다. 눈앞에 보이는 케이크의 단어를 빠르게 입력해 보세요. 과연 이길 수 있을까요?'
];
const winLines=[
 '좋습니다! 멋진 경기였어요. 마지막까지 집중하는 모습이 인상적이었습니다.',
 '잘했습니다! 다 같이 힘을 모으니 좋은 결과가 나왔네요.',
 '박자를 정말 잘 맞췄는데요? 우리 반, 훌륭합니다!',
 '오, 제법인데요? 인정하겠습니다. 케이크 타자 대결은 여러분의 승리!'
];
const lossLines=[
 '아쉽지만 괜찮습니다. 끝까지 경기한 것만으로도 충분히 잘했어요.',
 '조금 아쉬웠네요. 힘을 합쳐 도전한 것에 박수를 보냅니다.',
 '박자가 조금 어긋났네요. 너무 실망하지 말고 다음 기회를 노려 봅시다.',
 '이번에는 아쉽게도 제가 이겼네요. 그래도 마지막까지 수고 많았습니다!'
];
function showTeacher(speech){
 $('sports-arena').hidden=true;$('sports-dialogue').hidden=false;
 $('sports-speech').textContent=speech;
}
function renderScore(s,round=mode){
 $('sports-progress').textContent='종목 '+(round+1)+' / '+names.length;
 $('sports-score').textContent='우리 반 '+s.points+'점';
}
function overview(){
 const s=getState().sports;mode=s.round;active=false;cancelAnimationFrame(raf);keys.clear();controls.replaceChildren();
 $('sports-title').textContent='체육대회 안내';$('sports-progress').textContent='완료 '+s.round+' / '+names.length;$('sports-score').textContent='우리 반 '+s.points+'점';
 $('sports-overview').hidden=false;$('sports-rules').hidden=true;$('sports-result').hidden=true;
 showTeacher('자, 오늘 체육대회는 네 종목으로 진행됩니다. 경기 시작 전에 목표와 점수 규칙을 잘 확인하고, 우리 반을 위해 함께 노력해 봅시다!');
 $('sports-status').textContent='경기별 점수와 최종 능력치 안내';
 next.hidden=false;next.textContent=s.round===0?'첫 종목 준비':'다음 종목 준비';next.onclick=intro;next.focus({preventScroll:true});
}
function intro(){
 active=false;cancelAnimationFrame(raf);keys.clear();
 const s=getState().sports,restored=savedMatch(s);mode=s.round;typingInput=null;controls.replaceChildren();$('sports-overview').hidden=true;
 $('sports-title').textContent=names[mode];renderScore(s);
 $('sports-rules').hidden=false;$('sports-info').textContent=instructions[mode];$('sports-reward').textContent=mode===3?'승리 +50점 · 실패 +0점 · 네 종목 종료 뒤 누적 점수로 명성 증가':'승리 +30점 · 실패 +10점 · 네 종목 종료 뒤 누적 점수로 명성 증가';
 $('sports-result').hidden=true;$('sports-status').textContent='준비가 되면 경기 시작을 눌러 주세요.';
 if(restored){
  $('sports-status').textContent='이전 경기의 진행 상황을 불러왔어요.';
  showTeacher('진행 중이던 경기를 이어서 할 수 있어요. 점수와 남은 시간이 유지됩니다.');
 }else showTeacher(openingLines[mode]);
 next.hidden=false;next.textContent=restored?'경기 이어하기':'경기 시작';next.onclick=start;next.focus({preventScroll:true});
}
function resetBall(){b={x:150,y:80,vx:120,vy:-80};serve=.65;p={x:125,y:270,vy:0};a={x:510,y:270,vy:0}}
function start(){
 if(active)return;
 const st=getState(),s=st.sports,restored=savedMatch(s);if(s.done||s.round!==mode)return;
 $('sports-dialogue').hidden=true;$('sports-arena').hidden=false;$('sports-rules').hidden=false;$('sports-status').textContent='경기 진행 중';
 active=true;last=performance.now();keys.clear();typingInput=null;
 if(restored){
  ({t,score,enemy,jumps,miss,pull,beat,serve,stamina,strength,cakeHits,cakeMiss,cakeNext}=restored);
  p={...restored.p};a={...restored.a};b={...restored.b};cake=restored.cake.map(q=>({...q}));
 }else{
  strength=st.stats[2];stamina=st.stats[1];t=0;score=enemy=jumps=miss=0;pull=0;beat=-1;resetBall();
  cake=[];cakeHits=0;cakeMiss=0;cakeNext=0;
 }
 next.hidden=true;controls.replaceChildren();
 if(mode===3){
  const input=document.createElement('input');typingInput=input;input.placeholder='단어 입력 후 Enter / Space';
  if(restored)input.value=typeof restored.typed==='string'?restored.typed:'';
  controls.append(input);input.focus();
  input.onkeydown=e=>{
   e.stopPropagation();if(e.isComposing||e.repeat||!active||(e.key!=='Enter'&&e.key!==' '&&e.code!=='Space'))return;
   e.preventDefault();const i=cake.findIndex(q=>q.word===input.value.trim());
   if(i>=0){cake.splice(i,1);cakeHits++}
   input.value='';checkpoint();
  };
 }else if(mode===0){button('◀','a');button('▶','d');button('점프','w');button('스파이크',' ')}
 else button(mode===1?'당겨!!':'점프!',' ');
 checkpoint();raf=requestAnimationFrame(frame);
}
function action(){
 if(!active)return;
 if(mode===1){pull+=.65+strength*.047}
 else if(mode===2){const k=Math.floor(t/1.15),phase=t%1.15;if(k===beat||k>=12)return;beat=k;if(Math.abs(phase-.82)<.10+stamina*.0012)jumps++;else miss++}
 else if(Math.hypot(b.x-p.x,b.y-(p.y-35))<85){b.vx=260+strength*2.2;b.vy=-190-strength*.5}
 checkpoint();
}
window.addEventListener('keydown',e=>{if(!active||mode===3)return;const k=e.key.toLowerCase();if([' ','arrowleft','arrowright','arrowup','a','d','w'].includes(k)){e.preventDefault();keys.add(k);if(k===' '&&!e.repeat)action()}});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>keys.clear());
function finish(win){
 active=false;cancelAnimationFrame(raf);keys.clear();
 commitResult(win);
}
function commitResult(win){

 const st=getState(),s=st.sports;if(s.done||s.round!==mode)return;const points=win?(mode===3?50:30):(mode===3?0:10);
 delete s.match;typingInput=null;s.points+=points;s.results.push({name:names[mode],win,points});s.round++;
 controls.replaceChildren();renderScore(s);
 $('sports-rules').hidden=true;$('sports-result').hidden=false;
 let speech=win?winLines[mode]:lossLines[mode];
 let result=(win?'승리!':'아쉽게 실패!')+' · +'+points+'점';
 $('sports-result').classList.toggle('sports-result-win',win);
 next.hidden=false;
 if(s.round===4){
  s.done=true;const before=st.stats[4];st.stats[4]=Math.min(100,before+Math.floor(s.points/10));
  speech+=' 오늘 체육대회는 여기까지입니다. 모두 정말 수고 많았습니다!';
  if(!win&&mode===3)result+=' · 실패 확정 (재도전 불가)';
  result+=' · 최종 '+s.points+'점 · 명성 +'+(st.stats[4]-before);
  save();renderHud();next.textContent='학교로 돌아가기';next.onclick=()=>closePanel();
 }else{
  save();next.textContent='다음 종목';next.onclick=intro;
 }
 $('sports-result').textContent=result;
 $('sports-status').textContent=s.done?'체육대회 종료':'경기 종료';
 showTeacher(speech);next.focus({preventScroll:true});
}
function frame(now){if(!active||$('sports-modal').hidden){active=false;return}const dt=Math.min(.035,(now-last)/1000);last=now;t+=dt;g.fillStyle='#613653';g.fillRect(0,0,640,320);
if(mode===3){if(t>=cakeNext){cakeNext=t+1.15;cake.push({word:words[Math.floor(Math.random()*words.length)],x:610,y:65+Math.random()*180});}for(const q of cake){q.x-=dt*(90-stamina*.35);txt("🍰",q.x,q.y,28);txt(q.word,q.x,q.y+24,16);}cake=cake.filter(q=>{if(q.x<35){cakeMiss++;return false}return true});txt("성공 "+cakeHits+" / 12 · 놓침 "+cakeMiss+" · "+Math.ceil(25-t)+"초",320,28);if(t>=25||cakeMiss>=7){finish(cakeHits>=12);return}}else if(mode===1){pull-=dt*(4.8+(100-stamina)*.012);pull=clamp(pull,-100,100);g.fillStyle='#f2d1aa';g.fillRect(65,155,510,8);g.fillStyle='#fff';g.fillRect(318+pull*2.4,130,5,60);txt('우리 반  ◀       │       ▶  상대 반',320,110);txt('당기는 힘 '+Math.round(pull)+' / 100',320,230);txt(Math.max(0,Math.ceil(12-t))+'초',320,45);if(pull>=100||t>=12||pull<=-100){finish(pull>=100||(t>=12&&pull>=35));return}}
else if(mode===2){const phase=t%1.15,k=Math.floor(t/1.15),w=.10+stamina*.0012;g.fillStyle='#946685';g.fillRect(60,140,520,30);g.fillStyle='#78d58a';g.fillRect(60+(.82-w)/1.15*520,140,2*w/1.15*520,30);g.fillStyle='#fff';g.fillRect(60+phase/1.15*520,132,5,46);txt('성공 '+jumps+' / 12',320,75);txt('초록색 구간에서 점프!',320,240);if(k>=12){finish(jumps>=9);return}}
else{g.fillStyle='#dca4b9';g.fillRect(0,270,640,50);g.fillStyle='#eee';g.fillRect(316,180,8,90);const speed=180+stamina*1.6;p.x=clamp(p.x+dt*speed*((keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)),20,295);if((keys.has('w')||keys.has('arrowup'))&&p.y>=270)p.vy=-320-stamina*1.4;const target=b.x>320?b.x:510;a.x=clamp(a.x+clamp(target-a.x,-1,1)*dt*(mode===3?265:155),345,620);if(b.x>320&&Math.abs(a.x-b.x)<45&&b.y<235&&b.y>130&&a.y>=270)a.vy=-370;for(const q of [p,a]){q.vy+=dt*850;q.y+=q.vy*dt;if(q.y>=270){q.y=270;q.vy=0}}if(serve>0)serve-=dt;else{b.vy+=dt*420;b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.x<10||b.x>630){b.vx*=-1;b.x=clamp(b.x,10,630)}if(Math.abs(b.x-320)<12&&b.y>170){b.vx*=-1;b.x+=Math.sign(b.vx)*12}for(const q of [p,a])if(b.vy>0&&Math.hypot(b.x-q.x,b.y-(q.y-28))<34){b.vy=-360;b.vx=q===p?175+strength:-(mode===3?260:170)}if(b.y>=270){if(b.x>320)score++;else enemy++;resetBall()}}for(const [q,col] of [[p,'#f5cf8a'],[a,'#e0a1a1']]){g.fillStyle=col;g.fillRect(q.x-15,q.y-40,30,40);g.beginPath();g.arc(q.x,q.y-49,14,0,7);g.fill()}g.fillStyle='#fff';g.beginPath();g.arc(b.x,b.y,10,0,7);g.fill();txt(score+'  :  '+enemy,320,35,28);txt('우리 반',125,35);txt(mode===3?'체육쌤':'상대 반',510,35);if(score>=5||enemy>=5||t>100){finish(score>=5||score>enemy);return}}
if(now-lastCheckpoint>=CHECKPOINT_MS)checkpoint();
raf=requestAnimationFrame(frame)}
return {open};};
