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
let guideOrigin=null,guidePage=0;
const COL=['#8f77b9','#c15786','#bf8551','#aa6cac','#b7954f','#b44b63'];
const WEEK=['#f7dce7','#ebdff4','#faedce','#ead9ed'];
function save(showEnding=true){if(state.stats[5]>=L.JAIL_THRESHOLD&&!state.ending){state.ending="jail";if(showEnding)setTimeout(()=>extra.show(),0)}try{localStorage.setItem(KEY,JSON.stringify(state))}catch{}}
function formatWon(v){return v.toLocaleString('ko-KR')+'원'}
function sign(v){return v>0?'+'+v:String(v)}
function deltas(d){return Array.isArray(d)?d.map((v,i)=>v?L.STAT_NAMES[i]+' '+sign(v):'').filter(Boolean):[]}
function relation(r){return L.roleName(r)}
function renderHud(){
 $('scores-open').hidden=state.midterm?.status!=='report';
 $('player-name').textContent=state.playerName||'신입생';
 $('player-name').title=state.introduction||'1학년 12반 신입생';
 $('npc-total').textContent=N.length+'명';
 $('chapter').innerHTML='<span>STAGE '+String(state.stage).padStart(2,'0')+'</span> '+L.monthFor(state.stage)+'월'+(state.stage===1?' · 입학식':'')+' <span class="dot"></span> '+(state.ending?'엔딩 달성':state.midterm?.status==='exam'?'중간고사':state.finished?'육성 완료':!state.introComplete?'입학식 진행 중':'자유 탐방');
 $('stat-grid').innerHTML=L.STAT_NAMES.map((name,i)=>'<div class="stat-cell" style="--c:'+COL[i]+'"><div class="stat-line"><span class="stat-label"><span class="stat-icon">'+L.STAT_ICONS[i]+'</span>'+name+'</span><strong class="stat-number" id="stat-'+i+'">'+state.stats[i]+'</strong></div><div class="stat-track"><span style="width:'+Math.min(i===5?state.stats[i]*7:state.stats[i],100)+'%"></span></div></div>').join('');
 $('money').textContent=formatWon(state.money);
 const counts=L.counts(state);$('ally-count').textContent=counts.allies+' / '+counts.henchmen;
 $('calendar-open').innerHTML='<span aria-hidden="true">✦</span> '+(state.finished?'육성 기록':'일정 계획');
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
 if(id===L.VENDING_NPC.id){openVendor();return}
 if(id===L.MATH_TEACHER.id){examUI.openTeacher();return}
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
 extort.disabled=r.ally||r.extortedStage===state.stage;extort.textContent=r.ally?'영입 완료 · 불가':r.extortedStage===state.stage?'이번 달 완료':'삥 뜯기';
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
 const reason=L.robberyAvailability(state);$('vendor-rob').disabled=!!reason;
 $('vendor-rob').textContent=state.lastRobberyStage===state.stage?'이번 달 털기 완료':'자판기 털기';
 $('vendor-rob-hint').textContent=reason||'월 1회 · '+formatWon(L.VENDING_ROB_REWARD)+' 획득 · 전과 +1~10';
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
 save();renderHud();renderVendorTalk('삑──!! 비정상 거래가 감지되었습니다!',formatWon(result.money)+' 획득 · 전과 +'+result.crime+' (누적 '+state.stats[5]+')');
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
   if(result.ok){save();renderHud()}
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
 $('calendar-body').innerHTML='<div class="calendar-layout"><div><div class="calendar-grid" aria-label="'+month+'월 달력">'+dayCells+'</div><div class="cal-legend">'+plan.map((id,i)=>'<span>'+(i+1)+'주 · '+A.find(a=>a.id===id).name+'</span>').join('')+'</div><div class="weeks">'+choices+'</div></div><section class="preview-panel"><h3>한 달 뒤 예상 스테이터스</h3><div>'+deltaRows(state.stats,preview.stats)+'</div><p>4주 활동을 완료하면 다음 달로 넘어가. 탐방 중 얻은 돈과 동료는 유지돼.</p><button class="primary" id="run-month">'+month+'월 스케줄 실행</button></section></div>';
 $('calendar-body').querySelectorAll('[data-week]').forEach(sel=>sel.addEventListener('change',()=>{const w=Number(sel.dataset.week);plan[w]=sel.value;renderCalendar(w)}));
 $('run-month').addEventListener('click',runMonth);
 if(restoreFocus!==undefined)$('week-'+restoreFocus)?.focus({preventScroll:true});
}
function runMonth(){
 if(reportMode||state.finished||state.midterm?.status==='exam')return;
 reportMode=true;
 const before=[...state.stats],res=L.completeMonth(state,plan);
 if(!res.ok){reportMode=false;return;}
 if(state.stage>=9&&!state.finalStarted){state.firstExam=state.midterm;state.midterm=Midterm.create(state);state.midterm.target=2;state.finalStarted=true;}save();renderHud();
 $('calendar-stage').textContent='MONTHLY REPORT';
 $('calendar-title').textContent=res.month+'월 활동 결과';
 const weeks=res.report.weeks.map((w,i)=>'<div class="report-week"><strong>'+(i+1)+'주 · '+w.icon+' '+w.name+'</strong><small>'+(deltas(w.delta).join('<br>')||'능력치 유지')+'</small></div>').join('');
 $('calendar-body').innerHTML='<div class="report-panel"><div class="report-weeks">'+weeks+'</div><h3>최종 능력치</h3>'+deltaRows(before,state.stats)+'<p>'+ (res.midterm?'4월 일정을 마쳤어. 이제 12반에서 중간고사를 치를 시간이야.':res.finished?'7개 스테이지의 기본 육성 일정이 모두 완료됐어.':'다음은 '+L.monthFor(state.stage)+'월이야. 다시 학교를 탐방할 수 있어.')+'</p><button id="report-return" class="primary">'+(res.midterm?'중간고사 시작':res.finished?'학교 탐방으로 돌아가기':L.monthFor(state.stage)+'월 탐방 시작')+'</button></div>';
 $('report-return').addEventListener('click',()=>{plan=[...L.DEFAULT_PLAN];if(state.midterm?.status==='exam')examUI.openExam();else if(sportsPending())sportsUI.open();else if(tripPending())extra.park();else if(state.finished)extra.finish();else closePanel()});
}
function openCalendar(){
 if(sportsPending()){sportsUI.open();return;}if(tripPending()){extra.park();return;}
 if(!state.introComplete||state.ending)return;
 if(state.midterm?.status==='exam'){examUI.openExam();return}
 openPanel('calendar-modal');reportMode=false;
 if(state.finished){
   $('calendar-stage').textContent='STAGE 07 / 07';$('calendar-title').textContent='육성 기록';
   $('calendar-body').innerHTML='<div class="report-panel"><h3>7개월 육성 완료</h3>'+deltaRows(L.initial().stats,state.stats)+'<p>최종 스테이터스 · 소지금 '+formatWon(state.money)+' · 동료 '+L.counts(state).allies+'명 · 따까리 '+L.counts(state).henchmen+'명</p><button class="primary" id="report-return">탐방으로 돌아가기</button></div>';
   $('report-return').addEventListener('click',()=>closePanel());return;
 }
 renderCalendar();
 $('calendar-body').querySelector('select')?.focus({preventScroll:true});
}
$('calendar-open').addEventListener('click',openCalendar);
$('calendar-close').addEventListener('click',()=>{if(reportMode)plan=[...L.DEFAULT_PLAN];if(state.midterm?.status==='exam')examUI.openExam();else if(sportsPending())sportsUI.open();else if(tripPending())extra.park();else if(state.finished)extra.finish();else closePanel()});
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
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel){e.preventDefault();if(panel==='guide-screen'){closeGuide();return}if(panel==='wardrobe-modal'){finishWardrobe(false);return}if(panel==='vendor-modal'&&!$('vendor-rob-confirm').hidden){cancelRobbery();return}if(panel==='battle-modal'||panel==='math-modal'){examUI.requestExit();return}if(panel==='title-screen'||panel==='notice-screen'||panel==='extra-modal'||panel==='sports-modal'||panel==='dropout-modal'||panel==='ending-reveal-modal'||panel==='exam-modal'||(panel==='intro-modal'&&!teacherChat))return;if(panel==='calendar-modal'&&state.midterm?.status==='exam'){examUI.openExam();return}if(panel==='reset-modal'){cancelReset();return}if(reportMode)plan=[...L.DEFAULT_PLAN];closePanel()}});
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
 if(first&&state.midterm?.status==='exam')examUI.openExam();else if(first&&sportsPending())sportsUI.open();else if(first&&tripPending())extra.park();else if(first&&state.finished)extra.finish();else closePanel();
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
const extra=createExtra({getState:()=>state,openPanel,closePanel,save,renderHud,revealEnding});
const sportsPending=()=>!state.ending&&state.stage>=5&&!state.sports?.done;
const sportsUI=createSportsUI({getState:()=>state,openPanel,closePanel,save,renderHud});
const examUI=createExamUI({getState:()=>state,openPanel,closePanel,save,renderHud});
$('math-link').addEventListener('click',()=>GameMap.approachNpc(L.MATH_TEACHER.id));
const crown=document.createElement('button');crown.textContent='학생회장 찾아가기';crown.className='primary';crown.onclick=()=>{if(state.stage>=10&&state.stats[2]>=80&&state.stats[4]>=80)extra.fight('president');else alert('12월 · 명성 및 근력 80 이상 필요')};document.querySelector('.header-actions').append(crown);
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
  if(state.ending==='dropout')openDropout();else if(state.ending)extra.show();else if(!state.introComplete)openIntro();else if(!state.wardrobeReady)openWardrobe(true);else if(state.midterm?.status==='exam')examUI.openExam();else if(sportsPending())sportsUI.open();else if(tripPending())extra.park();else if(state.finished)extra.finish();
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
 return panel==='title-screen'||(panel===null&&state.introComplete&&!state.ending);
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
