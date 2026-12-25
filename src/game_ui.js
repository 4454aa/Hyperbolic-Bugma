const menu=$('pauseMenu');
const session=createSession({
 now:()=>performance.now(),setTimer:setTimeout,clearTimer:clearTimeout,
 onDemoStep:d=>move(d,true),
 onDemoEnd:reason=>{
  $('log').classList.toggle('visible',reason!=='complete');
  $('log').textContent=reason==='blocked'?'演示遇到无效动作。':reason==='mismatch'?'演示未按预期通关。':'演示已结束。';
  eventUI();
 }
});
let demoBookmark=null;
let frontMode='title', dataBack='title', demoLabel='演示';
const saves=createSaves({
 getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)
},LEVELS);

const SETTINGS_KEY='hyperbolic-bugma:settings';
const visualSettings=['preview','ids','entityLabels','gridLines','spriteMotion','dungeonLight','deathFX','flatSprites','renderBackend','renderQuality'];
let settings={};
try{settings=JSON.parse(localStorage.getItem(SETTINGS_KEY))||{};}catch{}
if(typeof settings!=='object'||Array.isArray(settings))settings={};
function saveSetting(key,value){
 settings[key]=value;
 try{localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings));}catch{}
}
for(const id of visualSettings){
 const input=$(id),value=settings[id];
 if(input.type==='checkbox'){
  if(typeof value==='boolean')input.checked=value;
 }else if([...input.options].some(option=>option.value===value))input.value=value;
}

function showFront(screen){
 frontMode=screen;
 if(menu.open)menu.close();
 session.pause();endDrag();previewD=null;
 $('game').hidden=true;$('front').hidden=false;
 for(const panel of $('front').querySelectorAll('[data-screen]'))panel.hidden=panel.dataset.screen!==screen;
 if(screen==='levels')renderLevels();
 if(screen==='data')$('dataMessage').textContent='';
 const focus=screen==='levels'?($('levels').querySelector('.level.selected')??$('levels').querySelector('.level')):
  screen==='data'?$('exportSave'):$('front').querySelector('[data-screen="'+screen+'"] button');
 focus?.focus({preventScroll:screen!=='levels'});
}
function revealGame(){
 frontMode=null;
 $('front').hidden=true;$('game').hidden=false;
 if(menu.open)menu.close();
 session.resume();
}
function backFromFront(){
 if(frontMode==='data'&&dataBack==='game'){
  revealGame();update(currentBoard(),!!animation);resize();cv.focus();return;
 }
 showFront('title');
}
function showData(from){
 dataBack=from;showFront('data');
}
function verifyReplay(raw,replay){
 const g=makeGeometry(0),level=g.decodeLevel(raw),engine=createEngine(g,level);
 let state=engine.start();
 for(const key of replay){
  state=engine.transition(state,REPLAY_KEYS.indexOf(key));
  if(!state)return false;
 }
 return state.status===1;
}
function exportSave(){
 const url=URL.createObjectURL(new Blob([JSON.stringify(saves.envelope(),null,2)],{type:'application/json'}));
 const link=document.createElement('a');
 const date=new Date().toISOString().slice(0,10).replaceAll('-','');
 link.href=url;link.download='hyperbolic_bugma_save_'+date+'.json';
 document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
 $('dataMessage').textContent='已生成存档文件。';
}
async function importSave(){
 const input=$('saveFile'),file=input.files[0];
 if(!file)return;
 input.value='';
 $('importSave').disabled=true;
 try {
  if(file.size>1024*1024)throw Error('存档文件超过 1 MB。');
  const result=saves.merge(JSON.parse(await file.text()),verifyReplay);
  renderLevels();
  $('dataMessage').textContent=result.saved?
   '已合并 '+result.count+' 条记录，保留更好的成绩。':'已读入记录，浏览器存储不可用，可导出备份。';
 }catch(error){
  $('dataMessage').textContent=error instanceof SyntaxError?'存档不是有效的 JSON。':error.message;
 }finally{$('importSave').disabled=false;}
}
function showPane(pane){
 for(const item of menu.querySelectorAll('[data-pane]'))item.hidden=item.dataset.pane!==pane;
 menu.setAttribute('aria-labelledby',pane==='pause'?'menuTitle':'settingsTitle');
}
function openMenu(pane='pause'){
 if(frontMode)return;
 if(pane==='levels'){showFront('levels');return;}
 showPane(pane);
 if(!menu.open){
  session.pause();
  previewD=null;
  endDrag();
  menu.showModal();
 }
 $(pane==='pause'?'resume':'backSettings').focus({preventScroll:true});
 update(currentBoard(),!!animation);
 draw();
}
function afterMenu(){
 if(frontMode||!session.paused)return;
 session.resume();
 update(currentBoard(),!!animation);
 draw();
 $('cv').focus({preventScroll:true});
}
function closeMenu(){
 if(menu.open)menu.close();
 afterMenu();
}
function loadLevel(i){
 revealGame();
 select(i);
 cv.focus({preventScroll:true});
}

