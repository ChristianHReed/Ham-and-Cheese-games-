// Offline only: the forest has no multiplayer, so the network object is a quiet stand-in.
const none = (..._a: any[]): any => {};
export const NET: any = {
  on: false, pid: null, token: null, ws: null, code: null, slot: 0, tzo: null, stats: none,
  fx: none, send: none, tick: none, saveSess: none, signOut: none, startSession: none, connect: none,
  init: async () => {},
  api: async () => { throw new Error('offline'); },
};
