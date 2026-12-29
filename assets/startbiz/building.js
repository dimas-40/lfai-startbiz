import * as T from 'three/webgpu';
function studio(){
 const w=256,h=128,map=new Uint16Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=x/w,v=y/h,i=4*(y*w+x);
  const strip=(cx,cy,a,b)=>Math.exp(-(((u-cx)/a)**6+((v-cy)/b)**6));
  const soft=strip(.2,.7,.068,.19)*3+strip(.82,.65,.088,.3)*2.65+strip(.509,.68,.047,.132)*5.6;
  const pin=strip(.33,.53,.011,.29)*7+strip(.68,.38,.012,.27)*5+strip(.92,.60,.022,.4)*11+strip(.433,.47,.031,.26)*6+strip(.22,.18,.20,.018)*3;
  const cool=strip(.61,.49,.043,.29)*1.6+strip(.08,.56,.041,.3)*3;
  const base=.022+v**3*.42;
  [base+soft+pin+cool*.13,base*1.25+soft*.975+pin*.93+cool*.93,base*1.2+soft*.93+pin*.84+cool*.82,1].forEach((n,j)=>map[i+j]=T.DataUtils.toHalfFloat(n));
 }
 const env=new T.DataTexture(map,w,h,T.RGBAFormat,T.HalfFloatType);
 env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;
 return env;
}

const pi=Math.PI,tau=2*pi;
let seed=2043;
function random(){seed=seed*16807%2147483647;return seed/2147483647}
const ease=v=>v<0?0:v>1?1:v*v*(3-2*v);
function surface(w,h,paint){
 const sheet=document.createElement('canvas');sheet.width=w;sheet.height=h;
 paint(sheet.getContext('2d'),w,h);
 const tex=new T.CanvasTexture(sheet);
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 return tex;
}

