/* The ticket outline from the Figma file, rebuilt as a path so a card can change
   width without stretching its scallops. Measurements are from a 500 tall card. */
export function ticketPath(width: number, height: number): string {
  const scale = height / 500;
  const corner = 26.77 * scale;
  const bump = 17.85 * scale;
  const offset = 42.83 * scale;
  const spacing = 30.34 * scale;
  const n = (value: number) => Math.round(value * 100) / 100;

  const circle = (x: number, y: number, r: number) =>
    `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 1 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 1 ${n(-2 * r)} 0Z`;

  /* Evenly spaced centres between the two corner circles of one side. */
  const centres = (length: number) => {
    const first = corner + offset;
    const span = length - 2 * first;
    if (span < 0) return [];
    const count = Math.round(span / spacing) + 1;
    return count === 1 ? [length / 2] : Array.from({ length: count }, (_, i) => first + (span * i) / (count - 1));
  };

  const right = width - corner;
  const bottom = height - corner;
  return [
    `M${n(corner)} ${n(corner)}H${n(right)}V${n(bottom)}H${n(corner)}Z`,
    ...[corner, right].flatMap((x) => [corner, bottom].map((y) => circle(x, y, corner))),
    ...centres(width).flatMap((x) => [circle(x, corner, bump), circle(x, bottom, bump)]),
    ...centres(height).flatMap((y) => [circle(corner, y, bump), circle(right, y, bump)]),
  ].join("");
}
