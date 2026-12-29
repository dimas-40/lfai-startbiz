const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const model=$('#model'),motion=$('#motion'),expand=$('#expand');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let scene,emblem,paused=reduced.matches,split=false;
function cue(id){dispatchEvent(new CustomEvent('chapter',{detail:id}))}
function pause(on){
 paused=on;
 motion.setAttribute('aria-pressed',String(on));
 motion.setAttribute('aria-label',on?'자동 회전 시작':'자동 회전 정지');
 motion.querySelector('path').setAttribute('d',on?'M7 4v16l12-8z':'M8 5v14M16 5v14');
 scene?.pause(on);emblem?.(on);motion.dispatchEvent(new Event('rotation'));
}
pause(paused);
motion.onclick=()=>pause(!paused);
reduced.onchange=e=>pause(e.matches);
function showFloorPlan(){
 model.classList.toggle('split',split);
 expand.setAttribute('aria-pressed',String(split));
 expand.querySelector('span').textContent=split?'사옥 모으기':'층별로 펼치기';
 $('#result').textContent=split?(scene?'원하는 층을 눌러 연습을 시작하세요':'1층 서점　·　2층 편집실　·　3층 회의실'):
    model.dataset.preview?'여울출판 사옥':'여울출판 사옥　·　좌우로 돌려 보세요';
 scene?.expand(split);
}
expand.onclick=()=>{split=!split;showFloorPlan();cue(split?'open':'intro')};
$('#reset').onclick=()=>{scene?.reset();split=false;showFloorPlan()};
$('#shortcut').onclick=()=>$('#install').showModal();
function fallback(reason){
 if(reason)console.warn('3D view unavailable',reason.message);
 scene=null;delete model.dataset.engine;
 $('#reset').hidden=motion.hidden=true;model.removeAttribute('tabindex');
 model.setAttribute('aria-label','여울출판 사옥 모형');model.dataset.preview='true';showFloorPlan();
}
const completed=new Set(),floors=all('[data-floor]'),levels=all('#sheet article');
const feedback=$('#feedback'),next=$('#next'),summary=$('#summary');
const replies=[
 ['간판 끝에 ‘사’가 붙어 있는지 다시 살펴보세요.','맞습니다. 간판에 적힌 네 글자는 ‘여울출판’입니다.'],
 ['의사록의 마지막 글자를 한 번 더 확인하세요.','의사록에 ‘사’가 한 글자 더 있습니다. 원본을 대조한 뒤 수정하도록 요청했습니다.'],
 ['화면 안내를 받더라도 최종 결정은 설립자가 직접 합니다.','맞습니다. 납입과 서명, 제출은 본인이 직접 확인합니다.']
];
let active=0;
function refresh(){
 floors.forEach((button,i)=>{
  if(active===i)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');
  button.classList.toggle('visited',completed.has(i));
  button.querySelector('i').textContent=completed.has(i)?'✓':'→';
  button.querySelector('i').setAttribute('aria-label',completed.has(i)?'완료':'열기');
  const article=levels[i];
  article.hidden=active!==i;
  for(const el of article.querySelectorAll('button')){
   el.disabled=completed.has(i);
   el.classList.toggle('correct',el.disabled&&el.dataset.answer==='right');
  }
 });
 const passed=completed.has(active);
 feedback.classList.toggle('pass',passed);
 feedback.textContent=passed?replies[active][1]:'';
 $('#progress').textContent=completed.size+' / 3 완료';
 next.hidden=!passed;
 next.textContent=completed.size===3?'준비 메모 보기 ↓':'남은 연습으로 →';
 summary.hidden=completed.size!==3;
}
function reveal(el){
 el.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});
}
function visit(index,move=false){
 active=index;refresh();
 if(move){
  reveal($('.training'));levels[index].querySelector('h3').focus({preventScroll:true});
 }
 cue(levels[index].id);
}
floors.forEach((button,i)=>button.onclick=()=>visit(i));
$('#clear').onclick=()=>{
 completed.clear();$('#saved').textContent='';visit(0);
};
all('[data-answer]').forEach(button=>button.onclick=()=>{
 if(button.dataset.answer==='wrong'){
  feedback.textContent=replies[active][0];
  if(active===1)cue('hold');
  return;
 }
 completed.add(active);refresh();
 next.focus({preventScroll:true});
 if(active===1)cue('hold');
 if(completed.size===3)cue('done');
 if(next.getBoundingClientRect().bottom>innerHeight-130)$('#sheet').scrollIntoView({block:'nearest'});
});
next.onclick=()=>{
 if(completed.size===3){
  reveal(summary);$('#summary h2').focus({preventScroll:true});cue('done');return;
 }
 visit([1,2].map(i=>(i+active)%3).find(i=>!completed.has(i)),true);
};
$('#copy').onclick=async()=>{
 const note=$('#notes');
 try{
  await navigator.clipboard.writeText(note.textContent);
  $('#saved').textContent='마크다운 메모를 복사했습니다.';
 }catch{
  const range=document.createRange();range.selectNodeContents(note);
  const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);
  $('#saved').textContent='선택된 메모에서 복사를 눌러 주세요.';
 }
};
$('#save').onclick=()=>{
 const file=URL.createObjectURL(new Blob([$('#notes').textContent+'\n'],{type:'text/markdown;charset=utf-8'}));
 const a=document.createElement('a');a.href=file;a.download='여울출판-설립연습.md';a.click();
 setTimeout(()=>URL.revokeObjectURL(file),30000);
};
if(HTMLScriptElement.supports?.('importmap')){
 import('./building.js').then(m=>m.exhibit(model,paused,i=>visit(i,true),fallback)).then(s=>{
  scene=s;s.pause(paused);if(split){s.expand(true,true);showFloorPlan()}
 }).catch(fallback);
 import('./mark.js').then(m=>m.start($('#emblem'),paused)).then(fn=>{emblem=fn;fn?.(paused)}).catch(()=>{});
}else fallback();
