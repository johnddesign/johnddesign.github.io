
/* scroll reveal */
var obs = new IntersectionObserver(function(entries) {
  entries.forEach(function(e) {
    if (e.isIntersecting) { e.target.classList.add('on'); obs.unobserve(e.target); }
  });
}, { threshold: 0.08 });
document.querySelectorAll('.fi').forEach(function(el) { obs.observe(el); });

/* Continuous viscous ink ribbon with a 500 ms pickup / return dwell. */
(function () {
  var canvas = document.getElementById('xray-trail');
  var ctx = canvas.getContext('2d');
  var dock = document.querySelector('.orb-dock');
  var reduced = matchMedia('(prefers-reduced-motion: reduce)');
  var fine = matchMedia('(hover: hover) and (pointer: fine)');
  if (!ctx) return;
  var points = [], pointer = { x: -1000, y: -1000 }, home;
  var following = false, armed = false, pickupReady = true;
  var pickupSince = null, releaseSince = null, lastTime = 0;
  var frame = null, w = 0, h = 0;
  function center() { var r = dock.getBoundingClientRect(); return { x: r.left+r.width/2, y: r.top+r.height/2 }; }
  function resetDwell() { pickupSince = releaseSince = null; }
  function park() { following = armed = pickupReady = false; resetDwell(); }
  function resize() {
    w = innerWidth; h = innerHeight;
    var dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w*dpr); canvas.height = Math.round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    home = center(); points = Array.from({length: 36}, function () { return {x:home.x,y:home.y}; });
    park(); pickupReady = true;
  }
  function animate(now) {
    frame = null;
    if (document.hidden || reduced.matches || !fine.matches) return;
    var dt = Math.min((now-lastTime)/16.667 || 1, 3); lastTime = now;
    var inHome = Math.hypot(pointer.x-home.x,pointer.y-home.y) < 24;
    if (following) {
      if (!inHome) armed = true;
      if (armed && inHome) {
        if (releaseSince === null) releaseSince = now;
        if (now-releaseSince >= 500) park();
      } else releaseSince = null;
    } else {
      if (!inHome) pickupReady = true;
      var overInk = Math.hypot(pointer.x-points[0].x,pointer.y-points[0].y) < 26;
      if (pickupReady && overInk) {
        if (pickupSince === null) pickupSince = now;
        if (now-pickupSince >= 500) { following = true; resetDwell(); }
      } else pickupSince = null;
    }
    var target = following ? pointer : {x:home.x+Math.sin(now*.0013)*10,y:home.y+Math.sin(now*.0026)*6};
    var headEase = 1-Math.pow(.58,dt), tailEase = 1-Math.pow(.72,dt);
    points[0].x += (target.x-points[0].x)*headEase;
    points[0].y += (target.y-points[0].y)*headEase;
    for(var i=1;i<points.length;i++) {
      points[i].x += (points[i-1].x-points[i].x)*tailEase;
      points[i].y += (points[i-1].y-points[i].y)*tailEase;
    }
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle = '#f4f1eb'; ctx.strokeStyle = '#f4f1eb'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // Every sampled midpoint is joined by a quadratic curve. Even a large
    // pointer jump stretches a connected filament rather than exposing gaps.
    for (var j=0;j<points.length-1;j++) {
      var p=points[j], next=points[j+1], prev=points[Math.max(0,j-1)];
      var start = j===0 ? p : {x:(prev.x+p.x)/2,y:(prev.y+p.y)/2};
      var end={x:(p.x+next.x)/2,y:(p.y+next.y)/2};
      var stretch = Math.hypot(next.x-p.x,next.y-p.y);
      var taper = 1-j/(points.length-1);
      ctx.lineWidth = Math.max(1.2,(3+27*Math.pow(taper,1.6))/Math.sqrt(1+stretch*.035));
      ctx.beginPath(); ctx.moveTo(start.x,start.y); ctx.quadraticCurveTo(p.x,p.y,end.x,end.y); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(points[0].x,points[0].y,14,0,Math.PI*2); ctx.fill();
    frame=requestAnimationFrame(animate);
  }
  function sync() {
    if(frame!==null) cancelAnimationFrame(frame); frame=null;
    canvas.hidden = reduced.matches || !fine.matches;
    park(); resetDwell(); lastTime=0;
    if(!canvas.hidden && !document.hidden) { resize(); frame=requestAnimationFrame(animate); }
  }
  window.addEventListener('pointermove',function(e){if(e.pointerType!=='touch'){pointer.x=e.clientX;pointer.y=e.clientY;}},{passive:true});
  window.addEventListener('resize',resize);
  window.addEventListener('blur',function(){pointer.x=pointer.y=-1000;park();});
  document.documentElement.addEventListener('pointerleave',function(){pointer.x=pointer.y=-1000;park();});
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync); fine.addEventListener('change',sync);
  sync();
})();


