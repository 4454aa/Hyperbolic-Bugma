// One owner for action admission, menu time and the demo timer.
function createSession({now, setTimer, clearTimer, onDemoStep, onDemoEnd}) {
 let phase='ready', result=0, demo=null, pending=null, pausedAt=null, pausedTime=0;
 function cancelTimer(){
  if(pending!==null)clearTimer(pending.handle);
  pending=null;
 }
 function finishDemo(reason){
  if(demo.done)return;
  demo.done=true;
  onDemoEnd(reason);
 }
 function schedule(){
  if(!demo||demo.done||pausedAt!==null||phase==='turn'||pending!==null)return;
  if(phase==='result'||demo.index>=demo.moves.length){
   finishDemo(result===1&&demo.index===demo.moves.length?'complete':'mismatch');
   return;
  }
  const task={handle:null};
  pending=task;
  task.handle=setTimer(()=>{
   if(pending!==task)return;
   pending=null;
   const d=demo.moves[demo.index++];
   if(!onDemoStep(d))finishDemo('blocked');
  },110);
 }
 return {
  clock:()=>(pausedAt??now())-pausedTime,
  get paused(){return pausedAt!==null;},
  get demo(){return demo;},
  get phase(){return phase;},
  canMove(auto=false){return pausedAt===null&&phase==='ready'&&!!demo===auto;},
  pause(){
   if(pausedAt!==null)return;
   pausedAt=now();
   cancelTimer();
  },
  resume(){
   if(pausedAt===null)return;
   pausedTime+=now()-pausedAt;
   pausedAt=null;
   schedule();
  },
  reset(status){
   cancelTimer();
   demo=null;
   result=status;
   phase=status?'result':'ready';
  },
  beginTurn(){phase='turn';},
  settle(status){
   result=status;
   phase=status?'result':'ready';
   schedule();
  },
  startDemo(moves){
   cancelTimer();
   demo={moves:[...moves],index:0,done:false};
   schedule();
  }
 };
}
if(typeof module!=='undefined')module.exports={createSession};
