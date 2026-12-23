(function(root){
'use strict';
const E=typeof module!=='undefined'?require('./exam.js'):root.Midterm;
const Mala=typeof module!=='undefined'?require('./mala.js'):root.MalaGame;
const Dialogue=typeof module!=='undefined'?require('./npc-dialogue.js'):root.NpcDialogue;
const Style=typeof module!=='undefined'?require('./player-style.js'):root.PlayerStyle;
const TEACHER_NAME='캐치캐치!사랑과정의의이름으로지★구★과★학창혁선생님';
const HOMEROOM_TEACHER={id:'homeroom-teacher',name:TEACHER_NAME,shortName:'담임쌤',teacher:true,x:38,y:4,location:'12반'};
const MATH_TEACHER={id:'math-teacher',name:'이재용',shortName:'수학쌤',teacher:true,math:true,x:14,y:4,location:'9반'};
const SOCIAL_TEACHER={id:'social-teacher',name:'사회 선생님',shortName:'사회쌤',teacher:true,social:true,x:55,y:6,location:'교무실'};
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
const SCHOOL_EXIT={id:'school-exit',name:'외부로 나가기',shortName:'학교 밖',location:'학교 정문',x:32,y:64,exit:true};
const MONTHLY_ALLOWANCE=0;
const SHOP_PRICE=450;
const VENDING_ROB_REWARD=1800;
const VENDING_ROB_LIMIT=3;
// Half of the 11,200 won maximum reachable without a terminal penalty.
const RICH_TARGET=7000;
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
const WORK_COOLDOWN=3,WORK_KING_TARGET=3000;
const ENDING_IDS=['jail','overwork','boss','seoul','workking','selfmade','rich','normal','crown','nation','conquest','dropout'];
const TRIP_SCHOOLS=[{name:'A고',count:5},{name:'B고',count:12},{name:'C고',count:22}];
function teamCount(s){const a=counts(s);return a.allies+a.henchmen;}
function ensureTrip(s){
 s.trip??={wins:[],losses:[],done:false};
 const validNames=TRIP_SCHOOLS.map(school=>school.name);
 s.trip.wins=[...new Set((Array.isArray(s.trip.wins)?s.trip.wins:[]).filter(n=>validNames.includes(n)))];
 s.trip.losses=[...new Set((Array.isArray(s.trip.losses)?s.trip.losses:[]).filter(n=>validNames.includes(n)&&!s.trip.wins.includes(n)))];
 s.trip.team??=teamCount(s);return s.trip;
}
function resolveTripSchool(s,name){
 const school=TRIP_SCHOOLS.find(n=>n.name===name);
 if(!school||s.ending||s.stage<7||s.trip?.done)return {ok:false,message:'현장체험학습 대결에 참여할 수 없어요.'};
 const trip=ensureTrip(s);
 if(trip.wins.includes(name)||trip.losses.includes(name))return {ok:false,message:name+' 대결은 이미 확정되었어요. 재도전할 수 없어요.'};
 const won=trip.team>=school.count, before=[...s.stats];
 (won?trip.wins:trip.losses).push(name);
 if(won)s.stats=applyStats(s.stats,[0,0,8,0,12,0]);
 return {ok:true,won,team:trip.team,count:school.count,delta:summaryDelta(before,s.stats)};
}
function recordEnding(s,id,reason=''){
 if(!ENDING_IDS.includes(id))return false;
 // An ending is terminal except for the explicitly unlocked principal challenge.
 if(s.ending&&s.ending!==id&&!(id==='conquest'&&['crown','nation'].includes(s.ending)))return false;
 s.ending=id;s.unlocked=Array.isArray(s.unlocked)?[...new Set(s.unlocked.filter(x=>ENDING_IDS.includes(x)))]:[];
 if(!s.unlocked.includes(id))s.unlocked.push(id);
 if(id==='jail')s.jailReason=reason||s.jailReason||('누적 전과 '+s.stats[5]+' · 전과 '+JAIL_THRESHOLD+' 이상으로 학교생활이 종료되었어요.');
 return true;
}
function enforceJail(s){
 if(s.ending||s.stats[5]<JAIL_THRESHOLD)return false;
 return recordEnding(s,'jail');
}
function immediateEnding(stats){return stats[5]>=JAIL_THRESHOLD?'jail':stats[1]===0?'overwork':null;}
function enforceImmediateEnding(s){if(s.ending)return false;const id=immediateEnding(s.stats);return !!id&&recordEnding(s,id);}
function applyGraceReward(s){
 if(s.ending||s.graceRewardClaimed||s.stats[3]<80||immediateEnding(s.stats))return null;
 const before=s.stats[5];s.stats[5]=Math.max(0,before-3);s.graceRewardClaimed=true;
 s.graceEvent={removed:before-s.stats[5],month:monthFor(s.stage)};return s.graceEvent;
}
function canChallengePresident(s){return !s.ending&&!s.workShift&&s.finished===true&&s.stage===MAX_STAGE&&s.stats[1]>0&&s.stats[2]>=80&&s.stats[4]>=80;}
function presidentEnding(s){return TRIP_SCHOOLS.every(n=>s.trip?.wins?.includes(n.name))?'nation':'crown';}
function regularEnding(s){
 if(s.ending)return s.ending;
 const instant=immediateEnding(s.stats);if(instant)return instant;
 if(!s.finished||s.workShift)return null;
 const first=s.firstExam,final=s.finalStarted?s.midterm:null;
 const bothReports=first?.status==='report'&&final?.status==='report';
 const high=e=>e?.status==='report'&&e.scores?.length===5&&e.scores.every(x=>Number.isInteger(x)&&x>=80);
 const seoul=bothReports&&high(first)&&high(final);
 // The combined route supersedes its constituent routes and other ordinary endings.
 if(workKingReady(s)&&seoul)return 'selfmade';
 if(workKingReady(s))return 'workking';
 if(teamCount(s)===NPCS.length&&bothReports&&first.appeal==='won'&&final.appeal==='won'&&s.homeWon&&s.sports?.results?.[3]?.win===true)return 'boss';
 if(seoul)return 'seoul';
 return s.money>=RICH_TARGET?'rich':'normal';
}
function ensureFinalExam(s){
 if(s.ending||s.stage<9||s.finalStarted||s.midterm?.status!=='report')return false;
 E.expire(s.midterm);s.firstExam=s.midterm;s.midterm=E.create(s,2);s.finalStarted=true;return true;
}
function initial(){return {playerName:'',introduction:'',introComplete:false,outfit:Style.normalizeOutfit(),wardrobeReady:false,ending:null,unlocked:[],dropoutScene:0,midterm:null,aprilScheduleDone:false,tripPrep:null,stage:1,finished:false,stats:[20,50,20,20,0,0],money:1000,lastPurchaseStage:0,lastRobberyStage:0,robberyCount:0,robberyCountEstimated:false,workSerial:0,workCount:0,lastWorkStage:0,workEarned:0,workShift:null,graceRewardClaimed:false,graceEvent:null,npcs:Object.fromEntries(NPCS.map(n=>[n.id,freshNpc()])),history:[]}}
function beginDropout(state){
 if(state.ending||state.workShift)return false;
 state.dropoutScene=0;return recordEnding(state,'dropout');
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
 const sim={stats:[...state.stats],stage:state.stage,ending:null,graceRewardClaimed:!!state.graceRewardClaimed,graceEvent:null};
 const weeks=[];let terminal=immediateEnding(sim.stats);
 for(const id of plan){
  if(terminal)break;
  const a=ACTIVITIES.find(a=>a.id===id),before=[...sim.stats];sim.stats=applyStats(sim.stats,a.effects);
  terminal=immediateEnding(sim.stats);const graceEvent=terminal?null:applyGraceReward(sim);
  weeks.push({id,name:a.name,icon:a.icon,delta:summaryDelta(before,sim.stats),stats:[...sim.stats],graceEvent});
 }
 return {stats:sim.stats,delta:summaryDelta(state.stats,sim.stats),weeks,terminal,graceEvent:sim.graceEvent,graceRewardClaimed:sim.graceRewardClaimed};
}
function completeMonth(state,plan){
 if(state.ending||state.finished)return {ok:false,message:'게임이 종료되었어요.'};
 if(state.tripPrep?.active)return {ok:false,message:'추가 영입 시간이 진행 중이에요.'};
 if(state.workShift)return {ok:false,message:'알바를 먼저 마쳐야 해요.'};
 if(state.midterm?.status==='exam')return {ok:false,message:'정기고사를 먼저 치러야 해.'};
 if(state.stage===2&&state.aprilScheduleDone)return {ok:false,message:'4월 일정은 이미 완료했어요.'};
 const report=preview(state,plan),month=monthFor(state.stage);
 state.stats=report.stats;state.history.push({stage:state.stage,month,plan:report.weeks.map(w=>w.id),delta:report.delta});
 if(report.graceEvent){state.graceEvent=report.graceEvent;state.graceRewardClaimed=true;}
 if(report.terminal){recordEnding(state,report.terminal);return {ok:true,month,report,finished:false,midterm:false,final:false};}
 if(state.stage===2){state.aprilScheduleDone=true;state.midterm??=E.create(state);}
 else if(state.stage===MAX_STAGE)state.finished=true;
 else {if(state.stage===9)E.expire(state.midterm);state.stage++;}
 if(state.stage===7){state.tripPrep??={used:true,active:false};ensureTrip(state);}
 const final=ensureFinalExam(state);
 return {ok:true,month,report,allowance:0,finished:state.finished,midterm:month===4&&state.midterm?.status==='exam',final};
}
function leaveApril(s){
 if(s.stage!==2||!s.aprilScheduleDone||s.midterm?.status!=='report'||s.ending||s.finished)return false;
 E.expire(s.midterm);s.stage=3;return true;
}
const TRIP_PREP_MS=50000;
function canStartTripPrep(s){return s.stage===6&&!s.ending&&!s.finished&&!s.tripPrep?.used;}
function beginTripPrep(s,plan,now=Date.now()){
 if(!canStartTripPrep(s))return false;
 preview(s,plan);
 s.tripPrep={used:true,active:true,deadline:now+TRIP_PREP_MS,plan:[...plan],startTeam:teamCount(s)};
 return true;
}
function skipTripPrep(s){if(!canStartTripPrep(s))return false;s.tripPrep={used:true,active:false};return true;}
function finishTripPrep(s,now=Date.now()){
 const prep=s.tripPrep;if(!prep?.active||s.stage!==6||s.ending||s.finished||now<prep.deadline)return {ok:false};
 prep.active=false;return completeMonth(s,prep.plan);
}
// At most one shift in any three consecutive game months. A completed shift is counted even if all orders fail.
function workKingReady(s){return (s.workEarned||0)>=WORK_KING_TARGET;}
function workCooldownReason(s){
 const next=(s.lastWorkStage||0)+WORK_COOLDOWN;
 if(!s.lastWorkStage||s.stage>=next)return '';
 return next>MAX_STAGE?'올해는 더 이상 알바할 수 없어요.':'다음 알바는 '+monthFor(next)+'월부터 가능해요.';
}
function workAvailability(s){
 if(!s.introComplete||!s.wardrobeReady||s.ending)return '현재는 알바를 할 수 없어요.';
 if(s.tripPrep?.active)return '현장체험학습 추가 영입 시간에는 알바할 수 없어요.';
 if(s.midterm?.status==='exam')return '정기고사를 먼저 치러야 해요.';
 if(s.stage>=5&&!s.sports?.done)return '체육대회를 먼저 마쳐야 해요.';
 if(s.stage>=7&&!s.trip?.done)return '현장체험학습을 먼저 마쳐야 해요.';
 return workCooldownReason(s);
}
function startWork(s,now=Date.now(),random=Math.random){
 if(workAvailability(s)||s.workShift)return false;
 s.workSerial=(Number.isInteger(s.workSerial)?s.workSerial:0)+1;s.workShift=Mala.start(s.workSerial,s.stats[3],now,random);return true;
}
// Result screen and actual settlement must use the same clamped deltas.
function previewWork(s){
 const shift=s.workShift;if(s.ending||!shift||!Mala.valid(shift))return null;
 const result=Mala.outcome(shift);if(!result)return null;
 const statsAfter=applyStats(s.stats,result.values),delta=summaryDelta(s.stats,statsAfter);
 return {...result,statsAfter,delta,actualStats:Object.fromEntries(STAT_NAMES.map((n,i)=>[n,delta[i]])),terminal:immediateEnding(statsAfter)};
}
function finishWork(s,id){
 const shift=s.workShift;if(!shift||shift.id!==id)return {ok:false};
 const result=previewWork(s);if(!result)return {ok:false};
 s.stats=result.statsAfter;s.money+=result.pay;s.workEarned=(s.workEarned||0)+result.pay;s.lastWorkStage=s.stage;s.workCount=(s.workCount||0)+1;s.workShift=null;
 const ended=enforceImmediateEnding(s);
 return {ok:true,...result,jail:ended&&s.ending==='jail',overwork:ended&&s.ending==='overwork'};
}
function recruitFameBonus(s,r){return s.stats[3]>=60&&!r.henchman?2:0;}
function interact(state,id,action){
 if(state.ending)return {ok:false,message:'게임이 종료되었어요.'};
 if(state.workShift)return {ok:false,message:'알바를 먼저 마쳐야 해요.'};
 if(state.tripPrep?.active&&(Date.now()>=state.tripPrep.deadline||!['talk','recruit'].includes(action)))return {ok:false,message:'추가 영입 시간에만 대화와 영입이 가능해요.'};
 if(state.stage>=7&&!state.trip?.done)return {ok:false,message:'현장체험학습 중에는 영입할 수 없어요.'};
 const n=NPCS.find(a=>a.id===id),r=state.npcs[id];if(!n||!r)return {ok:false,message:'학생을 찾을 수 없어요.'};
 if(action==='talk'){if(r.ally||r.talks>=3)return {ok:false,message:'이 학생과의 대화는 모두 완료했어요.',delta:[]};r.talks++;return {ok:true,message:Dialogue.say(n,r),delta:[]}}
 if(action==='recruit'){if(r.ally)return {ok:false,message:'이미 '+roleName(r)+'(이)야.'};if(r.talks<3)return {ok:false,message:'아직은 어색해. 조금 더 이야기하자.'};r.ally=true;r.henchman=r.extortedStage>0;const before=[...state.stats];state.stats=applyStats(state.stats,[0,0,0,0,3+recruitFameBonus(state,r),0]);return {ok:true,message:Dialogue.say(n,r,'recruit'),delta:summaryDelta(before,state.stats),ally:true,henchman:r.henchman}}
 if(action==='extort'){if(r.ally)return {ok:false,message:'동료에게는 할 수 없어.'};if(r.extortedStage===state.stage)return {ok:false,message:'이번 달에는 이미 시도했어.'};r.extortedStage=state.stage;const before=[...state.stats];state.money+=300;state.stats=applyStats(state.stats,[0,0,0,-5,-2,2]);return {ok:true,message:Dialogue.say(n,r,'extort'),delta:summaryDelta(before,state.stats),money:300}}
 return {ok:false,message:'알 수 없는 행동이야.'}
}
function npcGreeting(state,id){const n=NPCS.find(a=>a.id===id),r=state.npcs[id];return n&&r?Dialogue.say(n,r,'greeting'):''}
function shopAvailability(state,item){
 if(state.workShift)return '알바를 먼저 마쳐야 해요.';
 if(state.tripPrep?.active)return '추가 영입 시간에는 이용할 수 없어요.';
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
 state.money-=item.price;state.stats[item.stat]+=gain;state.lastPurchaseStage=state.stage;const graceEvent=applyGraceReward(state);
 return {ok:true,item,gain,graceEvent,message:item.name+' 구매 완료! '+STAT_NAMES[item.stat]+' +'+gain};
}
// One execution per in-game month and three per full playthrough, independent of purchases.
function robberyRemaining(state){return Math.max(0,VENDING_ROB_LIMIT-state.robberyCount);}
function robberyAvailability(state){
 if(state.workShift)return '알바를 먼저 마쳐야 해요.';
 if(state.tripPrep?.active)return '추가 영입 시간에는 이용할 수 없어요.';
 if(!state.introComplete||state.ending||state.finished||state.stats[5]>=JAIL_THRESHOLD)return '현재는 이용할 수 없어요.';
 if(robberyRemaining(state)===0)return '이번 플레이의 자판기 털기 기회를 모두 사용했어요.';
 if(state.lastRobberyStage===state.stage)return '이번 달에는 이미 자판기를 털었어요.';
 return '';
}
function robVending(state){
 const reason=robberyAvailability(state);if(reason)return {ok:false,message:reason};
 const crime=1+Math.floor(Math.random()*10),before=[...state.stats];
 state.money+=VENDING_ROB_REWARD;state.stats=applyStats(state.stats,[0,0,0,0,0,crime]);state.lastRobberyStage=state.stage;state.robberyCount++;
 const jail=state.stats[5]>=JAIL_THRESHOLD;
 if(jail)state.jailReason='자판기 털기 결과: 소지금 +'+VENDING_ROB_REWARD.toLocaleString('ko-KR')+'원 · 전과 +'+crime+' (누적 '+state.stats[5]+'). 전과 '+JAIL_THRESHOLD+' 이상으로 학교생활이 종료되었어요.';
 return {ok:true,money:VENDING_ROB_REWARD,crime,robberyCount:state.robberyCount,remaining:robberyRemaining(state),delta:summaryDelta(before,state.stats),jail,message:'삑──!! 비정상 거래가 감지되었습니다! 소지금 +'+VENDING_ROB_REWARD.toLocaleString('ko-KR')+'원 · 전과 +'+crime};
}
function validateState(s){return !!s&&Style.validOutfit(s.outfit)&&typeof s.wardrobeReady==='boolean'&&E.valid(s.midterm)&&(s.ending===null||typeof s.ending==='string')&&Number.isInteger(s.dropoutScene)&&s.dropoutScene>=0&&s.dropoutScene<=2&&typeof s.playerName==='string'&&s.playerName.length<=16&&typeof s.introduction==='string'&&s.introduction.length<=300&&typeof s.introComplete==='boolean'&&(!s.introComplete||(s.playerName.trim().length>0&&s.introduction.trim().length>0))&&Number.isInteger(s.stage)&&s.stage>=1&&s.stage<=MAX_STAGE&&typeof s.finished==='boolean'&&Array.isArray(s.stats)&&s.stats.length===6&&s.stats.every((v,i)=>Number.isInteger(v)&&v>=0&&v<=(i===5?999:100))&&Number.isInteger(s.money)&&s.money>=0&&Number.isInteger(s.lastPurchaseStage)&&s.lastPurchaseStage>=0&&s.lastPurchaseStage<=s.stage&&Number.isInteger(s.lastRobberyStage)&&s.lastRobberyStage>=0&&s.lastRobberyStage<=s.stage&&Number.isInteger(s.robberyCount)&&s.robberyCount>=0&&s.robberyCount<=VENDING_ROB_LIMIT&&typeof s.robberyCountEstimated==='boolean'&&Array.isArray(s.history)&&NPCS.every(n=>s.npcs?.[n.id]&&Number.isInteger(s.npcs[n.id].talks)&&s.npcs[n.id].talks>=0&&s.npcs[n.id].talks<=3&&typeof s.npcs[n.id].ally==='boolean'&&typeof s.npcs[n.id].henchman==='boolean'&&Number.isInteger(s.npcs[n.id].extortedStage))}
// Keep old 3-student saves and create independent records for newly added NPCs.
function upgradeState(saved){
 if(!saved||typeof saved!=='object')return initial();
 const base=initial(),npcs={};
 for(const n of NPCS){const old=saved.npcs?.[n.id];npcs[n.id]=old&&typeof old==='object'?{...freshNpc(),...old,henchman:old.henchman===true}:freshNpc()}
 const next={...base,...saved,npcs};next.outfit=Style.normalizeOutfit(saved.outfit);next.wardrobeReady=typeof saved.wardrobeReady==="boolean"?saved.wardrobeReady:saved.introComplete===true;next.lastPurchaseStage=Number.isInteger(saved.lastPurchaseStage)&&saved.lastPurchaseStage>=0&&saved.lastPurchaseStage<=next.stage?saved.lastPurchaseStage:0;next.lastRobberyStage=Number.isInteger(saved.lastRobberyStage)&&saved.lastRobberyStage>=0&&saved.lastRobberyStage<=next.stage?saved.lastRobberyStage:0;if(next.finished&&next.stage<10)next.finished=false;if(!next.ending&&next.stage>=3&&next.midterm===null)next.midterm=E.create(next);
 // v22 saves after April keep their historical scores; unfinished exams at the April/May boundary can still be taken.
 if(!next.ending&&next.stage===3&&next.midterm?.status==='exam'&&next.history.some(h=>h.stage===2)&&!next.history.some(h=>h.stage>=3)){
  next.stage=2;next.aprilScheduleDone=true;next.lastPurchaseStage=Math.min(2,next.lastPurchaseStage);next.lastRobberyStage=Math.min(2,next.lastRobberyStage);
 }
 // Earlier versions only retained the most recent robbery month, not total count.
 // Migrate conservatively to the maximum number that could have occurred; never grant
 // extra attempts based on incomplete history. Keep the existing money and crime.
 const hasRobberyCount=Number.isInteger(saved.robberyCount)&&saved.robberyCount>=0;
 next.robberyCount=hasRobberyCount?Math.min(VENDING_ROB_LIMIT,Math.max(saved.robberyCount,next.lastRobberyStage>0?1:0)):Math.min(VENDING_ROB_LIMIT,next.lastRobberyStage);
 next.robberyCountEstimated=hasRobberyCount?saved.robberyCountEstimated===true:next.lastRobberyStage>1;
 if(next.stage===2&&next.history.some(h=>h.stage===2))next.aprilScheduleDone=true;
 if(next.stage>2&&!next.finalStarted)E.expire(next.midterm);
 if(next.stage>9||next.finished)E.expire(next.midterm);
 if(next.finalStarted)E.expire(next.firstExam);
 if(next.stage>=7){next.tripPrep={...(next.tripPrep||{}),used:true,active:false};ensureTrip(next);}
 else if(next.tripPrep?.active&&(next.stage!==6||!Number.isFinite(next.tripPrep.deadline)||!Array.isArray(next.tripPrep.plan)||next.tripPrep.plan.length!==4||!next.tripPrep.plan.every(id=>ACTIVITIES.some(a=>a.id===id))))next.tripPrep={used:true,active:false};
 next.graceRewardClaimed=saved.graceRewardClaimed===true;
 next.graceEvent=next.graceRewardClaimed&&saved.graceEvent&&Number.isInteger(saved.graceEvent.removed)&&saved.graceEvent.removed>=0&&saved.graceEvent.removed<=3&&Number.isInteger(saved.graceEvent.month)&&saved.graceEvent.month>=3&&saved.graceEvent.month<=12?{removed:saved.graceEvent.removed,month:saved.graceEvent.month}:null;
 // Preserve already completed exams and in-progress OMR selections; recompute the new lucky achievement from original marks.
 for(const e of [next.firstExam,next.midterm])if(e?.status==='report')e.lucky=E.earnedLucky(e);
 next.workSerial=Number.isSafeInteger(next.workSerial)&&next.workSerial>=0?next.workSerial:0;
 next.workCount=Number.isSafeInteger(next.workCount)&&next.workCount>=0?next.workCount:0;
 // Older saves recorded wallet balance and a shift count, not individual wages/months.
 next.lastWorkStage=Number.isInteger(next.lastWorkStage)&&next.lastWorkStage>=1&&next.lastWorkStage<=next.stage?next.lastWorkStage:0;
 next.workEarned=Number.isSafeInteger(next.workEarned)&&next.workEarned>=0?next.workEarned:0;
 if(next.workShift&&Mala.valid(next.workShift)&&!next.ending&&!workAvailability(next)){Mala.migrateTiming(next.workShift);next.workSerial=Math.max(next.workSerial,next.workShift.id);}
 else next.workShift=null;
 if(!validateState(next))return base;
 if(next.ending&&ENDING_IDS.includes(next.ending))recordEnding(next,next.ending);
 else if(next.ending)next.ending=null;
 if(!next.ending){if(!enforceImmediateEnding(next)){applyGraceReward(next);ensureFinalExam(next);}}
 return next;
}
const api={SOCIAL_TEACHER,applyGraceReward,immediateEnding,enforceImmediateEnding,SCHOOL_EXIT,WORK_COOLDOWN,WORK_KING_TARGET,workKingReady,workCooldownReason,workAvailability,startWork,previewWork,finishWork,recruitFameBonus,ENDING_IDS,TRIP_SCHOOLS,teamCount,ensureTrip,resolveTripSchool,recordEnding,enforceJail,canChallengePresident,presidentEnding,regularEnding,ensureFinalExam,robVending,robberyAvailability,robberyRemaining,VENDING_ROB_REWARD,VENDING_ROB_LIMIT,RICH_TARGET,JAIL_THRESHOLD,setOutfit,VENDING_NPC,SHOP_ITEMS,SHOP_PRICE,MONTHLY_ALLOWANCE,buyItem,shopAvailability,npcGreeting,MATH_TEACHER,GREETINGS,EXTORT_LINES,HENCHMAN_LINE,extortLine,beginDropout,advanceDropout,TEACHER_NAME,HOMEROOM_TEACHER,setIntroduction,roleName,recruitName,counts,upgradeState,STAT_NAMES,STAT_ICONS,NPCS,ACTIVITIES,DEFAULT_PLAN,MAX_STAGE,initial,applyStats,summaryDelta,monthFor,daysInMonth,preview,completeMonth,leaveApril,canStartTripPrep,beginTripPrep,skipTripPrep,finishTripPrep,TRIP_PREP_MS,interact,validateState};
if(typeof module!=='undefined')module.exports=api;else root.SchoolLife=api;
})(typeof window!=='undefined'?window:globalThis);
