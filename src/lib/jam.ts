/*
  The tickets on the home page behave like people in a crowd: the pointer shoves the ones it
  passes, they bump into their neighbours, and everyone drifts back to their own spot.
  Distances are in card widths, angles in degrees and time in seconds.
*/
export type Ticket = {
  /** Its own spot, and where it is now. */
  home: number;
  x: number;
  speed: number;
  /** Extra tilt on top of how it normally leans. */
  tilt: number;
  spin: number;
};

export type Pointer = { x: number; speed: number };

const PULL = 48; // how strongly a ticket wants its own spot back
const DRAG = 5.2;
const SHOVE = 34;
const REACH = 0.95;
const ROOM = 0.88; // neighbours touch when this much of their usual gap is left
const BOUNCE = 0.55;

export const lineUp = (homes: number[]): Ticket[] => homes.map((home) => ({ home, x: home, speed: 0, tilt: 0, spin: 0 }));

export function jam(tickets: Ticket[], pointer: Pointer | null, dt: number): void {
  // The whole row leans a little towards the pointer.
  const lean = pointer ? 0.14 * Math.tanh(pointer.x / 1.6) : 0;
  const push = pointer ? Math.max(-7, Math.min(7, pointer.speed)) : 0;

  for (const t of tickets) {
    const near = pointer ? Math.exp(-(((t.x - pointer.x) / REACH) ** 2)) : 0;
    const force = (t.home + lean - t.x) * PULL - t.speed * DRAG + push * near * SHOVE * 0.2;
    t.speed += force * dt;
    t.spin += (-t.tilt * 70 - t.spin * 6 + push * near * 26) * dt;
    t.x += t.speed * dt;
    t.tilt = Math.max(-11, Math.min(11, t.tilt + t.spin * dt));
  }

  // Twice, so a shove at one end travels down the row.
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < tickets.length; i++) {
      const left = tickets[i - 1];
      const right = tickets[i];
      const room = (right.home - left.home) * ROOM;
      const overlap = room - (right.x - left.x);
      if (overlap <= 0) continue;
      left.x -= overlap / 2;
      right.x += overlap / 2;
      const closing = left.speed - right.speed;
      if (closing <= 0) continue;
      const kick = (closing * (1 + BOUNCE)) / 2;
      left.speed -= kick;
      right.speed += kick;
      // A bump knocks both off balance, away from each other.
      left.spin -= closing * 14;
      right.spin += closing * 14;
    }
  }
}

export const settled = (tickets: Ticket[]) => tickets.every((t) => Math.abs(t.x - t.home) < 0.002 && Math.abs(t.speed) < 0.01 && Math.abs(t.tilt) < 0.05 && Math.abs(t.spin) < 0.2);
