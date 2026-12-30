import { MarkParts } from "./ConviaMark";
import { letters } from "./mark";

/*
  Decides before the first paint whether the opening plays: once per visit, and again the next day
  if the tab stays open. Never at the door or on a bought ticket, where people are in a hurry, nor for
  people who prefer less motion. A tap or a key skips it.
*/
const script = `(function(){var r=document.documentElement;try{var d=new Date().toDateString(),k="convia-intro";
if(sessionStorage.getItem(k)===d||/^\\/(scan|tickets)\\//.test(location.pathname)||matchMedia("(prefers-reduced-motion: reduce)").matches)r.dataset.intro="off";
else{sessionStorage.setItem(k,d);["pointerdown","keydown"].forEach(function(e){addEventListener(e,function(){r.dataset.intro="off"},{once:true})});setTimeout(function(){r.dataset.intro="off"},3400)}}catch(e){r.dataset.intro="off"}})()`;

/** The full logo animation that opens the website. It is plain CSS, so it starts before the page is ready. */
export function Intro() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: script }} />
      <div aria-hidden className="intro">
        <svg viewBox="0 0 241 71" fill="none" className="convia-mark" data-play="once">
          <g className="intro-mark"><MarkParts /></g>
          {letters.map((d, i) => <path key={i} d={d} fill="currentColor" className="intro-letter" style={{ "--n": i } as React.CSSProperties} />)}
        </svg>
      </div>
    </>
  );
}
