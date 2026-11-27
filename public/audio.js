// Original synthesized suspense and cues; audio starts only from a screen tap.
let context,enabled=false,muted=false,lastPulse=-1,lastBeep='',lastPhase='',bed=[];
function tone(hz,seconds,volume=.07,type='sine'){
  if(!context||context.state!=='running')return;
  const o=context.createOscillator(),g=context.createGain(),t=context.currentTime;
  o.type=type;o.frequency.value=hz;g.gain.setValueAtTime(0,t);
  g.gain.linearRampToValueAtTime(volume,t+.025);
  g.gain.exponentialRampToValueAtTime(.0001,t+seconds);
  o.connect(g).connect(context.destination);o.start(t);o.stop(t+seconds+.05);
  o.onended=()=>{o.disconnect();g.disconnect()};
}
function stopBed(){
  for(const {osc,gain} of bed){
    const t=context.currentTime;gain.gain.cancelScheduledValues(t);
    gain.gain.setTargetAtTime(.0001,t,.08);osc.stop(t+.4);
  }
  bed=[];
}
function startBed(){
  if(bed.length)return;
  // Sustained, audible midrange minor chord, under a repeating arpeggio.
  for(const hz of [220,261.63,329.63]){
    const osc=context.createOscillator(),gain=context.createGain();
    osc.type='triangle';osc.frequency.value=hz;
    gain.gain.setValueAtTime(0,context.currentTime);
    gain.gain.linearRampToValueAtTime(.045,context.currentTime+.5);
    osc.connect(gain).connect(context.destination);osc.start();
    osc.onended=()=>{osc.disconnect();gain.disconnect()};
    bed.push({osc,gain});
  }
}
export async function enableSound(){
  if(muted)return false;
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)throw Error('Audio unavailable in this browser');
  context??=new Audio();
  const wasRunning=enabled&&context.state==='running';
  await context.resume();
  enabled=context.state==='running';
  if(!enabled)throw Error('Tap Sound again to enable audio');
  if(!wasRunning){tone(523.25,.35,.12);tone(783.99,.5,.07)}
  return enabled;
}
export async function toggleSound(){
  if(enabled&&context?.state==='running'){muted=true;enabled=false;stopBed();await context.suspend();return false}
  muted=false;return enableSound();
}
export function audioState(s,seconds){
  if(!enabled||context?.state!=='running')return;
  if(s.paused){stopBed();return}
  const music=s.phase==='open'&&s.question&&s.question.timerSeconds-seconds<10;
  if(music)startBed();else stopBed();
  const pulse=Math.floor(context.currentTime/.6);
  if(music&&pulse!==lastPulse){
    lastPulse=pulse;
    tone([440,523.25,659.25,523.25,440,493.88,587.33,493.88][pulse%8],.55,.08,'triangle');
  }
  if(s.phase==='reveal'&&lastPhase==='countdown'){
    // Original bright resolution: bass plus a layered major chord.
    tone(130.81,1.5,.13,'triangle');
    [261.63,329.63,392,523.25].forEach(hz=>tone(hz,1.8,.085,'triangle'));
  }
  lastPhase=s.phase;
  if(s.phase==='open'&&seconds<=10&&seconds>0){
    const key=s.q+':'+s.deadline+':'+seconds;
    if(lastBeep!==key){lastBeep=key;tone(seconds<=3?880:660,.18,.14)}
  }
  if(s.phase==='countdown'&&seconds>0){
    const key='reveal:'+s.q+':'+s.deadline+':'+seconds;
    if(lastBeep!==key){lastBeep=key;tone([0,880,659.25,440][Math.min(seconds,3)],.45,.16,'triangle');tone(110,.3,.12)}
  }
}
