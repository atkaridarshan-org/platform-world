import said from './clips.json'

/** What the voices say, by the caption that shows it. `mouth` is how far a mouth is open, twenty times a second, from 0 to 9. */
export const clips: Record<string, { file: string; seconds: number; mouth: string }> = said
/** How far a mouth is open `since` seconds after a line began, from 0 to 1 */
export const mouthAt = (caption: string, since: number) => Number(clips[caption]?.mouth[Math.floor(since * 20)] ?? 0) / 9
