// Live input state shared by movement and the camera.

/** The left thumb stick while it's held (touch): where it started and how far it's pushed. */
export const sticks: { L: { dx: number; dy: number; id: number; x0: number; y0: number; t0: number; [k: string]: unknown } | null } = { L: null };
