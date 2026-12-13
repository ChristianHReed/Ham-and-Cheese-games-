// Characters: building an islander (toy head, printed face, hair, clothes), Thomas and older looks,
// poses and animation (walk, swim, sit, jumps, swings, emotes) and what they hold.
// Moved out of main.ts unchanged (migration phase 2); strict types come in a later pass.
import * as THREE from 'three';
import { clamp, lerp } from '../core/util';
import { game } from '../core/state';
import { addOutline, tm, SPH, mesh } from '../render/materials';
import { HAIR_OLD, fixApp, wearOf } from './appearance';
import { MAPW } from '../ui/map';
import { sm, V2 } from '../camera/camera';
import { jumpSound, landSound, stepSound } from '../audio/sound';
import { kickUp, spark, floatAt } from './critters';
import { mapMesh } from '../ui/islandmap';
import { PERMIT } from '../world/permits';
import type { Char } from '../core/types';
import { SW, swordPose, swordStance, swordOnBack, swordOnBack2, restPose, swordMesh, bowMesh, arrowMesh, bowPose, bowString, GUARD_POSE } from './sword';

export const HR=.42;
export const TW=.5,TH=.45,TD=.43,EXX=.8,EXY=.86,EXZ=.82;
export const sgn=(v: number,e: number)=>Math.sign(v)*Math.abs(v)**e;
export function toyGeo(k: number,ws: number | undefined,hs: number | undefined,ps: number | undefined,pl: number | undefined,ts: number | undefined,tl: number | undefined){const g=new THREE.SphereGeometry(1,ws,hs,ps,pl,ts,tl),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),jaw=1+.07*Math.max(0,-y)-.05*Math.max(0,y);p.setXYZ(i,sgn(x,EXX)*TW*k*jaw,sgn(y,EXY)*TH*k,sgn(z,EXZ)*TD*k)}
 g.computeVertexNormals();return g}
export const TOYG: Record<string, any>={};
export const toyG=(k: string | number,...q: any[])=>{const key=k+'|'+q.join(',');return TOYG[key]||(TOYG[key]=(toyGeo as any)(k,...q))};
export const FACES: Record<string, any>={};
export function faceTex(girl: boolean,kind: string | boolean,mad=false){kind=kind===true?'grin':kind||'n';const key=(girl?'g':'b')+kind+(mad?'!':'');if(FACES[key])return FACES[key];
 const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d')!;x.lineCap=x.lineJoin='round';
 const ink='#21141f',cx=256,ey=286,ex=92;const ell=(X: number,Y: number,rx: number,ry: number,f: string | CanvasGradient | CanvasPattern)=>{x.beginPath();x.ellipse(X,Y,rx,ry,0,0,Math.PI*2);x.fillStyle=f;x.fill()};
 ell(cx-150,ey+64,40,22,kind==='oops'?'#ff8fa899':'#ff8fa866');ell(cx+150,ey+64,40,22,kind==='oops'?'#ff8fa899':'#ff8fa866');
 const arcEye=(X: number,up: boolean)=>{x.strokeStyle=ink;x.lineWidth=13;x.beginPath();if(up){x.moveTo(X-24,ey+8);x.quadraticCurveTo(X,ey-30,X+24,ey+8)}else{x.moveTo(X-24,ey-4);x.quadraticCurveTo(X,ey+26,X+24,ey-4)}x.stroke()};
 for(const s of[-1,1]){const X=cx+s*ex;
  if(kind==='happy'||kind==='soft')arcEye(X,true);
  else if(kind==='sleep')arcEye(X,false);
  else if(kind==='oops'){x.strokeStyle=ink;x.lineWidth=12;x.beginPath();x.moveTo(X-s*22,ey-20);x.lineTo(X+s*20,ey);x.lineTo(X-s*22,ey+20);x.stroke()}
  else if(kind==='meh'){x.save();x.beginPath();x.rect(X-40,ey-4,80,60);x.clip();ell(X,ey,24,34,ink);ell(X-7,ey+12,4,4,'#fff');x.restore();x.strokeStyle=ink;x.lineWidth=9;x.beginPath();x.moveTo(X-28,ey-4);x.lineTo(X+28,ey-4);x.stroke()}
  else{const r=kind==='wow'?1.12:1;ell(X,ey,24*r,34*r,ink);ell(X+8,ey-12,8,9,'#fff');ell(X-7,ey+12,4,4,'#fff')}
  if(mad){/* angry brows: thick, slanting down to the nose */x.strokeStyle=ink;x.lineWidth=20;x.beginPath();x.moveTo(X+s*42,ey-82);x.lineTo(X-s*30,ey-50);x.stroke()}
  if(girl&&kind!=='oops'){x.strokeStyle=ink;x.lineWidth=8;x.beginPath();x.moveTo(X+s*19,ey-22);x.quadraticCurveTo(X+s*34,ey-30,X+s*40,ey-44);x.stroke()}}
 ell(cx,340,13,9,'#00000022');
 x.strokeStyle=ink;x.lineWidth=9;const my=396;
 if(kind==='grin'||kind==='happy'){x.beginPath();x.moveTo(cx-42,my-16);x.quadraticCurveTo(cx,my-8,cx+42,my-16);x.quadraticCurveTo(cx,my+44,cx-42,my-16);x.fillStyle='#7a2238';x.fill();x.stroke();x.fillStyle='#fff';x.fillRect(cx-26,my-12,52,9)}
 else if(kind==='sleep'||kind==='wow'){ell(cx,my-8,kind==='wow'?17:11,kind==='wow'?21:12,'#7a2238');x.beginPath();x.ellipse(cx,my-8,kind==='wow'?17:11,kind==='wow'?21:12,0,0,Math.PI*2);x.stroke()}
 else if(kind==='meh'){x.beginPath();x.moveTo(cx-24,my-10);x.lineTo(cx+24,my-10);x.stroke()}
 else if(kind==='oops'){x.beginPath();x.moveTo(cx-34,my-6);for(let i=1;i<=4;i++)x.quadraticCurveTo(cx-34+i*17-8.5,my-6+(i%2?-12:12),cx-34+i*17,my-6);x.stroke()}
 else if(mad){x.beginPath();x.arc(cx,my+18,30,Math.PI*1.2,Math.PI*1.8);x.stroke()}/* a scowl */
 else{x.beginPath();x.arc(cx,my-26,34,Math.PI*.2,Math.PI*.8);x.stroke()}
 const t=new THREE.CanvasTexture(c);t.anisotropy=4;return FACES[key]=t}
export const EXPR: Record<string, any>={wave:'grin',dance:'happy',sleep:'sleep',sit:'n',clap:'happy',shake:'meh',nod:'soft',facepalm:'oops',laugh:'happy'};
export function applyFace(c: any){if(!c.faceSet)return;const k=c.exprWant||(c.smiling?'grin':'n');if(c.exprK===k)return;c.exprK=k;
 if(!c.faceSet.m[k])c.faceSet.m[k]=c.faceSet.make(k);for(const q in c.faceSet.m)c.faceSet.m[q].visible=q===k}
export const FACEG=()=>toyG(1.006,48,36,Math.PI/2-.9,1.8,.55,1.8);
export const smh=(t: number)=>t<=0?0:t>=1?1:t*t*(3-2*t);
export function prof(F: number,S: number,B: number,o: any={}){return (a: number)=>{const w=Math.abs(a+(o.tilt||0)*Math.sign(a||1));let t=w<Math.PI/2?F+(S-F)*smh(w/(Math.PI/2)):S+(B-S)*smh((w-Math.PI/2)/(Math.PI/2));
 if(o.part!=null){const d=a-o.part;t-=(o.partD||.12)*Math.exp(-d*d*40)}
 if(o.sweep){t+=o.sweep*smh((a+.9)/1.1)*(a<.3?1:0)*Math.exp(-Math.max(0,a-.1)*6)}
 if(o.jag){const k=o.jagN||12,u=(a/(2*Math.PI))*k,f=u-Math.floor(u);t+=o.jag*(o.jagFront?Math.max(0,Math.cos(a)):1)*(f<.5?f*2:2-f*2)-o.jag*.5}
 if(o.wave){t+=o.wave*Math.sin(a*(o.waveN||16))}
 if(o.face){const fw=o.faceW||.95,e=Math.abs(a);if(e<fw)t=Math.min(t,o.face+(e>fw-.12?(e-(fw-.12))/.12*(t-o.face):0))}
 return t}}
export function hairShell(pf: (arg0: number) => any,k: number,flare=.1,hang=.42){const g=new THREE.PlaneGeometry(1,1,48,22),p=g.attributes.position,uv=g.attributes.uv,TH0=1.85;/* a grid, not a sphere: no pole at the hair's edge, so the edge stays clean */
 for(let i=0;i<p.count;i++){const phi=uv.getX(i)*Math.PI*2,th0=(1-uv.getY(i))*Math.PI;let a=phi-Math.PI/2;a=Math.atan2(Math.sin(a),Math.cos(a));
  const te=pf(a),th=th0/Math.PI*te,tc=Math.min(th,TH0),kk=k*(1+flare*Math.max(0,tc-1.4));
  const x=-Math.cos(phi)*Math.sin(tc),y=Math.cos(tc),z=Math.sin(phi)*Math.sin(tc),jaw=1+.07*Math.max(0,-y)-.05*Math.max(0,y);
  p.setXYZ(i,sgn(x,EXX)*TW*kk*jaw,sgn(y,EXY)*TH*kk-(th>TH0?(th-TH0)*hang:0),sgn(z,EXZ)*TD*kk)}
 g.computeVertexNormals();if(g.attributes.normal.getY(0)<0){const ix=g.index!.array as any;for(let i=0;i<ix.length;i+=3){const t=ix[i];ix[i]=ix[i+1];ix[i+1]=t}g.computeVertexNormals()}return g}
