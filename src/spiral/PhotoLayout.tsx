import { useLayoutEffect, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { Navigation } from "../core/types";
import { Arm, onArm } from "./Seeds";

type Options = {
  nav?: Navigation;
  grid: boolean;
  zoom: number;
  onZoom?: (value: number) => void;
  count: number;
  label: string;
  render: (index: number, style: CSSProperties) => ReactNode;
};

// The editor uses the same geometry as the gallery, without loading any photos.
export function PhotoLayout({
  nav,
  grid,
  zoom,
  onZoom,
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
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const dragged = useRef(false);
  const liveZoom = useRef(zoom);
  const anchor = useRef<{ x: number; y: number; u: number; v: number } | null>(
    null,
  );
  const interactive = !!onZoom && !grid;
  const gesture = () => {
    const [a, b] = Array.from(pointers.current.values());
    if (!b) return { ...a, distance: 0 };
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      distance: Math.hypot(a.x - b.x, a.y - b.y),
    };
  };
  useLayoutEffect(() => {
    pointers.current.clear();
    dragged.current = false;
    anchor.current = null;
  }, [grid]);
  useLayoutEffect(() => {
    liveZoom.current = zoom;
    const box = viewport.current;
    if (!box) return;
    const point = anchor.current;
    if (point) {
      box.scrollLeft = point.u * box.scrollWidth - point.x;
      box.scrollTop = point.v * box.scrollHeight - point.y;
      anchor.current = null;
      return;
    }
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
      style={
        interactive
          ? { touchAction: "none", userSelect: "none", cursor: "grab" }
          : undefined
      }
      onDragStart={(e) => {
        if (interactive) e.preventDefault();
      }}
      onPointerDown={(e) => {
        if (!interactive || e.button !== 0 || pointers.current.size >= 2)
          return;
        if (!pointers.current.size) dragged.current = false;
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.current.size === 2) dragged.current = true;
        // Capture on the pressed element so a tap still opens its button.
        (e.target as Element).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const pts = pointers.current;
        if (!pts.has(e.pointerId)) return;
        const previous = gesture();
        if (
          !dragged.current &&
          Math.hypot(e.clientX - previous.x, e.clientY - previous.y) < 5
        )
          return;
        dragged.current = true;
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const now = gesture();
        const box = e.currentTarget;
        if (previous.distance > 0 && now.distance > 0) {
          const target = Math.max(
            1,
            Math.min(3, (liveZoom.current * now.distance) / previous.distance),
          );
          if (target !== liveZoom.current) {
            liveZoom.current = target;
            const rect = box.getBoundingClientRect();
            anchor.current = {
              u: (box.scrollLeft + previous.x - rect.left) / box.scrollWidth,
              v: (box.scrollTop + previous.y - rect.top) / box.scrollHeight,
              x: now.x - rect.left,
              y: now.y - rect.top,
            };
            onZoom?.(target);
            return;
          }
        }
        box.scrollBy(previous.x - now.x, previous.y - now.y);
      }}
      onPointerUp={(e) => pointers.current.delete(e.pointerId)}
      onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
      onLostPointerCapture={(e) => pointers.current.delete(e.pointerId)}
      onClickCapture={(e) => {
        if (dragged.current && e.detail > 0) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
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
            : {
                // Fit the whole arm on a wide screen instead of stretching it.
                width: `calc(max(${size}px, min(100%, 62vh)) * ${zoom})`,
                aspectRatio: "1",
              }
        }
      >
        {!grid && <Arm count={count} />}
        {Array.from({ length: count }, (_, i) => {
          const { angle, radius } = onArm(i, count);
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
