// Pure balancing rules, shared by gameplay and smoke tests.
export type EnemyKind = 'walker' | 'runner' | 'brute';
export type ObstacleKind = 'car' | 'block' | 'barrel';
export function waveSize(elapsedSeconds: number): number { return Math.min(18, 3 + Math.floor(Math.max(0, elapsedSeconds) / 19)); }
export function spawnInterval(elapsedSeconds: number): number { return Math.max(1.25, 2.9 - Math.max(0, elapsedSeconds) * 0.008); }
export function movementSpeed(elapsedSeconds: number): number { return Math.min(0.245, 0.152 + Math.max(0, elapsedSeconds) * 0.00035); }
export function hitPoints(kind: EnemyKind): number { return kind === 'brute' ? 4 : kind === 'runner' ? 1 : 2; }
export function pickEnemy(elapsedSeconds: number, value: number): EnemyKind {
  const r = Math.min(0.999999, Math.max(0, value));
  if (elapsedSeconds > 75 && r < Math.min(.23, elapsedSeconds / 750)) return 'brute';
  if (elapsedSeconds > 32 && r < .32) return 'runner';
  return 'walker';
}
export function afterDamage(rage: number): number { return Math.max(0, rage - 42); }
export function rageGain(kind: EnemyKind, combo: number): number {
  return (kind === 'brute' ? 10 : kind === 'runner' ? 7 : 5) + (combo > 0 && combo % 5 === 0 ? 9 : 0);
}
export function isPassable(blocked: readonly number[]): boolean {
  return [-.8,-.4,0,.4,.8].some(lane => blocked.every(x => Math.abs(x-lane) >= .30));
}