export function hairPt(a: number,th: number,k=1.08){const phi=a+Math.PI/2,x=-Math.cos(phi)*Math.sin(th),y=Math.cos(th),z=Math.sin(phi)*Math.sin(th),jaw=1+.07*Math.max(0,-y)-.05*Math.max(0,y);return new THREE.Vector3(sgn(x,EXX)*TW*k*jaw,sgn(y,EXY)*TH*k,sgn(z,EXZ)*TD*k)}
export const HAIRP: Record<string, any>={
 crop:prof(1.12,1.6,2.15,{jag:.07,jagN:16,jagFront:true}),
 messy:prof(1.22,1.65,2.2,{jag:.16,jagN:11}),
 spiky:prof(1.0,1.45,1.95,{jag:.12,jagN:14}),
 swoop:prof(1.0,1.55,2.1,{sweep:.32,part:.75,partD:.1}),
 quiff:prof(.95,1.5,2.1),
 curly:prof(1.05,1.55,2.05),
 bob:prof(1.0,2.2,2.3,{part:0,partD:.16,face:1.05,faceW:1.0}),
 bangs:prof(1.3,2.25,2.35,{face:1.3,faceW:1.0}),
 wavy:prof(1.05,2.5,2.75,{part:.35,face:1.05,faceW:1.05,wave:.06,waveN:18}),
 long:prof(1.0,2.95,3.1,{part:0,partD:.16,face:1.0,faceW:1.0}),
 pony:prof(1.0,1.5,2.0,{part:.4}),
 bun:prof(1.05,1.5,1.95,{jag:.05,jagN:20,jagFront:true}),
 twinbuns:prof(1.15,1.55,2.0,{part:0}),
 braid:prof(1.0,1.55,2.05,{part:-.45,partD:.15}),
 pigtails:prof(1.2,1.65,2.05,{part:0,partD:.18})};
