// SceneMood: living-room preset, PlanEditor world coordinates and Super 35 field of view.
import * as T from './three.js'
const $=id=>document.getElementById(id),svg=document.querySelector('svg')
const starter = [
      { asset: 'sofa', x: 0.1, z: -1.65, rot: 0 },
      { asset: 'coffee_round', x: 0.1, z: -0.55, rot: 0 },
      { asset: 'standing_lamp', x: 1.75, z: -1.85, rot: 0 },
      { asset: 'plant_tall', x: -2.3, z: 1.4, rot: 0 },
    ]
const SNAP = 0.05
const snap = (v, free) => (free ? Math.round(v * 100) / 100 : Math.round(v / SNAP) * SNAP)
const r2 = (v) => Math.round(v * 100) / 100

const toWorld = (e) => {

    const pt = svg.createSVGPoint()
    pt.x = e.clientX; pt.y = e.clientY
    const p = pt.matrixTransform(svg.getScreenCTM().inverse())
    return { x: p.x, z: p.y }
  }

  
const wedge = (x, z, ax, az, half, len) => {
    const a = Math.atan2(az - z, ax - x)
    const p1 = [x + Math.cos(a - half) * len, z + Math.sin(a - half) * len]
    const p2 = [x + Math.cos(a + half) * len, z + Math.sin(a + half) * len]
    return `M${x},${z} L${p1[0]},${p1[1]} A${len},${len} 0 0 1 ${p2[0]},${p2[1]} Z`
  }
  
const SENSOR_W=24.89
function hfov(focal){return 2*Math.atan(SENSOR_W/(2*focal))}
const items=starter.concat({asset:'cam',x:0,z:1.83})
const names=['Velvet sofa','Coffee table','Lamp','Plant','Cam A'],dims=[[2.19,1.02],[1,1],[.42,.42],[.7,.7],[.44,.36]]
const cam=items[4], lens=$('lens'),pan=$('pan')
let selected,drag,overview=false
items.forEach((o,i)=>{
 const [w,d]=dims[i], g=document.createElementNS(svg.namespaceURI,'g')
 g.dataset.id=i;g.setAttribute('tabindex',0);g.setAttribute('aria-label',names[i]+', move with arrow keys')
 g.innerHTML='<rect x="'+(-w/2)+'" y="'+(-d/2)+'" width="'+w+'" height="'+d+'" rx="'+(i===0?.09:i===4?.06:w/2)+'" fill="'+(i===4?'#d95232':'#2a3139')+'" stroke="#5b626a" stroke-width=".014"/><text y=".045">'+names[i]+'</text>'
 svg.append(g);o.node=g
 g.onpointerdown=e=>{e.preventDefault();g.setPointerCapture(e.pointerId);selected?.classList.remove('selected');selected=g;g.classList.add('selected');const p=toWorld(e);drag={id:e.pointerId,x:p.x-o.x,z:p.z-o.z}}
 g.onpointermove=e=>{if(drag?.id!==e.pointerId||selected!==g)return;const p=toWorld(e);move(p.x-drag.x,p.z-drag.z)}
 g.onlostpointercapture=()=>{drag=null}
 g.onkeydown=e=>{const delta={ArrowRight:[.1,0],ArrowLeft:[-.1,0],ArrowUp:[0,-.1],ArrowDown:[0,.1]}[e.key];if(delta){e.preventDefault();move(o.x+delta[0],o.z+delta[1])}}
 function move(x,z){o.x=Math.max(-2.7+w/2,Math.min(2.7-w/2,snap(x)));o.z=Math.max(-2.2+d/2,Math.min(2.2-d/2,snap(z)));render()}
})

