// Visual-only plan. Original two 100 ms frames. The upstream +2 corpse column
// aliases Ella/other monsters/empty cells; use the verified same-character corpse
// with the original distinct crush burst. No invented art or extra damage hits.
// Nominal per-frame threshold from the Unity efx.FixedUpdate clock.
const BATTLE_FRAME_MS=160;
function battleVisualFrames(effects,progress,facing){
 if(!(progress>=0&&progress<1))return [];
 const f=progress<.5?0:1;
 return effects.map(e=>{
  const variant=e.id===16||e.id===17?({1:21,2:22,3:23,4:24,6:25}[e.theme]||26):e.id===18?25:e.id;
  const corpse=e.kind!=='die'?null:e.id===1?'death'+(facing===3?'PL':'P'):'death'+variant;
  return {...e,corpse,burst:(e.crushed?'crushBurst':'burst')+f};
 });
}
if(typeof module!=='undefined')module.exports={battleVisualFrames};