export function buildHair(style: any,shape: THREE.Group,hairM: THREE.Material | THREE.Material[]){const S=HAIR_OLD[style]||style;if(S==='none'||!HAIRP[S])return;
 const long=['bob','bangs','wavy','long'].includes(S);
 shape.add(mesh(hairShell(HAIRP[S],1.075,long?.16:.06,S==='long'?.5:.4),hairM));
 const ball=(v: THREE.Vector3,r: number,sx=1,sy=1,sz=1)=>{const b=mesh(SPH,hairM);b.scale.set(r*sx,r*sy,r*sz);b.position.copy(v);shape.add(b);return b};
 const chain=(pts: any[],r0: number,r1: number)=>pts.forEach((v: any,i: number)=>ball(v,r0+(r1-r0)*i/Math.max(1,pts.length-1)));
 const up=new THREE.Vector3(0,1,0);
 if(S==='spiky'||S==='messy'){const n=S==='spiky'?11:7;for(let i=0;i<n;i++){const a=(i/n)*Math.PI*2+.3,th=S==='spiky'?.55+(i%2)*.25:.75+(i%3)*.15,base=hairPt(a,th,1.04),nv=base.clone().normalize();nv.y+=S==='spiky'?.5:.2;nv.normalize();
  const c=mesh(new THREE.ConeGeometry(S==='spiky'?.085:.07,S==='spiky'?.28:.18,6),hairM);c.position.copy(base).addScaledVector(nv,.08);c.quaternion.setFromUnitVectors(up,nv);shape.add(c)}}
 if(S==='quiff'){const q=mesh(new THREE.TorusGeometry(.13,.075,10,16,Math.PI*1.2),hairM);q.position.set(.03,TH*.95,TD*.45);q.rotation.set(0,Math.PI/2,.5);shape.add(q)}
 if(S==='swoop'){const w=ball(hairPt(-.35,.95,1.05),.2,1.5,.55,.9);w.rotation.z=.35}
 if(S==='curly'){const n=90;for(let i=0;i<n;i++){const y=1-i/(n-1)*1.15,th=Math.acos(Math.max(-1,y)),a=((i*2.39996)%(Math.PI*2))-Math.PI;if(th>1.85||(Math.abs(a)<.95&&th>1.02))continue;ball(hairPt(a,th,1.1),.075+(i%3)*.01)}}
 if(S==='pony'){ball(hairPt(Math.PI,.95,1.08),.07);chain([0,1,2,3,4].map(i=>hairPt(Math.PI,.95,1.12).add(new THREE.Vector3(0,-.07*i-.02*i*i,-.1-.045*i))),.11,.07)}
 if(S==='bun')ball(hairPt(Math.PI,.55,1.12),.17);
 if(S==='twinbuns')for(const s of[-1,1])ball(hairPt(s*1.9,.62,1.12),.14);
 if(S==='braid'){const b0=hairPt(1.75,1.55,1.06);chain([0,1,2,3,4,5].map(i=>b0.clone().add(new THREE.Vector3(.03*i,-.08*i,.05*i))),.085,.06);const tie=mesh(SPH,hairM);tie.scale.set(.05,.03,.05);tie.position.copy(b0).add(new THREE.Vector3(.18,-.5,.3));shape.add(tie)}
 if(S==='pigtails')for(const s of[-1,1]){const r=hairPt(s*1.75,1.15,1.08);ball(r,.06);chain([1,2,3,4].map(i=>r.clone().add(new THREE.Vector3(s*.06*i,-.08*i,-.02*i))),.1,.07)}
}
export function buildChar(a: any,name?: string | undefined): any{
 a=fixApp({...a});if(a.legacy)return buildOld(a,name);
 const g=new THREE.Group(),rig=new THREE.Group(),lower=new THREE.Group();g.add(rig);rig.add(lower);
 const h=a.height||1;lower.scale.set(.92+.08*h,h,.92+.08*h);
 const skin=tm(a.skin),top=tm(a.topC),bot=tm(a.botC),shoe=tm(a.shoeC),hairM=tm(a.hairC,true),W=tm('#fbf6ec');
 const dk=(c: string | number | THREE.Color | undefined)=>tm('#'+new THREE.Color(c).multiplyScalar(.82).getHexString());
 const knees: THREE.Group[]=[],feet: THREE.Group[]=[],elbows: THREE.Group[]=[];/* forest walk (hamilton): each leg is a thigh and a shin with a knee between, so it can really bend */
 const legs=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.1,.36,0);const l=mesh(new THREE.CylinderGeometry(.087,.092,.17,12),bot);l.position.y=-.085;p.add(l);
  const kn=new THREE.Group();kn.position.y=-.17;p.add(kn);knees.push(kn);const kc=mesh(new THREE.SphereGeometry(.087,12,8),bot);kn.add(kc);/* the knee: rounds off the bend */
  const sh=mesh(new THREE.CylinderGeometry(.085,.087,.17,12),bot);sh.position.y=-.085;kn.add(sh);
  const cuff=mesh(new THREE.CylinderGeometry(.1,.1,.06,12),dk(a.botC));cuff.position.y=-.065;kn.add(cuff);
  const sk=new THREE.Group();sk.position.set(0,-.165,.05);sk.scale.setScalar(1.22);kn.add(sk);feet.push(sk);
  if(wearOf(a,'shoes')==='dress'){/* dress shoes: a slim polished upper on a thin dark sole, small heel, nothing else (simple and clean) */const sc=a.shoeC==='#fbf6ec'?'#3b2a2e':a.shoeC,up=mesh(SPH,tm(sc));up.scale.set(.08,.058,.16);up.position.set(0,-.005,.01);sk.add(up);
   const so=mesh(new THREE.CylinderGeometry(.084,.086,.022,18),tm('#2a1d22'));so.scale.set(1,1,1.85);so.position.set(0,-.045,.015);sk.add(so);const hl=mesh(new THREE.BoxGeometry(.1,.035,.05),tm('#2a1d22'));hl.position.set(0,-.045,-.105);sk.add(hl);
   const tp=mesh(new THREE.TorusGeometry(.055,.012,6,16),dk(sc));tp.rotation.x=Math.PI/2;tp.position.set(0,.04,-.04);sk.add(tp)}else{
  /* sneaker: rubber sole, padded upper, toe cap, collar, laces, heel tab */
  const sole=mesh(new THREE.CylinderGeometry(.092,.095,.04,18),W);sole.scale.set(1,1,1.75);sole.position.y=-.04;sk.add(sole);
  const stripe=mesh(new THREE.CylinderGeometry(.096,.096,.012,18),dk(a.shoeC),false);stripe.scale.set(1,1,1.76);stripe.position.y=-.03;sk.add(stripe);
  const up=mesh(SPH,shoe);up.scale.set(.085,.07,.15);sk.add(up);
  const toe=mesh(SPH,W);toe.scale.set(.078,.045,.06);toe.position.set(0,-.018,.1);sk.add(toe);
  const col=mesh(new THREE.TorusGeometry(.066,.02,8,18),dk(a.shoeC));col.rotation.x=Math.PI/2;col.position.set(0,.055,-.04);sk.add(col);
  const tab=mesh(new THREE.BoxGeometry(.045,.055,.022),dk(a.shoeC));tab.position.set(0,.05,-.11);tab.rotation.x=-.25;sk.add(tab);
  for(let i=0;i<3;i++){const lc=mesh(new THREE.BoxGeometry(.055,.01,.012),W,false),lz=.03+i*.032;lc.position.set(0,.07*Math.sqrt(1-(lz/.15)**2)+.006,lz);lc.rotation.x=.25+i*.2;sk.add(lc)}}
  lower.add(p);return p});
 const torso=mesh(new THREE.CylinderGeometry(.205,.245,.38,18),top);torso.position.y=.56;lower.add(torso);
 const sho=mesh(SPH,top);sho.scale.set(.205,.075,.18);sho.position.y=.75;lower.add(sho);
 const hips=mesh(SPH,bot);hips.scale.set(.23,.07,.2);hips.position.y=.37;lower.add(hips);
 /* default outfit: a tee and pants (more outfits unlock later) */
 const hem=mesh(new THREE.TorusGeometry(.243,.016,6,22),top);hem.rotation.x=Math.PI/2;hem.position.y=.38;lower.add(hem);
 const bu=wearOf(a,'shirt')==='buttonup';
 if(!bu){const neck=mesh(new THREE.TorusGeometry(.12,.024,8,18),dk(a.topC));neck.rotation.x=Math.PI/2;neck.position.y=.79;lower.add(neck)}
 else{/* suit (hamilton: blazer vibe, tie that really stands out): the jacket is your top colour with darker lapels, a white shirt shows in a V, a bold outlined tie down the middle, white collar and cuffs, a pocket square */
  const Wsh=tm('#fbf6ec'),jc=new THREE.Color(a.topC),warm=jc.r>.6&&jc.g<.45,tie=tm(warm?'#f2b705':'#d9213b'),lap=dk(a.topC);
  const rr=(y: number)=>.205+.04*clamp((.75-y)/.38,0,1),zs=(x: number,y: number)=>Math.sqrt(Math.max(.001,rr(y)**2-x*x));/* torso surface, so flat pieces hug it */
  const hug=(g: THREE.ShapeGeometry | THREE.ExtrudeGeometry,off: number)=>{const q=g.attributes.position;for(let k=0;k<q.count;k++){const x=q.getX(k),y=q.getY(k);q.setZ(k,q.getZ(k)+zs(x,y)+off)}q.needsUpdate=true;g.computeVertexNormals();return g};
  const VW=.115,VB=.455,vx=(u: number)=>VW*Math.pow(u,.7),pts: any[]=[];/* the opening stays wide down the chest, then closes at the button */for(let k=0;k<=6;k++)pts.push(new THREE.Vector2(-VW+k*VW/3,.775));for(let k=1;k<=8;k++){const u=1-k/8;pts.push(new THREE.Vector2(vx(u),VB+(.775-VB)*u))}for(let k=7;k>=1;k--){const u=k/8;pts.push(new THREE.Vector2(-vx(u),VB+(.775-VB)*u))}
  const vs=mesh(hug(new THREE.ShapeGeometry(new THREE.Shape(pts)),.005),Wsh,false);lower.add(vs);/* the shirt V */
  for(const sd of[-1,1]){const lp=[new THREE.Vector2(sd*VW,.775),new THREE.Vector2(sd*(VW+.045),.775),new THREE.Vector2(sd*(VW+.03),.7),new THREE.Vector2(sd*(VW+.055),.69)];for(let k=0;k<=8;k++){const u=k/8;lp.push(new THREE.Vector2(sd*(vx(1-u)+.05*(1-u)+.004),.67-(.67-VB)*u))}for(let k=7;k>=1;k--){const u=k/8;lp.push(new THREE.Vector2(sd*vx(u),VB+(.775-VB)*u))}const lg=new THREE.Shape(lp);/* notched lapel along the opening *//* lapel along each edge of the V */
   const lm=mesh(hug(new THREE.ShapeGeometry(lg),.007),lap,false);lower.add(lm)}
  for(const sd of[-1,1]){const c=mesh(new THREE.BoxGeometry(.1,.025,.085),Wsh);c.position.set(sd*.055,.795,.115);c.rotation.set(-.5,sd*-.55,sd*.35);lower.add(c)}
  const band=mesh(new THREE.TorusGeometry(.11,.02,8,18),Wsh);band.rotation.x=Math.PI/2;band.position.y=.795;lower.add(band);
  const ts=new THREE.Shape([new THREE.Vector2(-.024,.735),new THREE.Vector2(.024,.735),new THREE.Vector2(.046,.53),new THREE.Vector2(0,.475),new THREE.Vector2(-.046,.53)]);
  const tg=new THREE.ExtrudeGeometry(ts,{depth:.018,bevelEnabled:false});hug(tg,.009);const tb=mesh(tg,tie);lower.add(tb);/* the tie: wide, bright and outlined */
  const kn=mesh(new THREE.BoxGeometry(.06,.05,.04),tie);kn.position.set(0,.76,zs(0,.76)+.022);kn.rotation.x=-.2;lower.add(kn);
  const stp=mesh(new THREE.BoxGeometry(.075,.012,.004),tm(warm?'#8a5a00':'#ffd6dc'),false);stp.position.set(0,.6,zs(0,.6)+.029);stp.rotation.z=.5;lower.add(stp);/* a little stripe across the tie */
  for(let k=0;k<2;k++){const bt=mesh(SPH,tm('#2a1d22'),false);bt.scale.setScalar(.016);bt.position.set(0,.43-k*.045,zs(0,.44-k*.045)+.006);lower.add(bt)}
  const ps=mesh(new THREE.BoxGeometry(.06,.03,.012),Wsh,false);ps.position.set(.13,.67,zs(.13,.67)+.006);ps.rotation.set(0,.55,.15);lower.add(ps)}
 const grip: any[]=[];
 const arms=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.24,.72,0);p.rotation.order='YXZ';/* turn last, so a sword arm can sweep around the shoulder */const t=new THREE.Group();t.rotation.z=s*.3;p.add(t);grip.push(t);
  /* forest walk (hamilton): an upper arm and a forearm with an elbow between, so arms can bend */
  const arm=mesh(new THREE.CylinderGeometry(.052,.051,.16,10),bu?top:skin);arm.position.y=-.08;t.add(arm);
  const el=new THREE.Group();el.position.y=-.16;t.add(el);elbows.push(el);el.add(mesh(new THREE.SphereGeometry(.051,10,8),bu?top:skin));
  const fa=mesh(new THREE.CylinderGeometry(.051,.05,.15,10),bu?top:skin);fa.position.y=-.075;el.add(fa);
  const sl=mesh(new THREE.CylinderGeometry(.074,.07,.14,10),top);sl.position.y=-.05;t.add(sl);
  if(bu){const cf=mesh(new THREE.CylinderGeometry(.058,.058,.05,10),tm('#fbf6ec'));cf.position.y=-.13;el.add(cf)}
  const hand=mesh(SPH,skin);hand.scale.setScalar(.098);hand.position.y=-.2;el.add(hand);lower.add(p);return p});
 if(a.pack){/* starter backpack, brown; the big one is purple and roomier */const big=a.pack==='big',bc=tm(big?'#6b4a8a':'#9a6338'),bd=tm(big?'#4a3466':'#7a4a28'),pk=new THREE.Group();pk.position.set(0,.57,big?-.28:-.25);if(big)pk.scale.set(1.2,1.25,1.35);lower.add(pk);
  const body=mesh(SPH,bc);body.scale.set(.2,.22,.1);pk.add(body);const flap=mesh(SPH,bd);flap.scale.set(.19,.09,.1);flap.position.set(0,.13,-.012);pk.add(flap);
  const pocket=mesh(new THREE.BoxGeometry(.2,.1,.06),bd);pocket.position.set(0,-.08,-.07);pk.add(pocket);const btn=mesh(SPH,tm('#ffc93c'),false);btn.scale.setScalar(.02);btn.position.set(0,.09,-.11);pk.add(btn);
  const sx=bu?.165:.1;/* in a suit the straps sit wider so the lapels and tie show */for(const s of[-1,1]){const st=mesh(new THREE.BoxGeometry(.045,.035,.32),bd);st.position.set(s*sx,.8,-.04);lower.add(st);const fr=mesh(new THREE.BoxGeometry(.045,.24,.025),bd);fr.position.set(s*sx,.66,Math.sqrt(Math.max(.001,.215**2-sx*sx))+.01);fr.rotation.x=.12;lower.add(fr)}}
 // head
 const head=new THREE.Group();head.position.y=.845*h+.39;head.scale.setScalar(.94);/* a little gap under the head, halfway between floating and resting */rig.add(head);
 const shape=new THREE.Group();head.add(shape);
 shape.add(mesh(toyG(1,40,30),skin));
 buildHair(a.hair,shape,hairM);
 const girl=a.gender==='girl',fm=(k: string)=>{const m=new THREE.Mesh(FACEG(),new THREE.MeshToonMaterial({map:faceTex(girl,k,a.brows==='mad'),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));m.renderOrder=2;shape.add(m);return m};
 const face=fm('n'),grinF=fm('grin');grinF.visible=false;
 let tag=null;/* names no longer float over heads: they ride on the speech bubble instead */
 const swd=swordOnBack(lower,!!a.pack);swd.back.visible=!!a.sword;/* the sheath shows while you own a sword */
 const swd2=swordOnBack2(lower,!!a.pack);swd2.back.visible=!!a.dual;/* and a second, crossing it, for a pair of blades */
 addOutline(rig);shape.traverse((o: any)=>{if(o.isMesh&&o.material===hairM)o.castShadow=false});/* hair doesn't throw a shadow band across the printed face */
 return{g,rig,lower,legs,knees,feet,elbows,arms,grip,handY:-.36,sword:swd.sword,swBack:swd.back,sword2:swd2.sword,swBack2:swd2.back,headY:head.position.y,head,tag,name:name||'',shirt:a.topC||'#ffc93c',faceSet:{m:{n:face,grin:grinF},make:(k: any)=>fm(k)},exprK:'n',mouthParts:[face],smileParts:[grinF],smileT:0,walk:0,h,air:-1,jst:'kick',act:null,emote:null,held:null,heldK:null};
}
export function buildOld(a: any,name: any){/* the first build; Thomas still uses it */
 const g=new THREE.Group(),rig=new THREE.Group(),lower=new THREE.Group();g.add(rig);rig.add(lower);
 const h=a.height||1;lower.scale.set(.92+.08*h,h,.92+.08*h);
 const skin=tm(a.skin),top=tm(a.topC),bot=tm(a.botC),shoe=tm(a.shoeC),hairM=tm(a.hairC,true),dark=tm('#2a1e2e');
 const legG=new THREE.CylinderGeometry(.11,.12,.4,10);
 const legs=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.14,.42,0);const l=mesh(legG,bot);l.position.y=-.2;p.add(l);const sh=mesh(SPH,shoe);sh.scale.set(.14,.09,.2);sh.position.set(0,-.4,.05);p.add(sh);lower.add(p);return p});
 const ov=a.top==='overalls';
 const torso=mesh(new THREE.CylinderGeometry(.27,.35,.52,16),ov?tm('#fff4dc'):top);torso.position.y=.68;lower.add(torso);
 const hips=mesh(SPH,ov?bot:top);hips.scale.set(.35,.12,.3);hips.position.y=.43;lower.add(hips);
 if(ov){const bib=mesh(new THREE.BoxGeometry(.36,.3,.08),bot);bib.position.set(0,.6,.27);bib.rotation.x=-.1;lower.add(bib);
  for(const s of[-1,1]){const st=mesh(new THREE.BoxGeometry(.06,.36,.05),bot);st.position.set(s*.15,.8,.25);st.rotation.x=-.25;lower.add(st);const bt=mesh(SPH,tm('#ffd93d'));bt.scale.setScalar(.035);bt.position.set(s*.13,.72,.32);lower.add(bt)}}
 if(a.top==='hoodie'){const hood=mesh(new THREE.TorusGeometry(.22,.09,8,16),top);hood.position.set(0,.93,-.08);hood.rotation.x=1.2;lower.add(hood);
  const pocket=mesh(new THREE.BoxGeometry(.32,.12,.05),tm(a.topC));pocket.position.set(0,.55,.31);lower.add(pocket)}
 if(a.top==='tee'){const st=mesh(new THREE.TorusGeometry(.2,.03,6,16),tm('#ffffff'));st.position.y=.93;st.rotation.x=Math.PI/2;lower.add(st)}
 const sleeve=a.top==='tank'?skin:a.top==='hoodie'?top:null;
 const arms=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.36,.88,0);
  const up=mesh(new THREE.CylinderGeometry(.08,.075,.42,8),sleeve||skin);up.position.y=-.2;p.add(up);
  if(!sleeve){const sl=mesh(new THREE.CylinderGeometry(.1,.1,.16,8),top);sl.position.y=-.06;p.add(sl)}
  const hand=mesh(SPH,skin);hand.scale.setScalar(.1);hand.position.y=-.43;p.add(hand);lower.add(p);return p});
 // head
 const head=new THREE.Group();head.position.y=.93*h+.4;rig.add(head);
 const sq=a.head==='square',sc=(<Record<string, [number,number,number]>>{round:[1,1,1],egg:[.92,1.14,.95],square:[1,1,1],wide:[1.16,.92,1]})[a.head]||[1,1,1];
 const shape=new THREE.Group();shape.scale.set(...sc);head.add(shape);
 const hm=sq?mesh(new THREE.BoxGeometry(.84,.8,.78),skin):mesh(SPH,skin);if(!sq)hm.scale.setScalar(HR);shape.add(hm);
 for(const s of[-1,1]){const ear=mesh(SPH,skin);ear.scale.set(.07,.1,.06);ear.position.set(s*(sq?.43:HR*sc[0]),-.02,0);head.add(ear)}
 // hair
 if(a.hair!=='none'){
  if(sq){const c=mesh(new THREE.BoxGeometry(.9,.2,.84),hairM);c.position.y=.38;shape.add(c)}
  else{const c=mesh(new THREE.SphereGeometry(HR*1.07,22,12,0,Math.PI*2,0,Math.PI*.36),hairM);shape.add(c)}
  const back=(th: number)=>{if(sq){const b=mesh(new THREE.BoxGeometry(.9,.75*th,.12),hairM);b.position.set(0,.4-.375*th,-.43);shape.add(b)}else shape.add(mesh(new THREE.SphereGeometry(HR*1.09,22,12,Math.PI,Math.PI,0,Math.PI*th),hairM))};
  if(a.hair==='bob')back(.72);
  if(a.hair==='long'){back(.8);const l=mesh(new THREE.BoxGeometry(.66,.55,.14),hairM);l.position.set(0,-.48,-.27);head.add(l)}
  if(a.hair==='bun'){back(.55);const b=mesh(SPH,hairM);b.scale.setScalar(.17);b.position.set(0,HR*1.02,-HR*.55);shape.add(b)}
  if(a.hair==='tuft'||a.hair==='spiky'){const n=a.hair==='tuft'?3:9,up=new THREE.Vector3(0,1,0);
   for(let i=0;i<n;i++){const cone=mesh(new THREE.ConeGeometry(a.hair==='tuft'?.07:.09,a.hair==='tuft'?.26:.32,6),hairM);
    let nv;if(a.hair==='tuft')nv=new THREE.Vector3((i-1)*.25,1,.55).normalize();else{const ph=i/n*Math.PI*2;nv=new THREE.Vector3(Math.cos(ph)*.55,.85,Math.sin(ph)*.55-.1).normalize()}
    cone.position.copy(nv).multiplyScalar(sq?.45:HR);if(sq)cone.position.y=Math.max(cone.position.y,.45);cone.quaternion.setFromUnitVectors(up,nv);shape.add(cone)}
   if(a.hair==='spiky')back(.5)}
 }
 // face features
 const fz=(x: number,y: number)=>sq?.395:sc[2]*HR*Math.sqrt(Math.max(.05,1-(x/(sc[0]*HR))**2-(y/(sc[1]*HR))**2));
 const put=(m: THREE.Object3D,x: number,y: number,dz=0)=>{y*=sq?1:sc[1]**.5;m.position.set(x,y,fz(x,y)+dz);if(!sq){m.rotation.y+=Math.asin(clamp(x/(sc[0]*HR),-1,1))*.8;m.rotation.x+=-Math.asin(clamp(y/(sc[1]*HR),-1,1))*.8}head.add(m);return m};
 const EX=.15,EY=-.005;
 for(const s of[-1,1]){const x=s*EX;
  if(a.eyes==='dot'){const e=mesh(SPH,dark,false);e.scale.set(.045,.065,.025);put(e,x,EY);e.userData.fe='eye'+s}
  if(a.eyes==='big'){const w=mesh(SPH,tm('#ffffff'),false);w.scale.set(.085,.1,.03);put(w,x,EY);const ir=mesh(SPH,tm(a.eyeC),false);ir.scale.set(.06,.07,.02);put(ir,x,EY-.01,.022);const pu=mesh(SPH,dark,false);pu.scale.set(.03,.036,.02);put(pu,x,EY-.012,.034);const hl=mesh(SPH,tm('#ffffff'),false);hl.scale.setScalar(.014);put(hl,x+.02,EY+.02,.045)}
  if(a.eyes==='happy'){const e=mesh(new THREE.TorusGeometry(.05,.014,6,12,Math.PI),dark,false);put(e,x,EY-.02,.004)}
  if(a.eyes==='sleepy'){const e=mesh(new THREE.TorusGeometry(.05,.013,6,12,Math.PI),dark,false);e.rotation.z=Math.PI;put(e,x,EY+.01,.004);const lash=mesh(new THREE.BoxGeometry(.11,.015,.01),dark,false);put(lash,x,EY+.012,.006)}
  if(a.eyes!=='dot'&&a.eyes!=='big'){}
  const bc=tm(a.hair==='none'?'#5a3a2a':a.hairC);
  if(a.brows==='raised'){const b=mesh(new THREE.TorusGeometry(.06,.016,6,12,Math.PI),bc,false);put(b,x,.12,.006)}
  else{const th=a.brows==='bold'?.045:.024,b=mesh(new THREE.BoxGeometry(a.brows==='bold'?.13:.11,th,.02),bc,false);b.rotation.z=a.brows==='angry'?s*.4:a.brows==='soft'?-s*.12:0;put(b,x,a.brows==='angry'?.105:.115,.006);b.userData.fe='brow'+s}
 }
 const nd=tm(new THREE.Color(a.skin).multiplyScalar(.86).getStyle());
 if(a.nose==='button'){const n=mesh(SPH,nd,false);n.scale.set(.05,.04,.04);put(n,0,-.1)}
 if(a.nose==='pointy'){const n=mesh(new THREE.ConeGeometry(.045,.13,8),nd,false);n.rotation.x=Math.PI/2;put(n,0,-.09,.05)}
 if(a.nose==='long'){const n=mesh(SPH,nd,false);n.scale.set(.05,.05,.12);put(n,0,-.1,.02)}
 const md=tm('#7a2238'),mo0=head.children.length;
 if(a.mouth==='smile'){const m=mesh(new THREE.TorusGeometry(.065,.014,6,12,Math.PI),md,false);m.rotation.z=Math.PI;put(m,0,-.17,.004)}
 if(a.mouth==='grin'){const m=new THREE.Mesh(new THREE.CircleGeometry(.08,16,Math.PI,Math.PI),md);put(m,0,-.18,.012);const t=new THREE.Mesh(new THREE.PlaneGeometry(.12,.025),tm('#ffffff'));put(t,0,-.19,.016)}
 if(a.mouth==='oh'){const m=mesh(new THREE.TorusGeometry(.03,.014,6,14),md,false);put(m,0,-.2,.004)}
 if(a.mouth==='flat'){const m=mesh(new THREE.BoxGeometry(.1,.018,.01),md,false);put(m,0,-.2,.004)}
 const mouthParts=head.children.slice(mo0);
 // camera smile: a big grin that shows while someone points a camera at you
 const sm0=head.children.length;{const m=new THREE.Mesh(new THREE.CircleGeometry(.085,16,Math.PI,Math.PI),md);put(m,0,-.17,.014);const t=new THREE.Mesh(new THREE.PlaneGeometry(.13,.026),tm('#ffffff'));put(t,0,-.18,.018)}
 const smileParts=head.children.slice(sm0);smileParts.forEach(m=>m.visible=false);
 const wm=tm(a.wearC);
 if(a.wear==='round'){for(const s of[-1,1]){const r=mesh(new THREE.TorusGeometry(.08,.014,6,18),wm,false);put(r,s*EX,EY,.03)}const br=mesh(new THREE.BoxGeometry(.1,.016,.016),wm,false);put(br,0,EY+.02,.035)}
 if(a.wear==='shades'){for(const s of[-1,1]){const r=mesh(new THREE.BoxGeometry(.15,.1,.02),tm('#1d1b2b'),false);put(r,s*EX,EY,.03)}const br=mesh(new THREE.BoxGeometry(.36,.025,.02),wm,false);put(br,0,EY+.05,.035)}
 if(a.wear==='visor'){const vm=new THREE.MeshToonMaterial({color:a.wearC,transparent:true,opacity:.65});const v=new THREE.Mesh(new THREE.BoxGeometry(.48,.12,.03),vm);put(v,0,EY,.04)}
 // tag
 let tag=null;/* names no longer float over heads: they ride on the speech bubble instead */
 addOutline(rig);
 return{g,rig,lower,legs,arms,head,tag,name:name||'',shirt:a.topC||'#ffc93c',mouthParts,smileParts,smileT:0,walk:0,h,air:-1,jst:'kick',act:null,emote:null,held:null,heldK:null};
}
export function animChar(c: Char,dt: number,moving: boolean,speed=1){/* the stride is driven by the ground actually covered, so feet plant instead of sliding */
 idleOff(c);
 const gp=c.g.position;let d=0;if(c.lx!=null){d=Math.hypot(gp.x-c.lx,gp.z-c.lz);if(d>1.5)d=0}c.lx=gp.x;c.lz=gp.z;
 if(c.airP!==undefined&&c.g.visible!==false){if(c.air>=0&&(c.airP<0||c.air<c.airP))jumpSound(gp.x,gp.z,c.airP>=0);else if(c.air<0&&c.airP>=0)landSound(gp.x,gp.z)}c.airP=c.air;/* jump, double-jump flip, landing */
 const v=dt>0?d/dt:0;c.spd=lerp(c.spd||0,moving?v:0,Math.min(1,dt*10));const sp=c.spd,cr=c.crouch||0,run=clamp((sp-2.4)/2.8,0,1)*(1-cr);
 if(sp>.8&&!c.swim&&c.air<0){c.dustT=(c.dustT||0)-dt*(.6+sp*.35);if(c.dustT<=0){c.dustT=.55+Math.random()*.35;kickUp(gp.x,gp.z,c.g.rotation.y,sp)}}/* every so often the ground kicks up a little: grass bits, sand, dirt, stone chips, wood dust */
 c.gw=lerp(c.gw||0,moving?1:0,Math.min(1,dt*(moving?9:7)));const w=c.gw;
 if(c.hipY==null){/* leg length in world units, measured once from the hip pivot to the lowest piece of the leg */c.hipY=c.legs[0].position.y;c.g.updateMatrixWorld(true);const l=c.legs[0],lo=c.feet?c.feet[0]:l.children.reduce((a: any,m: any)=>m.position.y<a.position.y?m:a),/* with knees, measure down to the foot */P1=new THREE.Vector3(),P2=new THREE.Vector3();l.getWorldPosition(P1);lo.getWorldPosition(P2);c.footL=P1.distanceTo(P2)}const L=c.footL,Aw=.6;
 const Ac=Aw*(1-.45*cr)/* a crouch takes shorter, softer steps */,D=lerp(.62,.42,run),A=lerp(Ac,.95,run),cyc=lerp(lerp(2*L*Math.sin(Ac)/.62,1.15,cr),1.7,run);/* sneaking: slow, deliberate steps *//* stride length in metres (two steps): a walk is matched to the legs so the planted foot stays put; a run gets a little flight */
 if(moving)c.walk+=Math.max(d/cyc*Math.PI*2,dt*5*speed);
 {const st=Math.floor(c.walk/Math.PI);if(c.stepN!==st){if(c.stepN!=null&&moving&&!c.swim&&c.air<0&&sp>.5&&c.g.visible!==false)stepSound(gp.x,gp.z,run>.3);c.stepN=st}}/* a footstep each time a foot comes down */
 const u0=(c.walk/(Math.PI*2))%1,f=Math.min(1,dt*50),lift=lerp(.06,.12,run);let drop=0;
 for(let i=0;i<2;i++){const u=(u0+i*.5)%1;let an,up=0;/* stance: the foot slides back at a steady rate under the moving body; swing: it lifts and swings forward */
  if(u<D){an=lerp(-A,A,u/D)}else{const t=(u-D)/(1-D);an=lerp(A,-A,t*t*(3-2*t));up=Math.sin(t*Math.PI)*lift}
  const lg=c.legs[i];lg.rotation.x=lerp(lg.rotation.x,an*w,f);lg.position.y=c.hipY+up*w*(1-cr);(c.legAn||(c.legAn=[0,0]))[i]=an*w;(c.legSw||(c.legSw=[0,0]))[i]=up/lift*w}
 const co=Math.cos(c.walk),cu=Math.cos(u0*Math.PI*2),arm=lerp(.45,.95,run)*w;
 c.arms[0].rotation.x=lerp(c.arms[0].rotation.x,cu*arm,f);c.arms[1].rotation.x=lerp(c.arms[1].rotation.x,-cu*arm,f);
 drop=L*(1-Math.cos(A*w))*lerp(1,.4,run)*(.5+.5*Math.cos(u0*Math.PI*4));/* a smooth dip twice per stride, lowest when the feet are spread */const fl=run*.05*w*Math.max(0,-Math.cos(u0*Math.PI*4)),by=-drop+fl+w*.015;/* hips dip as the feet spread and rise as they pass, so the planted foot stays on the ground */
 c.lower.position.y=lerp(c.lower.position.y,by,Math.min(1,dt*20));c.lower.rotation.y=-cu*.12*w;c.lower.rotation.z=co*.03*w*(1-run);
 c.lean=c.swim?0:w*lerp(.05,.16,run);
 c.head.position.y=(c.headY!=null?c.headY:.93*c.h+.4)+c.lower.position.y*.75+(moving?0:Math.sin(game.T*2)*.015*(1-w));c.head.rotation.z=lerp(c.head.rotation.z,moving?co*.025*w:Math.sin(game.T*1.3)*.03,Math.min(1,dt*8));poseChar(c,dt)}
