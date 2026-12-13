// Classes (hamilton 2026-12-09): picked once per island (each island is its own world), before you customize your
// character. A class sets your starting weapon and gives a head start in the five traits on top of the points you spend.
export interface ClassDef{k:string;name:string;weapon:string;/** also in your pockets */extra:string;/** the backpack you start wearing */pack:'brown'|'big';blurb:string;bonus:Record<string,number>;color:string}
export const CLASSES: ClassDef[]=[
 {k:'scout',name:'Scout',weapon:'sword',extra:'',pack:'brown',color:'#19bfd0',blurb:'Steady with a sword, tough and hard to knock down.',bonus:{hp:2,str:1,dex:1,acc:1,luck:0}},
 {k:'bandit',name:'Bandit',weapon:'dual',extra:'',pack:'big',color:'#b78cff',blurb:'Twin blades, quick feet and a little luck.',bonus:{hp:0,str:1,dex:3,acc:0,luck:1}},
 {k:'ranger',name:'Ranger',weapon:'bow',extra:'dagger',pack:'brown',color:'#5fcf52',blurb:'A bow and a sharp eye: strikes from afar.',bonus:{hp:1,str:0,dex:1,acc:3,luck:0}}];
export const classOf=(k: string|null|undefined)=>CLASSES.find(c=>c.k===k)||null;