// Architectural model in metres at 1:3 scale. Only the three slabs move.
// Repeated furniture, slats and geometry are instanced per level and finish.
function mesh(parent,geometry,material,x=0,y=0,z=0){
 const o=new T.Mesh(geometry,material);o.position.set(x,y,z);parent.add(o);return o;
}
function panel(g,m,w,h,x,y,z,turn=0){
 const p=mesh(g,new T.PlaneGeometry(w,h),m,x,y,z);p.rotation.y=turn;return p;
}
function ground(g,m,w,h,x,y,z){
 const p=panel(g,m,w,h,x,y,z);p.rotation.x=-pi/2;return p;
}
function slab(g,m,width,depth,height,y,r=.12,x=0,z=0){
 const w=width/2,d=depth/2,s=new T.Shape();
 s.moveTo(-w+r,-d);s.lineTo(w-r,-d);s.quadraticCurveTo(w,-d,w,-d+r);
 s.lineTo(w,d-r);s.quadraticCurveTo(w,d,w-r,d);s.lineTo(-w+r,d);
 s.quadraticCurveTo(-w,d,-w,d-r);s.lineTo(-w,-d+r);s.quadraticCurveTo(-w,-d,-w+r,-d);
 const geo=new T.ExtrudeGeometry(s,{depth:height,curveSegments:8,bevelSize:.009,bevelThickness:.009,bevelSegments:2});
 geo.rotateX(-pi/2);return mesh(g,geo,m,x,y,z);
}
function standard(color,metalness=.05,roughness=.58,other={}){
 return new T.MeshStandardMaterial({color,metalness,roughness,...other});
}
function paint(map){return new T.MeshBasicMaterial({map,toneMapped:false,transparent:true,depthWrite:false})}
function label(text,font,color,w=1024,h=192){
 return surface(w,h,(c)=>{
  c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.font=font;
  c.shadowColor='#f7ad56';c.shadowBlur=6;c.fillText(text,w/2,h*.51,w*.96);
 });
}
function relief(){
 const square=new T.BoxGeometry(),rod=new T.CylinderGeometry(1,1,1,14),leaf=new T.IcosahedronGeometry(1,0);
 const pools=new Map(),unit=new T.Object3D();
 function put(geometry,finish,x,y,z,a,b,c,color,ry=0,rz=0){
  unit.position.set(x,y,z);unit.scale.set(a,b,c);unit.rotation.set(0,ry,rz);unit.updateMatrix();
  if(!pools.has(finish))pools.set(finish,new Map());
  const set=pools.get(finish);
  if(!set.has(geometry))set.set(geometry,[]);
  set.get(geometry).push([unit.matrix.clone(),color]);
 }
 return {
  block:(...args)=>put(square,...args),
  post:(m,x,y,z,r,h,col,lean)=>put(rod,m,x,y,z,r,h,r,col,0,lean),
  leaf:(...args)=>put(leaf,...args),
  bake(group){
   for(const [mat,set] of pools)for(const [geo,rows] of set){
    const model=new T.InstancedMesh(geo,mat,rows.length);
    rows.forEach(([matrix,tint],i)=>{
     model.setMatrixAt(i,matrix);
     if(tint!==undefined)model.setColorAt(i,new T.Color(tint));
    });
    group.add(model);
   }
   pools.clear();
  }
 };
}
function library(c,w,h){
 const colors=['#6b3521','#d39b58','#e1b982','#704531','#7c6a44','#9f5541','#305246','#75573c','#d19d64'];
 c.fillStyle='#271e13';c.fillRect(0,0,w,h);
 for(let i=0;i<6;i++){
  const y=(i+1)*h/6;
  for(let x=0;x<w;){
   const b=9+random()*18,l=81+random()*47;
   c.fillStyle=colors[Math.floor(random()*colors.length)];
   c.fillRect(x,y-l,b,l);c.fillStyle='#fff0c0aa';c.fillRect(x+1,y-l+8,b-3,3);c.fillRect(x+1,y-14,b-3,2);
   c.fillStyle='#28160688';c.fillRect(x,y-l,2,l);x+=b+1;
  }
  const g=c.createLinearGradient(0,y-h/6,0,y);
  g.addColorStop(0,'#110b09ba');g.addColorStop(.6,'#f0a72f30');g.addColorStop(.94,'#30140533');g.addColorStop(1,'#120806aa');
  c.fillStyle=g;c.fillRect(0,y-h/6,w,h/6);
  c.fillStyle='#bd8245';c.fillRect(0,y-12,w,8);
 }
 for(let x=0;x<=w;x+=w/10){c.fillStyle='#412717';c.fillRect(x,0,13,h);c.fillStyle='#c79557';c.fillRect(x+10,0,5,h)}
}
function glass(c,w,h){
 const g=c.createLinearGradient(0,0,w,h*.64);
 for(const [t,v] of [[0,'#a0faea33'],[.13,'#488e9633'],[.28,'#c4f9ff47'],[.285,'#05453e20'],[.49,'#fffacf14'],[.51,'#feffe53a'],[.66,'#8bd7ea38'],[.67,'#57cfdd22'],[1,'#1c6c7826']])g.addColorStop(t,v);
 c.fillStyle=g;c.fillRect(0,0,w,h);
 const b=c.createLinearGradient(0,0,0,h);
 b.addColorStop(0,'#082827b0');b.addColorStop(.25,'#ffe7aa10');b.addColorStop(1,'#00383372');c.fillStyle=b;c.fillRect(0,0,w,h);
 for(let i=0;i<80;i++){c.fillStyle='#fcfff729';c.fillRect(random()*w,0,random()*1.8,h)}
}
function glow(c,w,h){
 const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
 g.addColorStop(0,'#fff8dc');g.addColorStop(.22,'#ffc26180');g.addColorStop(.65,'#ff911427');g.addColorStop(1,'#fba11500');
 c.fillStyle=g;c.fillRect(0,0,w,h);
}
function house(group){
 const brass=standard(0xeaaf64,.85,.245),oak=standard(0x764324,.07,.71);
 const frame=standard(0x112f2e,.54,.27),enamel=standard(0x0a2b29,.61,.28);
 const chalk=standard(0xdacab3),charcoal=standard(0x142b27,.09,.93),tint=standard(0xffffff,.04,.68);
 const concrete=standard(0x515b57,.08,.89),leaves=standard(0xffffff,0,.9);
 const strip=new T.MeshBasicMaterial({color:0xffe3a2,toneMapped:false});
 const books=new T.MeshBasicMaterial({map:surface(1536,896,library),toneMapped:false});
 const halo=paint(surface(128,128,glow));halo.blending=T.AdditiveBlending;
 const reflection=paint(surface(768,384,glass));
 const name=paint(label('여 울 출 판','600 144px Series','#ffe2a3'));
 const title=paint(label('Y E O U L    P R E S S','bold 101px Georgia','#fff0ba',1380));
 const mono=paint(label('L F A I','bold 136px Georgia','#ffcf82',640));
 const shadow=paint(surface(256,256,(c)=>{
  const g=c.createRadialGradient(128,128,16,128,128,128);
  for(const [x,y] of [[0,'#000'],[.59,'#000b'],[.82,'#0017135d'],[1,'#00171300']])g.addColorStop(x,y);
  c.fillStyle=g;c.fillRect(0,0,256,256);
 }));
 const {block,post,leaf,bake}=relief();
 function lantern(g,x,y,z,r){
  const light=new T.Sprite(new T.SpriteMaterial({map:halo.map,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,opacity:.36}));
  light.position.set(x,y,z);light.scale.setScalar(r);g.add(light);
 }
 function bush(x,y,z,size,count,autumn=false){
  const palette=autumn?[0xcc7129,0xfcbe53,0xbe4c17,0xe29442]:[0x365d37,0x154632,0x447336,0x8b9a49];
  for(let i=0;i<count*6;i++){
   const a=random()*tau,t=random()*2-1,r=Math.sqrt(1-t*t)*size*.82*Math.cbrt(random());
   const l=size*(.12+random()*.18);
   leaf(leaves,x+r*Math.cos(a),y+t*size*.86,z+r*Math.sin(a),l,l*.53,l*.82,palette[t<-.2?i%2:i%4],a,t*2);
  }
 }
 function tree(g,x,y,z,h,autumn){
  post(oak,x,y+h*.33,z,h*.035,h*.69);
  for(const s of [-1,1])post(oak,x+s*.065,y+h*.51,z,h*.017,h*.34,undefined,-s*.55);
  bush(x,y+h*.77,z,h*.33,97,autumn);
  ground(g,shadow,h*.97,h*.87,x,y+.01,z);
 }
 // Stone footings, brass inlay, paving, planter edges and walkway lamps.
 ground(group,shadow,8.25,6.52,0,-.36,0);
 slab(group,frame,5.61,4.21,.25,-.31,.22);
 slab(group,brass,5.645,4.245,.022,-.132,.227);
 slab(group,charcoal,5.65,4.25,.06,-.06,.23);
 for(let i=-7;i<=7;i++)for(let j=-5;j<=5;j++){
  if(Math.abs(i)<5&&Math.abs(j)<3)continue;
  block(tint,i*.367,.012,j*.374,.36,.022,.366,[0x435650,0x51665a,0x41534a,0x4f6059][Math.floor(random()*4)]);
 }
 for(const x of [-2.28,2.28]){
  block(frame,x,.102,-.25,.69,.16,3.19);
  block(charcoal,x,.176,-.25,.6,.04,3.11);
  for(let i=0;i<10;i++)bush(x,.27,-1.59+.296*i,.166,10);
  for(const z of [-1.24,.07,1.04])tree(group,x,.2,z,z===1.04?1.04:1.47,z===.07&&x>0);
 }
 for(const x of [-2.42,2.42]){
  post(frame,x,.38,1.695,.033,.7);
  post(brass,x,.7,1.695,.063,.055);
  post(strip,x,.79,1.695,.07,.142);
  post(frame,x,.86,1.695,.096,.026);
  lantern(group,x,.783,1.695,.56);ground(group,halo,.91,.73,x,.03,1.695);
 }
 for(let j=0;j<3;j++){
  block(concrete,0,.038+j*.034,1.735-j*.185,1.27,.038+j*.063,.25);
  block(brass,0,.056+j*.065,1.864-j*.185,1.268,.009,.014);
 }
 for(const s of [-1,1]){
  block(frame,1.42*s,.14,1.434,1.05,.22,.36);
  for(let i=-2;i<=2;i++)bush((1.427+i*.18)*s,.345,1.435,.155,12);
 }
 panel(group,mono,1,.179,0,-.181,2.119);
 bake(group);

 const blueprint=standard(0xffffff,0,.75,{map:surface(1024,668,(c,w,h)=>{
  c.fillStyle='#13443f';c.fillRect(0,0,w,h);
  c.strokeStyle='#e1f9cd25';c.lineWidth=1;
  for(let i=0;i<1024;i+=32){c.beginPath();c.moveTo(i,0);c.lineTo(i,h);c.moveTo(0,i);c.lineTo(w,i);c.stroke()}
  c.strokeStyle='#f0cea5';c.lineWidth=4;
  for(const box of [[24,24,976,620],[84,86,784,490],[121,125,212,236],[365,123,271,231],[673,126,146,226],[180,455,549,80]])c.strokeRect(...box);
  for(let i=0;i<10;i++)c.fillRect(904,91+i*22,62,12);
  c.fillStyle='#edd3a7';c.font='bold 37px Georgia';c.fillText('Y E O U L    /    P R E S S',90,627);
 })});
 const levels=[];
 const height=1.13;
 for(let k=0;k<3;k++){
  const floor=new T.Group();levels.push(floor);group.add(floor);
  const setback=k===2?.25:0,w=3.68-setback*2,d=2.41-setback*1.2;
  const x=w/2,z=d/2;
  floor.position.set(0,.115+height*k,-.154);
  slab(floor,frame,4.04,2.77,.102,-.035,.206);
  slab(floor,brass,4.06,2.8,.026,.054,.212);
  slab(floor,oak,3.862,2.61,.022,.089,.159);
  // Warm book spines along both walls, visible through the curtain wall.
  panel(floor,books,w-.06,.816,0,.537,-z+.066);
  panel(floor,books,w-.06,.827,0,.536,-z-.015,pi);
  block(oak,0,.53,-z+.01,w,.82,.042);
  block(chalk,x*.59,.53,-z*.37,.1,.828,z*1.08);
  panel(floor,books,z*1.08,.808,x*.59-.053,.533,-z*.37,-pi/2);
  for(let i=-2;i<=2;i++){
   const xp=i*(w-.3)/6;
   post(brass,xp,.836,-.08,.008,.24);
   post(strip,xp,.723,-.08,.057,.068);
   lantern(floor,xp,.70,-.08,.27);
  }
  for(const s of [-1,1]){
   for(let j=0;j<4;j++){
    block(brass,s*x,.535,-z+2*z*j/4,.048,.866,.045);
    block(frame,s*(x-.016),.535,-z+2*z*j/4+.027,.057,.873,.033);
   }
   panel(floor,reflection,d,.853,s*(x+.034),.54,0,s*pi/2);
   block(brass,s*(x+.014),.17,0,.06,.05,d);
   block(strip,s*(x+.026),.913,0,.035,.023,d);
  }
  for(let i=0;i<=8;i++){
   const dx=w*(i/8-.5);
   block(frame,dx,.54,z,.044,.865,.065);block(brass,dx,.54,z+.036,.018,.867,.014);
   if(i%2===0)block(frame,dx,.54,-z-.038,.054,.867,.052);
  }
  panel(floor,reflection,w,.853,0,.54,z+.02);
  panel(floor,reflection,w,.853,0,.54,-z-.044,pi);
  block(brass,0,.163,z+.012,w,.042,.052);
  block(strip,0,.913,z+.013,w,.019,.037);
  // Each floor has its own interior plan and a differently placed oak screen.
  if(k===0){
   for(const s of [-1,1]){
    const px=s*1.12;
    panel(floor,books,1.25,.475,px,.37,z-.108);
    block(oak,px,.33,z-.18,1.25,.395,.098);
    block(brass,px,.622,z-.16,1.3,.036,.24);
    block(frame,s*.33,.54,z+.044,.048,.85,.083);
    block(brass,s*.081,.488,z+.06,.018,.19,.038);
   }
   block(frame,0,.533,z+.047,.022,.855,.029);
   ground(floor,halo,1.68,.84,0,.125,z-.31);
  }else{
   const desk=k===2?1.82:1.21;
   block(oak,-.21,.437,.27,desk,.065,.53);
   for(const side of [-1,1]){
    block(frame,-.21+side*(desk*.5-.1),.288,.27,.061,.298,.428);
    for(let i=-1;i<=1;i++){
     const dx=-.2+i*(desk-.21)/2;
     const zi=.27+side*.344;
     block(enamel,dx,.301,zi,.238,.075,.235);
     block(frame,dx,.422,zi+side*.084,.238,.238,.048);
     post(brass,dx,.214,zi,.024,.178);
     block(chalk,dx,.49,.27,.149,.023,.192);
     if(k===1&&side===1){
      block(frame,dx,.622,.29,.296,.196,.029);
      block(brass,dx,.54,.29,.021,.115,.022);
     }
    }
   }
  }
  const side=k===1?-1:1;
  for(let i=0;i<11;i++){
   block(oak,side*(x-.115-i*.058),.542,z+.061,.033,.872,.088);
   block(brass,side*(x-.105-i*.058),.542,z+.11,.011,.87,.01);
  }
  for(let i=0;i<10;i++)block(oak,side*x,.534,-z+.045+i*.065,.072,.86,.034);
  slab(floor,frame,w+.246,d+.232,.166,.964,.125);
  slab(floor,brass,w+.258,d+.245,.023,.967,.126);
  slab(floor,brass,w+.252,d+.24,.016,1.118,.126);
  if(k<2)ground(floor,blueprint,w+.123,d+.111,0,1.148,0);
  for(let j=-2;j<=2;j++){
   const px=j*.624;
   panel(floor,halo,.7,.514,px,.825,z-.04);
   ground(floor,halo,.99,.95,px,.117,z-.552);
  }
  for(const end of [-1,1]){
   ground(floor,shadow,.727,2.44,end*(x-.121),.121,0);
   ground(floor,shadow,w+.4,.564,0,.123,end*(z-.056));
  }
  if(k>0){
   block(oak,-.588,.396,-.3,1.22,.55,.173);
   panel(floor,books,1.225,.52,-.588,.393,-.21);
   block(brass,-.588,.684,-.3,1.25,.028,.25);
  }

  block(strip,0,.946,z+.085,w+.072,.02,.04);
  block(oak,0,.933,0,w,.034,d);
  for(let i=-2;i<=2;i++)block(strip,.68*i,.889,z-.049,.254,.021,.031);
  if(k===0){
   const canopy=z+.21;
   block(enamel,0,1.028,canopy,1.93,.311,.144);
   block(brass,0,.875,canopy,1.96,.022,.193);
   panel(floor,name,1.56,.248,0,1.03,canopy+.075);
   lantern(floor,0,.865,canopy+.08,.32);
  }
  if(k===1){
   panel(floor,title,1.37,.138,0,1.046,z+.13);
  }
  if(k===2){
   slab(floor,enamel,w+.19,d+.17,.057,1.14,.14);
   slab(floor,brass,w+.1,d+.08,.02,1.195,.125);
   slab(floor,frame,w+.049,d+.023,.018,1.217,.12);
   const glassTop=standard(0x0d3331,.73,.155);
   block(glassTop,-.125,1.272,0,1.64,.06,1.16);
   for(let i=0;i<=7;i++)block(brass,-.95+i*.236,1.31,0,.019,.012,1.168);
   for(const s of [-1,1])block(brass,-.125,1.31,.572*s,1.67,.017,.022);
   for(const s of [-1,1]){
    block(enamel,1.216*s,1.319,0,.39,.15,1.65);
    for(let j=0;j<7;j++)bush(1.216*s,1.436,j*.218-.667,.131,14);
   }
   for(const s of [-1,1]){
    block(brass,0,.413,1.316*s,3.91,.027,.023);
    block(brass,s*1.951,.413,0,.023,.027,2.633);
    for(let j=-5;j<=5;j++)block(frame,j*.386,.261,1.316*s,.017,.317,.014);
    for(let j=-3;j<=3;j++)block(frame,1.951*s,.261,j*.368,.014,.317,.018);
   }
  }
  bake(floor);
 }
 return levels;
}

