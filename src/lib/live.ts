/**
 * True once every backend key was present when the site was built (see next.config.ts).
 * Until then the website runs on sample data that stays in the browser tab.
 */
export const live = process.env.NEXT_PUBLIC_BACKEND === "on";
