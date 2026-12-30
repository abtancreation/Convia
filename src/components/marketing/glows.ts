import type { Band, Glow } from "@/lib/glow";

/* Taken from the glow layers of each page in the Figma file. */
const dark: Band = { top: 846, bottom: 1624, blur: 300 };
const darkPhone: Band = { top: 287, bottom: 649, blur: 140 };
const corner = (left: Pick<Glow, "colour" | "opacity">, right: Pick<Glow, "colour" | "opacity">): Glow[] => [
  { ...right, x: 100, y: 0, size: 996, blur: 900 },
  { ...left, x: 0.06, y: 0, size: 1090, blur: 900 },
];
const cornerPhone = (left: Pick<Glow, "colour" | "opacity">, right: Pick<Glow, "colour" | "opacity">): Glow[] => [
  { ...left, x: 5.5, y: -7, size: 482, blur: 398 },
  { ...right, x: 108, y: 33, size: 401, blur: 362 },
];
const pink = { colour: "#ff93f0", opacity: 0.5 };
const purple = { colour: "#5a2899", opacity: 0.5 };

type Set = { wide: (Glow | Band)[]; phone: (Glow | Band)[] };

export const explore: Set = { wide: corner(pink, purple), phone: [...cornerPhone(pink, purple)] };

export const solutions: Set = {
  wide: [
    { colour: "#ff6f00", x: 92.3, y: 1393, size: 1261, blur: 1225, opacity: 0.3 },
    ...corner(pink, purple),
    { colour: "#ffcf01", x: -3, y: 2062, size: 1336, blur: 1064, opacity: 0.3 },
    dark,
    { top: 2056, bottom: 2400, blur: 100 },
  ],
  phone: [...cornerPhone(pink, purple), darkPhone],
};

export const organizers: Set = {
  wide: [
    { colour: "#f4fcdc", x: 92.3, y: 1393, size: 1261, blur: 1225, opacity: 0.3 },
    ...corner({ colour: "#aeec01", opacity: 0.5 }, { colour: "#02ba5a", opacity: 1 }),
    { colour: "#ff6f00", x: -3, y: 2062, size: 1336, blur: 1064, opacity: 0.3 },
    dark,
  ],
  phone: [...cornerPhone({ colour: "#aeec01", opacity: 0.5 }, { colour: "#02ba5a", opacity: 0.5 }), darkPhone],
};

/** Beside "One workspace" on the organizers page; stays in view while the list is read. */
export const workspaceRail: (Glow | Band)[] = [
  { colour: "#f4fcdc", x: 96, y: -460, size: 1261, blur: 1225, opacity: 0.3 },
  { colour: "#ff6f00", x: -3, y: 210, size: 1336, blur: 1064, opacity: 0.3 },
];

/** From "When the doors open" down to the last cards on the organizers page. */
export const doors: (Glow | Band)[] = [{ colour: "#ff93f0", x: 94.8, y: 1500, size: 1484, blur: 1153, opacity: 0.3 }];

export const pricing: Set = {
  wide: [
    { colour: "#f4fcdc", x: 92.3, y: 1393, size: 1261, blur: 1225, opacity: 0.3 },
    ...corner({ colour: "#ffcf01", opacity: 0.5 }, { colour: "#9267f4", opacity: 1 }),
    { colour: "#ff6f00", x: -3, y: 2062, size: 1336, blur: 1064, opacity: 0.3 },
    dark,
  ],
  phone: [
    { colour: "#ffcf01", x: 0, y: 85, size: 600, blur: 495, opacity: 0.5 },
    { colour: "#9267f4", x: 89.5, y: 89, size: 548, blur: 495, opacity: 1 },
    { colour: "#ff6f00", x: -3, y: 1302, size: 735, blur: 585, opacity: 0.3 },
    { colour: "#5a2899", x: 80, y: 2181, size: 548, blur: 495, opacity: 0.5 },
  ],
};

/** Behind the picture of the dashboard. */
export const dashboard: (Glow | Band)[] = [
  { colour: "#ff6f00", x: 79, y: 796, size: 634, blur: 955, opacity: 0.56 },
  { colour: "#5a2899", x: 19, y: 262, size: 694, blur: 637, opacity: 0.6 },
];
