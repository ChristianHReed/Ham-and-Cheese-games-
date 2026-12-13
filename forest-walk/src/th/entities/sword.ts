// The sword every islander carries: its model, where it rests (in a sheath across the back, or in the right hand),
// and the key poses of every sword move. Moves are short and sharp, in the anime way: a tiny wind-up, a strike that
// lands within a frame or two, a frozen beat on the follow-through, then a quick return to guard. No spins.
import * as THREE from 'three';
import { tm, mesh, SPH } from '../render/materials';
import { lerp } from '../core/util';

/** The sword: the grip is at the origin (where the hand holds it) and the blade points along +z. */
export function swordMesh(dark=false){const g=new THREE.Group(),steel=tm('#e9eef5'),edge=tm('#aab6c4'),gold=tm(dark?'#c9d3e0':'#ffc93c'),wrap=tm(dark?'#2c2340':'#5a3446');
 const grip=mesh(new THREE.CylinderGeometry(.026,.03,.2,8),wrap);grip.rotation.x=Math.PI/2;grip.position.z=.02;g.add(grip);
 const pom=mesh(SPH,gold);pom.scale.setScalar(.042);pom.position.z=-.1;g.add(pom);
 const guard=mesh(new THREE.BoxGeometry(.24,.045,.05),gold);guard.position.z=.13;g.add(guard);
 const blade=mesh(new THREE.BoxGeometry(.075,.018,.66),steel);blade.position.z=.48;g.add(blade);
 const fuller=mesh(new THREE.BoxGeometry(.018,.024,.48),edge,false);fuller.position.z=.43;g.add(fuller);
 const tg=new THREE.ConeGeometry(.053,.14,4);tg.rotateY(Math.PI/4);tg.scale(1,1,.24);tg.rotateX(Math.PI/2);/* a flat point */
 const tip=mesh(tg,steel);tip.position.z=.88;g.add(tip);
 const end=new THREE.Object3D();end.position.z=.9;g.add(end);g.userData.tip=end;return g}

/** Builds the sheath on a character's back with the sword in it. The hilt sits up by the right shoulder. */
export function swordOnBack(lower: THREE.Object3D,pack: boolean){const back=new THREE.Group();
 back.position.set(-.2,.98,pack?-.4:-.3);back.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(.42,-.66,-.04).normalize());
 const sh=mesh(new THREE.BoxGeometry(.11,.045,.7),tm('#6b4630'));sh.position.z=.5;back.add(sh);
 const cap=mesh(new THREE.BoxGeometry(.12,.05,.08),tm('#ffc93c'));cap.position.z=.86;back.add(cap);
 const mouth=mesh(new THREE.BoxGeometry(.13,.055,.05),tm('#ffc93c'));mouth.position.z=.16;back.add(mouth);
 lower.add(back);const sword=swordMesh();back.add(sword);return{back,sword}}

/** The second sheath, for a pair of blades: it crosses the first, hilt up by the left shoulder. */
export function swordOnBack2(lower: THREE.Object3D,pack: boolean){const back=new THREE.Group();
 back.position.set(.2,.98,pack?-.42:-.32);back.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(-.42,-.66,-.04).normalize());
 const sh=mesh(new THREE.BoxGeometry(.1,.04,.62),tm('#4a3a5c'));sh.position.z=.45;back.add(sh);
 const cap=mesh(new THREE.BoxGeometry(.11,.045,.07),tm('#c9d3e0'));cap.position.z=.77;back.add(cap);
 const mouth=mesh(new THREE.BoxGeometry(.12,.05,.05),tm('#c9d3e0'));mouth.position.z=.15;back.add(mouth);
 lower.add(back);const sword=swordMesh(true);sword.scale.setScalar(.9);back.add(sword);return{back,sword}}
/** The bow, for the left hand: the limb runs along the hand's z (upright when the arm points ahead), its belly away from
   the archer (-y) and the tips curving back (+y); the string joins the tips through the nock, pulled back as it's drawn. */
export function bowMesh(){const g=new THREE.Group(),wood=tm('#8a5a34'),wrap=tm('#3e7a4f'),V3=THREE.Vector3;
 const curve=new THREE.CatmullRomCurve3([new V3(0,.2,-.46),new V3(0,.06,-.25),new V3(0,0,0),new V3(0,.06,.25),new V3(0,.2,.46)]);
 g.add(mesh(new THREE.TubeGeometry(curve,24,.024,6),wood));
 const grip=mesh(new THREE.CylinderGeometry(.036,.036,.14,8),wrap);grip.rotation.x=Math.PI/2;g.add(grip);
 const sm=new THREE.MeshBasicMaterial({color:'#f4ead2'}),s1=new THREE.Mesh(new THREE.CylinderGeometry(.006,.006,1,4),sm),s2=s1.clone();g.add(s1,s2);g.userData.strs=[s1,s2];
 bowString(g,0);return g}
