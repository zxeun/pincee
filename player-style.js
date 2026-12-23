// Shared original pixel sprite for the map and wardrobe preview.
(function(root){
'use strict';
const TOPS=[{id:'uniform',name:'정석 교복'},{id:'hoodie',name:'후드티'},{id:'gym',name:'체육복 세트'}];
const BOTTOMS=[{id:'skirt',name:'교복 치마'},{id:'skirt-training',name:'치마 + 회색 트레이닝팬츠'},{id:'training',name:'회색 트레이닝팬츠'},{id:'uniform-pants',name:'남색 교복 바지'}];
const DEFAULT_OUTFIT=Object.freeze({top:'uniform',bottom:'skirt'});
function normalizeOutfit(o){
 const top=TOPS.some(t=>t.id===o?.top)?o.top:DEFAULT_OUTFIT.top;
 return {top,bottom:top==='gym'?'gym':BOTTOMS.some(b=>b.id===o?.bottom)?o.bottom:DEFAULT_OUTFIT.bottom};
}
function validOutfit(o){if(!o||typeof o!=='object')return false;const n=normalizeOutfit(o);return n.top===o.top&&n.bottom===o.bottom}
function label(o){o=normalizeOutfit(o);return o.top==='gym'?'남색 체육복 세트':TOPS.find(t=>t.id===o.top).name+' · '+BOTTOMS.find(b=>b.id===o.bottom).name}
// Three-pixel representation of the reference embroidered crest, adapted to
// the low-resolution map sprite: brown ground, silver crown/laurel, green center.
function drawSchoolCrest(ctx,x,y,scale=1){
 const palette={b:'#493b43',s:'#e3e0dc',g:'#47aa68',r:'#ac5263'};
 const pattern=['bsb','srs','sgs','bsb'];
 for(let row=0;row<pattern.length;row++)for(let col=0;col<pattern[row].length;col++){
  ctx.fillStyle=palette[pattern[row][col]];ctx.fillRect(x+col*scale,y+row*scale,scale,scale);
 }
}
// Original compact RPG-style sprite. The head is just over one third of the
// visible height; shoulders, waist, arms and legs are distinct silhouette shapes.
function draw(ctx,x,y,outfit,face='down',step=0,scale=1){
 const o=normalizeOutfit(outfit),back=face==='up',side=face==='left'||face==='right',left=face==='left';
 const r=(a,b,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x+(left?32-a-w:a)*scale,y+b*scale,w*scale,h*scale)};
 const pix=(a,b,c)=>r(a,b,1,1,c);
 const hairOutline='#36262b',hairShadow='#4d3335',hair='#67423e',hairMid='#8d5e50',hairLight='#b68166',hairGlint='#d6a287';
 const skinDark='#b77e72',skinShadow='#dfa28b',skin='#f6cbb0',skinLight='#ffdfc7';
 const ink='#34303a',shoe='#332b31',sole='#201f29';
 const uniform=o.top==='uniform',hoodie=o.top==='hoodie',gym=o.top==='gym';
 const skirt=o.bottom==='skirt'||o.bottom==='skirt-training',gray=o.bottom==='training'||o.bottom==='skirt-training';
 const pants=gym?'#465c80':gray?'#898a94':'#242c40';
 const pDark=gym?'#304364':gray?'#686975':'#182133';
 const pLight=gym?'#6e85a5':gray?'#a9a9b1':'#414e68';
 const cuff=gym?'#aabed0':gray?'#595b69':'#172030';
 // Hair behind the body: narrow, long S-curves rather than a wide halo.
 if(side){
  r(8,8,10,6,hairOutline);r(7,13,6,8,hairOutline);r(6,20,7,6,hairOutline);
  r(7,25,5,3,hairOutline);r(8,11,5,9,hair);r(7,20,5,5,hairShadow);r(8,25,3,2,hair);
  r(9,13,2,6,hairMid);r(8,19,2,3,hairMid);pix(10,15,hairLight);pix(9,23,hairLight);
 }else{
  r(8,7,16,7,hairOutline);r(7,12,7,9,hairOutline);r(18,12,7,9,hairOutline);
  r(6,20,6,5,hairOutline);r(20,20,6,5,hairOutline);r(7,24,4,4,hairOutline);r(21,24,4,4,hairOutline);
  r(8,13,4,8,hair);r(20,13,4,8,hairShadow);r(7,20,4,4,hair);r(21,20,4,4,hair);
  r(8,24,3,3,hairShadow);r(21,24,3,3,hairShadow);
  r(9,14,1,5,hairMid);r(8,19,1,4,hairMid);r(22,14,1,5,hairMid);r(23,20,1,3,hairMid);
  pix(9,18,hairLight);pix(22,22,hairLight);
 }
 // Two legs are joined only at the hips. Small displacement suggests a step.
 const f1=step===1?38:39,f2=step===2?38:39;
 const lx=side?12:11,rx=side?17:17;
 if(o.bottom==='skirt'){
  r(lx,30,5,f1-30,skinDark);r(rx,30,5,f2-30,skinDark);
  r(lx+1,31,3,Math.max(1,f1-34),skin);r(rx+1,31,3,Math.max(1,f2-34),skin);
  r(lx+1,32,1,2,skinLight);r(rx+1,32,1,2,skinLight);
  r(lx,f1-4,5,4,'#bdb8c0');r(rx,f2-4,5,4,'#bdb8c0');
  r(lx+1,f1-4,3,3,'#f6eeea');r(rx+1,f2-4,3,3,'#f6eeea');
 }else{
  const hx=side?11:10,hw=side?11:12;
  r(hx,24,hw,8,pDark);r(hx+1,25,hw-2,6,pants);
  r(lx-1,29,6,f1-29,pDark);r(rx,29,6,f2-29,pDark);
  r(lx,30,4,f1-30,pants);r(rx+1,30,4,f2-30,pants);
  r(lx,31,1,f1-32,pLight);r(rx+4,31,1,f2-32,pLight);
  if(gym){r(lx,30,1,f1-30,cuff);r(rx+4,30,1,f2-30,cuff)}
  if(gray){r(lx-1,f1-2,6,2,cuff);r(rx,f2-2,6,2,cuff)}
 }
 // Shoes follow the orientation; the toes project slightly in profile.
 if(side){r(lx-1,f1,7,2,shoe);r(rx-1,f2,8,2,shoe);r(lx-1,f1+1,7,1,sole);r(rx-1,f2+1,8,1,sole);pix(rx+4,f2,'#987476')}
 else{r(lx-1,f1,6,2,shoe);r(rx,f2,6,2,shoe);r(lx-1,f1+1,6,1,sole);r(rx,f2+1,6,1,sole);r(lx,f1,3,1,'#87666d');r(rx+2,f2,3,1,'#87666d')}
 // Pleated skirt is short enough for the longer legs to remain visible.
 if(skirt){
  const sx=side?10:9,sw=side?13:14;
  r(sx+1,25,sw-2,2,'#48424e');r(sx,27,sw,3,'#595463');r(sx-1,30,sw+2,3,'#42404e');
  r(sx+1,27,3,5,'#817b87');r(sx+5,27,2,5,'#77717d');r(sx+9,27,2,5,'#817b87');
  if(!side)r(sx+12,29,1,3,'#66626f');
  r(sx-1,32,sw+2,1,'#35333f');
 }
 // Shoulders, shaped waist, separate sleeves and hands.
 const edge=uniform?'#a89aa0':hoodie?'#1d2945':'#2d4160';
 const sleeve=uniform?'#ebe0dc':hoodie?'#374768':'#597396';
 const fold=uniform?'#f9efea':hoodie?'#506282':'#8198b1';
 if(side){
  r(11,14,10,2,edge);r(10,16,12,8,edge);r(11,24,10,3,edge);
 }else{
  r(10,14,12,2,edge);r(8,16,16,3,edge);r(10,19,12,7,edge);
 }
 if(uniform){
  // White blouse below a fitted gray vest and wine-colored sailor collar.
  r(10,15,12,4,'#f2e9e4');r(10,18,12,7,'#696371');r(11,19,10,5,'#938c96');
  r(11,23,10,1,'#817a88');r(10,24,12,2,'#544e5b');
  if(side){
   r(15,14,6,3,'#733746');r(17,15,4,1,'#eccdca');r(18,17,3,2,'#984c58');
  }else{
   r(10,14,12,2,'#763444');r(10,16,4,2,'#763444');r(18,16,4,2,'#763444');
   r(11,15,10,1,'#eedad6');
   if(back){r(11,17,10,2,'#763444');r(12,18,8,1,'#eedad6')}
   else{r(13,17,6,2,'#763444');r(14,17,4,1,'#eecfcf');r(15,19,2,3,'#a95563');r(14,19,4,1,'#a95563')}
  }
 }else if(hoodie){
  r(10,15,12,12,'#344365');r(10,18,2,7,'#253451');r(20,18,2,7,'#253451');
  r(12,18,8,5,'#435576');r(10,25,12,2,'#202e4a');
  r(11,14,10,3,'#23314e');r(12,15,8,1,'#66799a');
  if(!back){r(13,17,1,4,'#d8dce4');r(18,17,1,4,'#d8dce4');r(13,23,6,2,'#283754');r(14,23,4,1,'#65799b')}
  else{r(12,16,8,4,'#283650');r(13,19,6,1,'#687a9a')}
 }else{
  r(10,15,12,12,'#465c80');r(10,18,2,8,'#344866');r(20,18,2,8,'#344866');r(10,25,12,2,'#2d3e60');
  r(10,16,12,1,'#9bb3ce');
  if(!back){r(15,17,1,9,'#c0cede');r(17,19,3,1,'#d2ddea')}
 }
 if(side){
  // One nearer arm; its elbow is separated from the silhouette.
  r(12,16,5,8,edge);r(13,17,3,7,sleeve);r(13,17,1,4,fold);
  r(13,24,3,3,skinDark);r(13,24,2,2,skin);pix(13,24,skinLight);
  if(gym)r(13,18,1,5,'#b6c7db');
 }else{
  r(7,17,4,8,edge);r(21,17,4,8,edge);r(8,18,3,6,sleeve);r(21,18,3,6,sleeve);
  r(8,18,1,4,fold);r(23,18,1,4,fold);
  r(8,24,2,3,skinDark);r(22,24,2,3,skinDark);r(8,24,2,2,skin);r(22,24,2,2,skin);
  if(gym){r(8,19,1,4,'#b6c7db');r(23,19,1,4,'#b6c7db')}
 }
 // Neck, with a shadow where the chin meets the collar.
 if(!back){r(14,12,4,4,skinDark);r(14,13,3,2,skinShadow);r(14,13,2,1,skin)}
 // Small, elongated head; no oversized white eye blocks.
 if(side){
  r(12,1,8,1,hairOutline);r(10,2,12,2,hairOutline);r(9,4,14,5,hairOutline);
  r(10,9,14,3,hairOutline);r(12,12,10,2,hairOutline);
  r(12,2,8,2,hair);r(10,4,11,3,hair);r(11,7,6,5,hairShadow);
  r(13,3,6,1,hairMid);r(10,5,3,2,hairMid);
  r(16,6,6,5,skinShadow);r(16,6,6,4,skin);r(18,10,5,2,skin);r(19,12,3,1,skinShadow);
  pix(22,8,skinLight);pix(22,9,skin);r(20,7,1,2,'#4b3035');pix(20,7,'#73534a');
  pix(22,11,'#c77878');pix(19,10,'#e4a18d');r(16,8,1,2,hairMid);
  r(14,4,7,3,hair);r(17,6,2,2,hair);pix(18,4,hairMid);pix(12,3,hairLight);
  r(10,8,4,5,hair);r(9,12,3,8,hairShadow);r(10,13,1,4,hairMid);pix(10,15,hairLight);
 }else{
  // Rounded top-down silhouette: 15 by 13 px, ~1/3 of the sprite height.
  r(12,1,8,1,hairOutline);r(10,2,12,2,hairOutline);r(9,4,14,7,hairOutline);r(10,11,12,2,hairOutline);r(12,13,8,1,hairOutline);
  r(12,2,8,2,hairMid);r(10,4,12,5,hair);r(10,9,12,3,hairShadow);
  r(12,3,7,1,hairLight);pix(11,4,hairLight);pix(19,3,hairGlint);pix(21,5,hairMid);
  if(back){
   r(10,5,12,7,hair);r(11,10,10,5,hairShadow);r(11,14,10,7,hair);
   r(12,20,8,4,hairShadow);r(11,22,5,4,hair);r(17,23,5,3,hair);
   r(11,6,2,6,hairMid);r(15,5,2,8,hairMid);r(19,6,2,5,hairMid);
   r(13,13,1,6,hairMid);r(17,12,1,7,hairMid);r(19,18,1,5,hairMid);
   r(12,9,1,2,hairLight);r(16,7,1,2,hairLight);r(20,8,1,2,hairLight);
   pix(13,16,hairLight);pix(17,15,hairLight);pix(19,21,hairLight);
  }else{
   r(11,6,10,5,skinShadow);r(11,6,10,4,skin);r(12,10,8,2,skin);r(13,12,6,1,skinShadow);
   r(12,7,8,2,skinLight);pix(13,8,'#54383a');pix(18,8,'#54383a');
   r(13,8,1,2,'#533638');r(18,8,1,2,'#533638');
   pix(13,8,'#88634f');pix(18,8,'#88634f');pix(12,10,'#e99b91');pix(19,10,'#e99b91');
   pix(16,10,skinShadow);r(15,11,2,1,'#c07d7a');
   // Layered, side-swept chestnut fringe.
   r(10,4,12,2,hair);r(10,6,4,2,hair);r(13,5,3,2,hair);r(15,6,2,1,hair);
   r(18,5,4,2,hair);r(20,7,2,2,hair);r(11,4,5,1,hairMid);r(17,4,3,1,hairMid);
   pix(13,4,hairLight);pix(19,4,hairLight);pix(11,6,hairMid);
  }
  // Wavy face-framing strands. Neck and shoulders remain visible.
  r(9,8,2,7,hairShadow);r(21,8,2,7,hairShadow);
  r(10,10,1,4,hairMid);r(21,10,1,4,hairMid);
  r(8,14,2,6,hair);r(22,14,2,6,hair);pix(9,15,hairLight);pix(22,16,hairMid);
 }
 // The crest belongs on the left chest; never draw it on a back view or non-uniform outfit.
 if(uniform&&(face==='down'||face==='left'))drawSchoolCrest(ctx,x+(face==='left'?11:18)*scale,y+20*scale,scale);
}
const api={TOPS,BOTTOMS,DEFAULT_OUTFIT,normalizeOutfit,validOutfit,label,draw,drawSchoolCrest};
if(typeof module!=='undefined')module.exports=api;else root.PlayerStyle=api;
})(typeof globalThis!=='undefined'?globalThis:this);
