'use strict';
(function(){
const L=SchoolLife,Style=PlayerStyle,N=L.NPCS,A=L.ACTIVITIES,$=id=>document.getElementById(id);
const KEY='chungyeo-life-v1';
const GUIDE_SEEN_KEY='chungyeo-guide-seen-v1';
let guideSeen=false;try{guideSeen=localStorage.getItem(GUIDE_SEEN_KEY)==='1'}catch{}
let state=L.initial();
try{const saved=JSON.parse(localStorage.getItem(KEY));if(saved)state=L.upgradeState(saved)}catch{}
let dropoutTimer=0,endingRevealTimer=0,endingRevealDone=null;
let introStep=0,introName='',introText='',teacherChat=false;
let activeNpc=null,plan=[...L.DEFAULT_PLAN],panel=null,reportMode=false;
let sceneTransitioning=false;
let guideOrigin=null,guidePage=0,tripPrepTimer=0,tripPrepDeadlineTimer=0,advanceKind='normal';
const COL=['#8f77b9','#c15786','#bf8551','#aa6cac','#b7954f','#b44b63'];
const WEEK=['#f7dce7','#ebdff4','#faedce','#ead9ed'];
function save(showEnding=true){
 const current=state;const ended=L.enforceImmediateEnding(state);
 if(state.ending)L.recordEnding(state,state.ending);
 try{localStorage.setItem(KEY,JSON.stringify(state))}catch{}
 if(ended&&showEnding)setTimeout(()=>{if(state===current&&state.ending)showCurrentEnding();},0);
}
function formatWon(v){return v.toLocaleString('ko-KR')+'원'}
function sign(v){return v>0?'+'+v:String(v)}
function deltas(d){return Array.isArray(d)?d.map((v,i)=>v?L.STAT_NAMES[i]+' '+sign(v):'').filter(Boolean):[]}
function relation(r){return L.roleName(r)}
function renderHud(){
 $('scores-open').hidden=state.midterm?.status!=='report';
 $('player-name').textContent=state.playerName||'신입생';
 $('player-name').title=state.introduction||'1학년 12반 신입생';
 $('npc-total').textContent=N.length+'명';
 $('chapter').innerHTML='<span>STAGE '+String(state.stage).padStart(2,'0')+'</span> '+L.monthFor(state.stage)+'월'+(state.stage===1?' · 입학식':'')+' <span class="dot"></span> '+(state.ending?'엔딩 달성':state.midterm?.status==='exam'?(state.midterm.target===2?'기말고사':'중간고사'):state.finished?'육성 완료':!state.introComplete?'입학식 진행 중':'자유 탐방');
 $('stat-grid').innerHTML=L.STAT_NAMES.map((name,i)=>'<div class="stat-cell" style="--c:'+COL[i]+'"><div class="stat-line"><span class="stat-label"><span class="stat-icon">'+L.STAT_ICONS[i]+'</span>'+name+'</span><strong class="stat-number" id="stat-'+i+'">'+state.stats[i]+'</strong></div><div class="stat-track"><span style="width:'+Math.min(i===5?state.stats[i]*7:state.stats[i],100)+'%"></span></div></div>').join('');
 $('money').textContent=formatWon(state.money);
 $('stat-3').title='기품 40/70: 알바 성공 수당 +100/+200원 · 기품 60: 동료 영입 명성 +2 · 기품 80 최초 달성: 창혁쌤 특별 대화·전과 최대 -3';
 $('stat-1').title='체력 0이 되는 순간 과로 엔딩 (활동 중에도 즉시 종료)';
 const counts=L.counts(state);$('ally-count').textContent=counts.allies+' / '+counts.henchmen;
 for(const id of ['calendar-open','scores-open','wardrobe-open','guide-open','dropout-open','game-reset'])$(id).disabled=!!state.tripPrep?.active;
 crown.disabled=!L.canChallengePresident(state);crown.title=state.finished?'근력·명성 각 80 이상 필요':'12월 마지막 일정 완료 후 도전할 수 있어요.';
 const workReason=L.workAvailability(state);
 $('outside-link').disabled=!!workReason;$('outside-link').title=workReason||'학교 밖 마라탕 가게에 가요.';
 $('outside-status').textContent=(workReason||'지금 알바 가능 · 3개월마다 1회')+' · 누적 급여 '+formatWon(state.workEarned||0)+' / '+formatWon(L.WORK_KING_TARGET);
 $('calendar-open').innerHTML='<span aria-hidden="true">✦</span> '+(state.finished?'엔딩 확인':state.stage===2&&state.aprilScheduleDone?'5월로 넘어가기':'일정 계획');
 const list=$('npc-list'),scroll=list.scrollTop;list.replaceChildren();
 for(const n of [...N.filter(n=>n.location==='12반'),...N.filter(n=>n.location!=='12반')]){const r=state.npcs[n.id],b=document.createElement('button');b.className=r.ally?(r.henchman?'is-henchman':'is-ally'):'';b.innerHTML='<span>'+n.name+(r.ally?' ✓':'')+'</span><small>'+n.location+' · '+(r.ally?relation(r):r.talks+'/3')+'</small>';b.title=n.name+'에게 이동';b.addEventListener('click',()=>GameMap.approachNpc(n.id));list.appendChild(b)}list.scrollTop=scroll;
}
function openPanel(name){
 if(panel)closePanel(false);
 panel=name;GameMap.pause();
 $(name).hidden=false;
 if(name!=='dialogue')document.querySelector('.game-shell').inert=true;
}
function closePanel(focus=true){
 if(!panel)return;clearTimeout(dropoutTimer);if(panel==='ending-reveal-modal'){clearTimeout(endingRevealTimer);endingRevealDone=null;endingRevealTimer=0;}if(panel!=='dialogue')document.querySelector('.game-shell').inert=false;$(panel).hidden=true;$(panel).classList.remove('scene-revealing','scene-leaving','ending-result-arrival');panel=null;activeNpc=null;reportMode=false;
 if(focus)GameMap.resume();
}
// Every new ending is announced once per save, before its real result appears.
function revealEnding(id,showResult){
 if(state.ending!==id)return;
 function display(animate){
  showResult();
  if(animate&&panel)$(panel).classList.add('ending-result-arrival');
 }
 if(state.lastRevealedEnding===id){display(false);return;}
 if(panel==='ending-reveal-modal'&&endingRevealDone)return;
 openPanel('ending-reveal-modal');
 $('ending-reveal-skip').focus({preventScroll:true});
 endingRevealDone=()=>{
  clearTimeout(endingRevealTimer);endingRevealTimer=0;endingRevealDone=null;
  if(panel!=='ending-reveal-modal'||state.ending!==id)return;
  state.lastRevealedEnding=id;save(false);display(true);
 };
 endingRevealTimer=setTimeout(()=>endingRevealDone?.(),matchMedia('(prefers-reduced-motion: reduce)').matches?650:2100);
}
$('ending-reveal-skip').addEventListener('click',()=>endingRevealDone?.());
function openNpc(id){
 if(state.ending)return;
 if(state.tripPrep?.active){if(Date.now()>=state.tripPrep.deadline){tickTripPrep();return;}if(!N.some(n=>n.id===id))return;}
 if(id===L.SCHOOL_EXIT.id){openOutside();return;}
 if(id===L.VENDING_NPC.id){openVendor();return}
 if(id===L.MATH_TEACHER.id){examUI.openTeacher(1);return}
 if(id===L.SOCIAL_TEACHER.id){examUI.openTeacher(2);return}
 if(id===L.HOMEROOM_TEACHER.id){if(state.stage>=7&&!state.homeWon)extra.fight('homeroom');else openTeacherChat();return}
 const n=N.find(x=>x.id===id);if(!n)return;
 openPanel('dialogue');activeNpc=id;
 const r=state.npcs[id];$('npc-portrait').className='portrait p'+n.appearance;$('npc-portrait').setAttribute('aria-label',n.name+' 일러스트');$('npc-name').textContent=n.name;
 $('npc-message').textContent=L.npcGreeting(state,id);
 $('npc-effect').textContent='';renderNpc();
 const target=r.talks<3&&!r.ally?'talk':!r.ally?'recruit':null;
 (target?$('dialogue').querySelector('[data-npc-action="'+target+'"]'):$('dialogue-exit')).focus({preventScroll:true});
}
function renderNpc(){
 const r=state.npcs[activeNpc];if(!r)return;
 $('npc-relation').textContent=relation(r)+' · 대화 '+r.talks+'/3';
 const talk=$('dialogue').querySelector('[data-npc-action="talk"]'),recruit=$('dialogue').querySelector('[data-npc-action="recruit"]'),extort=$('dialogue').querySelector('[data-npc-action="extort"]');
 talk.disabled=r.ally||r.talks>=3;talk.textContent=talk.disabled?'대화 완료 (3/3)':'대화하기';
 recruit.disabled=r.ally||r.talks<3;recruit.textContent=r.ally?'이미 '+relation(r)+' ✓':L.recruitName(r)+(r.talks<3?' ('+r.talks+'/3)':'');recruit.classList.toggle('henchman-action',!r.ally&&r.extortedStage>0);
 extort.disabled=!!state.tripPrep?.active||r.ally||r.extortedStage===state.stage;extort.textContent=r.ally?'영입 완료 · 불가':r.extortedStage===state.stage?'이번 달 완료':'삥 뜯기';
 $('talk-progress').textContent=r.ally?relation(r)+' 목록에 등록됨':r.talks===3?'대화 완료 · 이제 영입할 수 있어!':'학생마다 최대 세 번 대화하면 '+(r.extortedStage>0?'따까리':'동료')+'로 영입할 수 있어.';
 if(talk.disabled&&document.activeElement===talk)(r.ally?$('dialogue-exit'):recruit).focus({preventScroll:true});
}
document.querySelectorAll('[data-npc-action]').forEach(b=>b.addEventListener('click',()=>{
 if(!activeNpc||b.disabled)return;const res=L.interact(state,activeNpc,b.dataset.npcAction);
 $('npc-message').textContent=res.message;
 const effect=[...deltas(res.delta),...(res.money?[formatWon(res.money)+' 획득']:[]),...(res.ally?[res.henchman?'따까리 영입 성공!':'동료 영입 성공!']:[])];
 $('npc-effect').textContent=effect.join(' · ');save();renderHud();renderNpc();
}));
$('dialogue-close').addEventListener('click',()=>closePanel());$('dialogue-exit').addEventListener('click',()=>closePanel());
function renderVendorTalk(message='',result=''){
 $('vendor-talk').hidden=false;$('vendor-shop').hidden=true;$('vendor-rob-confirm').hidden=true;
 $('vendor-title').textContent='자판기';
 $('vendor-speech').textContent=message||'… 삑. 오늘도 좋은 하루 되십시오. 음료가 필요하십니까?';
 $('vendor-rob-outcome').hidden=!result;$('vendor-rob-outcome').textContent=result;
 const reason=L.robberyAvailability(state),remaining=L.robberyRemaining(state);$('vendor-rob').disabled=!!reason;
 $('vendor-rob').textContent=remaining===0?'전체 털기 횟수 소진':state.lastRobberyStage===state.stage?'이번 달 털기 완료':'자판기 털기';
 const countInfo='남은 기회 '+remaining+' / '+L.VENDING_ROB_LIMIT+'회';
 $('vendor-rob-hint').textContent=countInfo+' · '+(reason||'월 1회 · '+formatWon(L.VENDING_ROB_REWARD)+' 획득 · 전과 +1~10')+(state.robberyCountEstimated?' · v29 이전 저장의 정확한 사용 횟수 기록이 없어 최대 가능한 횟수로 환산했어요. 새 플레이에서는 정확히 기록돼요.':'');
}
function openVendor(){
 if(!state.introComplete||state.ending||state.finished)return;
 openPanel('vendor-modal');$('shop-message').textContent='';renderVendorTalk();
 $('vendor-use').focus({preventScroll:true});
}
function openRobberyConfirmation(){
 if(panel!=='vendor-modal'||$('vendor-talk').hidden||L.robberyAvailability(state))return;
 $('vendor-talk').hidden=true;$('vendor-shop').hidden=true;$('vendor-rob-confirm').hidden=false;$('vendor-title').textContent='자판기 털기';
 $('robbery-gain').textContent='+'+formatWon(L.VENDING_ROB_REWARD);$('robbery-current-crime').textContent=state.stats[5]+' → '+(state.stats[5]+1)+'~'+(state.stats[5]+10);
 $('robbery-limit').textContent='이번 플레이 남은 기회 '+L.robberyRemaining(state)+' / '+L.VENDING_ROB_LIMIT+'회 · 월 1회 제한 (실행 시 1회 차감)';
 $('robbery-warning').textContent='전과가 '+L.JAIL_THRESHOLD+' 이상이면 즉시 깜빵 엔딩이 발생해요. 획득한 돈과 전과는 되돌릴 수 없어요.';
 $('robbery-cancel').focus({preventScroll:true});
}
function cancelRobbery(){if(panel!=='vendor-modal'||$('vendor-rob-confirm').hidden)return;renderVendorTalk();$('vendor-rob').focus({preventScroll:true});}
$('vendor-rob').addEventListener('click',openRobberyConfirmation);
$('robbery-cancel').addEventListener('click',cancelRobbery);
$('robbery-execute').addEventListener('click',()=>{
 if(panel!=='vendor-modal'||$('vendor-rob-confirm').hidden)return;
 const result=L.robVending(state);
 if(!result.ok){renderVendorTalk(result.message);return;}
 save();renderHud();renderVendorTalk('삑──!! 비정상 거래가 감지되었습니다!',formatWon(result.money)+' 획득 · 전과 +'+result.crime+' (누적 '+state.stats[5]+') · 남은 기회 '+result.remaining+'회');
 $('vendor-leave').focus({preventScroll:true});
});
function renderShop(message=''){
 $('shop-balance').textContent=formatWon(state.money);
 const bought=state.lastPurchaseStage===state.stage;
 $('shop-remaining').textContent=(bought?'0':'1')+' / 1개';
 $('shop-status').textContent=bought?'이번 달 구매 완료! 다음 달부터 다시 이용할 수 있어요.':'월 1회 구매 · 음료는 즉시 능력치에 적용돼요.';
 $('shop-message').textContent=message;
 const list=$('shop-items');list.replaceChildren();
 for(const item of L.SHOP_ITEMS){
  const card=document.createElement('article');card.className='shop-card';
  const art=document.createElement('div');art.className='shop-art';const img=document.createElement('img');img.src=item.image;img.alt=item.name+' 도트 아이템';img.width=192;img.height=192;art.appendChild(img);
  const info=document.createElement('div');info.className='shop-card-info';
  const title=document.createElement('h3');title.textContent=item.name;
  const effect=document.createElement('div');effect.className='shop-effect';effect.textContent=L.STAT_NAMES[item.stat]+' +5';
  const desc=document.createElement('p');desc.textContent=item.description;
  const limit=document.createElement('small');limit.textContent='현재 '+state.stats[item.stat]+' → '+Math.min(100,state.stats[item.stat]+5);
  const price=document.createElement('span');price.className='shop-price';price.textContent=formatWon(item.price);
  const buy=document.createElement('button');buy.type='button';buy.className='shop-buy';
  const reason=L.shopAvailability(state,item);buy.disabled=!!reason;buy.textContent=reason?(bought?'이번 달 구매 완료':state.stats[item.stat]>=100?'최대 능력치':state.money<item.price?'잔액 부족':'구매 불가'):'구매하기';buy.title=reason||item.name+' 구매';
  buy.addEventListener('click',()=>{
   if(panel!=='vendor-modal'||$('vendor-shop').hidden)return;
   const result=L.buyItem(state,item.id);
   if(result.ok){save();renderHud();if(showGraceEvent(()=>{openPanel('vendor-modal');openVendorShop();renderShop(result.message);}))return;}
   renderShop(result.message);
   if(result.ok)$('shop-leave').focus({preventScroll:true});
  });
  info.append(title,effect,desc,limit,price,buy);card.append(art,info);list.appendChild(card);
 }
}
function openVendorShop(){
 if(panel!=='vendor-modal')return;
 $('vendor-talk').hidden=true;$('vendor-rob-confirm').hidden=true;$('vendor-shop').hidden=false;$('vendor-title').textContent='자판기 상점';renderShop();$('vendor-back').focus({preventScroll:true});
}
$('vendor-link').addEventListener('click',()=>GameMap.approachNpc(L.VENDING_NPC.id));
$('vendor-use').addEventListener('click',openVendorShop);
$('vendor-back').addEventListener('click',()=>{if(panel==='vendor-modal'){renderVendorTalk();$('vendor-use').focus({preventScroll:true});}});
for(const id of ['vendor-close','vendor-leave','shop-leave'])$(id).addEventListener('click',()=>{if(panel==='vendor-modal')closePanel()});
function deltaRows(before,after){
 return L.STAT_NAMES.map((name,i)=>'<div class="delta-row"><span>'+name+'</span><div class="stat-track"><span style="--c:'+COL[i]+';background:'+COL[i]+';width:'+Math.min(i===5?after[i]*7:after[i],100)+'%"></span></div><strong>'+after[i]+'</strong><strong class="'+(after[i]>before[i]?'delta-up':after[i]<before[i]?'delta-down':'')+'">'+sign(after[i]-before[i])+'</strong></div>').join('');
}
function renderCalendar(restoreFocus){
 const month=L.monthFor(state.stage),days=L.daysInMonth(month);
 $('calendar-stage').textContent='STAGE '+String(state.stage).padStart(2,'0')+' / '+L.MAX_STAGE;
 $('calendar-title').textContent=month+'월 일정 계획';
 const preview=L.preview(state,plan);
 const caution=preview.terminal==='overwork'?'<p class="schedule-warning" role="alert">⚠ '+(preview.weeks.length||1)+'주차에 체력이 0이 되어 과로 엔딩이 발생해요. 이후 일정은 실행되지 않아요.</p>':preview.terminal==='jail'?'<p class="schedule-warning" role="alert">⚠ '+(preview.weeks.length||1)+'주차에 전과가 14에 도달해 깜빵 엔딩이 발생해요.</p>':preview.graceEvent?'<p class="schedule-grace">✦ 기품 80 최초 달성 예정 · 창혁쌤 특별 대화 (전과 최대 -3)</p>':'';
 let dayCells='';
 for(let i=1;i<=Math.ceil(days/7)*7;i++){
  if(i>days){dayCells+='<div class="cal-day empty"></div>';continue}
  const w=Math.min(3,Math.floor((i-1)/7)),a=A.find(a=>a.id===plan[w]);
  dayCells+='<div class="cal-day checked" style="--weekcolor:'+WEEK[w]+'" title="'+i+'일 '+a.name+'"><b>'+i+'</b><span>'+a.icon+'</span></div>';
 }
 const choices=plan.map((id,w)=>{
   const a=A.find(x=>x.id===id),start=w*7+1,end=w===3?days:(w+1)*7;
   return '<div><div class="week-choice"><label for="week-'+w+'">'+(w+1)+'주 차<small>'+start+'–'+end+'일</small></label><select id="week-'+w+'" data-week="'+w+'">'+A.map(o=>'<option value="'+o.id+'"'+(o.id===id?' selected':'')+'>'+o.icon+' '+o.name+'</option>').join('')+'</select></div><div class="week-desc">'+a.desc+' · '+deltas(a.effects).join(' / ')+'</div></div>';
 }).join('');
 $('calendar-body').innerHTML='<div class="calendar-layout"><div><div class="calendar-grid" aria-label="'+month+'월 달력">'+dayCells+'</div><div class="cal-legend">'+plan.map((id,i)=>'<span>'+(i+1)+'주 · '+A.find(a=>a.id===id).name+'</span>').join('')+'</div><div class="weeks">'+choices+'</div></div><section class="preview-panel"><h3>한 달 뒤 예상 스테이터스</h3><div>'+deltaRows(state.stats,preview.stats)+'</div>'+caution+'<p>4주 활동을 완료하면 다음 달로 넘어가. 탐방 중 얻은 돈과 동료는 유지돼.</p><button class="primary" id="run-month">'+month+'월 스케줄 실행</button></section></div>';
 $('calendar-body').querySelectorAll('[data-week]').forEach(sel=>sel.addEventListener('change',()=>{const w=Number(sel.dataset.week);plan[w]=sel.value;renderCalendar(w)}));
 $('run-month').addEventListener('click',requestMonth);
 if(restoreFocus!==undefined)$('week-'+restoreFocus)?.focus({preventScroll:true});
}
function tickTripPrep(){
 const prep=state.tripPrep,banner=$('trip-prep-banner');
 if(!prep?.active){clearInterval(tripPrepTimer);clearTimeout(tripPrepDeadlineTimer);tripPrepTimer=tripPrepDeadlineTimer=0;banner.hidden=true;return;}
 const remaining=Math.max(0,prep.deadline-Date.now());
 banner.hidden=false;$('trip-prep-seconds').textContent=Math.ceil(remaining/1000)+'초';$('trip-prep-count').textContent=L.teamCount(state)+'명 / 목표 22명';
 if(remaining>0)return;
 clearInterval(tripPrepTimer);clearTimeout(tripPrepDeadlineTimer);tripPrepTimer=tripPrepDeadlineTimer=0;banner.hidden=true;
 const result=L.finishTripPrep(state);
 if(!result.ok)return;
 save(false);renderHud();
 if(state.ending)showCurrentEnding();else if(!showGraceEvent(()=>extra.park()))extra.park();
}
function resumeTripPrep(){
 clearInterval(tripPrepTimer);clearTimeout(tripPrepDeadlineTimer);tripPrepTimer=tripPrepDeadlineTimer=0;
 if(!state.tripPrep?.active)return;
 closePanel();tickTripPrep();if(state.tripPrep?.active){tripPrepTimer=setInterval(tickTripPrep,100);tripPrepDeadlineTimer=setTimeout(tickTripPrep,Math.max(0,state.tripPrep.deadline-Date.now()));}
}
window.addEventListener('focus',()=>{if(tripPrepTimer)tickTripPrep()});
document.addEventListener('visibilitychange',()=>{if(tripPrepTimer)tickTripPrep()});
function requestMonth(){
 if(panel!=='calendar-modal'||reportMode||state.ending||state.finished||state.tripPrep?.active)return;
 const count=L.teamCount(state);let warning='';
 advanceKind='normal';$('advance-title').textContent='다음 달 확인';$('advance-prepare').textContent='학교에서 준비하기';$('advance-confirm').textContent='일정 계속 진행';
 if(state.stage===2&&state.aprilScheduleDone){
  advanceKind='april';warning=Midterm.appealAllowed(state)?'5월로 넘어가면 4월 중간고사 이의제기 기간이 끝나고 성적이 확정됩니다. 지금 마무리할까요?':'4월 중간고사 성적이 확정되었습니다. 5월로 넘어갈까요?';
  $('advance-prepare').textContent='4월에 머무르기';$('advance-confirm').textContent='5월로 넘어가기';
 }
 if(state.stage===6&&L.canStartTripPrep(state)){
  advanceKind='trip';$('advance-title').textContent='다음 달은 현장체험학습!';
  warning='9월 현장체험학습 안내: 세 학교를 모두 이기려면 우리 편 22명 이상이 필요해요. 현재 '+count+'명입니다. 추가 영입 기회는 50초 동안 단 한 번! 시간이 끝나면 자동으로 출발하고, 현장에서는 학교마다 승패와 관계없이 1회만 대결할 수 있고 추가 영입이나 재도전은 불가능해요.';
  $('advance-prepare').textContent='50초 추가 영입하기';$('advance-confirm').textContent='추가 영입 없이 출발';
 }
 if(state.stage===9&&Midterm.appealAllowed(state))warning='11월 이의제기 기간이 끝나면 기말고사 성적이 확정됩니다. 지금 준비하거나 12월로 넘어갈 수 있어요.';
 if(state.stage===10)warning='12월 마지막 일정이에요. 이 일정을 마치면 자유 탐방이 종료됩니다. 학생회장 도전은 마지막 능력치로도 선택할 수 있지만, 동료 영입·담임 대결·자판기 이용 등을 마치려면 지금 탐방으로 돌아가세요. 정기고사 성적은 이미 확정되었습니다.';
 if(!warning){runMonth();return;}
 $('advance-message').textContent=warning;openPanel('advance-modal');$('advance-prepare').focus({preventScroll:true});
}
$('advance-prepare').onclick=()=>{
 if(panel!=='advance-modal')return;
 if(advanceKind==='trip'){if(!L.beginTripPrep(state,plan))return;save(false);renderHud();resumeTripPrep();return;}
 closePanel();
};
$('advance-confirm').onclick=()=>{
 if(panel!=='advance-modal')return;
 if(advanceKind==='april'){if(!L.leaveApril(state))return;save(false);renderHud();plan=[...L.DEFAULT_PLAN];closePanel();return;}
 if(advanceKind==='trip'&&!L.skipTripPrep(state))return;
 openPanel('calendar-modal');runMonth();
};
function showFinalChoice(){
 if(state.ending){showCurrentEnding();return;}
 if(!state.finished)return;
 const eligible=L.canChallengePresident(state);
 openPanel('final-choice-modal');
 const workReason=L.workAvailability(state);
 $('final-choice-info').textContent=L.MAX_STAGE+'개월 육성 완료! 학생회장에 도전하거나 지금까지의 기록으로 일반 엔딩을 선택하세요.';
 $('final-choice-work-info').textContent='누적 알바 급여 '+formatWon(state.workEarned||0)+' / '+formatWon(L.WORK_KING_TARGET)+(L.regularEnding(state)==='selfmade'?' · 자수성가 엔딩 조건 달성!':L.workKingReady(state)?' · 알바왕 엔딩 조건 달성!':'')+' · '+(workReason||'마지막 알바 가능');
 $('final-choice-work').disabled=!!workReason;$('final-choice-work').title=workReason||'마라탕 알바하러 가기';
 $('final-choice-crown-info').textContent='학생회장 도전 조건: 근력 80 이상 ('+state.stats[2]+') · 명성 80 이상 ('+state.stats[4]+')'+(eligible?' · 도전 가능':' · 아직 조건 미달');
 $('final-choice-crown').disabled=!eligible;
 (eligible?$('final-choice-crown'):$('final-choice-result')).focus({preventScroll:true});
}
$('final-choice-work').onclick=()=>{if(panel==='final-choice-modal'&&!state.ending)openOutside();};
 $('final-choice-crown').onclick=()=>{if(panel==='final-choice-modal'&&L.canChallengePresident(state))extra.fight('president')};
$('final-choice-result').onclick=()=>{if(panel==='final-choice-modal'&&!state.ending)extra.finish()};
let graceContinuation=null;
function showGraceEvent(after){
 const event=state.graceEvent;
 if(!event)return false;
 graceContinuation=after;openPanel('grace-modal');
 $('grace-month').textContent=event.month+'월 · 기품 80 달성';
 $('grace-speaker').textContent=L.TEACHER_NAME;
 $('grace-speech').textContent=(state.playerName||'학생')+'! 사랑과 정의의 이름으로, 훌륭하게 성장했군요! 이번만큼은 선생님의 특별 상담 선물을 드리겠습니다. 앞으로도 바르게 학교생활을 해 봅시다!';
 $('grace-effect').textContent=event.removed?'전과 −'+event.removed+' (최대 3점 감소)':'전과 0 유지 · 특별 상담 완료';
 $('grace-continue').focus({preventScroll:true});return true;
}
$('grace-continue').onclick=()=>{
 if(panel!=='grace-modal'||!state.graceEvent)return;
 const after=graceContinuation;graceContinuation=null;state.graceEvent=null;save(false);renderHud();closePanel();
 if(after)after();else resumeProgress();
};
function showCurrentEnding(){if(showGraceEvent(showCurrentEnding))return;if(state.ending==='dropout')openDropout();else if(state.ending)extra.show();}
function resumeProgress(){
 plan=[...L.DEFAULT_PLAN];
 if(state.ending){showCurrentEnding();return;}
 if(showGraceEvent(resumeProgress))return;
 if(state.tripPrep?.active){resumeTripPrep();return;}
 if(state.workShift){openOutside();return;}
 if(L.ensureFinalExam(state))save(false);
 if(state.midterm?.status==='exam')examUI.openExam();
 else if(sportsPending())sportsUI.open();
 else if(tripPending())extra.park();
 else if(state.finished)showFinalChoice();
 else closePanel();
}
function runMonth(){
 if(panel!=='calendar-modal'||reportMode||state.ending||state.finished||state.midterm?.status==='exam')return;
 reportMode=true;
 const before=[...state.stats],res=L.completeMonth(state,plan);
 if(!res.ok){reportMode=false;return;}
 save(false);renderHud();
 if(state.ending){showCurrentEnding();return;}
 const showReport=()=>{openPanel('calendar-modal');reportMode=true;renderMonthReport(res,before);};
 if(!showGraceEvent(showReport))renderMonthReport(res,before);
}
function renderMonthReport(res,before){
 $('calendar-stage').textContent='MONTHLY REPORT';
 $('calendar-title').textContent=res.month+'월 활동 결과';
 const weeks=res.report.weeks.map((w,i)=>'<div class="report-week"><strong>'+(i+1)+'주 · '+w.icon+' '+w.name+'</strong><small>'+(deltas(w.delta).join('<br>')||'능력치 유지')+'</small></div>').join('');
 const message=res.midterm?'4월 일정을 마쳤어. 중간고사를 치르고 이의제기를 완료한 뒤 5월로 넘어갈 수 있어.':res.final?'11월 기말고사를 치를 시간이야.':res.finished?L.MAX_STAGE+'개월의 육성 일정이 모두 완료됐어. 마지막 선택으로 이동해요.':state.stage===6?'다음은 8월이야. 다음 달(9월)은 현장체험학습! 8월 일정을 마칠 때 50초 추가 영입 기회가 한 번 주어져.':'다음은 '+L.monthFor(state.stage)+'월이야. 다시 학교를 탐방할 수 있어.';
 const label=res.midterm?'중간고사 시작':res.final?'기말고사 시작':res.finished?'마지막 선택으로':'탐방 시작';
 $('calendar-body').innerHTML='<div class="report-panel"><div class="report-weeks">'+weeks+'</div><h3>최종 능력치</h3>'+deltaRows(before,state.stats)+'<p>'+message+'</p><button id="report-return" class="primary">'+label+'</button></div>';
 $('report-return').addEventListener('click',resumeProgress);
}
function openCalendar(){
 if(!state.introComplete||state.ending||state.tripPrep?.active)return;
 if(state.graceEvent||state.finished||state.midterm?.status==='exam'||sportsPending()||tripPending()){resumeProgress();return;}
 openPanel('calendar-modal');reportMode=false;
 if(state.stage===2&&state.aprilScheduleDone){
  $('calendar-stage').textContent='4월 · 시험 기간';$('calendar-title').textContent='4월 일정 완료';
  $('calendar-body').innerHTML='<div class="report-panel"><p>4월 스케줄과 중간고사가 완료되었어요. 5월로 넘어가면 중간고사 이의제기는 마감됩니다.</p><button class="primary" id="run-month">5월로 넘어가기</button></div>';
  $('run-month').addEventListener('click',requestMonth);$('run-month').focus({preventScroll:true});return;
 }
 renderCalendar();$('calendar-body').querySelector('select')?.focus({preventScroll:true});
}
$('calendar-open').addEventListener('click',openCalendar);
$('calendar-close').addEventListener('click',()=>{if(panel==='calendar-modal')resumeProgress()});
function openRoster(){
 if(!state.introComplete||state.ending)return;
 openPanel('ally-modal');
 $('ally-roster').innerHTML=N.map(n=>{const r=state.npcs[n.id];return '<div class="roster-row"><div class="portrait p'+n.appearance+'" role="img" aria-label="'+n.name+'"></div><div><strong>'+n.name+(r.ally?' · '+relation(r)+' ✓':'')+'</strong><small>'+relation(r)+' · 대화 '+r.talks+'/3 · '+n.location+'</small></div></div>'}).join('');
}
$('ally-button').addEventListener('click',openRoster);$('ally-close').addEventListener('click',()=>closePanel());
function openReset(){
 openPanel('reset-modal');$('cancel-reset').focus({preventScroll:true});
}
function cancelReset(){
 if(state.ending==='dropout')openDropout();
 else if(state.ending)extra.show();
 else closePanel();
}
function restartGame(){
 clearTimeout(dropoutTimer);state=L.initial();plan=[...L.DEFAULT_PLAN];save();renderHud();closePanel(false);GameMap.reset();openTitle();
}
$('game-reset').addEventListener('click',openReset);
$('new-game').addEventListener('click',openReset);
$('cancel-reset').addEventListener('click',cancelReset);
$('confirm-reset').addEventListener('click',restartGame);
$('dropout-restart').addEventListener('click',openReset);
function openDropout(){
 openPanel('dropout-modal');renderDropout();
}
function renderDropout(){
 clearTimeout(dropoutTimer);
 const scene=state.dropoutScene;
 $('dropout-scene').hidden=scene>=2;$('dropout-result').hidden=scene<2;
 if(scene>=2){
  $('dropout-result').hidden=true;
  revealEnding('dropout',()=>{
   if(panel!=='dropout-modal')openPanel('dropout-modal');
   $('dropout-scene').hidden=true;$('dropout-result').hidden=false;
   $('dropout-name').textContent=(state.playerName||'신입생')+'의 학교생활이 끝났습니다.';
   $('dropout-restart').focus({preventScroll:true});
  });return;
 }
 const img=$('dropout-image');img.src='assets/dropout-'+(scene+1)+'.webp';img.alt=scene===0?'역시 자퇴를 해야겠어!':'자퇴서: 학교 그만두겠습니다';
 $('dropout-next').focus({preventScroll:true});
 dropoutTimer=setTimeout(nextDropout,scene===0?2200:2800);
}
function nextDropout(){
 if(panel!=='dropout-modal'||state.ending!=='dropout'||state.dropoutScene>=2)return;
 L.advanceDropout(state);save();renderDropout();
}
$('dropout-next').addEventListener('click',nextDropout);
$('dropout-open').addEventListener('click',()=>{
 if(!L.beginDropout(state))return;
 save();renderHud();openDropout();
});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel){e.preventDefault();if(panel==='mala-modal'){if(!state.workShift){malaUI.stop();leaveOutside();}return}if(panel==='guide-screen'){closeGuide();return}if(panel==='wardrobe-modal'){finishWardrobe(false);return}if(panel==='vendor-modal'&&!$('vendor-rob-confirm').hidden){cancelRobbery();return}if(panel==='battle-modal'||panel==='math-modal'){examUI.requestExit();return}if(panel==='title-screen'||panel==='notice-screen'||panel==='extra-modal'||panel==='sports-modal'||panel==='dropout-modal'||panel==='ending-reveal-modal'||panel==='exam-modal'||(panel==='intro-modal'&&!teacherChat))return;if(panel==='final-choice-modal'||panel==='grace-modal')return;if(panel==='advance-modal'){if(advanceKind!=='trip')closePanel();return}if(panel==='calendar-modal'){resumeProgress();return}if(panel==='reset-modal'){cancelReset();return}if(reportMode)plan=[...L.DEFAULT_PLAN];closePanel()}});
let wardrobeDraft=Style.normalizeOutfit(),wardrobeFace='down',wardrobeOnboarding=false,wardrobePreviousBottom='skirt';
function renderWardrobe(){
 const canvas=$('wardrobe-preview'),ctx=canvas.getContext('2d');
 ctx.clearRect(0,0,canvas.width,canvas.height);
 Style.draw(ctx,0,0,wardrobeDraft,wardrobeFace,0,4);
 $('wardrobe-current').textContent=Style.label(wardrobeDraft);
 for(const t of Style.TOPS)$('outfit-top-'+t.id).setAttribute('aria-pressed',String(t.id===wardrobeDraft.top));
 for(const b of Style.BOTTOMS){const button=$('outfit-bottom-'+b.id);button.setAttribute('aria-pressed',String(b.id===wardrobeDraft.bottom));button.disabled=wardrobeDraft.top==='gym'}
 $('wardrobe-bottoms').hidden=wardrobeDraft.top==='gym';$('wardrobe-gym-note').hidden=wardrobeDraft.top!=='gym';
 for(const [id,face] of [['front','down'],['side','right'],['back','up']])$('wardrobe-'+id).setAttribute('aria-pressed',String(wardrobeFace===face));
}
function openWardrobe(first=false){
 if(!state.introComplete||state.ending)return;
 wardrobeOnboarding=first;wardrobeDraft=Style.normalizeOutfit(state.outfit);wardrobeFace='down';
 wardrobePreviousBottom=wardrobeDraft.bottom==='gym'?'skirt':wardrobeDraft.bottom;
 $('wardrobe-note').textContent=first?'학교생활을 시작하기 전에 오늘의 복장을 골라 보세요.':'오늘 입고 싶은 복장을 골라 보세요.';
 $('wardrobe-cancel').textContent=first?'기본 복장으로 시작':'취소';$('wardrobe-apply').textContent=first?'이 복장으로 시작':'이 복장 입기';
 openPanel('wardrobe-modal');renderWardrobe();$('wardrobe-apply').focus({preventScroll:true});
}
function finishWardrobe(apply){
 if(panel!=='wardrobe-modal')return;
 if(apply||wardrobeOnboarding){L.setOutfit(state,apply?wardrobeDraft:state.outfit);save();renderHud()}
 const first=wardrobeOnboarding;wardrobeOnboarding=false;
 if(first&&state.midterm?.status==='exam')examUI.openExam();else if(first&&sportsPending())sportsUI.open();else if(first&&tripPending())extra.park();else if(first&&state.finished)showFinalChoice();else closePanel();
}
for(const t of Style.TOPS)$('outfit-top-'+t.id).addEventListener('click',()=>{
 if(wardrobeDraft.top!=='gym')wardrobePreviousBottom=wardrobeDraft.bottom;
 wardrobeDraft=Style.normalizeOutfit({top:t.id,bottom:wardrobePreviousBottom});renderWardrobe();
});
for(const b of Style.BOTTOMS)$('outfit-bottom-'+b.id).addEventListener('click',()=>{
 if(wardrobeDraft.top==='gym')return;
 wardrobeDraft=Style.normalizeOutfit({top:wardrobeDraft.top,bottom:b.id});wardrobePreviousBottom=b.id;renderWardrobe();
});
for(const [id,face] of [['front','down'],['side','right'],['back','up']])$('wardrobe-'+id).addEventListener('click',()=>{wardrobeFace=face;renderWardrobe()});
$('wardrobe-open').addEventListener('click',()=>{if(!panel&&!sceneTransitioning)openWardrobe()});
$('wardrobe-close').addEventListener('click',()=>finishWardrobe(false));
$('wardrobe-cancel').addEventListener('click',()=>finishWardrobe(false));
$('wardrobe-apply').addEventListener('click',()=>finishWardrobe(true));
function openIntro(){
 teacherChat=false;introStep=0;introName=state.playerName||'';introText=state.introduction||'';openPanel('intro-modal');renderIntro();
}
function openTeacherChat(){teacherChat=true;openPanel('intro-modal');renderIntro()}
function renderIntro(){
 const speaker=$('intro-speaker'),speech=$('intro-speech'),fields=$('intro-fields'),button=$('intro-next');
 speaker.textContent=L.TEACHER_NAME;
 $('intro-stage').textContent=teacherChat?'1학년 12반 · 담임':'STAGE 01 · 3월';
 $('intro-title').textContent=teacherChat?'담임선생님과 대화':'입학식 · 1학년 12반';
 $('intro-progress').textContent=teacherChat?'':(introStep+1)+' / 4';
 fields.replaceChildren();
 if(teacherChat){speech.textContent=(state.playerName||'학생')+'! 학교생활은 잘 적응하고 있나요? 무엇보다 사랑과 정의, 그리고 지구과학을 잊지 마세요!';button.textContent='대화 마치기';button.focus();return}
 if(introStep===0){speech.textContent='캐치캐치! 사랑과 정의의 이름으로! 반갑습니다, 12반 친구들. 나는 여러분의 담임이자 지구과학을 가르칠 '+L.TEACHER_NAME+'입니다. 잘 부탁해요!';button.textContent='다음';button.focus();return}
 if(introStep===1||introStep===2){
  const isName=introStep===1;const label=document.createElement('label');label.htmlFor='intro-input';label.textContent=isName?'게임에서 사용할 이름':'나의 자기소개';
  const input=document.createElement(isName?'input':'textarea');input.id='intro-input';input.required=true;input.maxLength=isName?16:300;input.placeholder=isName?'이름을 입력하세요':'안녕하세요! 저는…';input.value=isName?introName:introText;
  if(!isName)input.rows=4;else input.autocomplete='off';
  speech.textContent=isName?'자, 그럼 너부터 이름을 말해 볼까?':introName+' 학생, 반가워요! 이제 우리 반 친구들에게 직접 자기소개를 해 볼까요?';
  fields.append(label,input);button.textContent=isName?'이름 정하기':'자기소개 완료';input.focus({preventScroll:true});return;
 }
 speech.textContent=introName+' 학생, 환영해요! 지금부터 학교를 자유롭게 둘러봐요. 친구들과 이야기하고, 준비가 되면 '+L.monthFor(state.stage)+'월 일정을 계획해 보세요.';
 const recap=document.createElement('div');recap.className='intro-recap';const name=document.createElement('strong');name.textContent=introName;const text=document.createElement('p');text.textContent=introText;recap.append(name,text);fields.append(recap);button.textContent='캐릭터 꾸미기';button.focus();
}
$('intro-form').addEventListener('submit',e=>{
 e.preventDefault();
 if(teacherChat){teacherChat=false;closePanel();return}
 if(introStep===0){introStep++;renderIntro();return}
 if(introStep===1||introStep===2){const input=$('intro-input'),value=input.value.trim();if(!value){input.setCustomValidity('내용을 입력해 주세요.');input.reportValidity();input.addEventListener('input',()=>input.setCustomValidity(''),{once:true});return}if(introStep===1)introName=value;else introText=value;introStep++;renderIntro();return}
 if(L.setIntroduction(state,introName,introText)){save();renderHud();openWardrobe(true)}
});
$('teacher-link').addEventListener('click',()=>GameMap.approachNpc(L.HOMEROOM_TEACHER.id));
const tripPending=()=>!state.ending&&state.stage>=7&&!state.trip?.done;
const extra=createExtra({getState:()=>state,openPanel,closePanel,save,renderHud,revealEnding,onPresidentReturn:()=>state.finished?showFinalChoice():closePanel()});
const sportsPending=()=>!state.ending&&state.stage>=5&&!state.sports?.done;
const sportsUI=createSportsUI({getState:()=>state,openPanel,closePanel,save,renderHud});
const examUI=createExamUI({getState:()=>state,openPanel,closePanel,save,renderHud});
function leaveOutside(){if(state.finished)showFinalChoice();else closePanel();}
function openOutside(){
 if(L.workAvailability(state))return;
 malaUI.open();
}
const malaUI=MalaGame.createUI({
 getState:()=>state,openPanel,save,canWork:L.workAvailability,workGoal:L.WORK_KING_TARGET,
 startWork:()=>L.startWork(state),previewResult:()=>L.previewWork(state),
 onFinish:(statChanges)=>{
  const result=L.finishWork(state,state.workShift?.id);if(!result.ok)return;
  save(false);renderHud();
  if(state.ending)showCurrentEnding();else leaveOutside();
 },
 onLeave:leaveOutside
});
$('outside-link').addEventListener('click',()=>{if(!L.workAvailability(state))GameMap.approachNpc(L.SCHOOL_EXIT.id);});
$('math-link').addEventListener('click',()=>GameMap.approachNpc(L.MATH_TEACHER.id));
$('social-link').addEventListener('click',()=>GameMap.approachNpc(L.SOCIAL_TEACHER.id));
const crown=document.createElement('button');crown.textContent='학생회장 찾아가기';crown.className='primary';crown.onclick=()=>{if(L.canChallengePresident(state))extra.fight('president');else alert('12월 마지막 일정 완료 후 · 명성 및 근력 80 이상 필요 (현재 근력 '+state.stats[2]+', 명성 '+state.stats[4]+')')};document.querySelector('.header-actions').append(crown);
$('scores-open').addEventListener('click',examUI.openScores);
window.GameLifeUI={openNpc,playerOutfit:()=>state.outfit,playerName:()=>state.playerName,isAlly:id=>!!state.npcs[id]?.ally,role:id=>state.npcs[id]?.ally?relation(state.npcs[id]):null};
function updateGuideHint(){
 $('title-help-hint').hidden=guideSeen;
 $('title-help').classList.toggle('guide-unseen',!guideSeen);
 $('guide-open').classList.toggle('guide-unseen',!guideSeen);
}
function markGuideSeen(){
 if(guideSeen)return;
 guideSeen=true;try{localStorage.setItem(GUIDE_SEEN_KEY,'1')}catch{}
 updateGuideHint();
}
function openTitle(){
 openPanel('title-screen');
 updateGuideHint();
 (guideSeen?$('title-start'):$('title-help')).focus({preventScroll:true});
}
// Fade via an independent opaque curtain so the underlying view can be changed
// without exposing the map or a half-rendered dialogue for even a single frame.
const curtain=$('scene-curtain'),gameShell=document.querySelector('.game-shell');
const reducedMotion=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
async function fadeCurtain(from,to,duration,easing){
 curtain.style.opacity=String(from);
 if(typeof curtain.animate==='function'){
  let animation;
  try{
   animation=curtain.animate([{opacity:from},{opacity:to}],{duration,easing,fill:'forwards'});
   await animation.finished;
  }catch{}finally{
   curtain.style.opacity=String(to);
   animation?.cancel();
  }
 }else{
  // Older browsers can still switch safely without animation.
  curtain.style.opacity=String(to);
 }
}
async function sceneTransition(change,{out=350,reveal=560}={}){
 if(sceneTransitioning)return;
 sceneTransitioning=true;
 const leaving=panel?$(panel):null;
 let arriving=null;
 const animate=!reducedMotion();
 try{
  GameMap.pause();
  gameShell.inert=true;
  if(animate){
   curtain.style.opacity='0';
   curtain.hidden=false;
   leaving?.classList.remove('scene-revealing');
   leaving?.classList.add('scene-leaving');
   await fadeCurtain(0,1,out,'cubic-bezier(.4,0,.64,1)');
  }
  // At full opacity, switch the panel using the existing game-state route.
  leaving?.classList.remove('scene-leaving');
  change();
  arriving=panel?$(panel):null;
  // A saved free-roam game has no new dialog. Keep it paused during the reveal.
  gameShell.inert=true;
  if(animate){
   arriving?.classList.add('scene-revealing');
   await fadeCurtain(1,0,reveal,'cubic-bezier(.16,.7,.3,1)');
  }
 }finally{
  leaving?.classList.remove('scene-leaving');
  // Keep the completed arrival style until closePanel hides the scene. Removing
  // it here would restart the panel's ordinary entrance animation and cause a flash.
  curtain.hidden=true;
  curtain.style.opacity='0';
  sceneTransitioning=false;
  if(!panel){gameShell.inert=false;GameMap.resume()}
 }
}
// Suppress input during the short fade, including a held Enter/Escape or rapid taps.
for(const type of ['keydown','keyup','pointerdown','click','submit']){
 window.addEventListener(type,event=>{
  const repeatedLaunchKey=type==='keydown'&&event.repeat&&(panel==='title-screen'||panel==='notice-screen')&&(event.key==='Enter'||event.key===' ');
  if(sceneTransitioning||repeatedLaunchKey){event.preventDefault();event.stopImmediatePropagation()}
 },true);
}
function openNotice(){
 if(panel!=='title-screen'||sceneTransitioning)return;
 return sceneTransition(()=>{
  openPanel('notice-screen');
  $('notice-confirm').focus({preventScroll:true});
 },{out:390,reveal:590});
}
function startConfirmed(){
 if(panel!=='notice-screen'||sceneTransitioning)return;
 return sceneTransition(()=>{
  closePanel(false);
  if(state.ending)showCurrentEnding();else if(!state.introComplete)openIntro();else if(!state.wardrobeReady)openWardrobe(true);else if(state.graceEvent||state.tripPrep?.active||state.workShift||state.midterm?.status==='exam'||sportsPending()||tripPending()||state.finished)resumeProgress();else GameMap.resume();
 });
}
// One guide, shared between the title and free exploration.
const guidePageCount=4;
function setGuidePage(index){
 guidePage=Math.max(0,Math.min(guidePageCount-1,index));
 for(let i=0;i<guidePageCount;i++){
  $('guide-page-'+i).hidden=i!==guidePage;
  $('guide-tab-'+i).setAttribute('aria-pressed',String(i===guidePage));
 }
 $('guide-prev').disabled=guidePage===0;
 $('guide-next').disabled=guidePage===guidePageCount-1;
 $('guide-page-count').textContent=(guidePage+1)+' / '+guidePageCount;
 $('guide-scroll').scrollTop=0;
}
function canOpenGuide(){
 return panel==='title-screen'||(panel===null&&state.introComplete&&!state.ending&&!state.tripPrep?.active);
}
function openGuide(){
 if(sceneTransitioning||!canOpenGuide())return;
 guideOrigin=panel==='title-screen'?'title':'map';
 markGuideSeen();
 return sceneTransition(()=>{
  openPanel('guide-screen');
  setGuidePage(0);
  $('guide-close').focus({preventScroll:true});
 },{out:240,reveal:410});
}
function closeGuide(){
 if(panel!=='guide-screen'||sceneTransitioning)return;
 const from=guideOrigin;
 return sceneTransition(()=>{
  guideOrigin=null;
  if(from==='title'){openTitle();$('title-help').focus({preventScroll:true})}
  else closePanel(false);
 },{out:220,reveal:390});
}
$('title-help').addEventListener('click',openGuide);
$('guide-open').addEventListener('click',openGuide);
$('guide-close').addEventListener('click',closeGuide);
$('guide-prev').addEventListener('click',()=>{if(panel==='guide-screen'&&!sceneTransitioning)setGuidePage(guidePage-1)});
$('guide-next').addEventListener('click',()=>{if(panel==='guide-screen'&&!sceneTransitioning)setGuidePage(guidePage+1)});
for(let i=0;i<guidePageCount;i++)$('guide-tab-'+i).addEventListener('click',()=>{if(panel==='guide-screen'&&!sceneTransitioning)setGuidePage(i)});
window.addEventListener('keydown',event=>{
 if((event.key==='?'||event.key==='F1')&&!event.repeat&&!sceneTransitioning&&canOpenGuide()){
  event.preventDefault();openGuide();
 }
});
$('title-start').addEventListener('click',openNotice);
$('notice-back').addEventListener('click',()=>{if(panel==='notice-screen'&&!sceneTransitioning)return sceneTransition(openTitle,{out:290,reveal:480})});
$('notice-confirm').addEventListener('click',startConfirmed);
// Normalize and persist old saves without displaying endings before the notice.
save(false);
renderHud();
openTitle();
})();