export function startAct(c: Char,k: string,onHit?: any){const D=(<Record<string, number[]>>{eat:[1.15,.8],whack:[.4,.2],axe1:[.44,.23],axe2:[.62,.34],axe3:[.76,.47]})[k]||(SW[k]&&[SW[k].d,SW[k].hit]);if(!D)return;c.act={k,t:0,dur:D[0],hitT:D[1],hit:false,onHit};c.emote=null}
export const HQ0=new THREE.Quaternion(),HQ1=new THREE.Quaternion(),HQ2=new THREE.Quaternion(),HQI=new THREE.Quaternion(),HE=new THREE.Euler(),HV0=new THREE.Vector3(),HV1=new THREE.Vector3(),HV2=new THREE.Vector3(),HUP=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-Math.PI/2);
export function holdCamera(c: any){const it=c.held;if(!it||c.heldK!=='camera')return;const u=c.camU||0,A0=c.arms[0],A1=c.arms[1];
 if(u<=0){it.position.set(0,-.43,0);it.quaternion.identity();it.scale.setScalar(1);return}
 HQ0.setFromEuler(HE.copy(A0.rotation));HQ1.setFromEuler(HE.copy(A1.rotation));
 HV0.set(0,-.43,0).applyQuaternion(HQ0).add(A0.position);HV1.set(0,-.43,0).applyQuaternion(HQ1).add(A1.position);
 HV2.copy(HV0).add(HV1).multiplyScalar(.5);HV2.y+=.03;HV2.z+=.06;/* centred between the hands */
 HQI.copy(HQ0).invert();HV2.sub(A0.position).applyQuaternion(HQI);HQ2.copy(HQI).multiply(HUP);
 it.position.set(0,-.43,0).lerp(HV2,u);it.quaternion.identity().slerp(HQ2,u);it.scale.setScalar(1+.2*u)}
