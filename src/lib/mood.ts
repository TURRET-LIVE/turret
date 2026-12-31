export const MOODS = ["day", "dusk", "night"] as const;
export type Mood = (typeof MOODS)[number];
export const MOOD_COOKIE = "turret_mood";
export const INTRO_COOKIE = "turret_intro";
/** Colour of the phone browser bar for each sky. */
export const MOOD_BAR: Record<Mood, string> = { day: "#234e66", dusk: "#131a38", night: "#03060b" };
export const asMood = (v: string | undefined): Mood => MOODS.find((m) => m === v) ?? "day";
/** The sky over the app's tower follows the visitor's own clock. */
export function moodNow(): Mood {
  const h = new Date().getHours();
  return h >= 7 && h < 17 ? "day" : (h >= 17 && h < 19) || (h >= 5 && h < 7) ? "dusk" : "night";
}