export async function exhibit(host,paused,select,fallback){
 const renderer=new T.WebGPURenderer({alpha:true,antialias:true});
 await Promise.all([renderer.init(),document.fonts.load('600 42px Series','여울출판'),document.fonts.load('500 40px Studio','여울출판')]);
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=.91;
 renderer.setClearColor(0,0);
 const canvas=renderer.domElement;
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-4,4,3,-3,.1,60);
 cam.position.set(0,5.69,11.8);cam.lookAt(0,1.63,0);
 scene.environment=studio();scene.environmentIntensity=.41;
 const key=new T.DirectionalLight(0xffe2b0,1.34);
 key.position.set(4,8,3);scene.add(key);
 const rim=new T.DirectionalLight(0x96edff,2.28);
 rim.position.set(-6,3,-4);scene.add(rim);
 const building=new T.Group();scene.add(building);
 const floors=house(building);
 const home=.565;
 let yaw=home,goal=home,drag,clock=0,lift=0,target=0,visible=true,raf,last=0,failed=false;
 let redraw=true;
 let slow=0,ratio=1;
 function fail(){
  if(failed)return;
  failed=true;canvas.remove();renderer.dispose();fallback();
 }
 renderer.onDeviceLost=fail;
 canvas.addEventListener('webglcontextlost',fail,{once:true});
 function draw(){
  const sway=paused?0:Math.sin(clock*.45);
  building.rotation.y=yaw+.20*sway;
  building.scale.setScalar(1-lift*.173);
  building.position.y=-lift*.43;
  floors.forEach((floor,i)=>{floor.position.y=.115+i*(1.13+.78*lift)});
  scene.environmentRotation.y=.16+.27*sway;
  try{renderer.render(scene,cam)}catch(e){console.warn('Model renderer',e.message);fail()}
 }
 function schedule(){
  if(!failed&&visible&&!document.hidden&&!raf)raf=requestAnimationFrame(frame);
 }
 function frame(now){
  raf=0;
  if(failed||!visible||document.hidden)return;
  const dt=Math.min((now-last)*.001,.1);
  if(redraw||dt>((Math.abs(target-lift)>.0001||drag) ? .015 : .032)){
   // After sustained missed frames, spare the actor and input loop some GPU time.
   if(last&&dt>.073&&ratio>.78){
    if(++slow>=14){ratio=Math.max(.76,ratio*.8);renderer.setPixelRatio(ratio);slow=0}
   }else slow=Math.max(0,slow-1);
   if(!paused)clock+=dt;
   lift+=(target-lift)*(1-Math.exp(-7*dt));
   yaw+=(goal-yaw)*(1-Math.exp(-18*dt));
   last=now;redraw=false;draw();
  }
  if(!paused||Math.abs(target-lift)>.0001||Math.abs(goal-yaw)>.0001)schedule();
 }
 function invalidate(){redraw=true;schedule()}
 function resize(){
  if(failed)return;
  const w=host.clientWidth,h=host.clientHeight;
  if(!w||!h)return;
  const aspect=w/h,v=Math.max(6.12,7.77/aspect);
  cam.top=v/2;cam.bottom=-v/2;cam.left=-v*aspect/2;cam.right=-cam.left;cam.updateProjectionMatrix();
  ratio=Math.min(devicePixelRatio,2,Math.sqrt(1250000/(w*h)));
  renderer.setPixelRatio(ratio);
  renderer.setSize(w,h,false);invalidate();
 }
 host.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  drag={id:e.pointerId,x:e.clientX,top:e.clientY,y:goal};host.setPointerCapture(e.pointerId);
 };
 host.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  goal=drag.y+(e.clientX-drag.x)*5/host.clientWidth;invalidate();
 };
 const ray=new T.Raycaster();
 host.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId||Math.hypot(e.clientX-drag.x,e.clientY-drag.top)>5)return;
  const b=host.getBoundingClientRect();
  ray.setFromCamera(new T.Vector2((e.clientX-b.x)*2/b.width-1,1-(e.clientY-b.y)*2/b.height),cam);
  const hit=ray.intersectObjects(floors,true)[0];
  if(hit){const ix=floors.indexOf(hit.object.parent);if(ix>=0)select(ix)}
 };
 host.onlostpointercapture=()=>drag=null;
 host.onkeydown=e=>{
  if(['1','2','3'].includes(e.key)){e.preventDefault();select(Number(e.key)-1);return}
  if(!['ArrowLeft','ArrowRight','Home'].includes(e.key))return;
  e.preventDefault();goal=e.key==='Home'?home:goal+(e.key==='ArrowLeft'?-1:1)*.22;invalidate();
 };
 new ResizeObserver(resize).observe(host);
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;invalidate()}).observe(host);
 document.addEventListener('visibilitychange',invalidate);
 resize();draw();
 if(failed)throw Error('Unable to show building');
 host.append(canvas);host.dataset.engine=renderer.backend.isWebGPUBackend?'WebGPU':'WebGL2';
 return {
  pause(stop){paused=stop;invalidate()},
  reset(){goal=home;yaw=home;clock=0;invalidate()},
  expand(on,instant=false){
   target=on?1:0;
   if(instant||paused)lift=target;
   invalidate();
  }
 };
}