export function idleOff(c: any){const o=c.idO;if(!o)return;c.arms[0].rotation.x-=o[0];c.arms[0].rotation.z-=o[1];c.arms[1].rotation.x-=o[2];c.arms[1].rotation.z-=o[3];c.idO=null}
export function idleOn(c: any,dt: number): any{const ok=!c.emote&&!c.act&&c.air<0&&!c.sit&&(c.swimW||0)<.05&&(c.mapW||0)<.05;c.idW=lerp(c.idW||0,ok?1-(c.gw||0):0,Math.min(1,dt*3));const k=c.idW;
 if(c.idP==null)c.idP=Math.random()*20;const t=game.T+c.idP,b=Math.sin(t*1.9),sh=Math.sin(t*.55),sw=Math.sin(t*1.1+.7);
 c.rig.rotation.z+=sh*.035*k;c.rig.rotation.x+=b*.03*k;c.rig.scale.y=1+(b*.5+.5)*.022*k;c.rig.position.x+=sh*.025*k;
 if(k<.01)return 0;const camUp=c.heldK==='camera',h0=!!c.heldK;
 const o=[h0?0:(sw*.07+sh*.04)*k,h0?0:-(.07+(b*.5+.5)*.09-sh*.03)*k,camUp?0:(-sw*.07+sh*.04)*k,camUp?0:(.07+(b*.5+.5)*.09+sh*.03)*k];
 c.arms[0].rotation.x+=o[0];c.arms[0].rotation.z+=o[1];c.arms[1].rotation.x+=o[2];c.arms[1].rotation.z+=o[3];c.idO=o}
