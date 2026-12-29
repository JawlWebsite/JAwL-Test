import { useState, type FormEvent } from "react";

const differs = (field: Element) => {
  if (field instanceof HTMLSelectElement)
    return [...field.options].some((o) => o.selected !== o.defaultSelected);
  if (!(field instanceof HTMLInputElement)) return false;
  if (field.type === "checkbox") return field.checked !== field.defaultChecked;
  return field.type === "number"
    ? field.valueAsNumber !== Number(field.defaultValue || NaN)
    : field.value !== field.defaultValue;
};

/**
 * True once a settings form differs from the version it shows. Publishing
 * unchanged values would only add an identical version to the history.
 */
export function useEdited(version: number | undefined) {
  const [at, set] = useState<number>();
  return {
    edited: at !== undefined && at === version,
    reset: () => set(undefined),
    onChange: (e: FormEvent<HTMLFormElement>) =>
      set([...e.currentTarget.elements].some(differs) ? version : undefined),
  };
}
