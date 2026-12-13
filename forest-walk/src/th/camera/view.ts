// Camera settings that the camera owns but other parts of the game nudge (zoom buttons, menus, events).

export const view = {
  /** Extra tilt the player adds (look up/down), in radians. */
  camPitch: 0,
  /** Zoom factor the player picks with + and −. */
  camZoom: 1,
  /** Jump straight to the next shot instead of easing (entering or leaving a home). */
  camSnap: false,
  /** Seconds of screen shake left (tree shake, thunder...). */
  camShake: 0,
  /** debug only (?debug): adjusts the camera after the game places it */
  hook: null as null | ((c: any) => void),
  /** The bow: how far into the low over-the-shoulder camera (0 to 1), how far into aiming (0 to 1), and where it looks. */
  low: 0,
  aim: 0,
  aimYaw: 0,
  aimPitch: 0,
  /** Field of view for the current screen shape (wider on tall screens). */
  baseFov: 42,
};
