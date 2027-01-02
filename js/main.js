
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

let source, busy=false;
function showReview(){
  visual.replaceChildren(document.getElementById('review-solution').content.cloneNode(true));
  var line=visual.querySelector('#line'),chips=visual.querySelector('#chips'),status=visual.querySelector('#status'),btns=visual.querySelector('#btns');
  var ORIGINAL='Helped build homes and coordinated volunteer shifts on weekends.';
  visual.querySelector('#original-line').textContent=ORIGINAL;
  var AI='<mark>Spearheaded construction efforts</mark> and <mark>coordinated 200+ volunteers</mark> across weekend builds.';
  var FIX={
    acc:['Helped build homes and <mark>coordinated weekend volunteer shifts</mark>.','Removed the invented “200+ volunteers.” How many did you actually coordinate?'],
    voice:['Helped build homes and <mark>organized weekend shifts for volunteers</mark>.','Used simpler wording while keeping the same experience.'],
    gen:['Helped build <mark>three homes</mark> and coordinated volunteer shifts on weekends.','Swapped buzzwords for a specific detail. Edit it to match your experience.']
  };
  function reset(){visual.querySelector('#revision-label').textContent='Suggested edit';line.innerHTML=AI;chips.classList.remove('show');btns.style.display='flex';status.textContent='';}
  function done(msg){visual.querySelector('#revision-label').textContent='Result';btns.style.display='none';chips.classList.remove('show');
    status.innerHTML=msg+' <button class="reset" type="button">Try again</button>';const again=status.querySelector('.reset');again.onclick=()=>{reset();btns.querySelector('button').focus({preventScroll:true})};again.focus({preventScroll:true});}
  btns.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var a=b.getAttribute('data-act');
    if(a==='keep'){line.innerHTML=AI.replace(/<mark>/g,'<mark class="kept">');done('Changes kept.');}
    else if(a==='revert'){line.textContent=ORIGINAL;done('Reverted to your original wording.');}
    else{chips.classList.add('show');chips.querySelector('button').focus({preventScroll:true});status.textContent='';}
  });
  chips.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var f=FIX[b.getAttribute('data-why')];line.innerHTML=f[0];done(f[1]);});
  reset();

  
}
function focal(){
  if(panel.open && visual.matches('.grip,.catch')){
    let best=null,visible=0;
    for(const frame of visual.querySelectorAll('.project-media,figure')){
      const rect=frame.getBoundingClientRect();
      const amount=Math.min(panel.clientHeight,rect.bottom)-Math.max(0,rect.top);
      if(amount>visible){best=frame;visible=amount}
    }
    if(best)return best;
  }
  return visual.querySelector('.project-media,.sm-hero,.review-ui,iframe')||visual;
}
async function travel(open,update){
  if(busy)return;
  busy=true;
  const start=open?source:focal();
  let end;
  try{
    if(reducedMotion.matches){update();return}
    if(document.startViewTransition){
      start.style.viewTransitionName='project-photo';
      const vt=document.startViewTransition(()=>{
        start.style.viewTransitionName='';
        update();
        end=open?focal():source;
        end.style.viewTransitionName='project-photo';
      });
      await vt.finished;
    }else{
      const a=start.getBoundingClientRect();
      update();
      end=open?focal():source;
      const b=end.getBoundingClientRect();
      const from='translate('+(a.left-b.left)+'px,'+(a.top-b.top)+'px) scale('+(a.width/b.width)+','+(a.height/b.height)+')';
      const layer=open?end:end.cloneNode(true);
      if(!open){
        const host=document.createElement('div');
        host.className='visual '+source.closest('button').classList[1];
        host.style.cssText='position:fixed;z-index:9999;pointer-events:none;left:'+b.left+'px;top:'+b.top+'px;width:'+b.width+'px;height:'+b.height+'px';
        host.append(layer);document.body.append(host);
        source.style.visibility='hidden';
      }
      const motion=layer.animate([{transform:from,transformOrigin:'0 0'},{transform:'none',transformOrigin:'0 0'}],{duration:480,easing:'cubic-bezier(.22,.75,.2,1)'});
      if(open)details.animate([{opacity:0},{opacity:1}],{duration:310,delay:90,fill:'backwards'});
      await motion.finished.catch(()=>{});
      if(!open){source.style.visibility='';layer.parentNode.remove()}
    }
  }finally{
    start.style.viewTransitionName='';
    if(end)end.style.viewTransitionName='';
    busy=false;
  }
}
function showPlanner(){
  visual.innerHTML='<iframe src="weeklift/index.html" title="Weeklift calendar demo" allow="microphone \'none\'; camera \'none\'"></iframe><div class="demo-tools"><span>Choose Edit schedule to drag, resize or add blocks.</span><button type="button">Expand</button></div>';
  setupExpand();
}
function showRide(){
  visual.innerHTML='<iframe src="https://glide-ride.johndorie.chatgpt.site/" title="Glide Ride interactive scooter prototype" allowfullscreen></iframe><div class="demo-tools"><span>Glide Ride</span><button type="button">Expand</button></div>';
  setupExpand();
}
function setupExpand(){
  const toggle=visual.querySelector('button');
  toggle.onclick=()=>{
    toggle.textContent=article.classList.toggle('expanded')?'Restore':'Expand';
    panel.scrollTop=0;
  };
}
const cards=Array.from(document.querySelectorAll('.mc'));
cards.forEach(card=>card.addEventListener('click',()=>{
  if(busy||panel.open)return;
  history.pushState({fromGrid:true},'', '#project/'+card.dataset.project);
  openCard(card);
}));
function openCard(card){
  if(busy||panel.open)return;
  source=card.querySelector('.project-media');
  travel(true,()=>{
  visual.className='visual '+card.classList[1];
  if(card.classList.contains('review'))showReview();
  else if(card.classList.contains('week'))showPlanner();
  else if(card.classList.contains('scene'))releaseDemo=showScene();
  else if(card.classList.contains('scooter'))showRide();
  else {
    const copy=source.cloneNode(true);
    copy.querySelector('img')?.setAttribute('loading','eager');
    visual.replaceChildren(copy);
    const gallery=document.getElementById(card.dataset.project+'-gallery');
    if(gallery)visual.append(gallery.content.cloneNode(true));
  }
  details.replaceChildren(card.querySelector('template').content.cloneNode(true));
  panel.showModal();panel.scrollTop=0;
  });
}
function dismiss(){
  if(!panel.open||busy)return;
  if(history.state?.fromGrid){history.back();return}
  history.replaceState(null,'','#works');
  closeCard();
}
function closeCard(){
  if(!panel.open||busy)return;
  travel(false,()=>{
    releaseDemo?.();releaseDemo=null;
    panel.close();
    article.classList.remove('expanded');
    visual.replaceChildren();
    source.closest('button').focus({preventScroll:true});
  });
}
panel.querySelector('.back').onclick=dismiss;
panel.oncancel=e=>{e.preventDefault();dismiss()};
article.onclick=e=>{if(e.target===article)dismiss()};

let releaseDemo;
function showScene(){
  visual.innerHTML='<iframe src="scenemood/index.html" title="SceneMood interactive floor plan and live camera" allowfullscreen></iframe><div class="demo-tools"><span>SceneMood · Shot planner</span><button type="button">Expand</button></div>';
  setupExpand();
}

function syncProject(){
  if(busy){requestAnimationFrame(syncProject);return}
  const card=cards.find(item=>location.hash==='#project/'+item.dataset.project);
  if(panel.open){
    if(source.closest('button')===card)return;
    closeCard();
    if(card)requestAnimationFrame(syncProject);
  }else if(card){
    const rect=card.getBoundingClientRect();
    if(rect.bottom<0||rect.top>innerHeight)card.scrollIntoView({block:'center',behavior:'instant'});
    openCard(card);
  }
}
window.addEventListener('hashchange',syncProject);
syncProject();
