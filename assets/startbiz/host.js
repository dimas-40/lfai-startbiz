import {ensemble} from './ensemble.js';
import {articulation} from './diction.js';
const lines={
  "intro": "작은 출판사를 하나 세워 볼까요? 회사 이름부터, 직접 확인할 부분까지 함께 살펴보겠습니다.",
  "open": "층을 나누어 보았습니다. 아래층부터, 회사의 이름과 서류, 그리고 마지막 확인을 맡습니다.",
  "plan": "첫 번째는 회사의 이름입니다. 여울출판이라는 이름이 적힌 카드를 골라 주세요.",
  "papers": "두 문서를 나란히 놓고 보세요. 회사 이름이 서로 같을까요?",
  "hold": "표기가 다르면 잠시 멈추세요. 원본을 확인한 뒤 다시 비교하시면 됩니다.",
  "review": "마지막은 본인 차례입니다. 납입과 전자 서명, 제출은 직접 확인하고 진행하세요.",
  "done": "연습을 마쳤습니다. 방금 확인한 내용을 메모로 가져가세요.",
  "how": "서식 초안은 내 비서와 함께 살펴보고, 화면의 버튼은 내가 직접 누르는 방식입니다.",
  "portal": "실제 신청을 시작하기 전에는 공식 사이트에서 최신 안내를 확인하세요.",
  "dance": "회사에 첫 불이 켜졌네요. 잠시 축하하는 시간을 가질까요?"
};
const gestures={intro:'welcome',open:'present',plan:'offer',papers:'present',hold:'wonder',review:'agree',done:'bow',how:'offer',portal:'bow'};
const dances=['charleston_fancy','moonwalk','salsa1'],idle='UAL_Idle_Loop';
const channels=['jawOpen','mouthFunnel','mouthStretch_L','mouthStretch_R','mouthPress_L','mouthPress_R','mouthSmile_L','mouthSmile_R','browInnerUp_L','browInnerUp_R'];
const $=selector=>document.querySelector(selector);
const guide=$('#guide'),caption=$('#spoken'),listen=$('#listen'),turn=$('#turnHost');
const motion=$('#motion'),reduced=matchMedia('(prefers-reduced-motion:reduce)');
const files=new Map();
let paused=reduced.matches,started=false,voice=false,part='',angle=-.12,zoom=1,preferred='';
let poseId=0,back,follow,layoutFrame,step=0,ctx,source,track,stamp,lip,utterance=0,expire;
function hidden(){return guide.hidden||document.hidden||!!$('dialog[open],textarea:focus')}
const actor=ensemble($('#artist'),engine=>{
 guide.dataset.engine=engine;guide.classList.add('ready');
 redraw();
 actor.yaw(angle);actor.zoom(zoom,'full');
 actor.suspend(hidden());
 if(hidden())return;
 if(source&&track){actor.lips(track);actor.clock(Math.max(0,ctx.currentTime-stamp))}
 if(preferred)perform(preferred,true);
 else if(!paused)perform(gestures[part]);
 if(!navigator.connection?.saveData)actor.warm('m_walk');
},()=>{
 started=false;guide.dataset.engine='portrait';guide.classList.remove('ready','solo');
 preferred='';
});
function start(){
 if(started||hidden())return;
 started=true;actor.start();
}
function perform(action,explicit=false){
 if(!action||hidden()||paused&&!explicit)return;
 const token=++poseId;
 clearTimeout(back);
 if(action!==idle)actor.suspend(false);
 else redraw();
 if(!actor.ready)return;
 function finish(){
  if(token!==poseId)return;
  preferred='';guide.classList.remove('solo');
  if(action!==idle)perform(idle,true);
  if(paused&&!source)redraw();
 }
 actor.act(action).then(seconds=>{
  if(token!==poseId)return;
  guide.dataset.gesture=action;
  if(action!==idle&&action!=='m_walk')back=setTimeout(finish,Math.max(400,(seconds||4)*1000-70));
 }).catch(finish);
}
function load(id){
 if(!files.has(id))files.set(id,fetch(new URL('voice/'+id+'.mp3',import.meta.url))
 .then(r=>{if(!r.ok)throw Error('voice');return r.arrayBuffer()})
 .then(data=>ctx.decodeAudioData(data)).then(audio=>{
   const frames=articulation(audio,lines[id]).map(([j,r,w,p,s,b])=>[j,r,w,w,p,p,s,s,b,b]);
   return {audio,track:{fps:30,channels,frames}};
 }).catch(e=>{files.delete(id);throw e}));
 return files.get(id);
}
function stop(){
 utterance++;clearTimeout(expire);cancelAnimationFrame(lip);
 if(source){source.onended=null;source.stop();source.disconnect();source=null}
 track=null;actor.lips(null);caption.hidden=true;guide.classList.remove('talking');
 delete guide.dataset.speaking;
 if(paused&&!preferred)redraw();
}
function tick(){
 if(!source)return;
 actor.clock(Math.max(0,ctx.currentTime-stamp));lip=requestAnimationFrame(tick);
}
async function speak(id){
 stop();
 if(hidden()||!voice)return;
 const token=utterance;
 caption.textContent=lines[id];caption.hidden=false;guide.classList.add('talking');
 try{
  ctx??=new AudioContext();
  const [,take]=await Promise.all([ctx.resume(),load(id)]);
  if(utterance!==token||hidden())return;
  source=ctx.createBufferSource();source.buffer=take.audio;source.connect(ctx.destination);
  track=take.track;stamp=ctx.currentTime+.04;
  source.onended=()=>{if(utterance===token)stop()};
  guide.dataset.speaking=id;source.start(stamp);
  actor.suspend(false);actor.lips(track);tick();
 }catch{
  if(utterance===token)expire=setTimeout(stop,4400);
 }
}
function current(){
 const center=innerHeight*.46;
 if(innerHeight+scrollY>=document.documentElement.scrollHeight-4||$('#portal').getBoundingClientRect().top<center)return 'portal';
 if($('#how').getBoundingClientRect().top<center)return 'how';
 if(!$('#summary').hidden&&$('#summary').getBoundingClientRect().top<center)return 'done';
 if($('#practice').getBoundingClientRect().top<center)return $('#sheet article:not([hidden])').id;
 return $('#expand').getAttribute('aria-pressed')==='true'?'open':'intro';
}
function cue(id,repeat=false){
 if(id===part&&!repeat)return;
 part=id;guide.dataset.section=id;
 if(hidden())return;
 if(preferred&&paused)perform(idle,true);
 preferred='';guide.classList.remove('solo');
 perform(gestures[id]);speak(id);
}
function layout(){
 layoutFrame=0;
 const spike=$('#spike').getBoundingClientRect(),slot=$('#guidePlace').getBoundingClientRect();
 const mobile=innerWidth<=720;
 const h=mobile?Math.min(234,innerWidth*.47):Math.min(395,innerWidth*.218);
 const dock=slot.top<90||(scrollY>55&&spike.top<innerHeight*.42);
 const artist=$('#artist');
 const previous=!paused&&guide.classList.contains('dock')!==dock?artist.getBoundingClientRect():null;
 guide.classList.toggle('dock',dock);
 const desk=$('#desk').getBoundingClientRect();
 const inline=mobile&&dock&&desk.top>=64&&desk.bottom<=innerHeight;
 guide.classList.toggle('inline',inline);
 if(inline)guide.style.setProperty('--desk',desk.top+'px');
 if(!dock){
  const x=mobile?(innerWidth-$('#buttons').offsetWidth)/2:slot.left;
  for(const [k,v] of Object.entries({top:slot.top,left:x,x:spike.left,y:spike.top,h,w:h*.87}))guide.style.setProperty('--'+k,v+'px');
 }
 if(previous&&previous.width){
  const after=artist.getBoundingClientRect();
  const dx=previous.left-after.left+(previous.width-after.width)/2,dy=previous.bottom-after.bottom;
  if(Math.abs(dx)+Math.abs(dy)>15)artist.animate([{translate:dx+'px '+dy+'px'},{translate:'0px 0px'}],{duration:460,easing:'ease-out'});
 }
}
// A stage resize clears its drawing buffer even when motion is paused.
let settle;
function redraw(){
 if(!actor.ready||!paused||hidden())return;
 actor.suspend(false);clearTimeout(settle);
 settle=setTimeout(()=>{if(paused&&!source&&!preferred)actor.suspend(true)},450);
}
new ResizeObserver(redraw).observe($('#artist'));
function place(){if(!layoutFrame)layoutFrame=requestAnimationFrame(layout)}
function moving(){
 place();
 if(hidden())return;
 if(!guide.classList.contains('moving')){
  guide.classList.remove('solo');preferred='';
  guide.classList.add('moving');
  if(!paused){actor.yaw(-.85);perform('m_walk')}
 }
 clearTimeout(follow);
 follow=setTimeout(()=>{
  guide.classList.remove('moving');actor.yaw(angle);
  if(hidden()||preferred)return;
  const next=current();
  if(next!==part)cue(next);else perform(idle);
 },240);
}
function sound(on){
 voice=on;
 listen.setAttribute('aria-pressed',String(on));
 listen.querySelector('span').textContent=on?'안내 끄기':'안내 듣기';
 if(on){start();cue(current(),true)}else stop();
 place();
}
listen.onclick=()=>sound(!voice);
$('#dance').onclick=()=>{
 start();guide.classList.add('solo');
 preferred=dances[step++%dances.length];perform(preferred,true);
 if(voice)speak('dance');
};
function visibility(){
 const inactive=hidden();
 if(inactive){
  clearTimeout(follow);guide.classList.remove('moving');stop();
 }
 actor.suspend(inactive||paused&&!preferred);
 if(!inactive&&!preferred){layout();redraw();if(!paused)perform(idle)}
}
$('#fold').onclick=()=>{
 sound(false);guide.hidden=true;$('#bringBack').hidden=false;
 preferred='';guide.classList.remove('solo');visibility();$('#bringBack').focus({preventScroll:true});
};
$('#bringBack').onclick=()=>{
 guide.hidden=false;$('#bringBack').hidden=true;start();visibility();cue(current(),true);listen.focus({preventScroll:true});
};
const fingers=new Map();
function span(){
 const [a,b]=[...fingers.values()];return a&&b?Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY):0;
}
let moved=false,origin,lastTap=0;
turn.onpointerdown=e=>{
 start();turn.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e);
 if(fingers.size===1){origin=e;moved=false}else moved=true;
};
turn.onpointermove=e=>{
 const prev=fingers.get(e.pointerId);if(!prev)return;
 const before=span();fingers.set(e.pointerId,e);
 if(Math.hypot(e.clientX-origin.clientX,e.clientY-origin.clientY)>5)moved=true;
 if(!moved)return;
 redraw();
 if(before>0){
  zoom=Math.max(1,Math.min(3.2,zoom*span()/before));actor.zoom(zoom,'full');
 }else{angle+=(e.clientX-prev.clientX)*.023;actor.yaw(angle)}
};
turn.onlostpointercapture=e=>fingers.delete(e.pointerId);
turn.onpointerup=turn.onpointercancel=e=>fingers.delete(e.pointerId);
turn.onclick=e=>{
 if(e.detail&&moved)return;
 redraw();
 const now=performance.now();
 if(e.detail&&lastTap&&now-lastTap<380){
  angle=-.12;zoom=1;actor.yaw(angle);actor.zoom(zoom,'full');lastTap=0;
 }else{sound(true);lastTap=now}
};

addEventListener('chapter',e=>cue(e.detail,true));
addEventListener('scroll',moving,{passive:true});
addEventListener('resize',place);
new ResizeObserver(place).observe($('.hero-grid'));
document.fonts.ready.then(place);
document.addEventListener('visibilitychange',visibility);
for(const event of ['focusin','focusout'])document.addEventListener(event,e=>{if(e.target.matches('textarea'))queueMicrotask(visibility)});
new MutationObserver(visibility).observe($('#install'),{attributes:true,attributeFilter:['open']});
function syncPause(){
 paused=motion.getAttribute('aria-pressed')==='true';
 $('.hero').classList.toggle('still',paused);
 if(paused&&!preferred){clearTimeout(back);++poseId;actor.cancel()}
 actor.suspend(hidden()||paused&&!source&&!preferred);
}
motion.addEventListener('rotation',syncPause);
syncPause();
layout();cue(current());
if(!navigator.connection?.saveData)start();
