(function(root){
'use strict';
const SUBJECTS=[
{id:'kor',name:'국어',questions:[
['다음 중 비유적 표현은?',['오늘은 월요일이다','마음이 바다처럼 넓다','교실에 책상이 있다','물이 끓는다','종이 울린다'],2],
['글의 중심 생각을 무엇이라고 하는가?',['서술어','접속어','주제','음운','문단'],3],
['다음 중 높임 표현은?',['먹었다','달린다','쉬었다','주무신다','웃었다'],4],
['다음 중 반의어 관계는?',['학교–교실','기쁘다–슬프다','나무–숲','책–연필','햇빛–태양'],2],
['주장을 뒷받침하는 이유나 자료는?',['배경','결말','제목','화자','근거'],5]]},
{id:'math',name:'수학',questions:[
['2x + 3 = 11일 때 x의 값은?',['2','3','4','5','6'],3],
['함수 f(x)=x²의 f(3)은?',['3','6','8','9','12'],4],
['1, 4, 7, 10, …의 다음 항은?',['11','12','13','14','15'],3],
['주사위에서 짝수가 나올 확률은?',['1/6','1/3','1/2','2/3','5/6'],3],
['y=x²의 x=2에서 접선의 기울기는?',['1','2','3','4','8'],4]]},
{id:'soc',name:'사회',questions:[
['민주주의에서 국가 권력의 주인은?',['정부','국민','법원','기업','학교'],2],
['수요가 늘고 공급이 일정할 때 일반적인 가격 변화는?',['하락','일정','상승','소멸','판단 불가'],3],
['헌법에 명시된 권리가 아닌 것은?',['평등권','자유권','참정권','독점권','청구권'],4],
['지도를 통해 위치를 표시할 때 필요한 두 좌표는?',['기온과 강수','위도와 경도','면적과 높이','인구와 밀도','시간과 속도'],2],
['서로 다른 문화를 그 문화의 맥락에서 이해하는 태도는?',['자문화 중심주의','문화 사대주의','문화 상대주의','획일주의','절대주의'],3]]},
{id:'sci',name:'과학',questions:[
['지구가 자전하는 데 걸리는 시간은 약?',['1시간','12시간','24시간','30일','365일'],3],
['식물이 광합성에 사용하는 기체는?',['산소','수소','질소','이산화탄소','헬륨'],4],
['힘의 단위는?',['J','N','W','Pa','V'],2],
['물이 얼 때 상태 변화는?',['기화','융해','응고','승화','액화'],3],
['원자핵을 구성하는 입자는?',['전자만','광자와 전자','양성자와 중성자','전자와 중성자','광자만'],3]]},
{id:'eng',name:'영어',questions:[
['She ___ to school every day.',['go','goes','going','gone','went'],2],
['다음 중 happy의 반의어는?',['glad','kind','sad','bright','nice'],3],
['I have lived here ___ 2024.',['for','during','at','since','by'],4],
['“환경”의 영어 단어는?',['education','environment','exercise','example','experience'],2],
['다음 중 올바른 문장은?',['He are here.','They is ready.','I am a student.','She be kind.','We was late.'],3]]}
];
const grade=score=>score>=80?1:score>=60?2:score>=40?3:score>=20?4:5;
function studyInfo(state,target=1){
 const slots=state.history.filter(h=>target===2?(h.stage>=3&&h.stage<=8):(h.stage===1||h.stage===2)).flatMap(h=>Array.isArray(h.plan)?h.plan:[]);
 const studied=slots.filter(x=>x==='study').length,ratio=slots.length?studied/slots.length:0;
 const intel=Math.max(0,Math.min(100,state.stats[0]));
 const auto=intel>=80?5:intel>=70?4:intel>=60?3:intel>=50?2:intel>=40?1:0;
 return {studied,total:slots.length,ratio,intel,auto};
}
function create(state,target=1){
 const answers=SUBJECTS.map(()=>Array.from({length:5},()=>1+Math.floor(Math.random()*5)));
 const info=studyInfo(state,target),locked=SUBJECTS.map((s,i)=>Array.from({length:5},(_,j)=>(j+i)%5<info.auto));
 return {target,answers,lucky:false,status:'exam',index:0,info,locked,marks:SUBJECTS.map((s,i)=>s.questions.map((q,j)=>locked[i][j]?answers[i][j]:null)),scores:SUBJECTS.map(()=>null),rawScores:SUBJECTS.map(()=>null),appeal:'none',battle:null};
}
function valid(e){
 if(e===null)return true;
 return !!e&&['exam','report'].includes(e.status)&&Number.isInteger(e.index)&&e.index>=0&&e.index<=5&&e.info&&Number.isInteger(e.info.auto)&&e.info.auto>=0&&e.info.auto<=5&&Array.isArray(e.locked)&&e.locked.length===5&&Array.isArray(e.marks)&&e.marks.length===5&&e.marks.every((row,i)=>Array.isArray(row)&&row.length===5&&Array.isArray(e.locked[i])&&e.locked[i].length===5&&row.every((v,j)=>(v===null||Number.isInteger(v)&&v>=1&&v<=5)&&(!e.locked[i][j]||v===(e.answers?.[i]?.[j]??SUBJECTS[i].questions[j][2]))))&&Array.isArray(e.scores)&&e.scores.length===5&&e.scores.every(x=>x===null||Number.isInteger(x)&&x>=0&&x<=100)&&Array.isArray(e.rawScores)&&e.rawScores.length===5&&e.rawScores.every(x=>x===null||Number.isInteger(x)&&x>=0&&x<=100)&&['none','requested','won','lost','abandoned','expired'].includes(e.appeal)&&((e.status==='exam'&&e.index<5)||(e.status==='report'&&e.index===5&&e.scores.every(x=>x!==null)))&&(e.appeal==='won'||e.scores[e.target??1]===null||e.scores[e.target??1]<80);
}
function mark(e,q,choice){
 if(!e||e.status!=='exam'||!Number.isInteger(q)||q<0||q>=5||!Number.isInteger(choice)||choice<1||choice>5||e.locked[e.index][q])return false;
 e.marks[e.index][q]=choice;return true;
}
// Only completely guessed exams qualify, based on three actual first-grade subjects
// at submission. The disputed subject is capped at 79 until an appeal, so its
// later corrected grade cannot be mistaken for a lucky guess.
function earnedLucky(e){return e?.info?.auto===0&&Array.isArray(e.rawScores)&&e.rawScores.filter((score,i)=>i!==(e.target??1)&&score>=80).length>=3;}
function submit(e){
 if(!e||e.status!=='exam'||e.marks[e.index].includes(null))return false;
 const i=e.index,raw=e.marks[i].reduce((n,a,j)=>n+(a===(e.answers?.[i]?.[j]??SUBJECTS[i].questions[j][2])?20:0),0);
 e.rawScores[i]=raw;e.scores[i]=i===(e.target??1)?Math.min(raw,79):raw;e.index++;
 if(e.index===5){e.status='report';e.lucky=earnedLucky(e);}return true;
}
function inAppealMonth(state,e=state.midterm){return !!e&&!state.ending&&!state.finished&&state.stage===(e.target===2?9:2);}
function appealAllowed(state,e=state.midterm){return inAppealMonth(state,e)&&e.status==='report'&&!['won','abandoned','expired'].includes(e.appeal);}
function expire(e){if(!e||['won','abandoned','expired'].includes(e.appeal))return false;e.appeal='expired';if(e.battle){e.battle.status='expired';e.battle.message='이의제기 기간 종료 · 성적 확정';}return true;}
const ACTIONS=[{id:'proof',name:'논리 공격',desc:'지능에 비례한 반박'},{id:'paper',name:'시험지 던지기',desc:'근력에 비례한 공격'}];
function startBattle(state){const e=state.midterm;if(!appealAllowed(state,e))return false;if(e.battle?.status==='active'&&e.battle.phase&&(e.target!==2||e.battle.phase===3))return true;const max=65+Math.floor(state.stats[1]*.45);e.appeal='requested';e.battle={status:'active',phase:1,turn:0,hp:max,maxHp:max,resolve:75,maxResolve:75,message:'이재용: 어디 한번 반박해 봐.',gain:0};if(e.target===2){Object.assign(e.battle,{phase:3,resolve:100,maxResolve:100,message:"국기를 보고 국가 이름을 맞혀 봐."});}return true;}
function abandonAppeal(state){const e=state.midterm;if(!appealAllowed(state,e))return false;e.appeal='abandoned';if(e.battle){e.battle.status='abandoned';e.battle.message='이의제기를 포기했습니다.';}return true;}
function finish(state){const e=state.midterm,b=e.battle;if(!appealAllowed(state,e)||b?.status!=='active')return;const before=e.scores[e.target??1];e.scores[e.target??1]=Math.min(100,Math.max(80,e.rawScores[e.target??1],before+20));b.gain=e.scores[e.target??1]-before;e.appeal='won';b.status='won';b.message=e.target===2?'사회 선생님: 인정한다. 점수를 정정해 주마.':'재드래곤: 인정한다… 점수를 정정해 주마!';}
function hurt(state,n){const e=state.midterm,b=e.battle;if(!appealAllowed(state,e)||b?.status!=='active')return;b.hp=Math.max(0,b.hp-n);if(!b.hp){b.status='lost';e.appeal='lost';b.message='이의제기 실패. 다시 도전할 수 있어.';}}
function battleAction(state,id){const b=state.midterm?.battle;if(!appealAllowed(state)||!b||b.status!=='active'||b.phase!==1||!ACTIONS.some(a=>a.id===id))return false;b.turn++;const damage=12+Math.floor(state.stats[id==='proof'?0:2]*.35);b.resolve=Math.max(0,b.resolve-damage);if(!b.resolve){b.phase=2;b.turn=0;b.resolve=b.maxResolve=100;b.hp=Math.min(b.maxHp,b.hp+30);b.mode='dodge';b.message='재드래곤 등장! 수학 기호를 피해라!';}else{hurt(state,8+b.turn%3*2);if(b.status==='active')b.message='공격 -'+damage+' · 반격을 받았다!';}return true;}
function dodgeDone(state){const b=state.midterm?.battle;if(!appealAllowed(state)||b?.status!=='active'||b.mode!=='dodge')return;b.mode='attack';b.message='공격 타이밍! 중앙에서 멈춰라.';}
function timedAttack(state,accuracy){const b=state.midterm?.battle;if(!appealAllowed(state)||b?.status!=='active'||b.mode!=='attack')return;const damage=Math.round(8+Math.max(0,Math.min(1,accuracy))*32);b.resolve=Math.max(0,b.resolve-damage);if(!b.resolve){finish(state);return;}b.turn++;b.mode='dodge';b.message='공격 -'+damage+' · 다음 탄막을 피해라!';}
function flagAnswer(state,correct){const b=state.midterm?.battle;if(!appealAllowed(state)||state.midterm?.target!==2||b?.status!=="active")return; b.turn++;if(correct)b.resolve=Math.max(0,b.resolve-25);else hurt(state,Math.ceil(b.maxHp/4));if(!b.resolve)finish(state);else if(b.turn>=4&&b.status==="active"){b.status="lost";state.midterm.appeal="lost";b.message="다시 도전해 봐.";}}
const api={earnedLucky,inAppealMonth,appealAllowed,expire,abandonAppeal,flagAnswer,SUBJECTS,grade,studyInfo,create,valid,mark,submit,ACTIONS,startBattle,battleAction,hurt,dodgeDone,timedAttack};
if(typeof module!=='undefined')module.exports=api;else root.Midterm=api;
})(typeof window!=='undefined'?window:globalThis);