function select(i){
 terrainKey='';displayKey='';patchCache.clear();patchPixels=0;
 idx=(i+LEVELS.length)%LEVELS.length;
 G=makeGeometry(0);C=G.cells;setRenderAnchor(0);
 L=G.decodeLevel(LEVELS[idx]);
 for(const q of L.open)for(let d=0;d<4;d++)G.neighbor(q,d);
 E=createEngine(G,L);
 const topology=wallTopology(G,L.open);
 renderIds=topology.ids;wallSites=topology.walls;
 wallSeamRuns=collectWallSeams();
 floorRotations=new Map(L.open.map(i=>[i,G.decodePort(i,0)]));
 s=E.start();torchSites=chooseTorches(s);
 demoBookmark=null;
 session.reset(s.status);
 resetTurnHistory();
 resetPlayerCamera();
 $('solution').hidden=true;
 $('log').classList.remove('visible');
 $('log').textContent='';
 $('practice').value=L.practice?String(idx):'';
 renderLevels();update();resize();
}
function resetTurnHistory(){
 visualFacing=1;history=[];future=[];turns=[];fwd=[];
 clearPresentation();
}
function clearPresentation(){
 animation=null;lastTrace=null;previewD=null;previewCache=null;
}
function formalLevels(){return LEVELS.flatMap((l,i)=>l.practice?[]:[i]);}
function renderLevels(){
 const ids=formalLevels(),container=$('levels');
 const list=document.createElement('div');
 list.className='level-grid';
 for(const [numberIndex,i] of ids.entries()){
  const l=LEVELS[i],record=saves.best(l);
  const slot=document.createElement('div'),button=document.createElement('button');
  const number=document.createElement('span'),name=document.createElement('span');
  const detail=document.createElement('small');
  slot.className='level-slot';
  button.className='level'+(i===idx?' selected':'')+(record?' cleared':'');
  number.className='level-index';
  number.textContent=String(numberIndex+1).padStart(2,'0');
  name.textContent=l.name;
  button.append(number,name);
  if(record){detail.textContent='已通过 · '+record.bestSteps+'步';button.append(detail);}
  button.title=l.desc;
  button.onclick=()=>loadLevel(i);
  slot.append(button);
  if(record?.replay){
   const replay=document.createElement('button');
   replay.className='level-replay';
   replay.textContent='▶ REPLAY';
   replay.setAttribute('aria-label','回看 '+l.name);
   replay.onclick=()=>{loadLevel(i);startDemo(Array.from(record.replay,k=>REPLAY_KEYS.indexOf(k)),'录像');};
   slot.append(replay);
  }
  list.append(slot);
 }
 container.replaceChildren(list);
}
function persistResult(){
 if(s.status!==1||L.practice||session.demo||!turns.length)return;
 if(!saves.record(LEVELS[idx],turns)){
  $('log').classList.add('visible');
  $('log').textContent='浏览器存储不可用，可从 DATA I/O 导出本次成绩。';
 }
 renderLevels();
}
function update(state=s,pending=!!animation){
 const ids=formalLevels(),number=ids.indexOf(idx)+1;
 const demo=!!session.demo;
 const done=state.status===1&&!pending, lost=state.status===2&&!pending;
 $('title').textContent=L.name;
 $('invincible').hidden=!state.inv;
 $('pauseLevel').textContent=L.name;
 $('leveldesc').textContent=L.desc;
 $('steps').textContent=turns.length;
 $('hp').textContent=state.inv?'∞':E.hp(state,state.p);
 $('stack').textContent=E.scan(state,state.p).length;
 $('enemies').textContent=state.b.filter(E.enemy).length;
 $('optimal').textContent=L.practice?'—':L.solution.length;
 $('hint').disabled=L.practice||pending||demo||!!state.status;
 $('showSol').disabled=L.practice;
 $('playSol').disabled=L.practice||pending||demo;
 $('runPractice').disabled=!L.practice;
 $('redo').disabled=demo||!future.length;
 $('menuRestart').disabled=demo;
 $('menuExitDemo').hidden=!demo;
 $('menuUndo').disabled=demo||!history.length;
 for(const b of document.querySelectorAll('[data-d]'))b.disabled=!session.canMove();
 const result=demo?'':done?'win':lost?'lose':'';
 const overlay=$('overlay');
 if(overlay.dataset.result!==result){
  overlay.dataset.result=result;
  overlay.replaceChildren();
  if(result){
   const notice=document.createElement('div'), title=document.createElement('strong'),detail=document.createElement('p');
   const action=document.createElement('button');
   notice.className='notice';
   title.textContent=done?'关卡完成':'生命耗尽';
   detail.textContent=done?`${turns.length} 步`:'可以撤销上一步，或重开关卡。';
   const next=ids[number];
   action.textContent=done?(next===undefined?'选择关卡':'下一关'):'重开';
   action.className='primary';
   action.onclick=()=>done?(next===undefined?openMenu('levels'):loadLevel(next)):select(idx);
   notice.append(title,detail,action);overlay.append(notice);
  }
 }
 eventUI();
}
function move(d,auto=false){
 if(!session.canMove(auto))return false;
 previewD=null;
 const old=s,v=E.transition(s,d,true);
 if(!v){$('log').classList.add('visible');$('log').textContent='此方向不可通过。';draw();return false;}
 session.beginTurn();
 history.push(s);
 const oldFacing=visualFacing;
 if(d===1||d===3)visualFacing=d;
 turns.push(d);future=[];fwd=[];s=v.s;
 const tr=v.trace;
 lastTrace=tr;
 let msg=tr.hit>=0?'攻击 '+(enemyNames[old.b[tr.hit]]||'敌人'):'移动 '+dirs[d];
 const pushed=tr.sweeps.reduce((count,t)=>count+t.pushes.length,0);
 if(pushed)msg+=' · 推心 '+pushed+' 格次';
 if(tr.detached)msg+=' · '+tr.detached+' 颗心脱落';
 if(tr.blocked!==null)msg+=tr.blocked<0?'（地图外受阻）':'（途中受阻）';
 $('log').classList.remove('visible');
 $('log').textContent=msg;
 animation={old,oldFacing,d,trace:tr,index:0,time:session.clock(),waiting:playbackMode==='step'};
 animation.duration=stageDuration(tr.stages[0]);
 update(old,true);draw();
 return true;
}
function restoreTurn(message){
 visualFacing=turns.findLast(d=>d===1||d===3)??1;
 clearPresentation();
 session.settle(s.status);
 if(locked)setPlayerView();
 $('log').classList.remove('visible');
 $('log').textContent=message;
 update();draw();
}
function undo(){
 if(session.demo||session.paused||!history.length)return;
 future.push(s);fwd.push(turns.pop());s=history.pop();
 restoreTurn('已撤销。');
}
function redo(){
 if(session.demo||session.paused||!future.length)return;
 history.push(s);turns.push(fwd.pop());s=future.pop();
 persistResult();
 restoreTurn('已重做。');
}
function startDemo(moves=L.solution,label='演示'){
 if(L.practice||session.demo||animation)return;
 closeMenu();
 demoBookmark={s,history,future,turns,fwd,lastTrace,visualFacing,view,locked,zoom,renderAnchor,playbackMode,log:$('log').textContent,logVisible:$('log').classList.contains('visible')};
 s=E.start();
 session.reset(s.status);
 resetTurnHistory();
 resetPlayerCamera(true);
 changePlayback('normal');
 demoLabel=label;
 session.startDemo(moves);
 $('log').classList.remove('visible');
 $('log').textContent='从关卡起点播放'+label+'。';
 update();draw();
}
function exitDemo(){
 if(!demoBookmark)return;
 closeMenu();
 const saved=demoBookmark;
 demoBookmark=null;
 clearPresentation();
 ({s,history,future,turns,fwd,lastTrace,visualFacing,view,locked,zoom}=saved);
 setRenderAnchor(saved.renderAnchor);
 session.reset(s.status);
 changePlayback(saved.playbackMode);
 updateCameraControls();
 $('log').classList.toggle('visible',saved.logVisible);
 $('log').textContent=saved.log;
 update();draw();
}
function updateCameraControls(){
 $('follow').classList.toggle('selected',locked);
 $('fixed').classList.toggle('selected',!locked);
}
function resetPlayerCamera(follow=settings.camera!=='fixed'){
 endDrag();
 locked=follow;
 zoom=1;
 setPlayerView();
 updateCameraControls();
}
function setMode(follow){
 locked=follow;
 updateCameraControls();
 if(follow&&!animation)setPlayerView();
 draw();
}
function chooseCamera(follow){
 saveSetting('camera',follow?'follow':'fixed');
 setMode(follow);
}
function homeView(){
 locked=false;updateCameraControls();
 setRenderAnchor(0);view={a:[1,0],b:[0,0]};zoom=1;draw();
}
function resetLevel(){if(!session.demo)loadLevel(idx);}