export function poseChar(c: any,dt: number){const A0=c.arms[0],A1=c.arms[1],L0=c.legs[0],L1=c.legs[1],h=c.h,f=Math.min(1,dt*14);
 idleOff(c);
 let rx=0,ry=0,px=0,py=0,pz=0,piv=.85*h;
 for(const q of[A0,A1,L0,L1])q.rotation.z=lerp(q.rotation.z,0,f);A0.rotation.y=lerp(A0.rotation.y,0,Math.min(1,dt*20));A1.rotation.y=lerp(A1.rotation.y,0,Math.min(1,dt*20));
 if(c.heldK&&!c.act)A0.rotation.x=lerp(A0.rotation.x,-.6,f);
 if(c.heldK==='camera'&&!c.act){c.camT=(c.camT||0)+dt*1.3;/* raise animation 30% quicker (hamilton) */const t=c.camT;
  c.camU=0;if(t<.55){const u=sm(t/.55);A0.rotation.x=.6*u;A0.rotation.z=-.3*u;ry=-.12*u}/* reach down into the pocket */
  else if(t<.95){const u=sm((t-.55)/.4);A0.rotation.x=lerp(.6,-.4,u);A0.rotation.z=-.3*(1-u);ry=-.12*(1-u)}/* pull it out */
  else{const u=sm(Math.min(1,(t-.95)/.6));A0.rotation.x=lerp(-.4,-1.72,u);A0.rotation.z=.4*u;A1.rotation.x=-1.72*u;A1.rotation.z=-.4*u;c.head.rotation.x=-.06*u;c.camU=u}}/* both hands bring it up in front of the face */
 holdCamera(c);
 const e=c.emote;
 if(e){e.t+=dt;const t=e.t;
  if(e.k==='wave'){A1.rotation.z=1.72+Math.sin(t*13)*.18;A1.rotation.x=-.12;c.head.rotation.z=-.08;if(t>2.4)c.emote=null}/* hand waves beside the head, never through it */
  else if(e.k==='dance'){const b=Math.sin(t*8);py=Math.abs(b)*.14;ry=Math.sin(t*4)*.45;A0.rotation.z=-1.3-b*.9;A1.rotation.z=1.3-b*.9;A0.rotation.x=A1.rotation.x=0;L0.rotation.x=b*.35;L1.rotation.x=-b*.35;c.head.rotation.z=b*.15}
  else if(e.k==='sit'&&e.lie){/* lying on a bed: on your back, head toward the headboard */py=e.seat+.13;rx=-Math.PI/2;piv=0;L0.rotation.x=L1.rotation.x=0;L0.rotation.z=-.05;L1.rotation.z=.05;A0.rotation.x=A1.rotation.x=0;A0.rotation.z=-.22;A1.rotation.z=.22;c.head.rotation.z=Math.sin(t*.8)*.04}
  else if(e.k==='sit'){py=e.seat?e.seat+SIT_LIFT-.357*h:-(.42*h-.15);/* on a seat the hips rest on top of it */L0.rotation.x=L1.rotation.x=e.seat?-1.25:-1.45;L0.rotation.z=-.12;L1.rotation.z=.12;A0.rotation.x=A1.rotation.x=-.55;c.head.rotation.z=Math.sin(t*1.2)*.05}
  else if(e.k==='ko'){rx=-Math.PI/2;piv=0;py=.3;L0.rotation.x=.15;L1.rotation.x=-.2;L0.rotation.z=-.35;L1.rotation.z=.35;A0.rotation.x=A1.rotation.x=-.3;A0.rotation.z=-1.2;A1.rotation.z=1.2;c.head.rotation.z=.3}/* knocked out: flat on your back, arms flung out */
  else if(e.k==='sleep'){rx=-Math.PI/2;piv=0;py=.32;pz=.5*h;L0.rotation.x=L1.rotation.x=0;A0.rotation.z=-.2;A1.rotation.z=.2;A0.rotation.x=A1.rotation.x=0;c.head.rotation.z=.25;
   e.z=(e.z||.4)-dt;if(e.z<=0){e.z=1.2;c.head.getWorldPosition(V2);floatAt('z',V2.x+.3,V2.y+.5,V2.z)}}}
 const rc=c.react;/* town hall reactions: upper body only, so you stay seated */
 if(rc){rc.t+=dt;const t=rc.t,H=c.head,fade=Math.min(1,t*5,Math.max(0,(rc.d-t)*4));
  if(rc.k==='clap'){const s=(Math.sin(t*17)+1)/2;A0.rotation.x=A1.rotation.x=-1.25*fade;A0.rotation.z=(.05+.42*s)*fade;A1.rotation.z=-(.05+.42*s)*fade}
  else if(rc.k==='wave'){A1.rotation.z=(1.72+Math.sin(t*13)*.18)*fade;A1.rotation.x=-.12*fade}
  else if(rc.k==='shake'){H.rotation.y=Math.sin(t*13)*.42*fade}
  else if(rc.k==='nod'){H.rotation.x=Math.abs(Math.sin(t*7))*.32*fade}
  else if(rc.k==='facepalm'){A1.rotation.x=-1.55*fade;A1.rotation.z=-.3*fade;H.rotation.x=.35*fade;H.rotation.z=Math.sin(t*2.2)*.06*fade}/* the hand meets the face from below as the head drops into it */
  else if(rc.k==='laugh'){H.rotation.x=(-.22+Math.sin(t*20)*.07)*fade;py+=Math.abs(Math.sin(t*20))*.03*fade;A0.rotation.x=A1.rotation.x=-.75*fade;A0.rotation.z=.35*fade;A1.rotation.z=-.35*fade;
   rc.f=(rc.f||.2)-dt;if(rc.f<=0&&t<rc.d-.4){rc.f=.55;H.getWorldPosition(V2);floatAt('ha',V2.x+(Math.random()-.5)*.6,V2.y+.45,V2.z)}}
  if(t>=rc.d){c.react=null;H.rotation.y=0;H.rotation.z=0}}
 c.exprWant=c.react?EXPR[c.react.k]:c.emote?EXPR[c.emote.k]:null;applyFace(c);
 let kT0=0,kT1=0,eT=-1;/* knee and elbow bends this frame (-1: elbows follow the default) */
 if(c.air>=0){c.air+=dt;const ph=Math.min(1,c.air/.66),w=Math.sin(ph*Math.PI);
  if(c.jst==='flip'){rx=sm(ph)*Math.PI*2;L0.rotation.x=L1.rotation.x=-1.7*w;kT0=kT1=2.3*w;eT=1.5*w;/* a tight tuck through the flip */A0.rotation.x=A1.rotation.x=-1.3*w;A0.rotation.z=-.4*w;A1.rotation.z=.4*w}
  else if(c.jst==='star'){ry=sm(ph)*Math.PI*2;A0.rotation.z=-2.5*w;A1.rotation.z=2.5*w;A0.rotation.x=A1.rotation.x=0;L0.rotation.z=-.6*w;L1.rotation.z=.6*w;L0.rotation.x=L1.rotation.x=0}
  else{const k=Math.sin(ph*Math.PI*3);L0.rotation.x=(k*1.1-.25)*w;L1.rotation.x=(-k*1.1-.25)*w;kT0=(.9+Math.max(0,-k)*.9)*w;kT1=(.9+Math.max(0,k)*.9)*w;eT=.9*w;/* knees tuck up on the jump */A0.rotation.x=-k*1.6*w;A1.rotation.x=k*1.6*w;A0.rotation.z=-.5*w;A1.rotation.z=.5*w;rx=.18*w}}
 const a=c.act;
 if(a){a.t=a.fz!=null?a.fz:a.t+dt;const t=a.t,sg=(t0: number,t1: number)=>clamp((t-t0)/(t1-t0),0,1);let trail=false;
  if(a.k==='whack'){A0.rotation.x=t<.13?lerp(-.3,-2.8,sm(sg(0,.13))):t<.22?lerp(-2.8,-.5,sg(.13,.22)**2):lerp(-.5,0,sg(.22,.4));ry=t<.13?-.2*sm(sg(0,.13)):t<.22?lerp(-.2,.25,sg(.13,.22)):lerp(.25,0,sg(.22,.4));A0.rotation.z=-.15}
  else if(a.k==='axe1'){// diagonal slash
   A0.rotation.x=t<.15?lerp(-.6,-2.9,sm(sg(0,.15))):t<.27?lerp(-2.9,-.3,sg(.15,.27)**1.5):lerp(-.3,-.6,sm(sg(.27,.44)));
   A0.rotation.z=t<.15?lerp(0,-.9,sm(sg(0,.15))):t<.27?lerp(-.9,.75,sg(.15,.27)):lerp(.75,0,sm(sg(.27,.44)));
   ry=t<.15?lerp(0,-.55,sm(sg(0,.15))):t<.27?lerp(-.55,.75,sg(.15,.27)):lerp(.75,0,sm(sg(.27,.44)));A1.rotation.z=.5;trail=t>.14&&t<.3}
  else if(a.k==='axe2'){// spinning sweep
   const u=sg(.04,.52);A0.rotation.x=-1.5;A0.rotation.z=-1.25*Math.sin(Math.min(1,t/.1)*Math.PI/2);A1.rotation.z=1;ry=-sm(u)*Math.PI*2;py=Math.sin(sg(0,.62)*Math.PI)*.3;L0.rotation.x=-.5*Math.sin(u*Math.PI);trail=t>.06&&t<.52}
  else if(a.k==='axe3'){// leap and slam
   py=Math.sin(sg(0,.47)*Math.PI)*1.05;const x=t<.3?lerp(-.6,-3.1,sm(sg(0,.3))):t<.47?lerp(-3.1,-.25,sg(.3,.47)**2):lerp(-.25,-.6,sm(sg(.55,.76)));
   A0.rotation.x=A1.rotation.x=x;A1.rotation.z=.25;A0.rotation.z=-.25;rx=t<.3?lerp(0,-.25,sg(0,.3)):t<.47?lerp(-.25,.4,sg(.3,.47)):lerp(.4,0,sm(sg(.47,.76)));
   L0.rotation.x=L1.rotation.x=-.7*Math.sin(sg(0,.47)*Math.PI);trail=t>.3&&t<.49}
  else if(a.k==='eat'){/* hand to mouth, a few quick bites, then back down */const up=t<.22?sm(t/.22):t<.95?1:1-sm((t-.95)/.2),ch=t>.22&&t<.9?Math.sin((t-.22)*22):0;
   A0.rotation.x=-2.25*up;A0.rotation.z=.55*up;c.head.rotation.x=(.12+ch*.07)*up;py+=Math.abs(ch)*.012;if(c.held){const b=t<.8?1:Math.max(0,1-(t-.8)*8);c.held.scale.setScalar(b)}}
  else if(SW[a.k]){const m=SW[a.k],p=swordPose(a.k,t,restPose(!!c.swD,!!c.sw2In)),lw=1-(c.gw||0);/* sword moves (see sword.ts) */
   A0.rotation.x=p[0];A0.rotation.y=p[1];A0.rotation.z=p[2];A1.rotation.x=p[3];A1.rotation.z=p[4];A1.rotation.y=p[11]||0;ry=p[5];rx+=p[6];py+=p[7];if(c.sword&&c.swIn)c.sword.rotation.x=p[8];if(c.sword2&&c.sw2In)c.sword2.rotation.x=p[8];
   L0.rotation.x=lerp(L0.rotation.x,p[9],lw);L1.rotation.x=lerp(L1.rotation.x,p[10],lw);
   if(m.trail&&t>m.trail[0]&&t<m.trail[1]&&c.sword&&c.swIn){c.sword.userData.tip.getWorldPosition(V2);spark(V2);if(c.sw2In&&c.sword2){c.sword2.userData.tip.getWorldPosition(V2);spark(V2)}}}
  if(trail&&c.held&&c.held.userData.tip){c.held.userData.tip.getWorldPosition(V2);spark(V2)}
  if(!a.hit&&t>=a.hitT){a.hit=true;if(a.onHit)a.onHit()}
  if(t>=a.dur){c.act=null;c.lastEnd=performance.now()}}
 c.gk=lerp(c.gk||0,c.guard&&c.swIn?1:0,Math.min(1,dt*16));guardShield(c,dt);
 if(c.swIn&&!c.act&&!c.emote&&c.air<0&&!c.sit){const gk=c.gk,tw=(c.tired||0)*(1-gk),st=swordStance(clamp(((c.spd||0)-1)/4,0,1)*(1-tw),tw,!!c.sw2In),p=gk>.001?st.map((v: number,i: number)=>lerp(v,GUARD_POSE[i]??v,gk)):st;/* eases up into the guard and back down *//* sword out: guard stance, blade trailing on a run; held up across you when guarding */
  A0.rotation.x=p[0];A0.rotation.y=p[1];A0.rotation.z=p[2];A1.rotation.x=p[3];A1.rotation.z=p[4];A1.rotation.y=p[11]||0;if(c.sword2&&c.sw2In)c.sword2.rotation.x=p[8];
  ry=p[5];rx+=p[6]+(tw?Math.sin(game.T*9)*.04*tw:0)+.1*gk;py+=p[7]-.07*gk;if(c.sword)c.sword.rotation.x=p[8];const lw=1-(c.gw||0);L0.rotation.x=lerp(L0.rotation.x,p[9],lw);L1.rotation.x=lerp(L1.rotation.x,p[10],lw)}
 if(c.heldK==='bow'&&!c.act&&!c.emote&&!c.sit&&!(c.swimW>.3)){if(c.rbow!=null)c.bowU=lerp(c.bowU||0,c.rbow,Math.min(1,dt*10));/* someone else's bow */const u=c.bowU||0,p=bowPose(u);/* the bow: low at the ready, drawn up to the cheek */
  A0.rotation.x=p[0];A0.rotation.y=p[1];A0.rotation.z=p[2];A1.rotation.x=p[3];A1.rotation.z=p[4];A1.rotation.y=p[11];ry=lerp(ry,p[5],.5+u*.5);rx+=p[6];
  if(c.held&&c.held.userData.bow)bowString(c.held.userData.bow,u)}
 // reading the map: both hands up holding it open
 c.mapW=lerp(c.mapW||0,c.map?1:0,Math.min(1,dt*7));
 if(c.mapW>.01){const w=c.mapW;A0.rotation.x=lerp(A0.rotation.x,-1.3,w);A1.rotation.x=lerp(A1.rotation.x,-1.3,w);A0.rotation.z=lerp(A0.rotation.z,-.5,w);A1.rotation.z=lerp(A1.rotation.z,.5,w);// hands out on the rollers, clear of the map
  if(!c.mapG)c.mapG=mapMesh(c);const m=c.mapG,u=clamp((w-.3)/.7,0,1),e=sm(u);m.visible=true;m.position.set(0,lerp(.35*h+.1,.7*h+.22,sm(Math.min(1,w*1.6))),lerp(.25,.42,w));
  m.userData.paper.scale.x=Math.max(.04,e);for(const[i,r]of m.userData.rolls.entries())r.position.x=(i?1:-1)*(MAPW/2*Math.max(.04,e)+.03);if(c.held)c.held.visible=false}
 else if(c.mapG)c.mapG.visible=false;
 // swimming: body flat in the water, front crawl arms, flutter kick
 for(const q of[A0,A1])if(Math.abs(q.rotation.x)>Math.PI)q.rotation.x=Math.atan2(Math.sin(q.rotation.x),Math.cos(q.rotation.x));
 c.swimW=lerp(c.swimW||0,c.swim?1:0,Math.min(1,dt*6));
 c.crawlW=lerp(c.crawlW||0,c.swim&&c.swimMove?1:0,Math.min(1,dt*4));
 if(c.swimW>.01){const w=c.swimW;c.swimT=(c.swimT||0)+dt*(c.swimMove?1:.55);const t=c.swimT*6;{const on=!!(c.swimMove&&c.swim);if(on&&!c.strokeOn){const q=c.g.position;stepSound(q.x,q.z,false,'water')}c.strokeOn=on}/* one splash when you start swimming, not every stroke (hamilton: too repetitive) */rx=lerp(rx,1.3,w*c.crawlW);
  if(c.swim&&c.crawlW<.5){// still in the water: upright, treading water and bobbing
   A0.rotation.x=-.35+Math.sin(t*.9)*.2;A1.rotation.x=-.35-Math.sin(t*.9)*.2;A0.rotation.z=-(.95+Math.sin(t*1.2)*.35);A1.rotation.z=.95+Math.sin(t*1.2)*.35;
   L0.rotation.x=Math.sin(t*1.5)*.35;L1.rotation.x=-Math.sin(t*1.5)*.35;py+=Math.sin(t*.7)*.05;c.head.rotation.z=Math.sin(t*.5)*.05}
  else if(c.swim){A0.rotation.x=-(t%(Math.PI*2));A1.rotation.x=-((t+Math.PI)%(Math.PI*2));A0.rotation.z=-.3;A1.rotation.z=.3;L0.rotation.x=Math.sin(t*2.2)*.45;L1.rotation.x=-Math.sin(t*2.2)*.45;c.head.rotation.z=Math.sin(t)*.08}}
 if(c.held)c.held.visible=!c.swIn&&!(c.swimW>.3)&&!(c.mapW>.05)&&!(c.heldK==='camera'&&(c.camT||0)<.55);
 {const w=(c.crouch||0)*(c.air<0&&!c.emote&&!c.sit&&!(c.swimW>.3)?1:0),K=c.knees,F=c.feet,E=c.elbows,gw=c.gw||0;/* knees, elbows and a sneaking crouch (forest walk, hamilton) */
  if(w>.01){const A=1.05*w,lean=.2*w,an=c.legAn||[0,0],swg=c.legSw||[0,0];/* knees bend, hips sink, feet stay flat; each step is the walk's own swing, shortened, with the knee lifting the foot through */
   py-=.34*(1-Math.cos(A))*h;rx+=lean;
   L0.rotation.x=-A-lean+an[0];L1.rotation.x=-A-lean+an[1];L0.rotation.z=lerp(L0.rotation.z,-.12,w);L1.rotation.z=lerp(L1.rotation.z,.12,w);
   kT0=2*A+swg[0]*.7*w;kT1=2*A+swg[1]*.7*w;
   if(!c.act&&!c.swIn&&c.heldK!=='bow'){const ca=Math.cos((c.walk||0))*.18*gw;A0.rotation.x=lerp(A0.rotation.x,-.55+ca,w);A1.rotation.x=lerp(A1.rotation.x,-.55-ca,w);A0.rotation.z=lerp(A0.rotation.z,-.28,w);A1.rotation.z=lerp(A1.rotation.z,.28,w)}
   eT=1.25*w;c.head.rotation.x=lerp(c.head.rotation.x||0,-.2,w)}
  else if(c.crouchW){c.head.rotation.x=0}
  if(K){const kf=Math.min(1,dt*(c.air>=0?14:20));K[0].rotation.x=lerp(K[0].rotation.x,kT0,kf);K[1].rotation.x=lerp(K[1].rotation.x,kT1,kf)}
  if(F&&K)for(let n=0;n<2;n++){const L=n?L1:L0;F[n].rotation.x=-(L.rotation.x+K[n].rotation.x+rx)*Math.min(1,w*1.5)}/* soles flat on the ground */
  if(E){const busy=c.swIn||c.held||c.act||c.heldK==='bow'||(c.swimW||0)>.3||c.emote,et=busy?0:eT>=0?eT:.2+.25*gw,ef=Math.min(1,dt*12);/* a natural bend; straight while the hands hold something */
   for(const e of E)e.rotation.x=lerp(e.rotation.x,-et,ef)}
  c.crouchW=w}
 if(c.lean&&!c.emote&&!c.act&&c.air<0)rx+=c.lean;c.rig.rotation.set(rx,ry,0);
 if(piv&&rx)c.rig.position.set(px,py+piv-piv*Math.cos(rx),pz-piv*Math.sin(rx));else c.rig.position.set(px,py,pz);idleOn(c,dt)}
