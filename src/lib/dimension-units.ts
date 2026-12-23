export const DIMENSION_UNITS = [
  "INCHES",
  "CENTIMETERS",
  "MILLIMETERS",
] as const;

export type DimensionUnit = (typeof DIMENSION_UNITS)[number];

export const DIMENSION_UNIT_OPTIONS: Array<{
  value: DimensionUnit;
  label: string;
  shortLabel: string;
}> = [
  { value: "INCHES", label: "Inches", shortLabel: "in" },
  { value: "CENTIMETERS", label: "Centimeters", shortLabel: "cm" },
  { value: "MILLIMETERS", label: "Millimeters", shortLabel: "mm" },
];

const inchesPerUnit: Record<DimensionUnit, number> = {
  INCHES: 1,
  CENTIMETERS: 1 / 2.54,
  MILLIMETERS: 1 / 25.4,
};

export function convertDimensionForDisplay(
  value: string,
  from: DimensionUnit,
  to: DimensionUnit,
) {
  if (!value.trim() || from === to) return value;
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return value;
  const converted = numericValue * inchesPerUnit[from] / inchesPerUnit[to];
  return String(Number(converted.toFixed(8)));
}

export function dimensionUnitShortLabel(unit: DimensionUnit) {
  return DIMENSION_UNIT_OPTIONS.find((option) => option.value === unit)?.shortLabel ?? "in";
}
