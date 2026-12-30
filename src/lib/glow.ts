/*
  The soft colour glows from the design. In Figma each one is a circle with a layer blur;
  this works out how such a circle fades and draws it as a plain gradient, which is far
  cheaper for the browser than a real blur.
*/
export type Glow = {
  colour: string;
  /** Centre: across as a percentage of the frame, down in design pixels. */
  x: number;
  y: number;
  /** Diameter of the circle and its Figma blur, in design pixels. */
  size: number;
  blur: number;
  opacity: number;
};

/** A black band that hides the glows behind a section, with soft edges. */
export type Band = { top: number; bottom: number; blur: number };

/** How bright a blurred circle is at `distance` from its centre (1 = full colour). */
export function brightness(distance: number, radius: number, sigma: number): number {
  const steps = 120;
  let sum = 0;
  for (let i = 0; i < steps; i++) {
    const r = ((i + 0.5) / steps) * radius;
    const z = (r * distance) / (sigma * sigma);
    // Bessel I0 multiplied by e^-z, so large values stay in range.
    const bessel = z < 3.75 ? besselSmall(z) * Math.exp(-z) : besselLarge(z);
    sum += (r / (sigma * sigma)) * Math.exp(-((distance - r) ** 2) / (2 * sigma * sigma)) * bessel;
  }
  return (sum * radius) / steps;
}

function besselSmall(z: number) {
  const t = (z / 3.75) ** 2;
  return 1 + t * (3.5156229 + t * (3.0899424 + t * (1.2067492 + t * (0.2659732 + t * (0.0360768 + t * 0.0045813)))));
}
function besselLarge(z: number) {
  const t = 3.75 / z;
  return (0.39894228 + t * (0.01328592 + t * (0.00225319 - t * 0.00157565))) / Math.sqrt(z);
}

const rem = (px: number) => `${+(px / 16).toFixed(2)}rem`;
const alpha = (hex: string, value: number) => `${hex}${Math.round(Math.min(1, value) * 255).toString(16).padStart(2, "0")}`;

export function glowGradient({ colour, x, y, size, blur, opacity }: Glow): string {
  // Figma's blur value is twice the CSS one.
  const sigma = blur / 2;
  const radius = size / 2;
  const reach = radius + sigma * 2.4;
  const stops = Array.from({ length: 11 }, (_, i) => `${alpha(colour, i === 10 ? 0 : brightness((reach * i) / 10, radius, sigma) * opacity)} ${i * 10}%`);
  return `radial-gradient(circle ${rem(reach)} at ${x}% ${rem(y)}, ${stops.join(", ")})`;
}

export function bandGradient({ top, bottom, blur }: Band): string {
  const sigma = blur / 2;
  const edge = [[-1.6, 0], [-0.8, 0.2], [0, 0.5], [0.8, 0.8], [1.6, 1]];
  return `linear-gradient(to bottom, ${[
    ...edge.map(([s, a]) => `rgb(0 0 0 / ${a}) ${rem(top + s * sigma)}`),
    ...edge.toReversed().map(([s, a]) => `rgb(0 0 0 / ${a}) ${rem(bottom - s * sigma)}`),
  ].join(", ")})`;
}

/** Layers listed from back to front, as in Figma. */
export const backdrop = (layers: (Glow | Band)[]) => layers.map((layer) => ("colour" in layer ? glowGradient(layer) : bandGradient(layer))).reverse().join(", ");