LEVELS.forEach((l,i)=>{
 if(!l.practice)return;
 const option=document.createElement('option');
 option.value=i;option.textContent=l.name;
 $('practice').append(option);
});
$('practice').onchange=()=>{if($('practice').value!=='')select(Number($('practice').value));};
$('runPractice').onclick=()=>{
 if(!L.practice||!L.solution.length)return;
 closeMenu();select(idx);move(L.solution[0]);
};
$('openMenu').onclick=()=>openMenu();
$('openLevels').onclick=()=>openMenu('levels');
$('resume').onclick=closeMenu;
$('openSettings').onclick=()=>openMenu('research');
$('backSettings').onclick=()=>openMenu();
menu.addEventListener('close',()=>{if(!menu.open)afterMenu();});
menu.addEventListener('cancel',e=>{e.preventDefault();closeMenu();});
for(const [id,mode] of [['normal','normal'],['slow','slow'],['stepMode','step']]){
 $(id).onclick=()=>{
  if(!session.demo)saveSetting('playback',mode);
  changePlayback(mode);
 };
}
$('nextEvent').onclick=nextEvent;
$('skipEvent').onclick=()=>{if(!session.paused&&animation){finishPlayback();draw();}};
$('focusEvent').onclick=()=>{
 const st=animation?.trace.stages[animation.index];
 if(st&&st.focus>=0&&C[st.focus]){
  closeMenu();setMode(false);centerCell(st.focus,0);draw();
 }
};
$('follow').onclick=()=>{closeMenu();chooseCamera(true);};
$('fixed').onclick=()=>{closeMenu();chooseCamera(false);};
$('center').onclick=()=>{closeMenu();setMode(true);};
$('home').onclick=()=>{closeMenu();homeView();};
$('redo').onclick=()=>{closeMenu();redo();};
$('menuRestart').onclick=resetLevel;
$('playSol').onclick=()=>startDemo();
$('exitDemo').onclick=$('menuExitDemo').onclick=exitDemo;
$('showSol').onclick=()=>{
 const output=$('solution');
 output.textContent=`${L.solution.map(d=>dirs[d]).join(' ')} · ${L.solution.length} 步`;
 output.hidden=!output.hidden;
};
$('hint').onclick=()=>{
 if(menu.open)closeMenu();
 if(!session.canMove()||L.practice)return;
 const sol=E.solve(s,35000);
 $('log').classList.add('visible');
 $('log').textContent=sol.path?.length?`建议 ${dirs[sol.path[0]]} · 剩余最短 ${sol.path.length} 步`:sol.capped?'搜索达到上限。':'当前局面没有通关路径。';
 previewD=sol.path?.[0]??null;
 draw();
};
for(const id of visualSettings){
 const input=$(id);
 input.onchange=()=>{
  saveSetting(id,input.type==='checkbox'?input.checked:input.value);
  if(id==='renderQuality')resize();else draw();
 };
}
for(const button of document.querySelectorAll('[data-d]')){
 const d=Number(button.dataset.d);
 button.onclick=()=>move(d);
 button.onmouseenter=()=>{if(session.canMove()&&$('preview').checked){previewD=d;draw();}};
 button.onmouseleave=()=>{previewD=null;draw();};
}