const panel=document.querySelector('dialog');
const article=panel.querySelector('article');
const visual=panel.querySelector('.visual');
const details=panel.querySelector('.details');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let source, closing=false;
function transition(reverse){
  if(reducedMotion.matches)return Promise.resolve();
  const a=source.getBoundingClientRect(),b=visual.getBoundingClientRect();
  const transform='translate('+(a.left-b.left)+'px,'+(a.top-b.top)+'px) scale('+(a.width/b.width)+','+(a.height/b.height)+')';
  const t={duration:reverse?280:510,easing:'cubic-bezier(.21,.78,.23,1)',direction:reverse?'reverse':'normal',fill:'both'};
  details.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{...t,delay:reverse?0:115,duration:reverse?145:310});
  panel.animate([{opacity:0},{opacity:1}],{...t,duration:reverse?280:240});
  return visual.animate([{transform,opacity:.55},{transform:'none',opacity:1}],t).finished.catch(()=>{});
}
function showPlanner(){
  visual.innerHTML='<iframe src="weeklift/index.html" title="Weeklift calendar demo" allow="microphone \'none\'; camera \'none\'"></iframe><div class="demo-tools"><span>Choose Edit schedule to drag, resize or add blocks.</span><button type="button">Expand</button></div>';
  const toggle=visual.querySelector('button');
  toggle.onclick=()=>{
    toggle.textContent=article.classList.toggle('expanded')?'Restore':'Expand';
    panel.scrollTop=0;
  };
}
document.querySelectorAll('.mc').forEach(card=>card.addEventListener('click',()=>{
  source=card.querySelector('.project-media');
  visual.className='visual '+card.classList[1];
  if(card.classList.contains('week'))showPlanner();
  else if(card.classList.contains('scene'))releaseDemo=showScene();
  else if(card.classList.contains('scooter'))releaseDemo=showScooter();
  else {
    const copy=source.cloneNode(true);
    copy.querySelector('img')?.setAttribute('loading','eager');
    visual.replaceChildren(copy);
  }
  details.replaceChildren(card.querySelector('template').content.cloneNode(true));
  panel.showModal();panel.scrollTop=0;
  transition(false);
}));
async function dismiss(){
  if(closing||!panel.open)return;
  closing=true;
  panel.getAnimations({subtree:true}).forEach(a=>a.cancel());
  await transition(true);
  releaseDemo?.();releaseDemo=null;panel.close();
  panel.getAnimations({subtree:true}).forEach(a=>a.cancel());
  article.classList.remove('expanded');
  visual.replaceChildren();
  closing=false;
}
panel.querySelector('.back').onclick=dismiss;
panel.oncancel=e=>{e.preventDefault();dismiss()};
article.onclick=e=>{if(e.target===article)dismiss()};

let releaseDemo;
function showScene(){
  visual.innerHTML=`<div class="sm-hero"><img class="sm-backdrop" src="assets/scene.webp" alt="Two actors on a soundstage"><span>SceneMood</span></div>
  <div class="sample"><div role="group" aria-label="Shot size">
  <button aria-pressed="true">Wide</button><button aria-pressed="false">Medium</button><button aria-pressed="false">Tight</button></div>
  <label>Cool<input aria-label="Color temperature" type="range" min="-100" max="100" value="0">Warm</label></div>`;
  const hero=visual.querySelector('.sm-hero');
  const buttons=visual.querySelectorAll('button');
  buttons.forEach((button,i)=>button.onclick=()=>{
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    hero.style.setProperty('--shot',[1,1.5,2.35][i]);
  });
  visual.querySelector('input').oninput=e=>{
    const n=Number(e.target.value);
    hero.style.setProperty('--tint',n<0?'#469aff':'#ff842c');
    hero.style.setProperty('--strength',Math.abs(n)*.005);
  };
  return mountCinematicEffect(visual);
}
function showScooter(){
  const view=source.cloneNode(true);
  visual.replaceChildren(view);
  const [mode,speed,unit]=view.querySelectorAll('text');
  const svg=view.querySelector('svg');
  svg.removeAttribute('aria-hidden');svg.setAttribute('role','img');
  svg.setAttribute('aria-label','Scooter speed display');
  view.insertAdjacentHTML('beforeend','<span class="notice" role="status"></span><span class="countdown"></span>');
  visual.insertAdjacentHTML('beforeend','<div class="sample ride"><button>Start Auto</button><button>Simulate obstacle</button><button>Reset</button></div>');
  const [auto,brake,reset]=visual.querySelectorAll('button');
  const notice=view.querySelector('.notice'),bar=view.querySelector('.countdown');
  let timer,active=false;
  function normal(){
    clearInterval(timer);mode.textContent=active?'AUTO':'MANUAL';
    speed.textContent='18';mode.setAttribute('fill',active?'#96def6':'#eee');
    notice.textContent=active?'Automatic riding':'Manual riding';
    auto.textContent=active?'Exit Auto':'Start Auto';
    auto.disabled=brake.disabled=false;bar.style.transform='scaleX(0)';
  }
  function countdown(stop){
    clearInterval(timer);
    auto.disabled=true;brake.disabled=stop;
    const start=performance.now();
    mode.textContent=stop?'BRAKING':active?'AUTO':'MANUAL';
    mode.setAttribute('fill',stop?'#ffbd61':'#96def6');
    function tick(){
      const left=Math.max(0,1-(performance.now()-start)/3000);
      const seconds=Math.ceil(left*3);
      bar.style.transform='scaleX('+left+')';
      notice.textContent=(stop?'Feet down · Stopping in ':active?'Manual in ':'Auto in ')+seconds+'s';
      if(stop)speed.textContent=String(Math.ceil(18*left));
      if(left>0)return;
      clearInterval(timer);
      if(stop){active=false;mode.textContent='STOPPED';notice.textContent='Obstacle detected · Scooter stopped';}
      else {active=!active;normal();}
    }
    timer=setInterval(tick,40);tick();
  }
  auto.onclick=()=>countdown(false);brake.onclick=()=>countdown(true);
  reset.onclick=()=>{active=false;normal()};normal();
  return ()=>clearInterval(timer);
}

