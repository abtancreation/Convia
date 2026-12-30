/** The big petals of the logo down both sides of the page. They repeat, so any height works. */
export function SideShapes({ className = "inset-y-0", faint = false }: { className?: string; /** Most pages use a lighter version than the home page. */ faint?: boolean }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-x-0 overflow-clip ${className}`}>
      {["right-0", "left-0 -scale-x-100"].map((side) => (
        <div
          key={side}
          className={`absolute inset-y-0 w-1/2 max-w-[54.6875rem] bg-[url(/landing/shape.webp)] bg-[length:100%_auto] bg-repeat-y [mask-image:linear-gradient(to_bottom,transparent,black_14rem,black_calc(100%_-_14rem),transparent)] ${side} ${faint ? "opacity-60" : ""}`}
        />
      ))}
    </div>
  );
}
