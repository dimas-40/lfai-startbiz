// The study uses the publisher's own transparent, rigged stage. Only the
// released suit and head can replace the first-frame portrait.
const root='/lfai-webgl/stage/';
const gestures=new Set(['welcome','offer','present','wonder','agree','bow']);
const actions=new Set(['UAL_Idle_Loop','m_walk','m_run','charleston_fancy','salsa1','moonwalk']);
const files=new Map();
export function ensemble(node,ready,fail){
 let frame,actor,probe,ticket=0,epoch=0;
 const takes=new Map();
 function clear(){
   clearInterval(probe);
   frame?.remove();frame=actor=null;
   takes.clear();ticket++;epoch++;
 }
 function start(gl=false){
   clear();
   const current=epoch;
   frame=document.createElement('iframe');
   frame.src=root+'?embed=actor&set=clear&style=speech&suit=001&v=58'+(gl?'&webgl=1':'');
   frame.title='LFAI 법인 설립 안내 3D 무대';frame.tabIndex=-1;
   frame.setAttribute('aria-hidden','true');frame.referrerPolicy='no-referrer';
   frame.allow="microphone 'none'; camera 'none'";
   node.insertBefore(frame,node.querySelector('button'));
   const until=performance.now()+49000;
   probe=setInterval(()=>{
     if(current!==epoch)return;
     try{
       const w=frame.contentWindow;
       const status=w.document.documentElement?.dataset.actor;
       if(w.location.pathname===root+'preview.html'||status==='fallback'||performance.now()>until)throw Error('stage unavailable');
       if(status!=='ready'||!w.__acting?.ready||!w.__suit||!w.__api?.swapMotion)return;
       const ref=new URL(w.location.href),q=ref.searchParams;
       if(ref.pathname!==root+'showroom/index.html'||q.get('layers')!=='parksy_face_v1/makeup/mk28_line'||
          q.get('glb')!=='_draft/std_mouth.glb'||q.has('mask')||q.get('bodyv')!=='cut12'||q.get('body')!=='1'||
          q.get('glasses')!=='2'||q.get('hair')!=='wave_v27')throw Error('unexpected rig');
       if(w.__suit.model!=='HEAD03'||w.__suit.outfit!=='CUT-12R'||w.__suit.kit!=='001')throw Error('unexpected actor');
       for(const el of [w.document.documentElement,w.document.body]){
         el.style.background='transparent';el.style.colorScheme='light';
       }
       clearInterval(probe);actor=w;
       actor.__api.bodyView('full');actor.__api.sway(false);
     }catch{
       clear();
       if(!gl&&navigator.onLine){start(true);return}
       fail();return;
     }
     ready(actor.__api.info().backend);
   },120);
 }
 function prepare(id){
   if(!gestures.has(id)&&!actions.has(id))throw Error('unknown take');
   if(!gestures.has(id)&&!id.startsWith('m_'))return Promise.resolve(id);
   if(!takes.has(id)){
     const win=actor;
     const path=gestures.has(id)?'performance/'+id+'.glb?v=28':'body/'+id+'_v22.glb';
     if(!files.has(id))files.set(id,fetch(root+'showroom/'+path,{credentials:'omit'})
       .then(r=>{if(!r.ok)throw Error('motion');return r.blob()})
       .catch(e=>{files.delete(id);throw e}));
     const task=files.get(id).then(async data=>{
       if(actor!==win)return;
       const file=new win.File([data],id+'.glb',{type:'model/gltf-binary'});
       await win.__api.prepareGesture(file);
       return file;
     }).catch(e=>{if(actor===win)takes.delete(id);throw e});
     takes.set(id,task);
   }
   return takes.get(id);
 }
 return {
   start, clear,
   get ready(){return !!actor},
   cancel(){ticket++},
   suspend(pause){
     if(!actor)return;
     actor.__suspendActor=pause;
     if(!pause)actor.dispatchEvent(new actor.Event('actor-resume'));
   },
   warm(id){if(actor)prepare(id).catch(()=>{})},
   async act(id){
     if(!actor)return;
     const order=++ticket;
     const take=await prepare(id);
     if(!actor||ticket!==order||!take)return;
     const duration=await actor.__api.swapMotion(take);
     if(actor&&ticket===order&&duration)return duration;
   },
   camera(view){actor?.__api.bodyView(view)},
   yaw(value){actor?.__api.yaw(value)},
   zoom(value,view){
     if(!actor)return;
     if(value===1){actor.__api.zoom(1);return}
     // Use the stage's native focal-point zoom so the eyes stay in frame.
     const target=actor.document.getElementById('c');
     const focus=view==='full'?.047:view==='upper'?.15:.45;
     target.dispatchEvent(new actor.WheelEvent('wheel',{
       clientX:actor.innerWidth/2,clientY:actor.innerHeight*focus,
       deltaY:-Math.log(value/actor.__api.getZoom())/.0015,cancelable:true
     }));
   },
   lips(track){actor?.__api.actLine(track)},
   clock(time){if(actor)actor.__lipT=time}
 };
}
