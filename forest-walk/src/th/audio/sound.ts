// Forest walk has no sound yet: Tide Hollow's sound calls land here and do nothing.
const none = (..._a: any[]): any => {};
export const tapSound = none, sfx = none, jumpSound = none, landSound = none, stepSound = none;
export const sfxVol = (..._a: any[]) => 0;
export const rr = (a = .08) => 1 - a + Math.random() * a * 2;
