const $=x=>document.getElementById(x), cv=$('cv'),ctx=cv.getContext('2d');let L,E,s,idx=0,history=[],future=[],turns=[],fwd=[],locked=true,zoom=1,previewD=null,animation=null,view={a:[1,0],b:[0,0]},drag=null,display=[],W=0,H=0,R=0,scale=1;let C=G.cells;let visualFacing=1;let torchSites=[];let wallSites=new Map();let renderIds=[],rafPending=false,lastPlayerScreen=null,playbackMode="normal",lastTrace=null,displayTheme=0,previewCache=null;const dirs=['↑','→','↓','←'];const enemyNames={11:'普通怪物（互伤）',12:'红怪（双倍反伤）',13:'绿怪（回血）',14:'黄怪（双倍回血）',16:'主题魔像',17:'僵尸',18:'僵尸',21:'蓝魔像',22:'红魔像',23:'绿魔像',24:'黄魔像',25:'紫魔像',26:'魔像'};
function add(a,b){return [a[0]+b[0],a[1]+b[1]]}function neg(a){return [-a[0],-a[1]]}function sub(a,b){return add(a,neg(b))}function cj(a){return [a[0],-a[1]]}function mul(a,b){return [a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]]}function div(a,b){let n=b[0]**2+b[1]**2;return mul(a,cj(b)).map(x=>x/n)}function abs(a){return Math.hypot(...a)}function normalize(v){let n=Math.sqrt(Math.max(1e-12,abs(v.a)**2-abs(v.b)**2));return {a:v.a.map(x=>x/n),b:v.b.map(x=>x/n)}}function compose(v,w){return normalize({a:add(mul(v.a,w.a),mul(v.b,cj(w.b))),b:add(mul(v.a,w.b),mul(v.b,cj(w.a)))})}function translate(z){let n=abs(z);if(n>.97)z=z.map(x=>x*.97/n);return normalize({a:[1,0],b:neg(z)})}function rotate(a){return {a:[Math.cos(a/2),Math.sin(a/2)],b:[0,0]}}function apply(z,camera){return div(add(mul(camera.a,z),camera.b),add(mul(cj(camera.b),z),cj(camera.a)))}function disk(v){return [v[1]/(v[0]+1),v[2]/(v[0]+1)]}function point(v){let k=1/(v[0]+1),x=v[1]*k,y=v[2]*k,ar=view.a[0],ai=view.a[1],br=view.b[0],bi=view.b[1],nr=ar*x-ai*y+br,ni=ar*y+ai*x+bi,dr=br*x+bi*y+ar,di=br*y-bi*x-ai,den=dr*dr+di*di,S=R*zoom/den;return [W/2+(nr*dr+ni*di)*S,H/2+(ni*dr-nr*di)*S]}function ldot(a,b){return -a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}function lp(a,b,f){let w=a.map((x,i)=>x*(1-f)+b[i]*f),n=Math.sqrt(Math.max(1e-12,-ldot(w,w)));return w.map(x=>x/n)}
let renderAnchor=0;
const renderCells=new Map();
function setRenderAnchor(i){
 if(renderAnchor===i)return;
 renderAnchor=i;
 renderCells.clear();
}
function renderCell(i){
 if(renderAnchor===0)return C[i];
 if(!renderCells.has(i))renderCells.set(i,G.relativeCell(i,renderAnchor));
 return renderCells.get(i);
}
function tangent(cell,d){
 const axis=renderCell(cell).axes[d%2===0?1:0],sign=d===0||d===3?-1:1;
 return axis.map(x=>x*sign);
}
function boost(x,p,d,f){
 const P=renderCell(p).c,V=tangent(p,d),u=-ldot(x,P),v=ldot(x,V);
 const c=2*Math.sinh(G.t*f/2)**2,h=Math.sinh(G.t*f);
 return x.map((z,i)=>z+P[i]*(u*c+v*h)+V[i]*(v*c+u*h));
}
function viewForPose(p,n){
 const a=Math.sqrt((p[0]+1)/2);
 const centered={a:[a,0],b:[-p[1]/(2*a),-p[2]/(2*a)]};
 const q=p.map((v,i)=>v*Math.cosh(.2)+n[i]*Math.sinh(.2)),z=apply(disk(q),centered);
 return compose(rotate(-Math.PI/2-Math.atan2(z[1],z[0])),centered);
}
function centerCell(i,h,m=null,f=1){
 if(renderCell(i).c[0]>8)setRenderAnchor(i);
 const pose=m?motionPose(m,f):{p:renderCell(i).c,v:tangent(i,h)};
 view=viewForPose(pose.p,pose.v);
 return pose;
}
// Rebase a dragged camera around nearby terrain before its translation gets large.
function rebaseDraggedView(){
 if(abs(view.b)<2)return;
 let nearest=renderAnchor,best=3;
 for(const i of renderIds){
  const distance=cameraVector(renderCell(i).c,view)[0];
  if(distance>=1-1e-7&&distance<best){best=distance;nearest=i;}
 }
 if(nearest===renderAnchor)return;
 const toCell=viewForPose(renderCell(nearest).c,tangent(nearest,0));
 const fromCell={a:cj(toCell.a),b:neg(toCell.b)};
 view=compose(view,fromCell);
 setRenderAnchor(nearest);
}
function setPlayerView(){
 const board=currentBoard(),h=board.status===2?corpseOrientation(board,animation):board.o[board.p];
 centerCell(board.p,h);
}
function path(poly){ctx.beginPath();poly.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath()}function tilePoints(c){if(!c.edgeSamples){c.edgeSamples=[];for(let i=0;i<4;i++){let a=c.v[i],b=c.v[(i+1)%4];for(let j=0;j<7;j++)c.edgeSamples.push(lp(a,b,j/7));}}return c.edgeSamples.map(point)}function inside(poly,x,y){let b=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){let a=poly[i],c=poly[j];if((a[1]>y)!==(c[1]>y)&&x<(c[0]-a[0])*(y-a[1])/(c[1]-a[1])+a[0])b=!b;}return b}function txt(t,x,y,size,color='#e7eded'){ctx.font=`600 ${size}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(t,x,y)}function line(a,b,col,width=1){ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke()}function circle(x,y,r,col,stroke){ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=col;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.stroke()}}
function arrowAt(cell,h,center,r,color,pose){let frame=localFrame(pose?.p||renderCell(cell).c,pose?.v||tangent(cell,h));let vertices=[[.47,.15],[.53,.15],[.53,.088],[.58,.088],[.5,.018],[.42,.088],[.47,.088]].map(([u,v])=>framePoint(frame,u,v));path(vertices);ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#19201eaa';ctx.lineWidth=Math.max(.5,Math.min(1.2,r*.025));ctx.stroke();}
// Original 16x16 sprite pixels, embedded in the HTML; no network dependency.

const FLOOR_PALETTES={0:['#616768','#4d5354'],1:['#48797c','#346572'],2:['#835d56','#65494c'],3:['#536e56','#3a5552'],4:['#6f6e53','#5b5049'],6:['#785d7c','#5a4968']};
const FLOOR_PIXELS='AAAAAAAAAAAAAABAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAABAAAAAAAAAAAAAAABAAAAAAAAAAAAAAABAAAAAAAAAAAAAAABAAAAAAAAAAAAAAABAAAAAAAAAAAAAAABAAAAAAAAAAAAAAABAAAAAAAAAAAAAAABAAAAAAAAAAAAAAABAAAAAAAAAAAAAAABAAAAAAAAAAAAAAABAAAAAAAAAAAAAAABAAAAAAAAAAABBAABABABBBBBBBBBBBBB';
/*WALLS*/
/*MAPPING*/
/*GPU*/
let floorRotations=new Map();
function paintTerrain(i,wall,theme){
 const mask=wall?wallSites.get(i):null,rot=wall?0:floorRotations.get(i);
 const trigger=wall?null:L.floor?.[i]??null;
 rasterTerrain(terrainTexture(theme,mask,rot,trigger),tileFrame(renderCell(i)));
}
function chooseTorches(board){
 const candidates=renderIds.filter(i=>(board.b[i]??-1)<0)
  .map(i=>({i,dirs:C[i].n.flatMap((q,d)=>(board.b[q]??-1)>=0?[d]:[])}))
  .filter(wall=>wall.dirs.length===1);
 const closest=(from,min=0)=>{
  let best=null,distance=Infinity;
  for(const candidate of candidates){
   const p=G.renderDistance(candidate.i,from);
   if(p>min&&(p<distance||p===distance&&candidate.i<best?.i)){best=candidate;distance=p;}
  }
  return best;
 };
 const first=closest(board.p);
 return first?[first,closest(first.i,3.5)].filter(Boolean).map(site=>({i:site.i,d:site.dirs[0]})):[];
}
const lightCanvas=document.createElement('canvas'),lightCtx=lightCanvas.getContext('2d');
function pixelStamp(key,x,y,r,angle=0,alpha=1){let im=spriteCanvases.get(key);if(!im)return;ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.rotate(angle);ctx.imageSmoothingEnabled=false;ctx.drawImage(im,-r,-r,r*2,r*2);ctx.restore();}
function renderLighting(board,motions,f){if(!$('dungeonLight').checked)return;let theme=FLOOR_PALETTES[board.theme]?board.theme:0;let lights=[];let player=display.find(t=>t.i===board.p);if(player){let m=motions.get(board.p),c=m?.id===1?point(motionPose(m,f).p):player.center;lights.push({c,r:Math.max(85,player.rr*5),a:.8});}let time=$('spriteMotion').checked?session.clock()/1000:0;
 for(let [j,t] of torchSites.entries()){let tile=display.find(q=>q.i===t.i);if(!tile||tile.rr<3)continue;let c=tile.center,r=tile.rr*.64;lights.push({c,r:Math.max(20,tile.rr*5.3),a:.7+Math.sin(time*3+j)*.04});}
 // Ambient darkening, then subtract the light holes on a separate canvas. Only terrain is shaded.
 if(lightCanvas.width!==cv.width||lightCanvas.height!==cv.height){lightCanvas.width=cv.width;lightCanvas.height=cv.height;}lightCtx.setTransform(scale,0,0,scale,0,0);lightCtx.clearRect(0,0,W,H);lightCtx.globalCompositeOperation='source-over';lightCtx.fillStyle='rgba(0,0,0,.25)';lightCtx.fillRect(0,0,W,H);lightCtx.globalCompositeOperation='destination-out';for(let {c,r,a} of lights){let g=lightCtx.createRadialGradient(...c,0,...c,r);g.addColorStop(0,`rgba(0,0,0,${a})`);g.addColorStop(.55,`rgba(0,0,0,${a*.48})`);g.addColorStop(1,'rgba(0,0,0,0)');lightCtx.fillStyle=g;lightCtx.fillRect(c[0]-r,c[1]-r,2*r,2*r);}lightCtx.globalCompositeOperation='source-over';ctx.drawImage(lightCanvas,0,0,W,H);
 for(let [j,t] of torchSites.entries()){let tile=display.find(q=>q.i===t.i);if(!tile||tile.rr<3)continue;let c=tile.center,r=tile.rr*.64;let g=ctx.createRadialGradient(...c,0,...c,r*2.2);g.addColorStop(0,'#f4bf5b24');g.addColorStop(1,'#f4bf5b00');ctx.fillStyle=g;ctx.fillRect(c[0]-r*2.2,c[1]-r*2.2,r*4.4,r*4.4);let phase=$('spriteMotion').checked?Math.round(Math.sin(time*5+j)):0;mapTexture(torchTexture(theme,phase),localFrame(renderCell(t.i).c,tangent(t.i,(t.d+2)%4)),TILE_HALF*.86,1,'torch:'+t.i+':'+theme+':'+phase);}
}
/*COMBAT_VISUAL*/
// A dead Shirley remains visible after the turn, even after skipping or redoing animation.
function corpseOrientation(board,a){let e=a?.trace.dead.find(v=>v[1]===1);if(e)return e[2];let old=history.at(-1);if(!old||old.b[old.p]!==1)return board.o[board.p]||0;if(old.p===board.p)return old.o[old.p];let port=C[old.p].n.indexOf(board.p);return port<0?old.o[old.p]:(old.o[old.p]+C[old.p].o[port]+4)%4;}
function drawFlatSprite(im,x,y,radius,angle){
 ctx.save();
 ctx.translate(x,y);
 ctx.rotate(angle);
 ctx.imageSmoothingEnabled=false;
 ctx.drawImage(im,-radius,-radius,2*radius,2*radius);
 ctx.restore();
 return true;
}
function spriteAngle(base,dir,x,y){
 const [qx,qy]=point(base.map((v,i)=>v*Math.cosh(.2)+dir[i]*Math.sinh(.2)));
 return Math.atan2(qy-y,qx-x)+Math.PI/2;
}
// Use the conformal scale at the character's center in both camera modes.
const PLAYER_DISK_RADIUS=.72*TILE_HALF/(1+Math.sqrt(1-TILE_HALF*TILE_HALF));
function drawPlayerSprite(im,x,y,base,dir){
 const [depth,px,py]=cameraVector(base,view);
 if(!Number.isFinite(depth))return false;
 const radius=PLAYER_DISK_RADIUS*R*zoom*2/(1+Math.max(1,depth));
 if(radius*scale<1)return false;
 const [dt,dx,dy]=cameraVector(dir,view),z=dt/(depth+1);
 const angle=Math.atan2(dy-py*z,dx-px*z)+Math.PI/2;
 flushMapping();
 return drawFlatSprite(im,x,y,radius,angle);
}
function drawEffectTile(key,i,h){
 const tile=display.find(v=>v.i===i);
 if(!tile||tile.rr<2)return;
 const im=spriteCanvases.get(key);
 if(!im)throw Error('missing effect '+key);
 const base=renderCell(i).c,dir=tangent(i,h);
 if(key==='deathP'||key==='deathPL')return drawPlayerSprite(im,...tile.center,base,dir);
 return mapTexture(im,localFrame(base,dir),TILE_HALF,1,'fx:'+i+':'+h+':'+key);
}
function displayedFacing(){return animation?.waiting&&animation.index===0?animation.oldFacing:visualFacing;}
function drawCombatEffects(a,st,progress,board){
 const live=!!a&&!a.waiting&&st===a.trace.stages.at(-1)&&$('deathFX').checked;
 const frames=live?battleVisualFrames(a.trace.effects||[],progress,displayedFacing()):[];
 if(board.status===2&&board.b[board.p]!==1&&!frames.some(e=>e.id===1&&e.corpse))drawEffectTile(displayedFacing()===3?'deathPL':'deathP',board.p,corpseOrientation(board,a));
 for(const e of frames){if(e.corpse)drawEffectTile(e.corpse,e.cell,e.h);drawEffectTile(e.burst,e.cell,e.h);}
}

const spriteCanvases=new Map();for(const [id,[pal,str]] of Object.entries(ORIGINAL_SPRITES)){if(str.length!==256)throw Error('invalid sprite '+id);let c=document.createElement('canvas');c.width=c.height=16;let x=c.getContext('2d'),im=x.createImageData(16,16);for(let i=0;i<256;i++){let j=(str.charCodeAt(i)-65)*8;for(let k=0;k<4;k++)im.data[4*i+k]=parseInt(pal.slice(j+2*k,j+2*k+2),16);}x.putImageData(im,0,0);spriteCanvases.set(id,c);}
const spriteKeys=new Map([...spriteCanvases].map(([k,v])=>[v,k]));function frameKey(im){return spriteKeys.get(im);}
function sprite(id,x,y,r,cell,ori,pose){
 const tick=$('spriteMotion').checked?Math.floor(session.clock()/17)%60:0;
 const key=id===1
  ?(displayedFacing()===3?(tick>45?'pL1':'pL0'):(tick>45?'p1':'p'))
  :(id===16||id===17)?String(({1:21,2:22,3:23,4:24,6:25})[displayTheme]||26)
  :id===18?'25':String(id);
 const frameIndex=E.heart(id)?Math.floor(tick/20)
  :+(tick>(id>=21&&id<=26||[16,17,18].includes(id)?30:45));
 const im=(frameIndex?spriteCanvases.get(key+'f'+frameIndex):null)||spriteCanvases.get(key)||spriteCanvases.get(String(id));
 if(!im)throw Error('missing original sprite '+id);
 const base=pose?.p||renderCell(cell).c,dir=pose?.v||tangent(cell,ori);
 if(id===1)return drawPlayerSprite(im,x,y,base,dir);
 if(!$('flatSprites').checked){
  const frame=localFrame(base,dir);
  return mapTexture(im,frame,TILE_HALF,1,pose?null:'sprite:'+cell+':'+ori+':'+key+':'+frameKey(im));
 }
 return drawFlatSprite(im,x,y,r,spriteAngle(base,dir,x,y));
}
// Transport the visible sprite's tangent along exactly the same motion as its center.
function motionPose(m,f){if(m.kind==='rigid'){let u=m.u0+(m.u1-m.u0)*f;return {p:boost(renderCell(m.a).c,m.p,m.port,u),v:boost(tangent(m.a,m.h),m.p,m.port,u)};}let port=C[m.a].n.indexOf(m.b);if(port<0)throw Error('nonadjacent edge motion');return {p:boost(renderCell(m.a).c,m.a,port,f),v:boost(tangent(m.a,m.h),m.a,port,f)};}
function stageDuration(st){let slow=playbackMode!=='normal';if(!st.motions.length){if(st===animation?.trace.stages.at(-1)&&animation.trace.effects?.length)return slow?500:2*BATTLE_FRAME_MS;return slow?230:40;}if(st.motions.some(m=>m.kind==='edge'))return slow?480:145;let m=st.motions[0],len=G.t*(m.axial?1:Math.cosh(m.k*G.t))*Math.abs(m.u1-m.u0);return Math.max(slow?90:24,Math.min(slow?1100:300,len*(slow?360:85)));}
function eventUI(){
 const a=animation,demo=session.demo;
 const visible=!!demo||!!a&&playbackMode!=='normal';
 $('transport').hidden=!visible;
 $('nextEvent').disabled=!a?.waiting;
 $('skipEvent').disabled=!a;
 $('focusEvent').disabled=!(a?.trace.stages[a.index].focus>=0&&a.trace.stages[a.index].focus!==null);
 $('exitDemo').hidden=!demo;
 const st=a?.trace.stages[a.index];
 $('eventLabel').textContent=a?`${a.index+1}/${a.trace.stages.length} · ${st.label}`:demo?`${demoLabel} ${demo.index}/${demo.moves.length}`:'';
}
function finishPlayback(){
 animation=null;
 session.settle(s.status);
 if(locked)setPlayerView();
 persistResult();update();
}
function nextEvent(){
 if(!animation?.waiting||session.paused)return;
 animation.waiting=false;
 animation.time=session.clock();
 animation.duration=stageDuration(animation.trace.stages[animation.index]);
 eventUI();requestDraw();
}
function changePlayback(mode){
 if(session.demo&&mode==='step')return;
 const a=animation,now=session.clock();
 const fraction=a&&!a.waiting?Math.max(0,Math.min(1,(now-a.time)/a.duration)):0;
 playbackMode=mode;
 if(a&&!a.waiting){a.duration=stageDuration(a.trace.stages[a.index]);a.time=now-fraction*a.duration;}
 for(const [id,m] of [['normal','normal'],['slow','slow'],['stepMode','step']])$(id).classList.toggle('selected',m===mode);
 if(a?.waiting&&mode!=='step'){
  if(session.paused){a.waiting=false;a.time=now;a.duration=stageDuration(a.trace.stages[a.index]);}
  else nextEvent();
 }
 eventUI();draw();
}
function currentBoard(){let a=animation;if(!a)return s;return a.waiting?(a.index?a.trace.stages[a.index-1].state:a.old):a.trace.stages[a.index].state;}
// A wall tile may consist mostly of black background. Only mark runs
// where both atlas tiles have visible wall material near the shared edge.
let wallSeamRuns=[];
function collectWallSeams(){
 const runs=[], turns=new Map();
 const orient=(wall,d)=>{
  const pixels=wall.shape.pixels;
  if(!turns.has(pixels))turns.set(pixels,[]);
  const cache=turns.get(pixels),rotation=(wall.rot-d+4)%4;
  return cache[rotation]??=rotateWall(pixels,rotation);
 };
 for(const [i,a] of wallSites)for(const [d,j] of C[i].n.entries()){
  const b=wallSites.get(j);
  if(!b||j<=i)continue;
  const back=C[j].n.indexOf(i);
  const x=orient(a,d),y=orient(b,back);
  let begin=-1;
  for(let k=0;k<=16;k++){
   const present=k<16&&(x[k]!=='0'||x[k+16]!=='0')&&(y[15-k]!=='0'||y[31-k]!=='0');
   if(present&&begin<0)begin=k;
   if(!present&&begin>=0){
    runs.push({i,j,d,begin,end:k});
    begin=-1;
   }
  }
 }
 return runs;
}
function wallSeamPath(tiles){
 const visible=new Set(tiles.map(tile=>tile.i)), seams=new Path2D();
 for(const {i,j,d,begin,end} of wallSeamRuns){
  if(!visible.has(i)||!visible.has(j))continue;
  const vertices=renderCell(i).v,a=vertices[d],b=vertices[(d+1)%4];
  const first=point(lp(a,b,begin/16)),last=point(lp(a,b,end/16));
  if(Math.hypot(last[0]-first[0],last[1]-first[1])<3)continue;
  seams.moveTo(...first);
  for(let k=begin+2;k<end;k+=2)seams.lineTo(...point(lp(a,b,k/16)));
  seams.lineTo(...last);
 }
 return seams;
}
function floorSeamPath(tiles){
 const floors=new Set();
 for(const {i} of tiles)if(E.allowed.has(i))floors.add(i);
 const seams=new Path2D();
 for(const {i,poly} of tiles){
  if(!floors.has(i))continue;
  for(const [d,j] of C[i].n.entries()){
   if(j<=i||!floors.has(j))continue;
   const start=d*7,end=((d+1)%4)*7;
   if(Math.hypot(poly[end][0]-poly[start][0],poly[end][1]-poly[start][1])<3)continue;
   seams.moveTo(...poly[start]);
   for(let k=1;k<7;k++)seams.lineTo(...poly[start+k]);
   seams.lineTo(...poly[end]);
  }
 }
 return seams;
}
function playbackFrame(){
 const action=animation;
 if(!action)return {action:null,stage:null,board:s,progress:1,fraction:1};
 const {index,trace}=action;
 if(action.waiting){
  const stage=trace.stages[index-1]??null;
  return {action,stage,board:stage?.state||action.old,progress:1,fraction:1};
 }
 const stage=trace.stages[index],board=stage.state,now=session.clock();
 const progress=Math.max(0,Math.min(1,(now-action.time)/action.duration));
 if(progress>=1&&!session.paused){
  if(index+1===trace.stages.length){
   finishPlayback();
   return {action:null,stage:null,board:s,progress:1,fraction:1};
  }
  action.index++;
  action.time=now;
  action.waiting=playbackMode==='step';
  action.duration=stageDuration(trace.stages[action.index]);
  update(board,true);
 }
 const linear=stage.motions.some(m=>m.kind==='rigid'&&m.u0!==m.u1);
 const fraction=linear?progress:progress*progress*(3-2*progress);
 return {action,stage,board,progress,fraction};
}
let displayKey='',wallSeams=null,floorSeams=null;
function projectTerrain(){
 const key=idx+'|'+patchView;
 if(displayKey===key)return;
 displayKey=key;
 display=[];
 for(const i of renderIds){
  const c=renderCell(i),center=point(c.c);
  if(!visibleDistantCell(c))continue;
  const radii=c.v.map(v=>{const p=point(v);return Math.hypot(p[0]-center[0],p[1]-center[1]);});
  const rr=Math.min(...radii),rm=Math.max(...radii);
  if(rm<.6||center[0]+rm*2<0||center[0]-rm*2>W||center[1]+rm*2<0||center[1]-rm*2>H)continue;
  display.push({i,poly:tilePoints(c),center,rr});
 }
 wallSeams=wallSeamPath(display);
 floorSeams=floorSeamPath(display);
}
function sweepPreview(board){
 if(!$('preview').checked||previewD===null||board.status||animation)return null;
 if(!previewCache||previewCache.board!==board||previewCache.d!==previewD){
  previewCache={board,d:previewD,result:E.transition(board,previewD,'preview')};
 }
 return previewCache.result?.trace??null;
}
function drawTerrainOverlays(trace){
 const safe=new Set(),blocked=new Set(),grid=$('gridLines').checked,showIds=$('ids').checked;
 if(trace)for(const sweep of trace.sweeps){
  const tiles=sweep.block===null?safe:blocked;
  for(const i of sweep.cells)if(i>=0)tiles.add(i);
 }
 for(const {i,poly,center,rr} of display){
  const wall=wallSites.has(i);
  if(grid&&!wall&&rr>3&&Object.hasOwn(L.floor||{},i)&&!Object.hasOwn(TRIGGER_ATLAS,L.floor[i])){
   const frame=renderCell(i);
   path(frame.v.map(v=>point(lp(frame.c,v,.52))));
   ctx.strokeStyle='#e8c98b';ctx.lineWidth=Math.max(1,rr*.065);ctx.stroke();
  }
  if(blocked.has(i)||safe.has(i)){
   path(poly);ctx.fillStyle=blocked.has(i)?'#c53f4c65':'#63d2a053';ctx.fill();
  }
  if(grid&&!wall){
   if(rr>3)for(const [d,n] of C[i].n.entries()){
    if(E.allowed.has(n))continue;
    const edge=poly.slice(d*7,d*7+7).concat([poly[((d+1)%4)*7]]);
    ctx.beginPath();
    edge.forEach((p,j)=>j?ctx.lineTo(...p):ctx.moveTo(...p));
    ctx.strokeStyle='#151a18';ctx.lineWidth=Math.min(3,rr*.1);ctx.stroke();
   }
  }
  if(showIds&&rr>13)txt(i,center[0],center[1]+rr*.53,9,'#a9b6b3');
 }
}
function drawEntities(board,motions,fraction,playerPose){
 const active=new Set(E.scan(board,board.p).map(x=>x[0]));
 const tiles=display.slice(),annotations=[],labels=$('entityLabels').checked;
 lastPlayerScreen=null;
 for(const i of motions.keys()){
  if(!tiles.some(tile=>tile.i===i))tiles.push({i,center:point(renderCell(i).c),rr:0});
 }
 for(const {i,center,rr} of tiles){
  const id=board.b[i]??-1,motion=motions.get(i);
  if(id<=0)continue;
  let xy=center,r=Math.min(80,rr*.8),pose=null;
  if(motion){
   pose=id===1&&playerPose?playerPose:motionPose(motion,fraction);
   xy=point(pose.p);
   const rigid=motion.kind==='rigid';
   const port=rigid?motion.port:C[motion.a].n.indexOf(motion.b);
   const t=rigid?motion.u0+(motion.u1-motion.u0)*fraction:fraction;
   const vertices=renderCell(motion.a).v.map(v=>point(boost(v,rigid?motion.p:motion.a,port,t)));
   r=Math.min(80,.8*Math.min(...vertices.map(v=>Math.hypot(v[0]-xy[0],v[1]-xy[1]))));
  }
  if(r<2)continue;
  const h=board.o[i];
  if(id===1){
   if(locked)xy=playerPose?point(playerPose.p):[W/2,H/2];
   lastPlayerScreen=xy.slice();
   if(board.inv&&labels)circle(xy[0],xy[1],r*1.18,'#867ab34a','#b8abff');
  }else if(!E.heart(id)&&!E.enemy(id))throw Error('unsupported foreground sprite '+id);
  sprite(id,...xy,r,i,h,pose);
  if(r>6&&(id!==1||!locked)){
   const color=id===1?'#c6f1de':E.enemy(id)?'#c5d6e4':active.has(i)?'#b7efd5':'#e7c67c';
   annotations.push(()=>arrowAt(i,h,xy,r,color,pose));
  }
  if(labels&&r>5)annotations.push(()=>{
   const [x,y]=xy;
   const label=id===1?'雪莉':E.enemy(id)?'怪物':id===131?'金心':(id%10)+'血';
   ctx.font='600 11px system-ui';
   const w=ctx.measureText(label).width+8;
   ctx.fillStyle='#10191ee8';
   ctx.fillRect(x-w/2,y+r+2,w,15);
   txt(label,x,y+r+9,11,'#e8eee9');
  });
 }
 flushMapping();
 for(const paint of annotations)paint();
}
function drawSweepPaths(board,trace){
 if(!trace)return;
 const p=board.p,d=(board.o[p]+previewD)%4;
 for(const sweep of trace.sweeps){
  const origin=renderCell(sweep.a).c;
  ctx.beginPath();
  for(let z=0;z<=24;z++){
   const xy=point(boost(origin,p,d,z/24));
   if(z)ctx.lineTo(...xy);else ctx.moveTo(...xy);
  }
  ctx.strokeStyle=sweep.block===null?'#a6f4c6':'#ff9b9b';
  ctx.lineWidth=2;ctx.setLineDash([4,4]);ctx.stroke();ctx.setLineDash([]);
 }
}
function draw(){
 const {action,stage,board,progress,fraction}=playbackFrame();
 const motions=new Map(stage?.motions.map(m=>[m.b,m])??[]);
 let playerPose=null;
 if(action&&locked&&(board.b[board.p]===1||board.status===2)){
  const motion=motions.get(board.p);
  playerPose=motion?.id===1
   ?centerCell(motion.a,motion.h,motion,fraction)
   :centerCell(board.p,board.status===2?corpseOrientation(board,action):board.o[board.p]);
 }
 displayTheme=board.theme;
 ctx.setTransform(scale,0,0,scale,0,0);
 ctx.clearRect(0,0,W,H);
 R=Math.min(W,H)*.485;
 beginMapping();
 beginGPU();
 ctx.save();
 ctx.beginPath();
 ctx.arc(W/2,H/2,R*zoom,0,Math.PI*2);
 ctx.clip();
 circle(W/2,H/2,R*zoom,'#000');
 beginTerrain(board);
 projectTerrain();
 if(!terrainCached)for(const {i} of display)paintTerrain(i,wallSites.has(i),board.theme);
 endTerrain();
 if(wallSeams){
  ctx.strokeStyle='#8a8a8a66';ctx.lineWidth=.75;ctx.stroke(wallSeams);
 }
 if(floorSeams){
  ctx.strokeStyle='#101416a8';ctx.lineWidth=.9;ctx.stroke(floorSeams);
 }
 const trace=sweepPreview(board);
 drawTerrainOverlays(trace);
 renderLighting(board,motions,fraction);
 flushMapping();
 drawEntities(board,motions,fraction,playerPose);
 drawCombatEffects(action,stage,progress,board);
 flushMapping();
 if(action&&stage?.focus>=0&&playbackMode!=='normal'){
  const tile=display.find(x=>x.i===stage.focus);
  if(tile){
   path(tile.poly);ctx.strokeStyle=stage.label.includes('受阻')?'#ff827e':'#f2d98b';
   ctx.lineWidth=2;ctx.stroke();
  }
 }
 drawSweepPaths(board,trace);
 ctx.restore();
 if(animation&&!animation.waiting&&!session.paused)requestDraw();
}
function requestDraw(){
 if(rafPending)return;
 rafPending=true;
 requestAnimationFrame(()=>{rafPending=false;draw();});
}
function resize(){let r=cv.getBoundingClientRect();W=r.width;H=r.height;if(!W||!H)return;let d=devicePixelRatio||1,mode=$('renderQuality').value;scale=mode==='native'?d:mode==='low'?Math.min(d,1):Math.min(d,2,Math.sqrt(3200000/(W*H)));let w=Math.max(1,Math.round(W*scale)),h=Math.max(1,Math.round(H*scale));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}draw()}
