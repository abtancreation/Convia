import type { CSSProperties } from "react";
import "./mark.css";
import { bodyWidth, centre, headRadius, markSize, partyColours, people, table } from "./mark";

const origin = ([x, y]: [number, number]) => `${x}px ${y}px`;

/** The table and the people, to be placed inside an svg with the `convia-mark` class. */
export function MarkParts({ party = true }: { party?: boolean }) {
  return (
    <>
      <g className="cm-ring" style={{ transformOrigin: origin(centre) }}>
        {people.map(({ outer, inner, head }, i) => {
          const away = Math.hypot(outer[0] - centre[0], outer[1] - centre[1]);
          const style = {
            "--i": i,
            "--colour": party ? partyColours[i % partyColours.length] : "currentColor",
            // One step away from the table, and the way back to it.
            "--out-x": `${((outer[0] - centre[0]) / away).toFixed(3)}px`,
            "--out-y": `${((outer[1] - centre[1]) / away).toFixed(3)}px`,
            "--table-x": `${((centre[0] - inner[0]) * 0.5).toFixed(2)}px`,
            "--table-y": `${((centre[1] - inner[1]) * 0.5).toFixed(2)}px`,
          } as CSSProperties;
          return (
            <g key={i} style={style}>
              <g className="cm-person" style={{ transformOrigin: origin(inner) }}>
                <line className="cm-body" x1={inner[0]} y1={inner[1]} x2={outer[0]} y2={outer[1]} strokeWidth={bodyWidth} strokeLinecap="round" />
              </g>
              <g className="cm-face" style={{ transformOrigin: origin(head) }}>
                <circle className="cm-head" cx={head[0]} cy={head[1]} r={headRadius} />
              </g>
            </g>
          );
        })}
      </g>
      <path className="cm-table" d={table} style={{ transformOrigin: origin(centre) }} />
    </>
  );
}

/**
 * The logo mark. The table blooms, people join it one by one, and the circle closes.
 * `loop` repeats for loading states, `once` plays the build and then keeps a gentle cheer going.
 */
export function ConviaMark({ play = "still", party = true, className = "" }: { play?: "still" | "once" | "loop"; party?: boolean; className?: string }) {
  return (
    <svg viewBox={`0 0 ${markSize.width} ${markSize.height}`} fill="none" aria-hidden className={`convia-mark ${className}`} data-play={play}>
      <MarkParts party={party} />
    </svg>
  );
}
