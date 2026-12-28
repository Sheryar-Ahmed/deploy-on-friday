export const WAYS = ["rolling", "rolling-with-check", "blue-green", "canary-with-limits", "canary-that-compares"] as const;
export type Way = (typeof WAYS)[number];

export const usesArgo = (way: Way): boolean => !way.startsWith("rolling");
