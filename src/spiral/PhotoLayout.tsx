import { useLayoutEffect, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { Navigation } from "../core/types";

type Options = {
  nav?: Navigation;
  grid: boolean;
  zoom: number;
  count: number;
  label: string;
  render: (index: number, style: CSSProperties) => ReactNode;
};

// The editor uses the same geometry as the gallery, without loading any photos.
export function PhotoLayout({
  nav,
  grid,
  zoom,
  count,
  label,
  render,
}: Options) {
  const viewport = useRef<HTMLDivElement>(null);
  const diameter = nav?.thumbnail ?? 55;
  const gap = nav?.spacing ?? 8;
  const size = Math.max(
    300,
    count > 1 ? diameter / 0.16 : 0,
    (diameter + gap) * Math.sqrt(count) * 1.4,
  );
  useLayoutEffect(() => {
    const box = viewport.current;
    if (!box) return;
    box.scrollTop = grid ? 0 : (box.scrollHeight - box.clientHeight) / 2;
    box.scrollLeft = grid ? 0 : (box.scrollWidth - box.clientWidth) / 2;
  }, [grid, zoom, diameter, gap]);
  return (
    <div
      className="viewport"
      dir="ltr"
      data-background={nav?.background}
      role="region"
      ref={viewport}
      tabIndex={0}
      aria-label={label}
    >
      <div
        className={grid ? "gallery" : "orbit"}
        style={
          grid
            ? {
                gap,
                gridTemplateColumns: `repeat(auto-fit,minmax(${diameter + 35}px,1fr))`,
              }
            : { width: size * zoom, minWidth: "100%", aspectRatio: "1" }
        }
      >
        {Array.from({ length: count }, (_, i) => {
          const angle = i * 2.39996323;
          const radius = 42 * Math.sqrt(i / Math.max(1, count - 1));
          return render(
            i,
            grid
              ? {}
              : {
                  left: 50 + radius * Math.cos(angle) + "%",
                  top: 50 + radius * Math.sin(angle) + "%",
                  width: diameter * zoom,
                },
          );
        })}
      </div>
    </div>
  );
}