export function itemMesh(k: string){const g=new THREE.Group();
 if(k==='hammer'){const wd=tm('#a8743f'),mt=tm('#8d939e');const hd=mesh(new THREE.CylinderGeometry(.028,.034,.5,8),wd);hd.rotation.x=Math.PI/2;hd.position.z=.22;g.add(hd);
  const head=mesh(new THREE.BoxGeometry(.08,.2,.08),mt);head.position.set(0,.02,.48);g.add(head);const face=mesh(new THREE.CylinderGeometry(.05,.05,.05,10),mt);face.position.set(0,.13,.48);g.add(face)}
 if(k==='shovel'){const wd=tm('#a8743f'),mt=tm('#8d939e');const hd=mesh(new THREE.CylinderGeometry(.026,.03,.78,8),wd);hd.rotation.x=Math.PI/2;hd.position.z=.32;g.add(hd);
  const grip=mesh(new THREE.BoxGeometry(.16,.035,.035),wd);grip.position.z=-.07;g.add(grip);
  const bl=mesh(new THREE.BoxGeometry(.2,.025,.24),mt);bl.position.set(0,-.01,.82);g.add(bl);const tip=mesh(new THREE.CylinderGeometry(.1,.1,.025,14,1,false,0,Math.PI),mt);tip.position.set(0,-.01,.94);g.add(tip)}
 if(k==='axe'){/* a plain stick for now (hamilton): still counts as a weapon */g.scale.setScalar(1.35);const bk=tm('#a8743f');
  const s1=mesh(new THREE.CylinderGeometry(.03,.038,.45,7),bk);s1.rotation.x=Math.PI/2;s1.position.z=.2;g.add(s1);
  const s2=mesh(new THREE.CylinderGeometry(.024,.03,.4,7),bk);s2.rotation.x=Math.PI/2-.22;s2.position.set(0,-.04,.6);g.add(s2);
  const tw=mesh(new THREE.CylinderGeometry(.012,.018,.16,6),bk);tw.rotation.set(Math.PI/2,0,.9);tw.position.set(.06,0,.42);g.add(tw);
  const lf=mesh(SPH,tm('#7bd389'));lf.scale.set(.05,.015,.035);lf.position.set(.12,.01,.46);g.add(lf);
  const tip=new THREE.Object3D();tip.position.set(0,-.08,.8);g.add(tip);g.userData.tip=tip}
 if(k==='sign'){const st=mesh(new THREE.BoxGeometry(.05,.05,.6),tm('#8b5a3c'));st.position.z=.25;g.add(st);
  const b=mesh(new THREE.BoxGeometry(.42,.06,.3),tm('#e9c48a'));b.position.set(0,-.02,.6);g.add(b)}
 if(k==='camera'){/* classic black film camera with a silver top plate */const bd=mesh(new THREE.BoxGeometry(.34,.22,.14),tm('#2b2b31'));bd.rotation.x=Math.PI/2;bd.position.set(0,-.02,.1);g.add(bd);
  const tp=mesh(new THREE.BoxGeometry(.345,.225,.045),tm('#c9ced6'));tp.rotation.x=Math.PI/2;tp.position.set(0,-.02,.185);g.add(tp);
  const rg=mesh(new THREE.CylinderGeometry(.085,.09,.07,14),tm('#c9ced6'));rg.position.set(0,-.1,.1);g.add(rg);
  const ln=mesh(new THREE.CylinderGeometry(.065,.07,.1,14),tm('#1a1a1f'));ln.position.set(0,-.13,.1);g.add(ln);
  const bt=mesh(new THREE.BoxGeometry(.06,.04,.04),tm('#e8505b'));bt.position.set(.1,.03,.22);g.add(bt)}
 if(k==='backpack'||k==='bigpack'){const big=k==='bigpack';if(big)g.scale.setScalar(1.25);const b=mesh(SPH,tm(big?'#6b4a8a':'#9a6338'));b.scale.set(.2,.22,.1);b.rotation.x=-Math.PI/2;b.position.set(0,-.02,.2);g.add(b);const f=mesh(SPH,tm(big?'#4a3466':'#7a4a28'));f.scale.set(.19,.1,.09);f.rotation.x=-Math.PI/2;f.position.set(0,.0,.33);g.add(f)}
 if(k==='path'||k==='cobble'||k==='grass'||k==='sand'){const t=mesh(new THREE.BoxGeometry(.34,.06,.34),tm((<Record<string, string>>{path:'#c9a070',cobble:'#b8b0a2',grass:'#6fd35b',sand:'#ffe1a0'})[k]));t.position.set(0,-.04,.26);g.add(t)}
 if(k==='tree'||k==='palm'){const pot=mesh(new THREE.CylinderGeometry(.09,.07,.12,10),tm('#c77a4a'));pot.position.set(0,-.03,.2);g.add(pot);const lf=mesh(k==='tree'?new THREE.IcosahedronGeometry(.13,0):new THREE.ConeGeometry(.14,.18,6),tm(k==='tree'?'#45c25a':'#3fbf5a'));lf.position.set(0,.12,.2);g.add(lf)}
 if(k==='bow'){const b=bowMesh();g.add(b);const ar=arrowMesh();ar.rotation.x=Math.PI/2;ar.visible=false;b.add(ar);b.userData.arrow=ar;g.userData.strs=b.userData.strs;g.userData.arrow=ar;g.userData.bow=b}
 if(k==='dagger'){const d=swordMesh(true);d.scale.setScalar(.55);d.rotation.z=Math.PI/2;d.position.set(0,-.08,-.05);g.add(d)}
 if(k==='dual'){for(const s of[-1,1]){const sw=swordMesh(true);sw.rotation.set(0,s*.35,Math.PI/2);sw.position.set(s*.08,-.06,-.1);g.add(sw)}}
 if(k==='sword'){/* lying flat on the ground (the one in your hand comes from the sheath) */const sw=swordMesh();sw.rotation.z=Math.PI/2;sw.position.set(0,-.06,-.1);g.add(sw)}
 if(k==='fruit'){/* forest walk: a little cluster of berries in the hand */for(const[i,[x,y,z]]of[[0,0,0],[.06,.015,.02],[-.055,.01,.03],[.005,.065,.01]].entries()){const b=mesh(SPH,tm(i%2?'#7b3fb8':'#d9213b'));b.scale.setScalar(.05);b.position.set(x,y-.02,z+.1);g.add(b)}const lf=mesh(SPH,tm('#6bd968'));lf.scale.set(.04,.012,.025);lf.position.set(.035,.08,.1);lf.rotation.z=-.5;g.add(lf)}
 if(k==='map'){const pp=mesh(new THREE.BoxGeometry(.5,.03,.36),tm('#bfe9a8'));pp.position.set(0,-.05,.3);g.add(pp);
  for(const x of[-.08,.08]){const f=mesh(new THREE.BoxGeometry(.015,.035,.36),tm('#8fc27a'),false);f.position.set(x,-.045,.3);g.add(f)}
  const xm=mesh(new THREE.BoxGeometry(.1,.04,.025),tm('#e8505b'),false);xm.position.set(.15,-.04,.26);xm.rotation.y=.8;g.add(xm)}
 return g}
