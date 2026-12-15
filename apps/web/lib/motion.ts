export const motionEaseOut = [0.22, 1, 0.36, 1] as const;

export const motionDuration = {
  fast: 0.16,
  standard: 0.24,
  content: 0.38,
  entrance: 0.42,
  hero: 0.55,
  emphasis: 0.7,
} as const;

export function reducedDuration(prefersReducedMotion: boolean, duration: number) {
  return prefersReducedMotion ? 0 : duration;
}
