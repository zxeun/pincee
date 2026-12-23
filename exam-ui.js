'use strict';
window.createExamUI=function({getState,openPanel,closePanel,save,renderHud}){
 const E=Midterm,L=SchoolLife,$=id=>document.getElementById(id);
 let appealConfirmOpen=false,exitSource=null,previousFocus=null,reviewingFirst=false,teacherTarget=null;
 // The current exam remains stored in midterm; review/appeal of the earlier exam
 // uses a view with its own record so the two results cannot overwrite one another.
 function examState(){const st=getState();if(teacherTarget===2&&!st.finalStarted)return {...st,midterm:null};if((teacherTarget===1||reviewingFirst)&&st.finalStarted)return {...st,midterm:st.firstExam||null};return st;}
 function openLatestScores(){reviewingFirst=false;openScores();}
 function openFirstScores(){const st=getState();if(st.finalStarted&&st.firstExam?.status==='report'){reviewingFirst=true;openScores();}}

 const appealLocked=e=>!E.appealAllowed(examState(),e);
 const appealExpired=e=>e?.status==='report'&&(e.appeal==='expired'||!E.inAppealMonth(examState(),e));
 const numberChars=['①','②','③','④','⑤'];
 function openExam(){
  teacherTarget=null;reviewingFirst=false;
  if(examState().midterm?.status!=='exam')return;
  GameMap.homeForExam();openPanel('exam-modal');renderExam();
 }
 function renderExam(){
  const e=examState().midterm,i=e.index,s=E.SUBJECTS[i];
  $('exam-title').textContent=(e.target===2?'11월 기말고사':'4월 중간고사')+' · '+s.name;
  $('exam-progress').innerHTML=E.SUBJECTS.map((a,j)=>'<span class="'+(j<i?'done':j===i?'active':'')+'">'+(j<i?'✓ ':'')+a.name+'</span>').join('');
  $('exam-info').textContent='공부 '+e.info.studied+'/'+e.info.total+'주 ('+Math.round(e.info.ratio*100)+'%) · 지능 '+e.info.intel+' · 자동 정답 '+e.info.auto+'/5문항';
  const body=$('exam-questions');body.replaceChildren();
  s.questions.forEach((q,j)=>{
   const row=document.createElement('section');row.className='exam-row'+(e.locked[i][j]?' auto':'');
   const question=document.createElement('div');question.className='exam-question';question.textContent=(j+1)+'번';
   const mark=document.createElement('div');mark.className='omr-row';
   const hint=document.createElement('small');hint.textContent=e.locked[i][j]?'자동 정답':'OMR '+(j+1)+'번';mark.append(hint);
   const group=document.createElement('div');group.className='omr-bubbles';group.setAttribute('role','group');group.setAttribute('aria-label',(j+1)+'번 OMR 마킹');
   for(let k=1;k<=5;k++){const b=document.createElement('button');b.type='button';b.className='omr-bubble';b.textContent=k;b.setAttribute('aria-label',(j+1)+'번 문제 '+k+'번 답');b.setAttribute('aria-pressed',String(e.marks[i][j]===k));b.disabled=e.locked[i][j];b.addEventListener('click',()=>{if(!E.mark(e,j,k))return;save();[...group.children].forEach((a,m)=>a.setAttribute('aria-pressed',String(m+1===k)));updateSubmit()});group.append(b)}
   mark.append(group);row.append(question,mark);body.append(row);
  });
  function updateSubmit(){const count=e.marks[i].filter(v=>v!==null).length;$('exam-count').textContent=count+'/5 마킹 완료';$('exam-submit').disabled=count!==5}
  updateSubmit();$('exam-submit').textContent=i===4?'최종 제출 · 성적표 확인':s.name+' 제출';
  $('exam-submit').onclick=()=>{if(!E.submit(e))return;save();renderHud();if(e.status==='report')openScores();else{renderExam();$('exam-panel').scrollTop=0}};
 }
 function openScores(){
  teacherTarget=null;
  const st=examState(),e=st.midterm;if(e?.status!=='report')return;
  openPanel('scores-modal');
  $('score-exam-switch').hidden=!st.finalStarted||st.firstExam?.status!=='report';
  $('score-exam-first').setAttribute('aria-pressed',String(reviewingFirst));
  $('score-exam-final').setAttribute('aria-pressed',String(!reviewingFirst));
  $('scores-title').textContent=e.target===2?'11월 기말고사 성적표':'4월 중간고사 성적표'; $('scores-name').textContent='1학년 12반 · '+(st.playerName||'신입생');
  $('scores-body').innerHTML=E.SUBJECTS.map((s,i)=>{
   const score=e.scores[i],grade=E.grade(score),math=i===(e.target??1);
   const note=math?(e.appeal==='won'?'이의제기 반영 완료':e.appeal==='abandoned'?'이의제기 포기 · 정정 불가':appealExpired(e)?'이의제기 기간 종료 · 성적 확정':score===79?'채점 보류 · 이의제기 가능':'이의제기 가능'):'';
   return '<tr class="'+(math?'math-score':'')+'"><th scope="row">'+s.name+'</th><td><strong>'+score+'</strong>점 '+(note?'<small>'+note+'</small>':'')+'</td><td><span class="grade-badge grade-'+grade+'">'+grade+'등급</span></td></tr>';
  }).join('');
  $('scores-average').textContent=(e.scores.reduce((a,b)=>a+b,0)/5).toFixed(1)+'점';
  $('scores-note').textContent=(e.lucky?'🏆 찍신 업적 달성! · ':'')+(e.appeal==='won'?'선생님과의 대결에서 이겨 점수가 정정됐어.':e.appeal==='abandoned'?'이 시험의 이의제기를 포기하여 점수가 확정되었어요. 다시 정정할 수 없어요.':appealExpired(e)?'정기고사 이의제기 기간이 끝나 성적이 확정되었어요.':(e.target===2?'사회 1등급은 이의제기에 성공해야 받을 수 있어. 사회 선생님은 교무실에 계셔.':'수학 1등급은 이의제기에 성공해야 받을 수 있어. 수학 선생님은 9반에 계셔.'));
  $('scores-appeal').textContent=e.appeal==='won'?'이의제기 완료 ✓':e.appeal==='abandoned'?'이의제기 포기 · 정정 불가':appealExpired(e)?'이의제기 기간 종료 · 성적 확정':(e.target===2?'사회 이의제기 · 교무실 선생님 만나기':'수학 이의제기 · 9반 선생님 만나기');
  $('scores-appeal').disabled=appealLocked(e);
  (appealLocked(e)?$('scores-return'):$('scores-appeal')).focus({preventScroll:true});
 }
 $('score-exam-first').onclick=openFirstScores;
 $('score-exam-final').onclick=openLatestScores;
 $('scores-close').onclick=() => closePanel();
 $('scores-return').onclick=()=>closePanel();
 $('scores-appeal').onclick=()=>{
  const e=examState().midterm;if(e?.status!=='report'||appealLocked(e))return;
  if(e.appeal!=='requested')e.appeal='requested';save();closePanel();GameMap.approachNpc(e.target===2?L.SOCIAL_TEACHER.id:L.MATH_TEACHER.id);
 };
 function openTeacher(target=1){
  teacherTarget=target===2?2:1;reviewingFirst=teacherTarget===1&&!!getState().finalStarted;
  const e=examState().midterm;
  if(!appealLocked(e)&&e?.battle?.status==='active'){if(e.target===2&&e.battle.phase!==3)E.startBattle(examState());openBattle();return}
  openPanel('math-modal');const social=teacherTarget===2;const title=social?'사회 선생님':'수학 선생님';$('math-modal').querySelector('h2').textContent=title;$('teacher-room').textContent=social?'교무실':'9반';$('math-modal').querySelector('section').setAttribute('aria-label',title+'과 대화');const art=$('math-modal').querySelector('.math-art');art.style.backgroundImage=social?'url(assets/social.webp)':'';art.setAttribute('aria-label',title+' 컨셉아트');
  $('math-chat').textContent=e?.appeal==='won'?'채점 점수는 정정했다. 앞으로도 열심히 공부하도록.':e?.appeal==='abandoned'?'이의제기를 포기했으니 이번 시험 성적은 확정이야.':appealExpired(e)?'이의제기 기간은 끝났어. 성적은 확정이야.':e?.status==='report'?(e.target===2?'사회 점수에 이의가 있다고? 국기를 맞혀 봐.':'수학 점수에 이의가 있다고? 어디, 네 풀이와 근거를 직접 보여 줘.'):(social?'사회 수업 열심히 듣고 있니? 11월 기말고사도 잘 준비해.':'수학 수업 열심히 들어. 중간고사 준비는 잘 되어 가니?');
  $('math-fight').hidden=e?.status!=='report'||appealLocked(e);
  $('math-fight').textContent=e?.appeal==='lost'?'다시 이의제기 전투':'이의제기 전투 시작';
  $('math-fight').focus({preventScroll:true});if($('math-fight').hidden)$('math-close').focus({preventScroll:true});
 }
 $('math-close').onclick=()=>requestExit();
 $('math-fight').onclick=()=>{if(E.startBattle(examState())){save();openBattle()}};
 function openBattle(){
  if(appealLocked(examState().midterm)||!examState().midterm?.battle)return;
  openPanel('battle-modal');renderBattle();
 }
 function renderBattle(){
  const st=examState(),e=st.midterm,b=e.battle; if(!b.phase&&b.status==='active'){b.phase=1;} $('battle-title').textContent=b.phase===2?'PHASE 2 · 재드래곤':'PHASE 1 · 이재용'; $('battle-modal').querySelector('.battle-teacher strong').textContent=b.phase===2?'재드래곤':'이재용';
  if(e.target===2){$('battle-title').textContent='국기 퀴즈 · 사회 선생님';$('battle-modal').querySelector('.battle-teacher strong').textContent='사회 선생님';}$('battle-modal').querySelector('.math-art').style.backgroundImage=e.target===2?'url(assets/social.webp)':''; $('battle-player').textContent=st.playerName||'신입생';
  $('battle-turn').textContent='TURN '+(b.turn+1);
  $('battle-hp').textContent=b.hp+' / '+b.maxHp;
  $('battle-enemy').textContent=b.resolve+' / '+b.maxResolve;
  $('battle-hp-bar').style.width=(b.hp/b.maxHp*100)+'%';
  $('battle-enemy-bar').style.width=(b.resolve/b.maxResolve*100)+'%';
  $('battle-message').textContent=b.message;
  $('battle-focus').textContent=b.focus?'집중 상태 · 반례 강화':'';
  const choices=$('battle-actions');generation++;choices.style.display='';choices.replaceChildren();$('battle-modal').classList.toggle('phase-two',b.phase===2);
  $('battle-end').hidden=b.status==='active';
  if(b.status==='active'&&e.target===2){flagGame(st,choices);
  }else if(b.status==='active'&&b.phase===2){
   if(!b.mode)b.mode='dodge';miniGame(st,choices);
  }else if(b.status==='active'){
   E.ACTIONS.forEach(a=>{const btn=document.createElement('button');btn.type='button';btn.textContent=a.name;const d=document.createElement('small');d.textContent=a.desc;btn.append(d);btn.onclick=()=>{if(appealConfirmOpen)return;if(E.battleAction(st,a.id)){save();renderHud();renderBattle()}};choices.append(btn)});
  }else{
   $('battle-result').textContent=b.status==='won'?'승리! '+b.gain+'점 획득 · '+E.grade(e.scores[e.target??1])+'등급':'이의제기 실패';
   $('battle-return').textContent=b.status==='won'?'정정된 성적표 확인':'다시 도전하기';
   $('battle-return').onclick=()=>{if(b.status==='won')openScores();else if(E.startBattle(st)){save();renderBattle()}};
  }
 }
  function flagGame(st,host){
   const b=st.midterm.battle, token=generation, answers=[['사우디아라비아','사우디'],['우간다'],['그레나다'],['세인트키츠네비스','세인트키츠앤네비스','세인트키츠와네비스','세인트키츠네비스연방']];
   const i=b.turn;host.style.display='block';const img=document.createElement('img');img.src='assets/flag-'+(i+1)+'.webp';img.alt='국기 문제 '+(i+1);img.style.cssText='display:block;width:min(100%,320px);max-height:180px;object-fit:contain;margin:8px auto';host.append(img);
   const form=document.createElement('form'),input=document.createElement('input'),btn=document.createElement('button'),clock=document.createElement('p');input.placeholder='국가 이름';input.style.cssText='padding:10px;color:#111;max-width:65%';btn.textContent='정답 제출';form.append(input,btn);host.append(clock,form);input.focus();let left=20,done=false;
   function submit(){if(done||appealConfirmOpen||token!==generation||$('battle-modal').hidden)return;done=true;clearInterval(timer);const correct=answers[i].includes(input.value.normalize('NFKC').replace(/[\s·-]/g,''));E.flagAnswer(st,correct);if(b.status==='active')b.message=correct?'정답! 사회 선생님 HP -25':'오답! 정답: '+answers[i][0];save();renderHud();renderBattle();}
   form.onsubmit=ev=>{ev.preventDefault();submit()};clock.textContent='문제 '+(i+1)+'/4 · 20초';const timer=setInterval(()=>{if(token!==generation||$('battle-modal').hidden){clearInterval(timer);return}if(appealConfirmOpen)return;clock.textContent='문제 '+(i+1)+'/4 · '+(--left)+'초';if(left<=0){input.value='';submit()}},1000);
  }
  let generation=0;
  function miniGame(st,host){
   const b=st.midterm.battle, token=++generation, c=document.createElement('canvas');c.width=420;c.height=210;c.style.cssText='width:100%;max-width:420px;background:#000;border:4px solid #fff;touch-action:none;display:block;margin:auto';host.style.display='block';host.append(c);const g=c.getContext('2d');const note=document.createElement('p');note.textContent=b.mode==='attack'?'스페이스 또는 버튼으로 중앙 타이밍에 공격':'방향키 / WASD 또는 화면 드래그로 회피 (6초)';host.append(note);const button=document.createElement('button');button.textContent=b.mode==='attack'?'공격!':'탄막 시작';host.append(button);let started=false,keys=new Set(),x=210,y=170,bullets=[],last=0,spawn=0,begin=0,inv=0,position=0;
   function active(){return token===generation&&!$('battle-modal').hidden&&c.isConnected&&b.status==='active';}
   function cleanup(){window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);if(token===generation)host.style.display='';}
   function next(){cleanup();save();renderHud();renderBattle();}
   function hit(){if(appealConfirmOpen||!active()||!started||b.mode!=='attack')return;E.timedAttack(st,1-Math.abs(position-210)/210);next();}
   function down(e){if(appealConfirmOpen||!active())return;const k=e.key.toLowerCase();if(['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d',' '].includes(k)){e.preventDefault();keys.add(k);if(k===' '&&b.mode==='attack'&&!e.repeat)hit();}}
   function up(e){keys.delete(e.key.toLowerCase());}window.addEventListener('keydown',down);window.addEventListener('keyup',up);
   function pointer(e){if(appealConfirmOpen||b.mode!=='dodge'||!started)return;const r=c.getBoundingClientRect();x=Math.max(10,Math.min(410,(e.clientX-r.left)*420/r.width));y=Math.max(10,Math.min(200,(e.clientY-r.top)*210/r.height));}c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);pointer(e)};c.onpointermove=e=>{if(e.buttons)pointer(e)};
   function frame(now){if(!active()){cleanup();return;}if(appealConfirmOpen){if(begin)begin+=now-(last||now);last=now;keys.clear();requestAnimationFrame(frame);return;}if(!begin)begin=now;const t=(now-begin)/1000,dt=Math.min(.04,(now-(last||now))/1000);last=now;g.clearRect(0,0,420,210);if(b.mode==='attack'){position=210+190*Math.sin(t*3.8-Math.PI/2);g.fillStyle='#475569';g.fillRect(20,90,380,28);g.fillStyle='#72d6a0';g.fillRect(185,90,50,28);g.fillStyle='#fff';g.fillRect(position-3,78,6,52);if(t>8){E.timedAttack(st,0);next();return;}}else{const speed=190;x=Math.max(10,Math.min(410,x+speed*dt*((keys.has('arrowright')||keys.has('d')?1:0)-(keys.has('arrowleft')||keys.has('a')?1:0))));y=Math.max(10,Math.min(200,y+speed*dt*((keys.has('arrowdown')||keys.has('s')?1:0)-(keys.has('arrowup')||keys.has('w')?1:0))));if(t>0.8&&t>spawn){spawn=t+.22;const side=b.turn%3;for(let i=0;i<2;i++)bullets.push({x:side===1?-12:Math.random()*420,y:side===1?Math.random()*210:-15,vx:side===1?125:side===2?(Math.random()-.5)*130:0,vy:side===1?0:100+b.turn*12,s:['∑','π','√','∫','∞','×'][Math.floor(Math.random()*6)]});}g.font='bold 22px sans-serif';g.fillStyle='#f8e7bc';for(const q of bullets){q.x+=q.vx*dt;q.y+=q.vy*dt;g.fillText(q.s,q.x-8,q.y+7);if(now>inv&&Math.hypot(q.x-x,q.y-y)<17){E.hurt(st,9);inv=now+650;save();$('battle-hp').textContent=b.hp+' / '+b.maxHp;$('battle-hp-bar').style.width=b.hp/b.maxHp*100+'%';if(b.status!=='active'){next();return;}}}g.fillStyle=now<inv?'#ffaaaa':'#ff435e';g.fillText('♥',x-10,y+7);g.fillStyle='#fff';g.font='13px sans-serif';g.fillText(Math.max(0,6-t).toFixed(1)+'초',8,18);if(t>=6){E.dodgeDone(st);next();return;}}requestAnimationFrame(frame);}
   function start(){if(started)return;started=true;button.textContent=b.mode==='attack'?'공격!':'회피 중…';if(b.mode==='dodge')button.disabled=true;requestAnimationFrame(frame);}button.onclick=()=>{if(!started)start();else hit()};start();
  }
 function dismissConfirmation(){
   if(!appealConfirmOpen)return;
   const source=exitSource,focus=previousFocus;
   appealConfirmOpen=false;exitSource=null;previousFocus=null;
   $('appeal-confirm-modal').hidden=true;
   if(source)$(source).querySelector('section').inert=false;
   if(focus?.isConnected)focus.focus({preventScroll:true});
  }
  function requestExit(){
   if(appealConfirmOpen){dismissConfirmation();return;}
   const e=examState().midterm,source=!$('battle-modal').hidden?'battle-modal':'math-modal';
   if(!e||e.status!=='report'||appealLocked(e)||(source==='math-modal'&&e.appeal==='none')){closePanel();return;}
   exitSource=source;previousFocus=document.activeElement;appealConfirmOpen=true;
   $(source).querySelector('section').inert=true;
   const subject=e.target===2?'사회':'수학';
   $('appeal-confirm-title').textContent=subject+' 이의제기 포기';
   $('appeal-confirm-message').textContent='정말 '+subject+' 이의제기를 포기할까요? 포기하면 이번 시험 성적이 확정되고, 성적표를 다시 열거나 선생님을 만나도 정정할 수 없어요.';
   $('appeal-confirm-modal').hidden=false;$('appeal-keep').focus({preventScroll:true});
  }
  $('appeal-keep').onclick=dismissConfirmation;
  $('appeal-abandon').onclick=()=>{
   if(!appealConfirmOpen)return;
   if(E.abandonAppeal(examState())){generation++;dismissConfirmation();save();renderHud();openScores();}
   else{dismissConfirmation();closePanel();}
  };
  $('battle-exit').onclick=requestExit;
  return {openExam,openScores:openLatestScores,openTeacher,openBattle,requestExit};
};
