/** Player body and movement, used by the controller, the server's checks and the tests. */
export const PLAYER = {
  radius: 0.28,
  height: 1.7,
  crouchHeight: 0.9,
  eye: 1.58,
  crouchEye: 0.74,
  speed: 2.9,
  crouchSpeed: 1.5,
  jumpVelocity: 3.7,
  gravity: 9.8,
} as const;

export const STEP = 1 / 60;
export const DEFAULT_REACH = 1.9;
export const MAX_PLAYERS = 6;