function mountCinematicEffect(root) {

const hero=root.querySelector('.sm-hero');
const source=root.querySelector('.sm-backdrop');
const canvas=document.createElement('canvas');canvas.className='sm-live';canvas.setAttribute('aria-hidden','true');hero.prepend(canvas);
let disposed=false;
const gl=canvas.getContext('webgl',{alpha:false,antialias:false});
if(!gl){canvas.remove();return;}
const vertex='attribute vec2 p; varying vec2 uv; void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const fragment=`precision highp float;
varying vec2 uv;uniform sampler2D art;uniform vec2 res;uniform vec2 imageSize;uniform vec2 pointer;uniform float effect;
float noise(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 sampleArt(vec2 p){if(p.x<0.||p.x>1.||p.y<0.||p.y>1.)return vec3(17.,17.,18.)/255.;return texture2D(art,p).rgb;}
void main(){
vec3 bg=vec3(17.,17.,18.)/255.;
float scale=min(res.x/imageSize.x,res.y/imageSize.y);vec2 size=imageSize*scale;
vec2 px=vec2(uv.x,1.-uv.y)*res;
vec2 origin=vec2((res.x-size.x)*.5,res.y-size.y);
vec2 q=(px-origin)/size;
vec3 col=sampleArt(q);
if(effect>.5){
vec2 offset=vec2((pointer.x-.5)*9.,(pointer.y-.5)*4.)/size;
vec3 shifted=vec3(sampleArt(q-offset).r,sampleArt(q).g,sampleArt(q+offset).b);
float lum=max(max(col.r,col.g),col.b);
float presence=smoothstep(.075,.21,lum);
float edge=smoothstep(0.,.09,q.x)*smoothstep(0.,.09,1.-q.x)*smoothstep(0.,.055,q.y)*smoothstep(0.,.06,1.-q.y);
float grain=(noise(gl_FragCoord.xy)-.5)*.055*presence;
col=mix(bg,max(shifted+grain,vec3(0.)),edge*presence);
}
gl_FragColor=vec4(col,1.);
}`;
function compile(type,code){const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
try{
const program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Shader link failed');gl.useProgram(program);
const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);const pos=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
const uniforms={};['res','imageSize','pointer','effect'].forEach(k=>uniforms[k]=gl.getUniformLocation(program,k));let active=true,ready=false,mx=.5,my=.5;
function draw(){if(!ready||disposed)return;gl.uniform2f(uniforms.res,canvas.width,canvas.height);gl.uniform2f(uniforms.imageSize,source.naturalWidth,source.naturalHeight);gl.uniform2f(uniforms.pointer,mx,my);gl.uniform1f(uniforms.effect,active?1:0);gl.drawArrays(gl.TRIANGLES,0,6);}
function resize(){const b=hero.getBoundingClientRect();const ratio=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(b.width*ratio);canvas.height=Math.round(b.height*ratio);gl.viewport(0,0,canvas.width,canvas.height);draw();}
function load(){if(disposed)return;gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,source);ready=true;hero.classList.add('sm-live-ready');resize();}
if(source.complete&&source.naturalWidth)load();else source.addEventListener('load',load,{once:true});
const observer=new ResizeObserver(resize);observer.observe(hero);
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');let pending=false;
const move=e=>{if(reduced.matches)return;const b=hero.getBoundingClientRect();mx=(e.clientX-b.left)/b.width;my=(e.clientY-b.top)/b.height;if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;draw();});}};
const leave=()=>{mx=.5;my=.5;draw();};hero.addEventListener('pointermove',move);hero.addEventListener('pointerleave',leave);

canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();hero.classList.remove('sm-live-ready');canvas.hidden=true;});
return ()=>{disposed=true;observer.disconnect();source.removeEventListener('load',load);hero.removeEventListener('pointermove',move);hero.removeEventListener('pointerleave',leave);gl.deleteTexture(tex);gl.deleteBuffer(buffer);gl.deleteProgram(program);canvas.remove();hero.classList.remove('sm-live-ready');};
}catch(e){canvas.remove();hero.classList.remove('sm-live-ready');}
}