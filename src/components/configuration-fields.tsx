"use client";

import { Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";

type PathPart = string | number;

const hiddenPricingPaths = new Set([
  "lamination.rates.THREE_D_HOLOGRAPHIC",
  "treatment.varnish",
  "labourAndJsc",
]);

function isHiddenPricingPath(path: PathPart[]) {
  return hiddenPricingPaths.has(path.join("."));
}

const fieldClass =
  "mt-1 h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs outline-none focus:border-[#527b8d]";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function labelFor(value: string) {
  const customLabels: Record<string, string> = {
    LESS_TECHNICAL: "Easy",
    TECHNICAL: "Medium",
    MORE_TECHNICAL: "Hard",
    ART_PAPER: "Art Paper (90-170 GSM)",
    ART_CARD: "Art Card (170-350 GSM)",
  };
  if (customLabels[value]) return customLabels[value];
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function optionsFor(path: PathPart[]): string[] | null {
  const key = path[path.length - 1];
  if (key === "paperType") {
    return ["SBS", "WHITE_BACK_DUPLEX", "GREY_BACK_DUPLEX", "ART_PAPER", "ART_CARD"];
  }
  if (key === "minimumPolicy") {
    return ["UNRESOLVED", "APPLY_MINIMUM", "IGNORE_MINIMUM"];
  }
  if (key === "mode") return ["HALF_UP", "HALF_EVEN"];
  if (key === "currency") return ["INR"];
  if (path.includes("allowedCombinations")) {
    return ["HOT_FOILING", "HYBRID_UV", "SPOT_UV", "VARNISH"];
  }
  return null;
}

function createArrayItem(path: PathPart[]): unknown {
  const key = path[path.length - 1];
  if (key === "presets") {
    return {
      id: "",
      name: "",
      productLength: null,
      productBreadth: null,
      paperLength: 0,
      paperBreadth: 0,
      gsm: 0,
      paperType: "SBS",
      printingMachineId: null,
    };
  }
  if (key === "machines") {
    return {
      id: "",
      name: "",
      paperLength: 0,
      paperBreadth: 0,
      machineLength: 0,
      machineBreadth: 0,
      printingLength: 0,
      printingBreadth: 0,
      allowRotation: false,
      rates: [],
    };
  }
  if (key === "rates") return { chargeableSheets: 1000, rate: 0 };
  if (key === "allowedCombinations") return ["HOT_FOILING", "HYBRID_UV"];
  if (key === "reviewNotes") return "";
  return "";
}

function DynamicRateEntry({
  entryKey,
  rate,
  existingKeys,
  onRename,
  onRateChange,
  onRemove,
}: {
  entryKey: string;
  rate: unknown;
  existingKeys: string[];
  onRename: (nextKey: string) => void;
  onRateChange: (rate: unknown) => void;
  onRemove: () => void;
}) {
  const [keyDraft, setKeyDraft] = useState(entryKey);

  function commitKey() {
    const nextKey = keyDraft.trim();
    if (!nextKey || (nextKey !== entryKey && existingKeys.includes(nextKey))) {
      setKeyDraft(entryKey);
      return;
    }
    if (nextKey !== entryKey) onRename(nextKey);
  }

  return (
    <div className="grid gap-2 rounded-md border border-slate-200 bg-slate-50 p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <label className="block text-[11px] font-medium text-slate-600">
        Option name
        <input
          value={keyDraft}
          onChange={(event) => setKeyDraft(event.target.value)}
          onBlur={commitKey}
          className={fieldClass}
        />
      </label>
      <FieldValue
        value={rate}
        path={[entryKey]}
        onChange={onRateChange}
      />
      <button
        type="button"
        aria-label={`Remove rate ${entryKey}`}
        onClick={onRemove}
        className="grid size-9 place-items-center rounded text-slate-500 hover:bg-red-50 hover:text-red-700"
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
}

function FieldValue({
  value,
  path,
  onChange,
}: {
  value: unknown;
  path: PathPart[];
  onChange: (value: unknown) => void;
}) {
  const label = String(path[path.length - 1] ?? "");
  const selectOptions = optionsFor(path);

  if ((value === null || typeof value === "string") && label === "printingMachineId") {
    return (
      <label className="block text-[11px] font-medium text-slate-600">
        {labelFor(label)}
        <input
          value={value ?? ""}
          placeholder="No machine assigned"
          onChange={(event) => onChange(event.target.value || null)}
          className={fieldClass}
        />
      </label>
    );
  }

  if (typeof value === "boolean") {
    return (
      <label className="flex items-center gap-2 text-xs text-slate-700">
        <input type="checkbox" checked={value} onChange={(event) => onChange(event.target.checked)} />
        {labelFor(label)}
      </label>
    );
  }

  if (typeof value === "number" || value === null) {
    return (
      <label className="block text-[11px] font-medium text-slate-600">
        {labelFor(label)}
        <input
          type="number"
          step={typeof value === "number" && Number.isInteger(value) ? 1 : "any"}
          value={value ?? ""}
          onChange={(event) => {
            if (!event.target.value) {
              onChange(null);
              return;
            }
            const parsed = Number(event.target.value);
            if (Number.isFinite(parsed)) onChange(parsed);
          }}
          className={fieldClass}
        />
      </label>
    );
  }

  if (typeof value === "string" && selectOptions) {
    return (
      <label className="block text-[11px] font-medium text-slate-600">
        {labelFor(label)}
        <select value={value} onChange={(event) => onChange(event.target.value)} className={fieldClass}>
          {selectOptions.map((option) => (
            <option key={option} value={option}>{labelFor(option)}</option>
          ))}
        </select>
      </label>
    );
  }

  if (typeof value === "string" && label === "effectiveFrom") {
    return (
      <label className="block text-[11px] font-medium text-slate-600">
        {labelFor(label)}
        <input
          type="datetime-local"
          value={value.slice(0, 16)}
          onChange={(event) => {
            if (event.target.value) onChange(new Date(event.target.value).toISOString());
          }}
          className={fieldClass}
        />
      </label>
    );
  }

  if (typeof value === "string") {
    return (
      <label className="block text-[11px] font-medium text-slate-600">
        {labelFor(label)}
        <input value={value} onChange={(event) => onChange(event.target.value)} className={fieldClass} />
      </label>
    );
  }

  return null;
}

export function ConfigurationFields({
  value,
  path = [],
  onChange,
}: {
  value: unknown;
  path?: PathPart[];
  onChange: (path: PathPart[], value: unknown) => void;
}) {
  if (Array.isArray(value)) {
    const content = (
      <div className="space-y-2">
        {value.map((item, index) => {
          const itemPath = [...path, index];
          return (
            <div key={index} className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-[11px] font-semibold text-slate-700">
                  {labelFor(String(path[path.length - 1] ?? "Item"))} {index + 1}
                </p>
                <button
                  type="button"
                  aria-label={`Remove ${labelFor(String(path[path.length - 1] ?? "item"))} ${index + 1}`}
                  onClick={() => onChange(path, value.filter((_, itemIndex) => itemIndex !== index))}
                  className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <ConfigurationFields value={item} path={itemPath} onChange={onChange} />
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => onChange(path, [...value, createArrayItem(path)])}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
        >
          <Plus size={13} /> Add {labelFor(String(path[path.length - 1] ?? "item")).replace(/s$/, "")}
        </button>
      </div>
    );
    if (path.length === 0) return content;
    return <NestedObject value={content} label={String(path[path.length - 1])} />;
  }

  if (isRecord(value)) {
    const entries = Object.entries(value);
    const visibleEntries = entries.filter(([key]) => !isHiddenPricingPath([...path, key]));
    const isRoot = path.length === 0;
    const canAddRecordEntry =
      path.join(".") === "lamination.rates" ||
      path.join(".") === "treatment.spotUv.ratePerSheetByPaperSize";
    if (canAddRecordEntry) {
      return (
        <div className="space-y-2">
          {visibleEntries.map(([key, rate]) => (
            <DynamicRateEntry
              key={key}
              entryKey={key}
              rate={rate}
              existingKeys={visibleEntries.map(([entryKey]) => entryKey)}
              onRename={(nextKey) => {
                const next = { ...value, [nextKey]: value[key] };
                delete next[key];
                onChange(path, next);
              }}
              onRateChange={(nextRate) => onChange(path, { ...value, [key]: nextRate })}
              onRemove={() => {
                const next = { ...value };
                delete next[key];
                onChange(path, next);
              }}
            />
          ))}
          <button
            type="button"
            onClick={() =>
              onChange(path, {
                ...value,
                [`new-${crypto.randomUUID()}`]: 0,
              })
            }
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Plus size={13} /> Add rate
          </button>
        </div>
      );
    }

    const content = (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {visibleEntries.map(([key, child]) => {
          const childPath = [...path, key];
          if (isRecord(child) || Array.isArray(child)) {
            return <ConfigurationFields key={key} value={child} path={childPath} onChange={onChange} />;
          }
          return (
            <div key={key} className="min-w-0">
              <FieldValue
                value={child}
                path={childPath}
                onChange={(next) => onChange(childPath, next)}
              />
            </div>
          );
        })}
      </div>
    );

    if (isRoot) return content;
    return <NestedObject value={content} label={String(path[path.length - 1] ?? "")} />;
  }

  return (
    <FieldValue
      value={value}
      path={path}
      onChange={(next) => onChange(path, next)}
    />
  );
}

function NestedObject({ value, label }: { value: ReactNode; label: string }) {
  return (
    <details open className="rounded-md border border-slate-200 bg-white p-3 sm:col-span-2 xl:col-span-3">
      <summary className="cursor-pointer text-xs font-semibold text-slate-800">{labelFor(label)}</summary>
      <div className="mt-3">{value}</div>
    </details>
  );
}