$('startGame').onclick=()=>showFront('levels');
$('openData').onclick=()=>showData('title');
$('openGuide').onclick=()=>showFront('guide');
$('menuData').onclick=()=>showData('game');
$('menuUndo').onclick=()=>{closeMenu();undo();};
$('exportSave').onclick=exportSave;
$('importSave').onclick=()=>$('saveFile').click();
$('saveFile').onchange=importSave;
for(const button of $('front').querySelectorAll('[data-back]'))button.onclick=backFromFront;
function navigateFront(key,e){
 if(key==='escape'&&frontMode!=='title'){
  e.preventDefault();if(!e.repeat)backFromFront();
  return;
 }
 if(!['arrowup','arrowdown','arrowleft','arrowright'].includes(key))return;
 const panel=$('front').querySelector('[data-screen="'+frontMode+'"]');
 const grid=frontMode==='levels'&&$('levels').querySelector('.level-grid');
 const options=[...(grid||panel).querySelectorAll(grid?'.level':'button')].filter(b=>!b.disabled);
 if(!options.length)return;
 const active=document.activeElement;
 const current=options.indexOf(active);
 const columns=grid?getComputedStyle(grid).gridTemplateColumns.split(' ').length:1;
 const steps={arrowup:-columns,arrowdown:columns,arrowleft:-1,arrowright:1};
 e.preventDefault();
 const next=current<0?0:Math.max(0,Math.min(options.length-1,current+steps[key]));
 options[next].focus();
}
const directions={arrowup:0,w:0,arrowright:1,d:1,arrowdown:2,s:2,arrowleft:3,a:3};
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 const key=e.key.toLowerCase();
 if(frontMode){navigateFront(key,e);return;}
 if(key==='escape'){
  e.preventDefault();
  if(!e.repeat){if(menu.open)closeMenu();else openMenu();}
  return;
 }
 if(menu.open||e.target.matches?.('input,select,textarea,[contenteditable=true]'))return;
 if(Object.hasOwn(directions,key)){
  e.preventDefault();
  if(!e.repeat)move(directions[key]);
  return;
 }
 if(e.repeat)return;
 if(key==='n')nextEvent();
 else if(!session.demo&&key==='z')undo();
 else if(!session.demo&&key==='y')redo();
 else if(!session.demo&&key==='r')resetLevel();
 else if(key==='h')$('hint').click();
 else if(key==='m')chooseCamera(!locked);
 else if(key===' '&&!e.target.matches?.('button,a,summary')){e.preventDefault();$('center').click();}
 else if(key==='q'||key==='e'){
  locked=false;updateCameraControls();view=compose(rotate(key==='q'?-Math.PI/8:Math.PI/8),view);draw();
 }
});

