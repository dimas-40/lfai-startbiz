import * as T from 'three/webgpu';

// A small virtual studio with strip lights. The environment does not require a photo.
function studio(){
  const w=256,h=128,data=new Uint16Array(w*h*4);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=i/w,v=j/h;
    const strip=(a,b,x,y)=>Math.exp(-(((u-a)/x)**4+((v-b)/y)**4));
    const sky=.03+v*v*.34;
    const key=strip(.12,.63,.08,.3)*8+strip(.49,.74,.12,.08)*5+strip(.65,.49,.017,.4)*5+strip(.8,.77,.065,.14)*7+strip(.91,.18,.15,.025)*4;
    const rim=strip(.33,.44,.036,.35)*4+strip(.76,.32,.08,.14)*3;
    [key+sky, key+sky*1.05+rim*.23,key*.93+sky+rim*.19,1].forEach((v,k)=>data[(j*w+i)*4+k]=T.DataUtils.toHalfFloat(v));
  }
  const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType);
  tex.mapping=T.EquirectangularReflectionMapping;tex.needsUpdate=true;
  return tex;
}
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// The two reliefs cast a small contact shadow on the enamel. Bake the
// occlusion from the die outlines once instead of rendering extra shadow passes.
const dies = [["M 50 16 L 50 16 C 56.07513225 16 61 20.92486775 61 27 L 61 45 C 61 51.07513225 56.07513225 56 50 56 L 50 56 C 43.92486775 56 39 51.07513225 39 45 L 39 27 C 39 20.92486775 43.92486775 16 50 16 Z", "M 24 46 C 24 40 32 40 32 46 C 32 56 40 64 50 64 C 60 64 68 56 68 46 C 68 40 76 40 76 46 C 76 59 66 70 53 72 L 41 82 C 39 84 37 83 37 80 L 37 69 C 29 65 24 56 24 46 Z"], ["M 21 29 C 21 22 32 22 32 29 L 32 58 C 32 62 34 64 38 64 L 66 64 C 73 64 73 75 66 75 L 37 75 C 27 75 21 69 21 59 Z", "M 42 56 L 42 37 C 42 29 47 24 55 24 L 77 24 C 77 30 74 35 68 35 L 56 35 C 54 35 53 36 53 38 L 53 42 L 71 42 C 71 48 68 52 63 52 L 53 52 L 53 56 Z"]];
function enamelMap(mesh,side){
  const g=mesh.geometry,p=g.getAttribute('position'),uv=[];
  for(let i=0;i<p.count;i++)uv.push(.5+p.getX(i)*.245,.5-p.getZ(i)*.245);
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const c=canvas.getContext('2d'),fill=c.createLinearGradient(180,0,280,512);
  fill.addColorStop(0,'#ffffff');fill.addColorStop(.60,'#c1cbc7');fill.addColorStop(1,'#7e8581');
  c.fillStyle=fill;c.fillRect(0,0,512,512);
  c.scale(5.12,5.12);
  c.fillStyle='#061410';
  for(const contour of dies[side]){
    const line=new Path2D(contour);
    for(const [radius,x,y,opacity] of [[15,1,7,.67],[8,2,6,.54],[3,1,2,.63]]){
      c.shadowBlur=radius;c.shadowOffsetX=x;c.shadowOffsetY=y;
      c.shadowColor='rgba(0,2,1,'+opacity+')';c.fill(line);
    }
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return map;
}

export async function start(host,pausedAtStart){
  const model=await new GLTFLoader().loadAsync(new URL('../lfai-voice.glb',import.meta.url).href);
  const render=new T.WebGPURenderer({alpha:true,antialias:true});
  await render.init();
  render.setClearColor(0,0);
  render.toneMapping=T.ACESFilmicToneMapping;
  render.toneMappingExposure=.96;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.1,40);
  scene.environment=studio();
  scene.environmentIntensity=.61;
  const badge=model.scene;
  const root=new T.Group();
  scene.add(root);root.add(badge);
  badge.traverse(part=>{
    if(!part.isMesh)return;
    const m=part.material;
    if(m.name.startsWith('01')){
      const face=part.material=m.clone();
      face.map=enamelMap(part,part.name.endsWith('001')?1:0);
      face.roughness=.31;face.metalness=.26;face.envMapIntensity=.47;
      face.clearcoat=.22;face.clearcoatRoughness=.21;
      face.color.setRGB(.006,.075,.042);
    }
    if(m.name.startsWith('03')){
      m.metalness=.82;m.roughness=.303;m.color.setRGB(1,.562,.17);
      m.emissive.setRGB(.08,.042,.006);
    }
  });
  const key=new T.DirectionalLight(0xffedce,2.4);
  key.position.set(-4,4,5);
  const side=new T.DirectionalLight(0xfff6ed,.72);
  side.position.set(4,1,3);
  scene.add(key,side,new T.HemisphereLight(0xfff3d6,0x665c4b,.4));
  const canvas=render.domElement;

  // The original two-sided model is drawn directly into the masthead.
  // Limit the drawing surface instead of running a full hero-size second scene.
  render.setPixelRatio(1);
  render.setSize(176,176,false);
  camera.position.z=7.36;
  camera.updateProjectionMatrix();
  host.append(canvas);
  let t=0,then=0,raf=0,paused=pausedAtStart,visible=true,failed=false;
  function fail(){
    if(failed)return;
    failed=true;cancelAnimationFrame(raf);
    delete host.dataset.engine;
    canvas.remove();
    render.dispose();
  }
  render.onDeviceLost=fail;
  canvas.addEventListener('webglcontextlost',fail,{once:true});
  // The reverse carries the original LF monogram. Turn once on inspection
  // and settle back on the same microphone shown in the tab icon.
  let flipAt=-10;
  function turn(){
    if(!paused && t-flipAt>2.4)flipAt=t;
  }
  const link=host.closest('a');
  link.addEventListener('pointerenter',turn);
  link.addEventListener('focus',turn);
  function draw(){
    const phase=Math.min(1,(t-flipAt)/2.4);
    const roll=phase*phase*(3-2*phase)*2*Math.PI;
    root.rotation.set(.115*Math.sin(.87*t),roll+.52*Math.sin(1.07*t),-.022,'YXZ');
    scene.environmentRotation.y=.32+Math.sin(1.2*t)*.21;
    try {render.render(scene,camera)}catch{fail()}
  }
  function tick(now){
    raf=0;
    if(!visible||document.hidden||failed||paused)return;
    const elapsed=now-then;
    if(elapsed>=50){t+=Math.min(.08,elapsed/1000);then=now;draw()}
    raf=requestAnimationFrame(tick);
  }
  function schedule(){
    cancelAnimationFrame(raf);
    if(!failed&&visible&&!document.hidden&&!paused)raf=requestAnimationFrame(tick);
  }
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule()}).observe(host);
  document.addEventListener('visibilitychange',schedule);
  draw();
  if(failed)return;
  host.dataset.engine=render.backend.isWebGPUBackend?'WebGPU':'WebGL2';
  schedule();
  return stop=>{paused=stop;schedule()};
}
