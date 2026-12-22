window.createExtra=function({getState,openPanel,closePanel,save,renderHud,revealEnding}){const $=id=>document.getElementById(id),c=$('extra-canvas'),g=c.getContext('2d'),body=$('extra-buttons');let animationFrame=0,timer=0,keys=new Set(),tripInteract=null,pos={x:70,y:170};const names={jail:'깜빵 엔딩',rich:'재벌 엔딩',normal:'방학 엔딩',seoul:'서울대 엔딩',boss:'학교짱 엔딩',crown:'왕위찬탈 엔딩',nation:'전국제패 엔딩',conquest:'학교정복 엔딩'};const endingImages={"nation": "assets/ending-nation.jpg", "seoul": "assets/ending-seoul.webp", "rich": "assets/ending-rich.webp", "jail": "assets/ending-jail.webp", "normal": "assets/ending-normal.jpg", "boss": "assets/ending-boss.webp", "crown": "assets/ending-crown.webp", "conquest": "assets/ending-conquest.webp"};const presidentSheet=new Image();presidentSheet.src='assets/president-sheet.webp';
const endingImage=document.createElement("img");endingImage.id="ending-art";endingImage.hidden=true;body.before(endingImage);function button(t,f){let b=document.createElement('button');b.className='primary';b.textContent=t;b.onclick=f;body.append(b);return b}function screen(title,msg){clearInterval(timer);timer=0;cancelAnimationFrame(animationFrame);animationFrame=0;tripInteract=null;keys.clear();c.onclick=c.onpointerdown=c.onpointerup=c.onpointercancel=null;$('trip-guide').hidden=true;$('trip-progress').hidden=true;$('trip-active-help').hidden=true;endingImage.hidden=true;endingImage.removeAttribute("src");const principalStage=$('principal-stage');principalStage.hidden=true;principalStage.classList.remove('principal-entering','is-angry');principalStage.setAttribute('aria-label','미소 짓는 교장 선생님');openPanel('extra-modal');$('extra-title').textContent=title;$('extra-text').textContent=msg;body.replaceChildren();c.hidden=true}function end(id){let s=getState();s.ending=id;s.unlocked??=[];if(!s.unlocked.includes(id))s.unlocked.push(id);save();show()}function show(){let s=getState();revealEnding(s.ending,showResult)}function showResult(){let s=getState();screen(names[s.ending]||'엔딩',s.ending==='jail'&&s.jailReason?s.jailReason:'달성한 엔딩: '+(s.unlocked||[]).map(x=>names[x]).join(' · '));if(endingImages[s.ending]){endingImage.src=endingImages[s.ending];endingImage.alt=names[s.ending];endingImage.hidden=false;}if(['crown','nation'].includes(s.ending))button('히든 엔딩 보기 · 교장쌤 도전',()=>fight('principal'));button('다시 시작',()=>{localStorage.removeItem('chungyeo-life-v1');location.reload()})}function park(){
 const s=getState();s.trip??={wins:[],done:false};if(s.trip.done)return;
 const npcs=[{x:180,y:80,n:'A고',count:5},{x:440,y:90,n:'B고',count:12},{x:440,y:250,n:'C고',count:22}];
 let schoolButtons=[];
 function team(){const a=SchoolLife.counts(s);return a.allies+a.henchmen;}
 function refreshProgress(){
  $('trip-team-count').textContent=team()+'명';$('trip-win-count').textContent=s.trip.wins.length+' / 3';
  $('trip-guide-team').textContent=team()+'명';$('trip-guide-progress').textContent=s.trip.wins.length+' / 3';
  schoolButtons.forEach((b,i)=>{const n=npcs[i],won=s.trip.wins.includes(n.n);b.disabled=won;b.textContent=won?n.n+' · 승리 완료 ✓':n.n+' (상대 '+n.count+'명) 대결';});
 }
 function guide(){
  screen('9월 현장체험학습 · 안내','놀이공원에서 타교 학생 3팀과 대결할 수 있어요. 먼저 목표와 보상을 확인해 보세요.');
  $('trip-guide').hidden=false;refreshProgress();button('놀이공원 탐방 시작',enter);
 }
 function draw(){
  g.fillStyle='#91b47b';g.fillRect(0,0,640,320);g.fillStyle='#e7cda3';g.fillRect(0,145,640,45);g.fillRect(300,0,45,320);
  g.font='42px sans-serif';g.fillText('🎡',45,75);g.fillText('🎢',510,65);g.fillText('🎠',65,285);g.fillText('🍿',535,285);
  g.textAlign='center';g.font='bold 16px sans-serif';
  for(const n of npcs){const won=s.trip.wins.includes(n.n);g.fillStyle=won?'#d9edcb':'#fff1ef';g.fillRect(n.x-52,n.y-21,104,55);
   g.fillStyle=won?'#376442':'#804660';g.fillText('👥 '+n.n,n.x,n.y);g.font='bold 13px sans-serif';g.fillText(won?'✓ 승리 완료':'상대 '+n.count+'명',n.x,n.y+21);g.font='bold 16px sans-serif';}
  g.textAlign='start';const face=keys.has('arrowleft')||keys.has('a')?'left':keys.has('arrowright')||keys.has('d')?'right':keys.has('arrowup')||keys.has('w')?'up':'down';
  const walking=['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d'].some(k=>keys.has(k));
  PlayerStyle.draw(g,Math.max(0,Math.min(608,pos.x-16)),Math.max(0,Math.min(278,pos.y-36)),s.outfit,face,walking?1+Math.floor(performance.now()/100)%2:0);
 }
 function encounter(n){
  if(s.trip.wins.includes(n.n)){$('extra-text').textContent=n.n+' 대결은 이미 완료했어요. 보상은 한 번만 받을 수 있어요.';return;}
  const total=team();
  if(total>=n.count){const beforeStrength=s.stats[2],beforeFame=s.stats[4];s.trip.wins.push(n.n);s.stats[2]=Math.min(100,beforeStrength+8);s.stats[4]=Math.min(100,beforeFame+12);
   $('extra-text').textContent=n.n+' 승리! 우리 편 '+total+'명 / 상대 '+n.count+'명 · 근력 +'+(s.stats[2]-beforeStrength)+' · 명성 +'+(s.stats[4]-beforeFame)+(s.trip.wins.length===3?' · 세 학교 대결 모두 완료!':'');
  }else $('extra-text').textContent=n.n+' 패배 · 우리 편 '+total+'명 / 상대 '+n.count+'명 · '+(n.count-total)+'명 부족 / 능력치 변화 없음';
  save();renderHud();refreshProgress();draw();
 }
 function finishTrip(){s.trip.done=true;save();clearInterval(timer);timer=0;tripInteract=null;keys.clear();closePanel();}
 function askReturn(){
  if(s.trip.wins.length===3){finishTrip();return;}
  screen('현장체험학습 종료','아직 '+(3-s.trip.wins.length)+'곳과의 승리 기록이 없어요. 학교로 돌아가면 더 이상 이 대결에 참여할 수 없어요. 돌아갈까요?');
  button('더 탐방하기',enter);button('학교로 돌아가기',finishTrip);
 }
 function enter(){
  screen('9월 현장체험학습 · 놀이공원','학교 버튼을 클릭해 대결하거나 상대 가까이에서 E키를 누르세요.');
  $('trip-progress').hidden=false;$('trip-active-help').hidden=false;c.hidden=false;schoolButtons=[];
  for(const n of npcs){button(n.n+' 대결',()=>encounter(n));schoolButtons.push(body.lastElementChild);}
  button('안내 다시 보기',guide);button('학교로 돌아가기',askReturn);
  refreshProgress();
  tripInteract=()=>{const n=[...npcs].sort((a,b)=>Math.hypot(a.x-pos.x,a.y-pos.y)-Math.hypot(b.x-pos.x,b.y-pos.y))[0];
   if(Math.hypot(n.x-pos.x,n.y-pos.y)<60)encounter(n);else $('extra-text').textContent='상대 학교 학생에게 더 가까이 가서 E키를 누르세요.';
  };
  timer=setInterval(()=>{
   if($('extra-modal').hidden){clearInterval(timer);timer=0;tripInteract=null;keys.clear();return;}
   pos.x=Math.max(15,Math.min(625,pos.x+4*(Number(keys.has('arrowright')||keys.has('d'))-Number(keys.has('arrowleft')||keys.has('a')))));
   pos.y=Math.max(25,Math.min(300,pos.y+4*(Number(keys.has('arrowdown')||keys.has('s'))-Number(keys.has('arrowup')||keys.has('w')))));draw();
  },30);
  c.onclick=e=>{const r=c.getBoundingClientRect();pos={x:Math.max(15,Math.min(625,(e.clientX-r.left)*640/r.width)),y:Math.max(25,Math.min(300,(e.clientY-r.top)*320/r.height))};const n=npcs.find(n=>Math.hypot(n.x-pos.x,n.y-pos.y)<55);if(n)encounter(n);else draw();};
  draw();
 }
 guide();
}
window.addEventListener('keydown',e=>{if($('extra-modal').hidden||!tripInteract)return;const k=e.key.toLowerCase();if(['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d'].includes(k)){keys.add(k);e.preventDefault();}else if(k==='e'&&!e.repeat){e.preventDefault();tripInteract();}});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>keys.clear());
function principal(){
 let round=0,mode='intro';
 screen('교장 선생님','중졸주제에 용감하군..');
 const stage=$('principal-stage'),title=$('extra-title'),message=$('extra-text');
 stage.hidden=false;stage.classList.add('principal-entering');
 button('대결 시작',play).focus({preventScroll:true});
 const moves=['가위','바위','보'],losingMoves=['보','가위','바위'];
 function play(){
  if((mode!=='intro'&&mode!=='result')||round>=3)return;
  mode='choice';
  title.textContent='교장 선생님 · 가위바위보';
  message.textContent='ROUND '+(round+1)+' / 3';
  body.replaceChildren();
  moves.forEach((v,i)=>button(v,()=>choose(i)));
  body.firstElementChild?.focus({preventScroll:true});
 }
 function choose(i){
  if(mode!=='choice')return;
  mode='result';round++;
  if(round===1){
   // The first round is the principal's first loss. Keep the second
   // expression for all subsequent rounds; the transformation plays once.
   stage.classList.remove('principal-entering');
   stage.classList.add('is-angry');
   stage.setAttribute('aria-label','첫 패배 후 분노한 교장 선생님');
  }
  message.textContent='ROUND '+round+' / 3 · 나: '+moves[i]+' / 교장쌤: '+losingMoves[i]+' — 승리!';
  body.replaceChildren();
  button(round===3?'학교정복 엔딩':'다음 라운드',()=>{
   if(mode!=='result')return;
   if(round===3){mode='finished';end('conquest');}
   else play();
  }).focus({preventScroll:true});
 }
}
function slap(){
 const s=getState();let hp=100,enemy=100,phase='attack',start=0,active=true,pointer=null,hitAt=-Infinity,hitDirection=1;
 screen('학생회장 · 장미와 동백','공격: 학생회장의 얼굴 위를 빠르게 가로로 스와이프!');
 c.hidden=false;c.style.touchAction='none';
 const dodge=button('회피',()=>{
  if(phase!=='defend')return;
  const elapsed=performance.now()-start;
  if(elapsed>=900&&elapsed<=1600){phase='attack';dodge.disabled=true;$('extra-text').textContent='회피 성공! 반격 기회!'}
  else $('extra-text').textContent='너무 빨라!';
 });
 dodge.disabled=true;
 function meter(x,y,label,value,color){
  g.textAlign='left';g.fillStyle='#fff0ed';g.font='bold 15px sans-serif';g.fillText(label+' '+value,x,y);
  g.fillStyle='#291b2e';g.fillRect(x,y+9,166,13);
  g.fillStyle=color;g.fillRect(x+2,y+11,162*value/100,9);
  g.strokeStyle='#e9cba5';g.lineWidth=1;g.strokeRect(x,y+9,166,13);
 }
 function draw(now){
  if(!active||$('extra-modal').hidden)return;
  const bg=g.createLinearGradient(0,0,640,320);bg.addColorStop(0,'#482a45');bg.addColorStop(.5,'#916582');bg.addColorStop(1,'#482a45');
  g.fillStyle=bg;g.fillRect(0,0,640,320);
  g.strokeStyle='#e2c49e';g.lineWidth=1;g.strokeRect(7,7,626,306);
  g.fillStyle='#eed7ee';g.fillRect(224,16,192,240);
  g.strokeStyle='#f2d5a8';g.lineWidth=3;g.strokeRect(224,16,192,240);
  g.save();g.beginPath();g.rect(226,18,188,236);g.clip();
  const elapsed=now-hitAt;const motion=elapsed>=0&&elapsed<240?Math.sin(elapsed/240*Math.PI)*9*hitDirection:0;
  // Use the large illustrated portrait from the supplied student-president sheet.
  // Its natural source rectangle contains only the portrait, not adjacent poses.
  if(presidentSheet.complete&&presidentSheet.naturalWidth){
   g.imageSmoothingEnabled=false;
   g.drawImage(presidentSheet,590,38,384,480,226+motion,18,188,236);
  }else{
   g.fillStyle='#80516f';g.font='bold 13px sans-serif';g.textAlign='center';g.fillText('학생회장 이미지 불러오는 중…',320,145);
  }
  g.restore();
  meter(22,32,'내 HP',hp,'#efb4c5');meter(452,32,'상대 HP',enemy,'#f4c98b');
  g.fillStyle='#ffe4c8';g.font='24px Georgia';g.textAlign='center';g.fillText('✧',106,144);g.fillText('✧',534,144);
  g.fillStyle='#fff3e8';g.font='bold 15px sans-serif';g.fillText('학생회장',320,274);
  g.fillStyle=phase==='defend'&&now-start>=900?'#fff0b6':'#fff3ed';g.font='bold 17px sans-serif';
  g.fillText(phase==='attack'?'← 빠르게 스와이프 →':now-start<900?'상대가 공격 준비 중…':'지금 회피!',320,299);
  if(phase==='defend'&&now-start>1600){
   hp=Math.max(0,hp-25);
   if(!hp){active=false;screen('패배','학생회장에게 패배했다.');button('재도전',slap);button('돌아가기',closePanel);return}
   phase='attack';dodge.disabled=true;$('extra-text').textContent='공격을 받았다! 다시 공격!';
  }
  animationFrame=requestAnimationFrame(draw);
 }
 c.onpointerdown=e=>{
  if(!active||phase!=='attack'||pointer!==null)return;
  pointer={id:e.pointerId,x:e.clientX,t:performance.now()};
  c.setPointerCapture(e.pointerId);
 };
 c.onpointercancel=()=>{pointer=null};
 c.onpointerup=e=>{
  if(!pointer||pointer.id!==e.pointerId)return;
  const {x,t}=pointer;pointer=null;
  if(!active||phase!=='attack'||Math.abs(e.clientX-x)<45)return;
  const now=performance.now();
  enemy=Math.max(0,enemy-Math.round(12+s.stats[2]*.23+Math.min(12,Math.abs(e.clientX-x)/Math.max(1,now-t)*10)));
  hitAt=now;hitDirection=Math.sign(e.clientX-x);
  if(!enemy){active=false;c.onpointerdown=c.onpointerup=c.onpointercancel=null;cancelAnimationFrame(animationFrame);animationFrame=0;s.crownWon=true;end(s.trip?.wins.length===3?'nation':'crown');return}
  phase='defend';start=now;dodge.disabled=false;$('extra-text').textContent='상대 공격! 신호에 맞춰 회피 버튼을 눌러!';
 };
 animationFrame=requestAnimationFrame(draw);
}
function fight(id){if(id==='principal')return principal();if(id==='president')return slap();const s=getState(),label=id==='principal'?'교장쌤':id==='homeroom'?'담임쌤':'학생회장';let hp=70+s.stats[1]/2,enemy=id==='principal'?180:120;screen(label+' 대결','공격을 선택해 상대 HP를 0으로 만들어라!');function update(){ $('extra-text').textContent='내 HP '+Math.ceil(hp)+' · '+label+' HP '+Math.max(0,Math.ceil(enemy));}function hit(stat){enemy-=12+s.stats[stat]*.35;if(enemy<=0){if(id==='principal')end('conquest');else if(id==='homeroom'){s.homeWon=true;save();closePanel()}else{s.crownWon=true;end(s.trip?.wins.length===3?'nation':'crown')}return}hp-=id==='principal'?22:17;if(hp<=0){screen('패배','다시 도전할 수 있어.');button('다시 도전',()=>fight(id));button('돌아가기',()=>s.ending?show():closePanel());return}update()}button('논리 공격',()=>hit(0));button('근력 공격',()=>hit(2));update()}function finish(){const s=getState(),a=SchoolLife.counts(s),mid=s.midterm,first=s.firstExam||mid,final=s.finalStarted?mid:null;if(s.stats[5]>=SchoolLife.JAIL_THRESHOLD)return end('jail');if(a.allies+a.henchmen===SchoolLife.NPCS.length&&first?.appeal==='won'&&final?.appeal==='won'&&s.homeWon&&s.sports?.results?.[3]?.win)return end('boss');if(first?.scores.every(x=>x>=80)&&final?.scores.every(x=>x>=80))return end('seoul');if(s.money>3000)return end('rich');end('normal')}return {park,show,end,fight,finish};};
