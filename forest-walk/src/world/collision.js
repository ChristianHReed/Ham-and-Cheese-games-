// Lightweight collision: the world's solid things are vertical circles
// (trunks, boulders, logs as a chain of circles) in a spatial hash.

const CELL = 4;

export class CircleWorld {
  constructor() {
    this.cells = new Map();
    this.all = [];
  }
  _key(i, j) { return (i + 512) * 2048 + (j + 512); }
  add(x, z, r, data = null) {
    const c = { x, z, r, data };
    this.all.push(c);
    const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL);
    const j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const k = this._key(i, j);
        let list = this.cells.get(k);
        if (!list) this.cells.set(k, (list = []));
        list.push(c);
      }
    }
    return c;
  }
  // Calls fn(circle) for circles whose cells touch the square around x,z.
  query(x, z, r, fn) {
    const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL);
    const j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const list = this.cells.get(this._key(i, j));
        if (!list) continue;
        for (let n = 0; n < list.length; n++) fn(list[n]);
      }
    }
  }
  // Is any circle within dist of the point (edge to point)?
  near(x, z, dist) {
    let hit = false;
    this.query(x, z, dist + 2, (c) => {
      if (hit) return;
      const dx = x - c.x, dz = z - c.z;
      const rr = c.r + dist;
      if (dx * dx + dz * dz < rr * rr) hit = true;
    });
    return hit;
  }
  // Push a circle of radius r at pos {x,z} out of all solids. Mutates pos.
  resolve(pos, r) {
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      this.query(pos.x, pos.z, r + 2, (c) => {
        const dx = pos.x - c.x, dz = pos.z - c.z;
        const rr = c.r + r;
        const d2 = dx * dx + dz * dz;
        if (d2 < rr * rr && d2 > 1e-8) {
          const d = Math.sqrt(d2);
          const push = rr - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
          moved = true;
        }
      });
      if (!moved) break;
    }
  }
}