const TIPA=new THREE.Vector3(0,.2,-.46),TIPB=new THREE.Vector3(0,.2,.46),NK=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0),DV=new THREE.Vector3();
/** Draws the string (u from 0, slack, to 1, fully drawn) and sets the arrow on it, if there is one. */
export function bowString(b: THREE.Object3D,u: number){const [s1,s2]=b.userData.strs;NK.set(0,.2+.3*u,0);
 for(const [s,tip] of [[s1,TIPA],[s2,TIPB]] as [THREE.Mesh,THREE.Vector3][]){DV.subVectors(NK,tip);s.scale.y=DV.length();s.position.copy(tip).addScaledVector(DV,.5);s.quaternion.setFromUnitVectors(UP,DV.normalize())}
 const ar=b.userData.arrow;if(ar){ar.visible=u>.06;ar.position.set(0,NK.y-.35,0)}}
/** An arrow, pointing along +z. */
export function arrowMesh(){const g=new THREE.Group();const sh=mesh(new THREE.CylinderGeometry(.012,.012,.7,5),tm('#c79a62'));sh.rotation.x=Math.PI/2;g.add(sh);
 const hd=mesh(new THREE.ConeGeometry(.035,.09,4),tm('#aab6c4'));hd.rotation.x=Math.PI/2;hd.position.z=.39;g.add(hd);
 const f=mesh(new THREE.BoxGeometry(.006,.07,.14),tm('#ff6b5b'));f.position.z=-.3;g.add(f);const f2=f.clone();f2.rotation.z=Math.PI/2;g.add(f2);return g}

/** Puts the sword in the right hand, or back in its sheath. */
export function swordToHand(c: any,scale=1.2){if(!c.sword)return;const g=c.grip?c.grip[0]:c.arms[0];g.add(c.sword);c.sword.position.set(0,c.handY||-.36,0);c.sword.rotation.set(0,0,0);c.sword.scale.setScalar(scale);c.swIn=true}/* a dagger is the same blade, small */
export function swordToBack(c: any){if(!c.sword||!c.swBack)return;c.swBack.add(c.sword);c.sword.position.set(0,0,0);c.sword.rotation.set(0,0,0);c.sword.scale.setScalar(1);c.swIn=false;sword2ToBack(c)}
/** The second blade of a pair: into the left hand, or back. */
export function sword2ToHand(c: any){if(!c.sword2)return;const g=c.grip?c.grip[1]:c.arms[1];g.add(c.sword2);c.sword2.position.set(0,c.handY||-.36,0);c.sword2.rotation.set(0,0,0);c.sword2.scale.setScalar(1.1);c.sw2In=true}
export function sword2ToBack(c: any){if(!c.sword2||!c.swBack2||!c.sw2In)return;c.swBack2.add(c.sword2);c.sword2.position.set(0,0,0);c.sword2.rotation.set(0,0,0);c.sword2.scale.setScalar(.9);c.sw2In=false}

/* A pose: [right arm lift, right arm turn, right arm out, left arm lift, left arm out, body turn, body tilt, body height, wrist, right leg, left leg, left arm turn].
   Lift raises the arm forward: -1.57 is straight ahead, about -3.2 straight up. Turn swings it around the shoulder: negative out to
   the right, positive across the body. The wrist angles the blade: 1.57 carries it straight on from the arm, less tips it up. */
