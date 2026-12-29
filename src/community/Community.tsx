import type { ComponentType } from "react";
import Forum from "./Forum";
import Library from "./Library";
import Store from "./Store";
import {
  areas,
  type Area,
  type PartProps,
  type Target,
} from "./shared";

const parts: Record<Area, ComponentType<PartProps>> = {
  forum: Forum,
  knowledge: Library,
  reuse: Store,
};
/** The part shown now, and where each opened part stands. */
export type Place = { area: Area; at: Partial<Record<Area, Target>> };

export default function Community({
  place,
  visit,
  ...rest
}: Omit<PartProps, "target"> & { place: Place }) {
  const { t } = rest;
  return (
    <>
      <nav className="tabs parts" aria-label={t("community")}>
        {areas.map((x) => (
          <button
            key={x}
            type="button"
            data-part={x}
            aria-current={x === place.area ? "page" : undefined}
            onClick={() => visit(x, place.at[x] ?? {})}
          >
            {t("part-" + x)}
          </button>
        ))}
      </nav>
      {areas.map((x) => {
        const Part = parts[x];
        const target = place.at[x];
        // An opened part stays, so an unfinished text is not lost.
        return (
          target && (
            <div key={x} hidden={x !== place.area}>
              <Part {...rest} visit={visit} target={target} />
            </div>
          )
        );
      })}
    </>
  );
}