function eventPos(e){
 const b=cv.getBoundingClientRect();
 return [e.clientX-b.left,e.clientY-b.top];
}
function viewPoint(p){
 const a=[(p[0]-W/2)/(R*zoom),(p[1]-H/2)/(R*zoom)],n=abs(a);
 return n>.96?a.map(x=>x*.96/n):a;
}
function findDir(p){
 if(!session.canMove())return null;
 const tile=display.find(o=>inside(o.poly,...p));
 if(!tile)return null;
 const d=C[s.p].n.indexOf(tile.i);
 return d<0?null:(d-s.o[s.p]+4)%4;
}
function endDrag(){
 const pointer=drag?.id;
 drag=null;cv.classList.remove('dragging');
 if(pointer!==undefined&&cv.hasPointerCapture(pointer))cv.releasePointerCapture(pointer);
}
cv.addEventListener('pointerdown',e=>{
 if(e.button!==0||drag||session.paused)return;
 cv.setPointerCapture(e.pointerId);
 const p=eventPos(e);
 drag={id:e.pointerId,start:p,last:p,moved:false};
});
cv.addEventListener('pointermove',e=>{
 if(session.paused)return;
 const p=eventPos(e);
 if(drag){
  if(drag.id!==e.pointerId)return;
  if(!drag.moved&&Math.hypot(p[0]-drag.start[0],p[1]-drag.start[1])>4){
   drag.moved=true;locked=false;updateCameraControls();cv.classList.add('dragging');
  }
  if(drag.moved){
   const a=viewPoint(drag.last),b=viewPoint(p);
   view=compose(translate(neg(b)),compose(translate(a),view));
   rebaseDraggedView();drag.last=p;previewD=null;requestDraw();
  }
 }else if($('preview').checked){
  const d=findDir(p);
  if(d!==previewD){previewD=d;draw();}
 }
});
cv.addEventListener('pointerup',e=>{
 if(drag?.id!==e.pointerId)return;
 const d=drag.moved?null:findDir(eventPos(e));
 endDrag();
 if(d!==null)move(d);
});
cv.addEventListener('pointercancel',e=>{if(drag?.id===e.pointerId)endDrag();});
cv.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId)endDrag();});
cv.addEventListener('pointerleave',()=>{if(!drag&&previewD!==null){previewD=null;draw();}});
cv.addEventListener('wheel',e=>{
 e.preventDefault();
 if(session.paused)return;
 zoom=Math.max(.65,Math.min(3,zoom*Math.exp(-e.deltaY*.001)));
 requestDraw();
},{passive:false});
new ResizeObserver(resize).observe($('board'));
select(0);
if(['normal','slow','step'].includes(settings.playback))changePlayback(settings.playback);
showFront('title');
setInterval(()=>{
 if(!document.hidden&&!session.paused&&$('spriteMotion').checked&&(!animation||animation.waiting))requestDraw();
},120);

window.debugBugma={
 getState:()=>JSON.parse(JSON.stringify(s)),mappingStats:()=>({...mappingStats}),select:loadLevel,move,
 getView:()=>JSON.parse(JSON.stringify(view)),getPlayerScreen:()=>lastPlayerScreen,
 solve:()=>E.solve(s),getLevel:()=>L,getTrace:()=>lastTrace,
 getPlayback:()=>animation?{index:animation.index,waiting:animation.waiting,count:animation.trace.stages.length}:null,
 getVisibleState:()=>JSON.parse(JSON.stringify(currentBoard())),
 getSession:()=>({phase:session.phase,paused:session.paused,demo:session.demo?{index:session.demo.index,done:session.demo.done}:null})
};
