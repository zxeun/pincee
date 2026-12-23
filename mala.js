// "마라 사장님의 주문": dependency-free, serializable minigame for the existing static game.
(function(root){
'use strict';
const INGREDIENTS=[
 {id:'greens',icon:'🥬',ko:'청경채',zh:'青菜',py:'qīngcài'},
 {id:'tofu',icon:'⬜',ko:'두부',zh:'豆腐',py:'dòufu'},
 {id:'mushroom',icon:'🍄',ko:'버섯',zh:'蘑菇',py:'mógu'},
 {id:'beef',icon:'🥩',ko:'소고기',zh:'牛肉',py:'niúròu'},
 {id:'potato',icon:'🥔',ko:'감자',zh:'土豆',py:'tǔdòu'},
 {id:'sprout',icon:'🌱',ko:'숙주',zh:'豆芽',py:'dòuyá'},
 {id:'noodle',icon:'🍜',ko:'넓은 당면',zh:'宽粉',py:'kuānfěn'},
 {id:'fishball',icon:'🐟',ko:'어묵볼',zh:'鱼丸',py:'yúwán'}
];
const ORDER_MS=[21000,18000,15000],TIMING_VERSION=2;
const find=id=>INGREDIENTS.find(item=>item.id===id);
const key=a=>[...a].sort().join(',');
const statNames=['지능','체력','근력','기품','명성','전과'];
function makeOrders(random=Math.random){
 const ids=INGREDIENTS.map(x=>x.id),orders=[];
 for(let round=0;round<3;round++){
  const bag=[...ids];for(let i=bag.length-1;i>0;i--){const j=Math.floor(Math.max(0,Math.min(.999999999,random()))*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}
  let order=bag.slice(0,3);if(orders.some(o=>key(o)===key(order))){
   for(const id of bag.slice(3)){const alternative=[order[0],order[1],id];if(!orders.some(o=>key(o)===key(alternative))){order=alternative;break;}}
  }orders.push(order);
 }
 return orders;
}
function start(id,grace,now=Date.now(),random=Math.random){
 return {id,grace,orders:makeOrders(random),round:0,selected:[],results:[],sneaked:false,phase:'order',timingVersion:TIMING_VERSION,deadline:now+ORDER_MS[0]};
}
function valid(s){
 const ids=arr=>Array.isArray(arr)&&new Set(arr).size===arr.length&&arr.every(x=>!!find(x));
 return !!s&&Number.isInteger(s.id)&&s.id>0&&Number.isInteger(s.grace)&&s.grace>=0&&s.grace<=100&&Array.isArray(s.orders)&&s.orders.length===3&&s.orders.every(a=>ids(a)&&a.length===3)&&new Set(s.orders.map(key)).size===3&&Number.isInteger(s.round)&&s.round>=0&&s.round<=2&&ids(s.selected)&&s.selected.length<=3&&Array.isArray(s.results)&&s.results.every(x=>typeof x==='boolean')&&typeof s.sneaked==='boolean'&&['order','feedback','result'].includes(s.phase)&&Number.isFinite(s.deadline)&&
 (s.phase==='order'?s.results.length===s.round:s.phase==='feedback'?s.results.length===s.round+1:s.round===2&&s.results.length===3);
}
// Keep a v24 in-progress shift and translate its order deadline once, without resetting elapsed time.
function migrateTiming(s){
 if(s.timingVersion===TIMING_VERSION)return s;
 if(s.phase==='order')s.deadline+=ORDER_MS[s.round]-10000;
 s.timingVersion=TIMING_VERSION;return s;
}
function judge(s,win,now){
 if(s.phase!=='order')return false;
 s.results.push(!!win);s.phase='feedback';s.deadline=now;return true;
}
function advance(s,now=Date.now()){
 // Only an active order has a time limit. Feedback waits indefinitely for a player click.
 if(s.phase==='order'&&now>=s.deadline)return judge(s,false,s.deadline);
 return false;
}
function continueOrder(s,now=Date.now()){
 if(s.phase!=='feedback')return false;
 if(s.round===2){s.phase='result';s.deadline=now;}
 else{s.round++;s.phase='order';s.selected=[];s.deadline=now+ORDER_MS[s.round];}
 return true;
}
function select(s,id,now=Date.now()){
 if(advance(s,now)||s.phase!=='order'||!find(id))return false;
 const i=s.selected.indexOf(id);if(i>=0)s.selected.splice(i,1);else if(s.selected.length<3)s.selected.push(id);
 if(s.selected.length===3)judge(s,key(s.selected)===key(s.orders[s.round]),now);
 return true;
}
function sneak(s,now=Date.now()){
 if(advance(s,now)||s.phase!=='order'||s.sneaked)return false;
 s.sneaked=true;return true;
}
function graceBonus(grace){return grace>=70?200:grace>=40?100:0;}
function outcome(s){
 if(!s||s.phase!=='result'||s.results.length!==3)return null;
 const hits=s.results.filter(Boolean).length,bonus=hits?graceBonus(s.grace):0,base=hits===3?600:hits?400:150;
 const values=hits===3?[5,-5,0,0,8,0]:hits?[3,-5,0,0,3,0]:[0,-5,0,-3,0,0];
 if(s.sneaked){values[1]+=8;values[5]+=1;}
 const stats=Object.fromEntries(statNames.map((n,i)=>[n,values[i]]));
 return {hits,base,bonus,pay:base+bonus,values,stats,line:hits===3?'太棒了！정직원 할래?':hits?'不错！(잘했어!)':'这是什么？(이게 뭐야?)'};
}
function createUI({getState,openPanel,save,startWork,onFinish,onLeave,canWork,previewResult,workGoal=3000}){
 const $=id=>document.getElementById(id);
 let timer=0,viewKey='',finishing=false;
 const win=()=>window;
 function stopTimer(){clearInterval(timer);timer=0;}
 function clear(){stopTimer();viewKey='';}
 function section(name){for(const id of ['mala-start','mala-order','mala-result'])$(id).hidden=id!==name;}
 function money(n){return n.toLocaleString('ko-KR')+'원';}
 function foodIcon(item){
  const icon=element('span',undefined,'mala-food-icon'),i=INGREDIENTS.indexOf(item);
  icon.setAttribute('role','img');icon.setAttribute('aria-label',item.ko);
  icon.style.backgroundPosition=(i%4)*100/3+'% '+(i<4?0:100)+'%';
  return icon;
 }
 function element(tag,text,cls){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;}
 function showStart(){
  clear();finishing=false;section('mala-start');const state=getState(),reason=canWork(state);
  $('mala-owner-line').textContent='欢迎光临！(어서 와!) 오늘 주문을 도와줄래?';
  $('mala-start-info').textContent='3번 주문 · 제한 시간 21초 → 18초 → 15초 · 재료 3개를 담으면 자동 채점돼요.';
  $('mala-grace-info').textContent='현재 기품 '+state.stats[3]+' · 주문 1개 이상 성공 시 수당 '+money(graceBonus(state.stats[3]));
  $('mala-income-info').textContent='누적 알바 급여 '+money(state.workEarned||0)+' / '+money(workGoal)+' · 3개월마다 1회';
  $('mala-start-button').disabled=!!reason;$('mala-work-reason').textContent=reason||'기본 급여: 전부 성공 600원 · 일부 성공 400원 · 전부 실패 150원';
  $('mala-start-button').focus({preventScroll:true});
 }
 function paint(force=false){
  const shift=getState().workShift;if(!shift)return;
  if(shift.phase==='order'){if(!timer)timer=setInterval(tick,80);}else stopTimer();
  const nextKey=JSON.stringify([shift.phase,shift.round,shift.selected,shift.results,shift.sneaked]);
  if(!force&&nextKey===viewKey){paintTimer(shift);return;}
  viewKey=nextKey;
  if(shift.phase==='result'){
   clear();section('mala-result');const r=previewResult?.()||outcome(shift);
   $('mala-owner-line').textContent=r.line;
   $('mala-result-title').textContent='주문 '+r.hits+' / 3 성공';
   $('mala-result-pay').textContent='급여 +'+money(r.pay)+(r.bonus?' (기품 수당 +'+money(r.bonus)+')':'');
   const total=(getState().workEarned||0)+r.pay;
   $('mala-result-income').textContent='누적 알바 급여 '+money(total)+' / '+money(workGoal)+(total>=workGoal?' · 알바왕 엔딩 조건 달성!':'');
   const stats=$('mala-result-stats');stats.replaceChildren();
   const changes=r.delta??r.values;
   statNames.forEach((name,i)=>{const v=changes[i];if(v)stats.append(element('span',name+' '+(v>0?'+':'')+v,'mala-chip'));});
   if(changes.every(v=>v===0))stats.append(element('span','능력치 변화 없음','mala-chip'));
   const notes=['돌아가면 표시된 급여와 실제 능력치 변화가 한 번만 반영돼요.'];
   if(changes.some((v,i)=>v!==r.values[i]))notes.push('능력치 상한·하한을 반영했어요.');
   if(shift.sneaked)notes.push('몰래 소고기를 먹은 효과가 합산되었어요.');
   if(r.terminal==='overwork')notes.push('체력이 0이 되어 과로 엔딩이 발생해요.');
   if(r.terminal==='jail')notes.push('전과가 14 이상이 되어 깜빵 엔딩이 발생해요.');
   $('mala-result-note').textContent=notes.join(' ');
   $('mala-return').focus({preventScroll:true});return;
  }
  section('mala-order');
  const feedback=shift.phase==='feedback';
  $('mala-time-label').hidden=feedback;$('mala-timer').hidden=feedback;
  $('mala-ingredients').hidden=feedback;$('mala-sneak-row').hidden=feedback;
  $('mala-feedback-next').hidden=!feedback;
  $('mala-feedback-next').textContent=shift.round===2?'결과 보기':'다음 주문';
  $('mala-round').textContent='주문 '+(shift.round+1)+' / 3  ·  성공 '+shift.results.filter(Boolean).length+' / 3';
  $('mala-owner-line').textContent=shift.phase==='feedback'?(shift.results.at(-1)?'答对了！(정답!)':'再加油！(조금 더 힘내!)'):shift.sneaked?'好吃吗？(맛있니?)':'请放三个食材。 (재료 세 가지를 담아 줘.)';
  $('mala-order-label').textContent=shift.phase==='feedback'?(shift.results.at(-1)?'정답!':'아쉽게 실패!'):'중국어 주문';
  const order=$('mala-order-items');order.replaceChildren();
  for(const id of shift.orders[shift.round]){
   const item=find(id),card=element('div',undefined,'mala-order-card');
   if(shift.phase==='feedback'||shift.round===0)card.append(foodIcon(item));
   card.append(element('strong',item.zh));
   if(shift.phase==='feedback')card.append(element('small',item.ko));
   else if(shift.round<2)card.append(element('small',item.py));
   order.append(card);
  }
  const bowl=$('mala-bowl');bowl.replaceChildren();
  if(!shift.selected.length)bowl.append(element('span','아직 담은 재료가 없어요','mala-empty'));
  for(const id of shift.selected){const ingredient=find(id);const item=element('span',undefined,'mala-chip mala-bowl-chip');item.append(foodIcon(ingredient),element('span',ingredient.ko));bowl.append(item);}
  $('mala-bowl-count').textContent=shift.selected.length+' / 3';
  $('mala-feedback-note').textContent=shift.phase==='feedback'?'정답을 확인한 뒤 직접 다음 버튼을 눌러 주세요.':'재료를 눌러 담거나 빼세요. 3개가 되면 자동으로 제출돼요.';
  const menu=$('mala-ingredients');menu.replaceChildren();
  for(const item of INGREDIENTS){
   const b=element('button',undefined,'mala-ingredient');b.type='button';b.disabled=shift.phase!=='order';b.setAttribute('aria-pressed',String(shift.selected.includes(item.id)));b.append(foodIcon(item),element('span',item.ko));
   b.onclick=()=>{const current=getState().workShift;if(current!==shift)return;const prior=JSON.stringify(shift);select(shift,item.id);if(JSON.stringify(shift)!==prior){save(false);paint(true);}};menu.append(b);
  }
  $('mala-sneak').disabled=shift.sneaked||shift.phase!=='order';$('mala-sneak').textContent=shift.sneaked?'🤫 소고기 몰래 먹음':'🤫 소고기 몰래 먹기';
  if(feedback)$('mala-feedback-next').focus({preventScroll:true});
  paintTimer(shift);
 }
 function paintTimer(s){
  if(s.phase!=='order')return;
  const duration=ORDER_MS[s.round],left=Math.max(0,Math.min(duration,s.deadline-Date.now()));
  $('mala-time-label').textContent=(left/1000).toFixed(1)+'초';
  $('mala-time-bar').style.width=Math.min(100,left/duration*100)+'%';
  $('mala-timer').setAttribute('aria-valuemax',String(duration/1000));
  $('mala-timer').setAttribute('aria-valuenow',String(Math.ceil(left/1000)));
 }
 function tick(){
  const s=getState().workShift;if(!s||$('mala-modal').hidden){clear();return;}
  if(advance(s)){save(false);paint(true);}else paint();
 }
 function open(){
  openPanel('mala-modal');const s=getState().workShift;finishing=false;
  if(!s){showStart();return;}clear();tick();
 }
 $('mala-start-button').onclick=()=>{if(!$('mala-modal').hidden&&startWork()){save(false);clear();tick();}};
 $('mala-feedback-next').onclick=()=>{const s=getState().workShift;if($('mala-modal').hidden||!s||!continueOrder(s))return;save(false);paint(true);};
 $('mala-sneak').onclick=()=>{const s=getState().workShift;if(!s)return;const prev=JSON.stringify(s);sneak(s);if(JSON.stringify(s)!==prev){save(false);paint(true);}};
 $('mala-back').onclick=()=>{if(!getState().workShift){clear();onLeave();}};
 $('mala-return').onclick=()=>{const s=getState().workShift,r=previewResult?.()||outcome(s);if(finishing||!s||!r)return;finishing=true;clear();onFinish?.(r.actualStats??r.stats);};
 win().addEventListener('focus',()=>{if(timer)tick();});
 document.addEventListener('visibilitychange',()=>{if(timer)tick();});
 return {open,stop:clear};
}
const api={INGREDIENTS,ORDER_MS,makeOrders,start,valid,migrateTiming,advance,continueOrder,select,sneak,graceBonus,outcome,createUI};
if(typeof module!=='undefined')module.exports=api;else root.MalaGame=api;
})(typeof window!=='undefined'?window:globalThis);
