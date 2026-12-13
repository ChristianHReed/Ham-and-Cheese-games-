// Adaptive quality. Frame times are averaged over one-second windows; a
// sustained drop steps quality down, sustained headroom steps it back up
// (cautiously, and never straight after a drop). On the lowest level, if the
// device still can't hold ~50 fps, rendering locks to a steady 30.

export const LEVELS = [
  { name: 'lowest', pixelRatio: 0.8, shadowMap: 1024, shadowExtent: 24, grassDensity: 0.3, grassRadius: 22, treeNear: 12, plantRadius: 24 },
  { name: 'low', pixelRatio: 1.0, shadowMap: 1024, shadowExtent: 28, grassDensity: 0.45, grassRadius: 27, treeNear: 15, plantRadius: 30 },
  { name: 'medium', pixelRatio: 1.25, shadowMap: 2048, shadowExtent: 32, grassDensity: 0.65, grassRadius: 32, treeNear: 18, plantRadius: 36 },
  { name: 'high', pixelRatio: 1.6, shadowMap: 2048, shadowExtent: 34, grassDensity: 0.85, grassRadius: 38, treeNear: 24, plantRadius: 40 },
  { name: 'ultra', pixelRatio: 2.0, shadowMap: 2048, shadowExtent: 36, grassDensity: 1.0, grassRadius: 44, treeNear: 30, plantRadius: 44 },
];

export class PerformanceManager {
  constructor(isMobile, onChange) {
    this.onChange = onChange;
    this.level = isMobile ? 2 : 3;
    this.maxLevel = isMobile ? 3 : 4;
    this.acc = 0;
    this.frames = 0;
    this.slowWindows = 0;
    this.fastWindows = 0;
    this.lastDrop = -1e9;
    this.clock = 0;
    this.halfRate = false;
    this.warmup = 2.5; // ignore shader-compile hitches at start
  }

  get quality() { return LEVELS[this.level]; }

  // dt in seconds of a rendered frame
  sample(dt) {
    this.clock += dt;
    if (this.warmup > 0) { this.warmup -= dt; return; }
    this.acc += dt;
    this.frames++;
    if (this.acc < 1) return;
    const fps = this.frames / this.acc;
    this.acc = 0;
    this.frames = 0;
    const effective = this.halfRate ? fps * 2 : fps;

    if (effective < 50) { this.slowWindows++; this.fastWindows = 0; }
    else if (effective > 58) { this.fastWindows++; this.slowWindows = 0; }
    else { this.slowWindows = 0; this.fastWindows = 0; }

    if (this.slowWindows >= 2) {
      this.slowWindows = 0;
      if (this.level > 0) {
        this.level--;
        this.lastDrop = this.clock;
        this.onChange(this.quality);
      } else if (!this.halfRate && effective < 45) {
        this.halfRate = true; // steady 30 beats a ragged 40
        this.lastDrop = this.clock;
      }
    }
    if (this.fastWindows >= 6 && this.clock - this.lastDrop > 25) {
      this.fastWindows = 0;
      if (this.halfRate) this.halfRate = false;
      else if (this.level < this.maxLevel) {
        this.level++;
        this.onChange(this.quality);
      }
    }
  }
}
