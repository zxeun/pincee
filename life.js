(function(root){
'use strict';
const E=typeof module!=='undefined'?require('./exam.js'):root.Midterm;
const Dialogue=typeof module!=='undefined'?require('./npc-dialogue.js'):root.NpcDialogue;
const Style=typeof module!=='undefined'?require('./player-style.js'):root.PlayerStyle;
const TEACHER_NAME='캐치캐치!사랑과정의의이름으로지★구★과★학창혁선생님';
const HOMEROOM_TEACHER={id:'homeroom-teacher',name:TEACHER_NAME,shortName:'담임쌤',teacher:true,x:38,y:4,location:'12반'};
const MATH_TEACHER={id:'math-teacher',name:'이재용',shortName:'수학쌤',teacher:true,math:true,x:14,y:4,location:'9반'};
const STAT_NAMES=['지능','체력','근력','기품','명성','전과'];
const STAT_ICONS=['📚','♥','◆','✦','★','⚑'];
const NPCS=[
{id:'student1',name:'학생 1',appearance:1,x:34,y:25,location:'본동 복도',greeting:'어, 안녕. 너도 오늘 입학했어?',lines:['우리 반 아직 이름도 다 못 외웠어.','급식실 어디 있는지 알아? 나 길치라서…','너랑 얘기하는 거 은근 재밌다. 앞으로 같이 다니자.'],recruit:'좋아. 이제 우리 동료인 거지?'},
{id:'student2',name:'학생 2',appearance:2,x:33,y:13,location:'후동 복도',greeting:'…아, 인사하는 거야?',lines:['그냥 조용히 학교생활 하고 싶어.','나 사실 도서관 자주 가. 사람도 없고 좋잖아.','이 정도면 아는 사이 맞지?'],recruit:'응. 필요하면 불러 줘.'},
{id:'student3',name:'학생 3',appearance:3,x:45,y:42,location:'급식실',greeting:'오늘 급식 봤어? 사과 나온대.',lines:['학교에서 제일 중요한 건 급식이라는 말이 있지.','체육 끝나고 먹는 급식이 진짜 최고야.','너 꽤 괜찮다. 같이 밥 먹자.'],recruit:'콜! 나도 네 편 할래.'}
];
// Reuse the three supplied anonymous-character designs for separate students.
function student(id,location,appearance,x,y){
 const source=NPCS[appearance-1];
 return {id,name:location+' 학생 '+appearance,appearance,x,y,location,greeting:location+'에서 만났네. 무슨 일이야?',lines:[source.lines[0],source.lines[1],source.lines[2]],recruit:source.recruit};
}
for(let n=1;n<=13;n++){
 const appearance=(n-1)%3+1, north=n<=7, x=north?3+(n-1)*8:3+(n-8)*8,y=north?27:2;
 const relative=n===12?[[5,3],[7,1],[1,6],[7,6]]:north?[[6,2],[1,1],[3,4]]:[[5,3],[1,1],[2,5]];
 const points=relative.map(([dx,dy])=>[x+dx,y+dy]);
 points.forEach(([px,py],i)=>{
  const n1=student('class-student-'+n+(i===0?'':'-'+(i+1)),n+'반',(appearance+i-1)%3+1,px,py);
  n1.name=n+'반 학생 '+(i+1);n1.shortName='학생 '+(i+1);NPCS.push(n1);
 });
}
NPCS.push(student('library-student','도서관',2,9,41),student('lab-student','과학실',1,22,41),student('gym-student','강당',3,55,41),student('field-student','운동장',1,19,56));
const GREETINGS=['ㅎㅇ','안녕ㅎㅎ','뭐야...','꺼져'];
const EXTORT_LINES=['히이익...','너 미쳤어?','그거 우리 할머니가 주신건데...','꺄아아악','미안해 잘못했어'];
const HENCHMAN_LINE='따까리라고 불러주십시오';
Dialogue.attach(NPCS);
const VENDING_NPC={id:'vending-machine',name:'자판기',shortName:'자판기',location:'연결 통로',x:34,y:21,vendor:true};
const MONTHLY_ALLOWANCE=0;
const SHOP_PRICE=450;
const VENDING_ROB_REWARD=2500;
const JAIL_THRESHOLD=14;
const SHOP_ITEMS=[
 {id:'brain-milk',name:'두뇌밀크',stat:0,price:SHOP_PRICE,image:'assets/items/brain-milk.png',description:'고소한 우유로 머리를 깨워요.'},
 {id:'vitamin',name:'회복비타',stat:1,price:SHOP_PRICE,image:'assets/items/vitamin.png',description:'상큼한 비타민 음료로 체력을 회복해요.'},
 {id:'power-bead',name:'파워비드',stat:2,price:SHOP_PRICE,image:'assets/items/power-bead.png',description:'푸른 스포츠음료로 근력을 키워요.'},
 {id:'rose-tea',name:'로즈티',stat:3,price:SHOP_PRICE,image:'assets/items/rose-tea.png',description:'은은한 장미 향의 차로 기품을 키워요.'},
 {id:'star-soda',name:'스타소다',stat:4,price:SHOP_PRICE,image:'assets/items/star-soda.png',description:'별처럼 반짝이는 탄산으로 명성을 키워요.'}
];
const pick=lines=>lines[Math.floor(Math.random()*lines.length)];
const extortLine=()=>pick(EXTORT_LINES);
const freshNpc=()=>({talks:0,ally:false,henchman:false,extortedStage:0});
function roleName(r){return r?.ally?(r.henchman?'따까리':'동료'):r?.extortedStage>0?'삥 뜯긴 학생':r?.talks===3?'친구':r?.talks>0?'아는 사이':'처음 만남'}
function recruitName(r){return r.extortedStage>0?'따까리가 되어라!':'동료가 되라!'}
function counts(s){const list=Object.values(s.npcs);return {allies:list.filter(r=>r.ally&&!r.henchman).length,henchmen:list.filter(r=>r.ally&&r.henchman).length}}
const ACTIVITIES=[
{id:'study',name:'공부',icon:'📖',effects:[8,-4,0,0,0,0],desc:'시험을 대비해 공부한다.'},
{id:'exercise',name:'운동',icon:'🏃',effects:[0,4,7,0,0,0],desc:'운동장과 강당에서 체력을 기른다.'},
{id:'rest',name:'휴식',icon:'☕',effects:[0,10,0,0,0,0],desc:'잠과 휴식으로 컨디션을 회복한다.'},
{id:'culture',name:'교양 활동',icon:'🎨',effects:[2,-2,0,7,0,0],desc:'독서와 취미로 기품을 높인다.'},
{id:'friends',name:'친구와 놀기',icon:'💬',effects:[0,-2,0,1,7,0],desc:'친구들과 학교생활을 즐긴다.'},
{id:'volunteer',name:'교내 봉사',icon:'🌱',effects:[0,-3,0,5,4,0],desc:'교내 봉사 활동에 참여한다.'},
{id:'skip',name:'야자 탈주',icon:'💨',effects:[-2,5,0,-3,1,2],desc:'오늘은 야자 대신 자유를 선택한다.'}
];
const DEFAULT_PLAN=['study','exercise','rest','friends'];
const MAX_STAGE=10;
function initial(){return {playerName:'',introduction:'',introComplete:false,outfit:Style.normalizeOutfit(),wardrobeReady:false,ending:null,dropoutScene:0,midterm:null,stage:1,finished:false,stats:[20,50,20,20,0,0],money:1000,lastPurchaseStage:0,lastRobberyStage:0,npcs:Object.fromEntries(NPCS.map(n=>[n.id,freshNpc()])),history:[]}}
function beginDropout(state){
 if(state.ending)return false;
 state.ending='dropout';state.dropoutScene=0;return true;
}
function advanceDropout(state){
 if(state.ending!=='dropout')return false;
 if(state.dropoutScene<2)state.dropoutScene++;return true;
}
function setIntroduction(state,name,introduction){
 name=String(name??'').trim();introduction=String(introduction??'').trim();
 if(!name||name.length>16||!introduction||introduction.length>300)return false;
 state.playerName=name;state.introduction=introduction;state.introComplete=true;return true;
}
function setOutfit(state,outfit){if(!Style.validOutfit(outfit))return false;state.outfit=Style.normalizeOutfit(outfit);state.wardrobeReady=true;return true;}
const clamp=(v,i)=>Math.max(0,Math.min(i===5?999:100,v));
function applyStats(stats,effects){return stats.map((v,i)=>clamp(v+effects[i],i))}
function summaryDelta(before,after){return after.map((v,i)=>v-before[i])}
function monthFor(stage){return stage+2}
function daysInMonth(month){return [31,28,31,30,31,30,31,31,30,31,30,31][month-1]}
function preview(state,plan){
 if(!Array.isArray(plan)||plan.length!==4||plan.some(id=>!ACTIVITIES.some(a=>a.id===id)))throw new Error('올바른 4주 일정이 필요합니다.');
 let stats=[...state.stats];const weeks=plan.map(id=>{const a=ACTIVITIES.find(a=>a.id===id),before=[...stats];stats=applyStats(stats,a.effects);return {id,name:a.name,icon:a.icon,delta:summaryDelta(before,stats),stats:[...stats]}});
 return {stats,delta:summaryDelta(state.stats,stats),weeks};
}
function completeMonth(state,plan){if(state.ending||state.finished)return {ok:false,message:'게임이 종료되었어요.'};if(state.midterm?.status==='exam')return {ok:false,message:'중간고사를 먼저 치러야 해.'};const report=preview(state,plan);const month=monthFor(state.stage);state.stats=report.stats;state.history.push({stage:state.stage,month,plan:[...plan],delta:report.delta});if(state.stage===MAX_STAGE)state.finished=true;else state.stage++;if(month===4&&!state.midterm)state.midterm=E.create(state);return {ok:true,month,report,allowance:0,finished:state.finished,midterm:month===4&&state.midterm?.status==='exam'}}
function interact(state,id,action){
 if(state.ending)return {ok:false,message:'게임이 종료되었어요.'};
 const n=NPCS.find(a=>a.id===id),r=state.npcs[id];if(!n||!r)return {ok:false,message:'학생을 찾을 수 없어요.'};
 if(action==='talk'){if(r.ally||r.talks>=3)return {ok:false,message:'이 학생과의 대화는 모두 완료했어요.',delta:[]};r.talks++;return {ok:true,message:Dialogue.say(n,r),delta:[]}}
 if(action==='recruit'){if(r.ally)return {ok:false,message:'이미 '+roleName(r)+'(이)야.'};if(r.talks<3)return {ok:false,message:'아직은 어색해. 조금 더 이야기하자.'};r.ally=true;r.henchman=r.extortedStage>0;const before=[...state.stats];state.stats=applyStats(state.stats,[0,0,0,0,5,0]);return {ok:true,message:Dialogue.say(n,r,'recruit'),delta:summaryDelta(before,state.stats),ally:true,henchman:r.henchman}}
 if(action==='extort'){if(r.ally)return {ok:false,message:'동료에게는 할 수 없어.'};if(r.extortedStage===state.stage)return {ok:false,message:'이번 달에는 이미 시도했어.'};r.extortedStage=state.stage;const before=[...state.stats];state.money+=300;state.stats=applyStats(state.stats,[0,0,0,-5,-2,2]);return {ok:true,message:Dialogue.say(n,r,'extort'),delta:summaryDelta(before,state.stats),money:300}}
 return {ok:false,message:'알 수 없는 행동이야.'}
}
function npcGreeting(state,id){const n=NPCS.find(a=>a.id===id),r=state.npcs[id];return n&&r?Dialogue.say(n,r,'greeting'):''}
function shopAvailability(state,item){
 if(!state.introComplete||state.ending||state.finished)return '현재는 이용할 수 없어요.';
 if(state.lastPurchaseStage===state.stage)return '이번 달에는 이미 구매했어요.';
 if(state.money<item.price)return '소지금이 부족해요.';
 if(state.stats[item.stat]>=100)return '이미 최대 능력치예요.';
 return '';
}
function buyItem(state,id){
 const item=SHOP_ITEMS.find(i=>i.id===id);
 if(!item)return {ok:false,message:'해당 상품이 없어요.'};
 const reason=shopAvailability(state,item);if(reason)return {ok:false,message:reason};
 const gain=Math.min(5,100-state.stats[item.stat]);
 state.money-=item.price;state.stats[item.stat]+=gain;state.lastPurchaseStage=state.stage;
 return {ok:true,item,gain,message:item.name+' 구매 완료! '+STAT_NAMES[item.stat]+' +'+gain};
}
// Fictional, high-risk action: one attempt per in-game month, independent of purchases.
function robberyAvailability(state){
 if(!state.introComplete||state.ending||state.finished||state.stats[5]>=JAIL_THRESHOLD)return '현재는 이용할 수 없어요.';
 if(state.lastRobberyStage===state.stage)return '이번 달에는 이미 자판기를 털었어요.';
 return '';
}
function robVending(state){
 const reason=robberyAvailability(state);if(reason)return {ok:false,message:reason};
 const crime=1+Math.floor(Math.random()*10),before=[...state.stats];
 state.money+=VENDING_ROB_REWARD;state.stats=applyStats(state.stats,[0,0,0,0,0,crime]);state.lastRobberyStage=state.stage;
 const jail=state.stats[5]>=JAIL_THRESHOLD;
 if(jail)state.jailReason='자판기 털기 결과: 소지금 +'+VENDING_ROB_REWARD.toLocaleString('ko-KR')+'원 · 전과 +'+crime+' (누적 '+state.stats[5]+'). 전과 '+JAIL_THRESHOLD+' 이상으로 학교생활이 종료되었어요.';
 return {ok:true,money:VENDING_ROB_REWARD,crime,delta:summaryDelta(before,state.stats),jail,message:'삑──!! 비정상 거래가 감지되었습니다! 소지금 +'+VENDING_ROB_REWARD.toLocaleString('ko-KR')+'원 · 전과 +'+crime};
}
function validateState(s){return !!s&&Style.validOutfit(s.outfit)&&typeof s.wardrobeReady==='boolean'&&E.valid(s.midterm)&&(s.ending===null||typeof s.ending==='string')&&Number.isInteger(s.dropoutScene)&&s.dropoutScene>=0&&s.dropoutScene<=2&&typeof s.playerName==='string'&&s.playerName.length<=16&&typeof s.introduction==='string'&&s.introduction.length<=300&&typeof s.introComplete==='boolean'&&(!s.introComplete||(s.playerName.trim().length>0&&s.introduction.trim().length>0))&&Number.isInteger(s.stage)&&s.stage>=1&&s.stage<=MAX_STAGE&&typeof s.finished==='boolean'&&Array.isArray(s.stats)&&s.stats.length===6&&s.stats.every((v,i)=>Number.isInteger(v)&&v>=0&&v<=(i===5?999:100))&&Number.isInteger(s.money)&&s.money>=0&&Number.isInteger(s.lastPurchaseStage)&&s.lastPurchaseStage>=0&&s.lastPurchaseStage<=s.stage&&Number.isInteger(s.lastRobberyStage)&&s.lastRobberyStage>=0&&s.lastRobberyStage<=s.stage&&Array.isArray(s.history)&&NPCS.every(n=>s.npcs?.[n.id]&&Number.isInteger(s.npcs[n.id].talks)&&s.npcs[n.id].talks>=0&&s.npcs[n.id].talks<=3&&typeof s.npcs[n.id].ally==='boolean'&&typeof s.npcs[n.id].henchman==='boolean'&&Number.isInteger(s.npcs[n.id].extortedStage))}
// Keep old 3-student saves and create independent records for newly added NPCs.
function upgradeState(saved){
 if(!saved||typeof saved!=='object')return initial();
 const base=initial(),npcs={};
 for(const n of NPCS){const old=saved.npcs?.[n.id];npcs[n.id]=old&&typeof old==='object'?{...freshNpc(),...old,henchman:old.henchman===true}:freshNpc()}
 const next={...base,...saved,npcs};next.outfit=Style.normalizeOutfit(saved.outfit);next.wardrobeReady=typeof saved.wardrobeReady==="boolean"?saved.wardrobeReady:saved.introComplete===true;next.lastPurchaseStage=Number.isInteger(saved.lastPurchaseStage)&&saved.lastPurchaseStage>=0&&saved.lastPurchaseStage<=next.stage?saved.lastPurchaseStage:0;next.lastRobberyStage=Number.isInteger(saved.lastRobberyStage)&&saved.lastRobberyStage>=0&&saved.lastRobberyStage<=next.stage?saved.lastRobberyStage:0;if(next.finished&&next.stage<10)next.finished=false;if(!next.ending&&next.stage>=3&&next.midterm===null)next.midterm=E.create(next);return validateState(next)?next:base;
}
const api={robVending,robberyAvailability,VENDING_ROB_REWARD,JAIL_THRESHOLD,setOutfit,VENDING_NPC,SHOP_ITEMS,SHOP_PRICE,MONTHLY_ALLOWANCE,buyItem,shopAvailability,npcGreeting,MATH_TEACHER,GREETINGS,EXTORT_LINES,HENCHMAN_LINE,extortLine,beginDropout,advanceDropout,TEACHER_NAME,HOMEROOM_TEACHER,setIntroduction,roleName,recruitName,counts,upgradeState,STAT_NAMES,STAT_ICONS,NPCS,ACTIVITIES,DEFAULT_PLAN,MAX_STAGE,initial,applyStats,summaryDelta,monthFor,daysInMonth,preview,completeMonth,interact,validateState};
if(typeof module!=='undefined')module.exports=api;else root.SchoolLife=api;
})(typeof window!=='undefined'?window:globalThis);
