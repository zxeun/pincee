(function(root){
'use strict';
const W=63,H=66,T=32;
const grid=Array.from({length:H},()=>Array(W).fill('grass'));
const solid=new Set(['wall','desk','board','shelf','counter','tree','bench','stage','fence','machine','net','windowwall','dining','serving','hoop','ballrack','mat','goal']);
const rooms=[],zones=[];
const set=(x,y,t)=>{if(x>=0&&y>=0&&x<W&&y<H)grid[y][x]=t};
const fill=(x,y,w,h,t)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)set(i,j,t)};
const box=(x,y,w,h,floor='floor')=>{fill(x,y,w,h,'wall');fill(x+1,y+1,w-2,h-2,floor)};
const paths=[
[0,15,63,9],[0,37,63,2],[0,0,3,H],[60,0,3,H],[29,37,9,29],[0,45,63,2],[27,46,3,20]
];paths.forEach(p=>fill(...p,'path'));
zones.push({name:'학교 정문',x:29,y:62,w:9,h:4},{name:'후동 복도',x:4,y:12,w:55,h:3},{name:'본동 복도',x:4,y:24,w:55,h:3},{name:'연결 통로',x:28,y:15,w:8,h:9});
function register(name,x,y,w,h,kind,door,target){const r={id:kind==='class'?'class-'+name.replace('반',''):kind,name,x,y,w,h,kind,door,target};rooms.push(r);return r}
function classroom(n,x,y,dir){
 box(x,y,9,10);
 const d={x:x+4,y:dir==='south'?y+9:y};set(d.x,d.y,'door');
 const top=dir==='south'?y+1:y+8;
 for(let a=x+2;a<x+7;a++)set(a,top,'board');
 for(let b=2;b<=6;b+=2)for(const a of [2,6])set(x+a,y+(dir==='south'?b:b+1),'desk');
 set(x+1,y+(dir==='south'?7:2),'shelf');
 const target={x:d.x,y:d.y+(dir==='south'?-1:1)};
 register(n+'반',x,y,9,10,'class',d,target);
}
for(let i=0;i<6;i++)classroom(8+i,3+i*8,2,'south');
box(51,2,9,10,'office');set(55,11,'door');fill(53,4,4,1,'counter');set(53,7,'desk');set(57,7,'desk');set(52,3,'shelf');set(58,3,'shelf');
register('교무실',51,2,9,10,'office',{x:55,y:11},{x:55,y:10});
fill(3,12,57,4,'wall');fill(4,12,55,3,'hall');set(3,13,'door');set(59,13,'door');set(31,15,'door');set(32,15,'door');
// Covered, enclosed connector joins the two school buildings.
fill(28,16,8,7,'connector');fill(28,16,1,7,'windowwall');fill(35,16,1,7,'windowwall');
fill(3,23,57,4,'wall');fill(4,24,55,3,'hall');set(3,25,'door');set(59,25,'door');set(31,23,'door');set(32,23,'door');
for(let i=0;i<7;i++)classroom(1+i,3+i*8,27,'north');
// Keep school-side outdoor routes connected to the inner corridors.
fill(1,12,2,15,'path');fill(60,12,2,15,'path');fill(0,37,63,2,'path');
function facility(name,kind,x,y,w,h,doorX,side='north',floor='floor'){
 box(x,y,w,h,floor);const d={x:doorX,y:side==='north'?y:y+h-1};set(d.x,d.y,'door');
 const target={x:d.x,y:d.y+(side==='north'?1:-1)};register(name,x,y,w,h,kind,d,target);return d
}
facility('도서관','library',3,39,12,7,8,'north','library');for(let y=41;y<=43;y+=2){fill(5,y,2,1,'shelf');fill(11,y,2,1,'shelf')}set(8,43,'desk');
facility('과학실','lab',16,39,12,7,21,'north','lab');for(let y=41;y<=43;y+=2){fill(18,y,2,1,'counter');fill(24,y,2,1,'counter')}set(26,40,'shelf');
// The central entrance was removed; its former footprint is now an open walkway.
facility('급식실','cafeteria',39,39,12,7,44,'north','cafeteria');
fill(46,41,4,1,'serving');fill(41,41,2,1,'dining');fill(41,43,2,1,'dining');fill(46,43,3,1,'dining');
facility('강당','auditorium',52,39,10,12,56,'north','gym');
set(57,40,'hoop');set(57,49,'hoop');set(53,42,'ballrack');set(60,47,'mat');set(60,48,'mat');
// A regulation-like school yard with 18 tile rows, including both fence boundaries.
fill(1,47,26,18,'field');fill(1,47,26,1,'fence');fill(1,64,26,1,'fence');fill(1,48,1,16,'fence');fill(26,48,1,16,'fence');
set(26,54,'door');set(26,55,'door');set(13,49,'goal');set(13,62,'goal');register('운동장',1,47,26,18,'field',{x:26,y:54},{x:22,y:55});
fill(27,54,3,2,'path');
// Benches and trees are decorative collision tiles, away from doors and walkways.
for(const [x,y] of [[1,2],[1,6],[1,9],[61,3],[61,8],[1,29],[1,33],[61,30],[61,34],[1,40],[1,43],[28,63],[39,49],[48,50],[49,58],[35,54],[41,59],[51,61],[60,56]])set(x,y,'tree');
for(const [x,y] of [[12,38],[19,38],[46,38],[38,47],[41,47]])set(x,y,'bench');
const walk=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<W&&y<H&&!solid.has(grid[y][x]);
const spawn={x:39,y:10};
function roomAt(x,y){return rooms.find(r=>x>r.x&&x<r.x+r.w-1&&y>r.y&&y<r.y+r.h-1)||rooms.find(r=>r.door.x===x&&r.door.y===y)}
function locationAt(x,y){const r=roomAt(x,y);if(r)return r.name;const z=zones.find(r=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h);return z?z.name:'학교 야외'}
const directions=[[0,-1],[-1,0],[0,1],[1,0]];
function pathfind(start,end,blocked=()=>false){const allowed=(x,y)=>walk(x,y)&&!blocked(x,y);if(!allowed(end.x,end.y)||!allowed(start.x,start.y))return null;const k=(x,y)=>y*W+x;const prev=new Int32Array(W*H);prev.fill(-2);const s=k(start.x,start.y),e=k(end.x,end.y);prev[s]=-1;let q=[s];for(let i=0;i<q.length;i++){const p=q[i];if(p===e)break;for(const[dX,dY]of directions){const x=p%W+dX,y=Math.floor(p/W)+dY,n=k(x,y);if(allowed(x,y)&&prev[n]===-2){prev[n]=p;q.push(n)}}}if(prev[e]===-2)return null;const path=[];for(let n=e;n!==s;n=prev[n])path.push({x:n%W,y:Math.floor(n/W)});return path.reverse()}
function legalStep(a,b){return Math.abs(a.x-b.x)+Math.abs(a.y-b.y)===1&&walk(a.x,a.y)&&walk(b.x,b.y)}
// The mini-map exit marker and its touch target use unscaled canvas coordinates.
function miniExitMarker(exit){
 return {gateX:(exit.x+.5)*4,gateY:(exit.y+.5)*4,x:W*4-108,y:H*4-29,w:103,h:25};
}
function miniExitHit(x,y,exit){
 const m=miniExitMarker(exit);
 return (x>=m.x-5&&x<=m.x+m.w+5&&y>=m.y-5&&y<=m.y+m.h+5)||Math.abs(x-m.gateX)<=12&&Math.abs(y-m.gateY)<=12;
}
const api={miniExitMarker,miniExitHit,W,H,T,grid,rooms,solid,walk,spawn,roomAt,locationAt,pathfind,legalStep,directions};
if(typeof module!=='undefined')module.exports=api;else root.Campus=api;
})(typeof window!=='undefined'?window:globalThis);