export type Pose=number[];
/* left arm turn (index 11, added for dual blades and the bow): positive out to the left, negative across the body; 0 when left out */
const H=Math.PI/2;
const G: Pose=[-1.1,.3,0,-.5,.3,-.2,.06,-.04,.58,.25,-.2];/* guard: blade up and forward, knees soft */
const RUN: Pose=[.6,-.2,0,-.2,.3,0,0,0,2.0,0,0];/* running: blade trails low behind */
const R0: Pose=[0,0,0,0,0,0,0,0,0,0,0];/* empty-handed rest */
const W1: Pose=[-1.45,-1.9,0,-.7,.25,-.6,.02,-.07,H,.3,-.3],S1: Pose=[-1.5,1.15,0,-.2,.35,.75,.12,-.1,H,-.3,.45],S1b: Pose=[-1.5,1.25,0,-.2,.37,.8,.13,-.11,H,-.3,.45];/* right to left, flat */
const W2: Pose=[-1.1,1.3,0,-.6,.3,.6,.04,-.1,H,-.2,.3],S2: Pose=[-2.15,-1.5,0,-.4,.3,-.7,-.05,.02,H,.4,-.3],S2b: Pose=[-2.2,-1.6,0,-.4,.32,-.75,-.06,.02,H,.4,-.3];/* rising backhand, left to right */
const W3: Pose=[-3.3,.25,0,-3.3,-.25,-.05,-.2,.03,.68,-.2,.1],S3: Pose=[-1.2,.25,0,-1.2,-.3,0,.38,-.14,1.81,.55,-.55],S3b: Pose=[-1.18,.25,0,-1.18,-.3,0,.4,-.16,1.81,.55,-.55];/* two-handed overhead chop */
const REACH: Pose=[-3.3,0,-.1,-.3,.2,-.3,-.04,0,1.2,0,0];/* hand over the right shoulder to the hilt */
const FLOUR: Pose=[-1.6,-1.2,0,-.4,.4,.3,.05,-.06,H+.3,.2,-.1];/* blade out to the side */
const HURT: Pose=[-.5,-.4,0,-.7,.9,.3,-.35,-.06,.8,.2,-.3];
const BLOCK: Pose=[-2.0,.95,0,-1.9,-.45,-.35,-.06,-.06,H,.3,-.3];/* guard up: blade across in front of the face */
const TIRED: Pose=[.1,.1,0,.1,.2,0,.32,-.1,.95,.35,-.25];/* exhausted: bent over, blade low */
/* dual blades: the left hand has its own sweep */
const DG: Pose=[-1.1,.3,0,-1.1,-.1,-.1,.06,-.06,.58,.25,-.2,-.3];/* guard with two blades: both up and forward */
const DW1: Pose=[-1.45,-1.9,0,-1.2,-.1,-.6,.02,-.07,H,.3,-.3,.2],DS1: Pose=[-1.5,1.15,0,-1.0,-.1,.75,.12,-.1,H,-.3,.45,-.2],DS1b: Pose=[-1.5,1.25,0,-1.0,-.1,.8,.13,-.11,H,-.3,.45,-.2];/* right blade, right to left */
const DW2: Pose=[-1.0,.2,0,-1.45,0,.6,.02,-.07,H,-.3,.3,1.9],DS2: Pose=[-1.0,-.3,0,-1.5,0,-.75,.12,-.1,H,.45,-.3,-1.15],DS2b: Pose=[-1.0,-.35,0,-1.5,0,-.8,.13,-.11,H,.45,-.3,-1.25];/* left blade, left to right */
const DW3: Pose=[-1.6,-1.7,0,-1.6,0,0,-.08,-.02,H,-.2,.2,1.7],DS3: Pose=[-1.45,.95,0,-1.45,0,0,.3,-.14,H,.5,-.5,-.95],DS3b: Pose=[-1.42,1.0,0,-1.42,0,0,.32,-.15,H,.5,-.5,-1.0];/* both at once: an X */
/* the bow, held in the left hand: low and ready, then drawn with the string at the cheek */
const BOWR: Pose=[-.35,.3,0,-.9,0,-.15,.02,-.03,0,.15,-.1,-.25];
const BOWD: Pose=[-1.6,1.0,.25,-1.75,0,-.25,-.02,-.05,0,.35,-.3,.3];/* drawn: bow arm out and up toward the target, a little to the left so you can see it past your head */

/* Each move: its length, when the blade lands (or the sword changes hands), and keyframes [time, pose, ease].
   null is the pose the move starts from (guard with the sword out, rest without). Eases: sm smooth, snap (lands at once), lin. */