const initial=items.map(({x,z})=>({x,z}))
const scene=new T.Scene(),eye=new T.PerspectiveCamera(44,16/9,.025,45)
const canvas=document.querySelector('canvas')
const renderer=new T.WebGLRenderer({canvas,antialias:true})
renderer.setSize(1120,630,false)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
scene.background=new T.Color('#292a2c')
function mesh(root,geometry,color,x,y,z){
 const m=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.82}))
 m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;root.add(m);return m
}
function box(root,c,x,y,z,w,h,d){return mesh(root,new T.BoxGeometry(w,h,d),c,x,y,z)}
function tube(root,c,y,r,h,r2=r){return mesh(root,new T.CylinderGeometry(r,r2,h,40),c,0,y,0)}
function oval(root,c,x,y,z,w,h,d){const o=mesh(root,new T.SphereGeometry(1,28,18),c,x,y,z);o.scale.set(w,h,d);return o}
const wood=[0xae7952,0xbb865d,0xc59670,0xb58461]
for(let i=0;i<22;i++)box(scene,wood[i%4],0,-.03,-2.1+i*.2,5.4,.06,.198)
const wall=0xb6ab9d
box(scene,wall,0,1.35,-2.25,5.5,2.7,.1)
box(scene,0xf1e5d5,0,.06,-2.19,5.4,.12,.03)
const front=box(scene,wall,0,1.35,2.25,5.5,2.7,.1)
const right=box(scene,wall,2.75,1.35,0,.1,2.7,4.4)
const door=box(scene,0x744832,2.69,1.05,-1.2,.04,2.1,.9)
box(scene,wall,-2.75,1.35,0,.1,2.7,4.4).castShadow=false
for(const z of [-.9,.6]){
 const pane=box(scene,0xffffff,-2.694,1.55,z,.02,1.5,1)
 pane.material.emissive.setHex(0xc2deff);pane.castShadow=false
 for(const dz of [-.5,0,.5])box(scene,0x463f37,-2.66,1.55,z+dz,.04,1.5,.035)
 box(scene,0x463f37,-2.66,1.55,z,.04,.04,1)
 box(scene,0xf2ebdc,-2.63,.79,z,.2,.04,1.1)
}
const [sofa,table,lamp,plant,rig]=items.map(o=>{o.group=new T.Group();scene.add(o.group);return o.group})
box(sofa,0x203649,0,.22,0,2.12,.24,.94)
for(const k of [-1,1]){
 box(sofa,0x365978,k*.48,.39,.05,.949,.17,.78)
 box(sofa,0x284661,k*.49,.58,-.36,.97,.5,.25).rotation.x=-.13
 box(sofa,0x294965,k, .47,0,.18,.44,.98)
 for(const z of [-.37,.37])box(sofa,0x392719,k*.87,.065,z,.08,.13,.08)
 oval(sofa,k<0?0xcf9f70:0x708da4,k*.72,.62,-.09,.21,.2,.11).rotation.z=k*.25
}
tube(table,0x77422a,.42,.5,.065)
tube(table,0x633520,.2,.14,.4,.22)
box(table,0xf8e8cb,.14,.474,-.06,.28,.04,.2).rotation.y=.28
tube(lamp,0x27211c,.025,.2,.05)
tube(lamp,0x49392a,.72,.019,1.42)
tube(lamp,0xffe5b7,1.44,.16,.32,.22).material.emissive.setHex(0xffb466)
const glow=new T.PointLight(0xffae55,3,3);glow.position.set(0,1.43,0);lamp.add(glow)
tube(plant,0x9b492f,.17,.24,.34,.18)
for(let i=0;i<16;i++){
 let a=i*2.4
 const leaf=oval(plant,i%2?0x425c33:0x728147,.14*Math.sin(a),.54+i*.016,.14*Math.cos(a),.084,.29,.052)
 leaf.rotation.set(Math.cos(a)*.65,0,-Math.sin(a)*.65)
}
box(rig,0xe85030,0,1.2,0,.36,.26,.29)
tube(rig,0x333333,.6,.026,1.2)
scene.add(new T.HemisphereLight(0xfff6ef,0xffdfc7,1.65))
const sun=new T.DirectionalLight(0xffedd5,2.35)
sun.position.set(-5,4,2);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.012;scene.add(sun)
function render(){
 const a=pan.value*Math.PI/180,half=hfov(+lens.value)/2
 $('mm').textContent=lens.value+' mm';$('deg').textContent=pan.value+'°'
 for(const o of items){o.node.setAttribute('transform','translate('+o.x+' '+o.z+')');o.group.position.set(o.x,0,o.z)}
 const x=cam.x+Math.sin(a),z=cam.z-Math.cos(a)
 $('cone').setAttribute('d',wedge(cam.x,cam.z,x,z,half,1.53))
 front.visible=right.visible=door.visible=!overview;rig.visible=overview;rig.rotation.y=-a
 if(overview){eye.fov=36;eye.position.set(5.2,5.7,6.2);eye.lookAt(0,.78,0)}
 else{eye.fov=2*Math.atan(Math.tan(half)/eye.aspect)*180/Math.PI;eye.position.set(cam.x,1.2,cam.z);eye.lookAt(x,1.0,z)}
 eye.updateProjectionMatrix();renderer.render(scene,eye)
}
function mode(v){overview=v;$('room').setAttribute('aria-pressed',v);$('shot').setAttribute('aria-pressed',!v);render()}
$('room').onclick=()=>mode(true);$('shot').onclick=()=>mode(false)
lens.oninput=pan.oninput=render
$('reset').onclick=()=>{items.forEach((o,i)=>Object.assign(o,initial[i]));lens.value=24;pan.value=0;selected?.classList.remove('selected');mode(false)}
render()
