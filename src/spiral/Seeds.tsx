type Props = {
  /** How many leaves lie along the arm. */
  count: number;
  className?: string;
};

// The community mark: leaves along one growing arm, as in public/jawl.svg.
export function Mark({ count, className }: Props) {
  return (
    <svg
      className={"mark " + (className ?? "")}
      viewBox="-100 -100 200 200"
      aria-hidden="true"
    >
      {Array.from({ length: count }, (_, i) => {
        const part = i / count;
        return (
          <ellipse
            key={i}
            transform={`rotate(${i * 26}) translate(${8 + part * 80}) rotate(40)`}
            rx={2.5 + part * 9.5}
            ry={1.2 + part * 5.6}
            opacity={0.45 + part * 0.55}
          />
        );
      })}
    </svg>
  );
}

const reach = 42;
const fewest = 8;

// Equal steps along an Archimedean arm. Keeping room for a few more photos lets
// a young community see where the arm goes next.
export function onArm(index: number, count: number) {
  const room = Math.max(count, fewest);
  return {
    angle: Math.sqrt(4 * Math.PI * (index + 1)),
    radius: reach * Math.sqrt((index + 1) / room),
  };
}

export function Arm({ count }: { count: number }) {
  const room = Math.max(count, fewest);
  const perPhoto = Math.max(1, Math.min(7, Math.floor(420 / room)));
  return (
    <svg className="arm" viewBox="-50 -50 100 100" aria-hidden="true">
      {Array.from({ length: (room + 1) * perPhoto }, (_, i) => {
        const { angle, radius } = onArm(i / perPhoto - 0.9, room);
        const size = 34 / Math.sqrt(room) / Math.sqrt(perPhoto);
        return (
          <ellipse
            key={i}
            transform={`rotate(${(angle * 180) / Math.PI}) translate(${radius}) rotate(52)`}
            rx={size * 0.42}
            ry={size * 0.18}
            opacity={i / perPhoto < count ? 0.55 : 0.22}
          />
        );
      })}
    </svg>
  );
}