type Key=[number,Pose|null,string?,number?];
export interface SwordMove{d:number;hit:number;k:Key[];trail?:[number,number]}
/* enemy swings: a wind-up, a short trembling hold that tells you it's coming, then the same snap as yours. Combo swings skip the hold. */
const ENEMY=(W: Pose,S: Pose,Sb: Pose,wu: number,hold: number,end: Pose=G): SwordMove=>{const h=wu+hold+.035;return{d:h+.3,hit:h,k:[[0,null],[wu,W,'sm'],[wu+hold,W,'lin',hold?1:0],[h,S,'snap'],[h+.13,Sb,'lin'],[h+.3,end,'sm']],trail:[h-.04,h+.08]}};
export const SW: Record<string,SwordMove>={
 sw1:{d:.3,hit:.065,k:[[0,null],[.03,W1,'sm'],[.065,S1,'snap'],[.17,S1b,'lin'],[.3,G,'sm']],trail:[.03,.12]},
 sw2:{d:.3,hit:.065,k:[[0,null],[.03,W2,'sm'],[.065,S2,'snap'],[.17,S2b,'lin'],[.3,G,'sm']],trail:[.03,.12]},
 sw3:{d:.38,hit:.08,k:[[0,null],[.04,W3,'sm'],[.08,S3,'snap'],[.22,S3b,'lin'],[.38,G,'sm']],trail:[.04,.14]},
 esw1:ENEMY(W1,S1,S1b,.2,.1),esw2:ENEMY(W2,S2,S2b,.2,.1),ec1:ENEMY(W1,S1,S1b,.09,0),ec2:ENEMY(W2,S2,S2b,.09,0),
 draw:{d:.42,hit:.13,k:[[0,null],[.12,REACH,'sm'],[.14,REACH,'lin'],[.22,FLOUR,'snap'],[.3,FLOUR,'lin'],[.42,G,'sm']]},
 sheathe:{d:.4,hit:.2,k:[[0,null],[.1,FLOUR,'sm'],[.18,REACH,'snap'],[.24,REACH,'lin'],[.4,R0,'sm']]},
 hurt:{d:.32,hit:0,k:[[0,null],[.04,HURT,'snap'],[.32,null,'sm']]},
 eblk:{d:.95,hit:0,k:[[0,null],[.05,BLOCK,'snap'],[.85,BLOCK,'lin'],[.95,G,'sm']]},
 /* dual blades: quicker than the single sword, the last one an X slash with both */
 dw1:{d:.24,hit:.055,k:[[0,null],[.025,DW1,'sm'],[.055,DS1,'snap'],[.14,DS1b,'lin'],[.24,DG,'sm']],trail:[.025,.1]},
 dw2:{d:.24,hit:.055,k:[[0,null],[.025,DW2,'sm'],[.055,DS2,'snap'],[.14,DS2b,'lin'],[.24,DG,'sm']],trail:[.025,.1]},
 dw3:{d:.34,hit:.075,k:[[0,null],[.04,DW3,'sm'],[.075,DS3,'snap'],[.2,DS3b,'lin'],[.34,DG,'sm']],trail:[.04,.13]}};
/* forest walk (hamilton): strangers with a pair of blades (quicker wind-ups) and with daggers (everything a quarter quicker) */
SW.edw1=ENEMY(DW1,DS1,DS1b,.14,.06,DG);SW.edw2=ENEMY(DW2,DS2,DS2b,.14,.06,DG);SW.edc1=ENEMY(DW1,DS1,DS1b,.07,0,DG);SW.edc2=ENEMY(DW2,DS2,DS2b,.07,0,DG);
for(const n of['sw1','sw2','c1','c2']){const m=SW['e'+n],k=.75;SW['edg'+n]={d:m.d*k,hit:m.hit*k,k:m.k.map(q=>[q[0]*k,q[1],q[2],q[3]] as Key),trail:m.trail&&[m.trail[0]*k,m.trail[1]*k]}}
/* the dagger: the sword's three swings, a fifth quicker */
for(const n of[1,2,3]){const m=SW['sw'+n],k=.8;SW['dg'+n]={d:m.d*k,hit:m.hit*k,k:m.k.map(q=>[q[0]*k,q[1],q[2],q[3]] as Key),trail:m.trail&&[m.trail[0]*k,m.trail[1]*k]}}
/* the pose of a drawn bow (u from 0, at the ready, to 1, fully drawn) */
const BOUT: Pose=new Array(12).fill(0);
export function bowPose(u: number){for(let j=0;j<12;j++)BOUT[j]=lerp(BOWR[j],BOWD[j],u);return BOUT}
/** The guard you hold with the action button: the blade across in front of you. */
export const GUARD_POSE=BLOCK;
const EASE: Record<string,(u: number)=>number>={sm:u=>u*u*(3-2*u),snap:u=>1-(1-u)**5,lin:u=>u};
const N=12,OUT: Pose=new Array(N).fill(0);
/** The pose of move k at time t; base is the pose it starts from. shake is set during a held wind-up. */
export function swordPose(k: string,t: number,base: Pose){const m=SW[k],K=m.k;let i=0;while(i<K.length-2&&t>=K[i+1][0])i++;
 const a=K[i],b=K[i+1],u=Math.min(1,Math.max(0,(t-a[0])/(b[0]-a[0]||1))),e=EASE[b[2]||'sm'](u),pa=a[1]||base,pb=b[1]||base;
 for(let j=0;j<N;j++)OUT[j]=lerp(pa[j]||0,pb[j]||0,e);if(b[3]){OUT[0]+=Math.sin(t*95)*.03;OUT[5]+=Math.sin(t*80)*.015}/* a trembling held wind-up tells you a strike is coming */
 return OUT}
/** The stance with the sword out: guard when standing, blade trailing when running (w = how much you're running), bent over when exhausted. */
export function swordStance(w: number,tired: number,dual=false){const g=dual?DG:G;for(let j=0;j<N;j++)OUT[j]=lerp(lerp(g[j]||0,RUN[j]||0,w),TIRED[j]||0,tired);if(dual)OUT[3]=lerp(OUT[3],-.3,w);return OUT}
export const restPose=(drawn: boolean,dual=false)=>drawn?(dual?DG:G):R0;