export const BUILDS=['house','townhall','npchome','dock','o_bridge','o_fountain','o_lamp'];
export function heldOf(k: string | null | undefined){if(!k||k==='sword'||k==='dual'||k==='dagger')return null;/* the sword comes out of its sheath instead (see combat.ts) */if(k==='shovel')return'shovel';if(BUILDS.includes(k)||(typeof PERMIT!=='undefined'&&PERMIT[k]))return'hammer';return k}
export function hardHat(){const g=new THREE.Group(),y=tm('#ffc93c'),yd=tm('#f2ae22'),DG=new THREE.SphereGeometry(1,24,12,0,Math.PI*2,0,Math.PI/2);
 const dome=mesh(DG,y);dome.scale.set(.6,.5,.58);g.add(dome);
 const ridge=mesh(DG,yd);ridge.scale.set(.12,.535,.6);g.add(ridge);/* the raised stripe over the top */
 const brim=mesh(new THREE.CylinderGeometry(1,1,.035,28),y);brim.scale.set(.68,1,.66);brim.position.set(0,.01,.06);g.add(brim);
 const band=mesh(new THREE.CylinderGeometry(.605,.605,.07,24,1,true),yd);band.position.y=.045;band.scale.z=.965;g.add(band);
 g.position.set(0,.14,-.02);g.rotation.x=-.1;return g}
export function setHat(c: any,on: boolean){if(!!c.hat===on)return;if(c.hat){c.hat.parent&&c.hat.parent.remove(c.hat);c.hat=null;for(const o of c.hatHid||[])o.visible=true;c.hatHid=null}if(!on||!c.head)return;const sh=c.head.children[0]||c.head,h=hardHat();sh.add(h);addOutline(h);c.hat=h;
 /* hair bits on top of the head (spikes, buns) would poke through the hat: tuck them away while it's on */c.hatHid=sh.children.slice(2).filter((o: any)=>o.isMesh&&o!==h&&!(o.material&&o.material.map)&&o.position.y>.2&&o.visible);for(const o of c.hatHid)o.visible=false}
export function setHeld(c: Char,k: string | null | undefined){k=heldOf(k);setHat(c,k==='hammer'||k==='shovel');c.camT=0;c.camU=0;if(c.held){c.held.parent&&c.held.parent.remove(c.held);c.held=null}c.heldK=k||null;if(!k)return;
 const it=itemMesh(k);it.position.y=c.handY||-.43;(k==='bow'&&c.grip?c.grip[1]:c.grip?c.grip[0]:c.arms[0]).add(it);addOutline(it);c.held=it;c.bowU=0}/* the bow goes in the left hand */
export const SIT_LIFT=.08;

// main.ts adds film grain to every built character; imports can't be reassigned from outside,
// so it wraps both builders through here (internal calls, e.g. buildChar -> buildOld, see the wrapped one)
export function wrapBuilders(w: any){
  // @ts-expect-error: the builders are rebound on purpose so every caller gets the wrapped version
  buildChar=w(buildChar);
  // @ts-expect-error: as above, for the legacy builder
  buildOld=w(buildOld)}

/** The guard, made visible: a pale bubble of light all around you while the blade is up, flaring when a blow lands on it. */
const SHIELD_G=new THREE.SphereGeometry(1.05,28,18);/* a whole bubble around you (hamilton) */
export function guardShield(c: any,dt: number){const k=c.gk||0;if(k<.02&&!c.shield)return;
 if(!c.shield){const m=new THREE.Mesh(SHIELD_G,new THREE.MeshBasicMaterial({color:'#bfe6ff',transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));m.position.set(0,.92,0);m.renderOrder=5;c.g.add(m);c.shield=m}
 const m=c.shield;c.guardHit=Math.max(0,(c.guardHit||0)-dt);const fl=c.guardHit/.35;m.visible=k>.02||fl>0;m.material.opacity=k*(.13+.04*Math.sin(game.T*7))+fl*.45;const sc=.9+.1*k+fl*.1;m.scale.set(sc,sc*1.08,sc)}
