"use client";

import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Feedback } from "@/components/employee-manager";
import {
  convertDimensionForDisplay,
  DIMENSION_UNIT_OPTIONS,
  dimensionUnitShortLabel,
  type DimensionUnit,
} from "@/lib/dimension-units";

type QuotationOption = { _id: string; quotationNumber: string; status: string };
type SavedProductionSpecifications = {
  dimensionUnit?: DimensionUnit;
  paper?: {
    presetId?: string;
    length?: number;
    breadth?: number;
    gsm?: number;
    numberOfSheets?: number;
    totalBoxes?: number;
    boxesPerSheet?: number;
    paperType?: PaperType | "";
  };
  printing?: { side?: "NONE" | "SINGLE_SIDE" | "BOTH_SIDES" };
  laminations?: string[];
  laminationDoubleSide?: boolean;
  treatment?: {
    hotFoiling?: {
      required?: boolean;
      length?: number;
      breadth?: number;
      patches?: Array<{ length: number; breadth: number }>;
      blockRequired?: boolean;
      blockType?: "SMALL" | "BIG";
    };
    hybridUv?: { required?: boolean; blanketRequired?: boolean; plateRequired?: boolean };
    spotUv?: { required?: boolean; positiveRequired?: boolean; frameRequired?: boolean };
    varnishRequired?: boolean;
  };
  corrosion?: { required?: boolean; type?: "WHITE" | "BROWN" };
  dieCutting?: {
    complexity?: string;
    newDieRequired?: boolean;
    dieType?: "NORMAL" | "HARD";
    embossBlockRequired?: boolean;
  };
  pasting?: { window?: string; side?: string; bottom?: string; sideTape?: string };
  pvcPet?: Array<{
    material: PvcEntry["material"];
    length: number;
    breadth: number;
    sides: number;
  }>;
};
type UpliftOption = { id: string; name: string; percentage?: number };
export type AdminCostingResult = {
  moduleCosts: Record<string, string>;
  totalJobCost: string;
  pricingVersion: number;
  details: Record<string, string>;
  metrics?: {
    printingMachineId?: string | null;
    chargeablePrintingSheets?: number;
    dieCuttingImpressions?: number;
    chargeableDieCuttingImpressions?: number;
  };
};
type ProductPreset = {
  id: string;
  name: string;
  productLength: number | null;
  productBreadth: number | null;
  paperLength: number;
  paperBreadth: number;
  gsm: number;
  paperType: PaperType;
};
type PrintingMachineOption = {
  id: string;
  name: string;
  machineLength: number;
  machineBreadth: number;
  allowRotation: boolean;
};
type PaperType =
  | "SBS"
  | "WHITE_BACK_DUPLEX"
  | "GREY_BACK_DUPLEX"
  | "ART_PAPER"
  | "ART_CARD";
type CalculatorPaperRates = Record<PaperType, string>;
type PaperForm = {
  presetId: string;
  length: string;
  breadth: string;
  gsm: string;
  sheets: string;
  totalBoxes: string;
  paperType: PaperType | "";
};
type PvcEntry = {
  material: "PVC_150_MICRON" | "PVC_250_MICRON" | "PET_250_MICRON" | "PET_300_MICRON";
  length: string;
  breadth: string;
  sides: string;
};
type FoilPatch = { length: string; breadth: string };
type Options = { presets: ProductPreset[]; printingMachines: PrintingMachineOption[]; configurationVersion: number | null; varnishEnabled: boolean; warning?: string | null };

const productionSteps = [
  "Paper",
  "Printing",
  "Lamination",
  "Treatments",
  "Corrosion",
  "Die cutting",
  "Pasting",
] as const;
const steps = [...productionSteps, "Selling-price uplift slabs"];
const paperTypes: Array<{ value: PaperType; label: string }> = [
  { value: "SBS", label: "SBS" },
  { value: "WHITE_BACK_DUPLEX", label: "White Back Duplex" },
  { value: "GREY_BACK_DUPLEX", label: "Grey Back Duplex" },
  { value: "ART_PAPER", label: "Art Paper (90-170 GSM)" },
  { value: "ART_CARD", label: "Art Card (170-350 GSM)" },
];
const emptyCalculatorPaperRates: CalculatorPaperRates = {
  SBS: "",
  WHITE_BACK_DUPLEX: "",
  GREY_BACK_DUPLEX: "",
  ART_PAPER: "",
  ART_CARD: "",
};
const laminationOptions = [
  ["GLOSSY", "Glossy"],
  ["MATT", "Matt"],
  ["THERMAL", "Thermal"],
  ["VELVET", "Velvet"],
  ["GOLD_FOIL_MATT", "Gold Foil Lamination (Matt)"],
  ["GOLD_FOIL_GLOSSY", "Gold Foil Lamination (Glossy)"],
] as const;
const initialPaper: PaperForm = {
  presetId: "",
  length: "",
  breadth: "",
  gsm: "",
  sheets: "",
  totalBoxes: "",
  paperType: "",
};

export function ProductionCostingForm({
  role = "EMPLOYEE",
  initialQuotationId = "",
  initialLineItemId = "",
  currentProductLabel,
  currentProductIndex,
  adminLineCostSummaries,
  initialDimensionUnit = "INCHES",
  embedded = false,
  calculatorMode = false,
  showQuotationReference = false,
  finalizationOnly = false,
  controlledStep,
  onStepChange,
  onLineCosted,
}: {
  role?: "ADMIN" | "EMPLOYEE";
  initialQuotationId?: string;
  initialLineItemId?: string;
  currentProductLabel?: string;
  currentProductIndex?: number;
  adminLineCostSummaries?: Array<{
    label: string;
    result: AdminCostingResult;
  }>;
  initialDimensionUnit?: DimensionUnit;
  embedded?: boolean;
  calculatorMode?: boolean;
  showQuotationReference?: boolean;
  finalizationOnly?: boolean;
  controlledStep?: number;
  onStepChange?: (step: number) => void;
  onLineCosted?: (result?: AdminCostingResult) => void;
}) {
  const [internalStep, setInternalStep] = useState(0);
  const step = controlledStep ?? internalStep;
  function setStep(next: number) {
    if (onStepChange) onStepChange(next);
    else setInternalStep(next);
  }
  const [options, setOptions] = useState<Options | null>(null);
  const [quotations, setQuotations] = useState<QuotationOption[]>([]);
  const [quotationId, setQuotationId] = useState(initialQuotationId);
  const [loadedLineItemId, setLoadedLineItemId] = useState("");
  const [dimensionUnit, setDimensionUnit] = useState<DimensionUnit>(initialDimensionUnit);
  const previousInitialDimensionUnit = useRef(initialDimensionUnit);
  const [paper, setPaper] = useState<PaperForm>(() => ({
    ...initialPaper,
    paperType: calculatorMode ? "SBS" : "",
  }));
  const [calculatorPaperRates, setCalculatorPaperRates] = useState(emptyCalculatorPaperRates);
  const [calculatorRatesSaving, setCalculatorRatesSaving] = useState(false);
  const [side, setSide] = useState<"NONE" | "SINGLE_SIDE" | "BOTH_SIDES">(
    calculatorMode ? "SINGLE_SIDE" : "NONE",
  );
  const [printingMachineOverride, setPrintingMachineOverride] = useState("");
  const [laminations, setLaminations] = useState<string[]>([]);
  const [laminationDoubleSide, setLaminationDoubleSide] = useState(false);
  const [hotFoiling, setHotFoiling] = useState({ required: false, patches: [{ length: "", breadth: "" }] as FoilPatch[], blockRequired: false, blockType: "" as "" | "SMALL" | "BIG" });
  const [hotFoilingBlockCharge, setHotFoilingBlockCharge] = useState("");
  const [hybridUv, setHybridUv] = useState({ required: false, blanketRequired: false, plateRequired: false });
  const [spotUv, setSpotUv] = useState({ required: false, positiveRequired: false, frameRequired: false });
  const [varnishRequired, setVarnishRequired] = useState(false);
  const [corrosion, setCorrosion] = useState({ required: false, type: "" as "" | "WHITE" | "BROWN" });
  const [complexity, setComplexity] = useState("");
  const [newDie, setNewDie] = useState({ required: false, type: "" as "" | "NORMAL" | "HARD" });
  const [dieCreationCharge, setDieCreationCharge] = useState("");
  const [embossBlockRequired, setEmbossBlockRequired] = useState(false);
  const [embossBlockCharge, setEmbossBlockCharge] = useState("");
  const [pasting, setPasting] = useState({ window: "NONE", side: "NONE", bottom: "NONE", sideTape: "NONE" });
  const [pvcPet, setPvcPet] = useState<PvcEntry[]>([
    { material: "PVC_150_MICRON", length: "", breadth: "", sides: "1" },
  ]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [savedQuote, setSavedQuote] = useState<QuotationOption | null>(null);
  const [adminCostingResult, setAdminCostingResult] = useState<AdminCostingResult | null>(null);
  const [upliftOptions, setUpliftOptions] = useState<UpliftOption[]>([]);
  const [selectedUpliftId, setSelectedUpliftId] = useState("");
  const [canSelectUplift, setCanSelectUplift] = useState(false);
  const [finalizedStatus, setFinalizedStatus] = useState("");
  const [finalSellingPrice, setFinalSellingPrice] = useState("");
  const paperRatePerKg = paper.paperType
    ? calculatorPaperRates[paper.paperType]
    : "";
  const paperLengthInches = isPositiveNumber(paper.length)
    ? Number(convertDimensionForDisplay(paper.length, dimensionUnit, "INCHES"))
    : undefined;
  const paperBreadthInches = isPositiveNumber(paper.breadth)
    ? Number(convertDimensionForDisplay(paper.breadth, dimensionUnit, "INCHES"))
    : undefined;
  const automaticPrintingMachine =
    paperLengthInches !== undefined && paperBreadthInches !== undefined
      ? selectAutomaticPrintingMachine(
          paperLengthInches,
          paperBreadthInches,
          options?.printingMachines ?? [],
        )
      : undefined;
  const visibleSteps = calculatorMode || (embedded && !finalizationOnly)
    ? productionSteps
    : steps;
  const formLoading = loading || loadedLineItemId !== initialLineItemId;

  useEffect(() => {
    const previousUnit = previousInitialDimensionUnit.current;
    previousInitialDimensionUnit.current = initialDimensionUnit;
    if (!embedded || previousUnit === initialDimensionUnit) return;

    setPaper((current) => ({
      ...current,
      length: convertDimensionForDisplay(current.length, previousUnit, initialDimensionUnit),
      breadth: convertDimensionForDisplay(current.breadth, previousUnit, initialDimensionUnit),
    }));
    setHotFoiling((current) => ({
      ...current,
      patches: current.patches.map((patch) => ({
        length: convertDimensionForDisplay(patch.length, previousUnit, initialDimensionUnit),
        breadth: convertDimensionForDisplay(patch.breadth, previousUnit, initialDimensionUnit),
      })),
    }));
    setPvcPet((current) => current.map((material) => ({
      ...material,
      length: convertDimensionForDisplay(material.length, previousUnit, initialDimensionUnit),
      breadth: convertDimensionForDisplay(material.breadth, previousUnit, initialDimensionUnit),
    })));
    setDimensionUnit(initialDimensionUnit);
  }, [embedded, initialDimensionUnit]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const optionsResponse = await fetch("/api/costing/options", {
          cache: "no-store",
        });
        const optionsBody = await optionsResponse.json();
        if (!optionsResponse.ok) {
          throw new Error(optionsBody.error ?? "Costing options could not be loaded.");
        }
        if (!active) return;
        setOptions(optionsBody);

        if (calculatorMode) {
          if (role === "ADMIN") {
            const ratesResponse = await fetch("/api/admin/calculator-paper-rates", {
              cache: "no-store",
            });
            const ratesBody = await ratesResponse.json();
            if (!ratesResponse.ok) {
              throw new Error(ratesBody.error ?? "Calculator paper rates could not be loaded.");
            }
            if (!active) return;
            setCalculatorPaperRates(
              calculatorRatesFromResponse(ratesBody.ratesPerKg),
            );
          }
          return;
        }
        const requestedQuote =
          initialQuotationId ||
          new URLSearchParams(window.location.search).get("quotationId");
        const [quotationResponse, upliftResponse] = await Promise.all([
          fetch("/api/quotations", { cache: "no-store" }),
          fetch("/api/quotations/uplift-options", { cache: "no-store" }),
        ]);
        const [quotationBody, upliftBody] = await Promise.all([
          quotationResponse.json(),
          upliftResponse.json(),
        ]);
        if (!quotationResponse.ok) {
          throw new Error(quotationBody.error ?? "Quotations could not be loaded.");
        }
        if (!upliftResponse.ok) {
          throw new Error(upliftBody.error ?? "Selling-price options could not be loaded.");
        }
        if (!active) return;
        setUpliftOptions(upliftBody.options);
        setCanSelectUplift(upliftBody.canSelect);
        setSelectedUpliftId(upliftBody.options[0]?.id ?? "");
        const availableQuotes = quotationBody.quotations.filter(
          (quote: QuotationOption) => quote.status === "DRAFT",
        );
        setQuotations(availableQuotes);
        const selectedQuote = requestedQuote
          ? availableQuotes.find(
              (quote: QuotationOption) => quote._id === requestedQuote,
            )
          : availableQuotes[0];
        if (selectedQuote) setQuotationId(selectedQuote._id);
        else if (requestedQuote) setQuotationId(requestedQuote);
      } catch (reason) {
        if (active) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Costing options could not be loaded.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [calculatorMode, initialQuotationId, role]);

  useEffect(() => {
    if (!quotationId) return;
    let active = true;
    fetch(`/api/quotations/${quotationId}`, { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) {
          throw new Error(body.error ?? "Draft production specifications could not be loaded.");
        }
        const line = initialLineItemId
          ? body.quotation?.lineItems?.find(
              (item: { _id: string }) => item._id === initialLineItemId,
            )
          : undefined;
        return (initialLineItemId
          ? line?.productionSpecifications
          : body.quotation?.productionSpecifications) as
            | SavedProductionSpecifications
            | undefined;
      })
      .then((specifications) => {
        if (!active) return;
        setLoadedLineItemId(initialLineItemId);
        if (!specifications) {
          setDimensionUnit(previousInitialDimensionUnit.current);
          setPaper({
            ...initialPaper,
            paperType: calculatorMode ? "SBS" : "",
          });
          setSide(calculatorMode ? "SINGLE_SIDE" : "NONE");
          setLaminations([]);
          setLaminationDoubleSide(false);
          setHotFoiling({ required: false, patches: [{ length: "", breadth: "" }], blockRequired: false, blockType: "" });
          setHybridUv({ required: false, blanketRequired: false, plateRequired: false });
          setSpotUv({ required: false, positiveRequired: false, frameRequired: false });
          setVarnishRequired(false);
          setCorrosion({ required: false, type: "" });
          setComplexity("");
          setNewDie({ required: false, type: "" });
          setEmbossBlockRequired(false);
          setPasting({ window: "NONE", side: "NONE", bottom: "NONE", sideTape: "NONE" });
          setPvcPet([{ material: "PVC_150_MICRON", length: "", breadth: "", sides: "1" }]);
          return;
        }
        setDimensionUnit(specifications.dimensionUnit ?? "INCHES");
        const savedPaper = specifications.paper;
        if (savedPaper) {
          const totalBoxes = savedPaper.totalBoxes ??
            (savedPaper.numberOfSheets && savedPaper.boxesPerSheet
              ? savedPaper.numberOfSheets * savedPaper.boxesPerSheet
              : undefined);
          setPaper({
            presetId: savedPaper.presetId ?? "",
            length: savedPaper.length === undefined ? "" : String(savedPaper.length),
            breadth: savedPaper.breadth === undefined ? "" : String(savedPaper.breadth),
            gsm: savedPaper.gsm === undefined ? "" : String(savedPaper.gsm),
            sheets: savedPaper.numberOfSheets === undefined ? "" : String(savedPaper.numberOfSheets),
            totalBoxes: totalBoxes === undefined ? "" : String(totalBoxes),
            paperType: savedPaper.paperType ?? (calculatorMode ? "SBS" : ""),
          });
        }
        setSide(specifications.printing?.side ?? "SINGLE_SIDE");
        setLaminations(specifications.laminations ?? []);
        setLaminationDoubleSide(specifications.laminationDoubleSide ?? false);
        const treatment = specifications.treatment;
        const savedFoilPatches = treatment?.hotFoiling?.patches;
        const foilPatches = savedFoilPatches?.length
          ? savedFoilPatches.map((patch) => ({ length: String(patch.length), breadth: String(patch.breadth) }))
          : treatment?.hotFoiling?.length !== undefined && treatment?.hotFoiling?.breadth !== undefined
            ? [{ length: String(treatment.hotFoiling.length), breadth: String(treatment.hotFoiling.breadth) }]
            : [{ length: "", breadth: "" }];
        setHotFoiling({
          required: treatment?.hotFoiling?.required ?? false,
          patches: foilPatches,
          blockRequired: treatment?.hotFoiling?.blockRequired ?? false,
          blockType: treatment?.hotFoiling?.blockType ?? "",
        });
        setHybridUv({
          required: treatment?.hybridUv?.required ?? false,
          blanketRequired: treatment?.hybridUv?.blanketRequired ?? false,
          plateRequired: treatment?.hybridUv?.plateRequired ?? false,
        });
        setSpotUv({
          required: treatment?.spotUv?.required ?? false,
          positiveRequired: treatment?.spotUv?.positiveRequired ?? false,
          frameRequired: treatment?.spotUv?.frameRequired ?? false,
        });
        setVarnishRequired(treatment?.varnishRequired ?? false);
        setCorrosion({
          required: specifications.corrosion?.required ?? false,
          type: specifications.corrosion?.type ?? "",
        });
        setComplexity(specifications.dieCutting?.complexity ?? "");
        setNewDie({
          required: specifications.dieCutting?.newDieRequired ?? false,
          type: specifications.dieCutting?.dieType ?? "",
        });
        setEmbossBlockRequired(specifications.dieCutting?.embossBlockRequired ?? false);
        setPasting({
          window: specifications.pasting?.window ?? "NONE",
          side: specifications.pasting?.side ?? "NONE",
          bottom: specifications.pasting?.bottom ?? "NONE",
          sideTape: specifications.pasting?.sideTape ?? "NONE",
        });
        setPvcPet(
          specifications.pvcPet?.length
            ? specifications.pvcPet.map((material) => ({
                ...material,
                length: String(material.length),
                breadth: String(material.breadth),
                sides: String(material.sides),
              }))
            : [{ material: "PVC_150_MICRON", length: "", breadth: "", sides: "1" }],
        );
      })
      .catch((reason: Error) => {
        if (active) setError(reason.message);
      });
    return () => { active = false; };
  }, [quotationId, initialLineItemId, calculatorMode]);

  const missingFields: string[] = [];
  if (!calculatorMode && !quotationId) missingFields.push("draft quotation");
  if (!isPositiveNumber(paper.length)) missingFields.push("paper length");
  if (!isPositiveNumber(paper.breadth)) missingFields.push("paper breadth");
  if (!isPositiveNumber(paper.gsm)) missingFields.push("GSM");
  if (!paper.paperType) missingFields.push("paper type");
  if (calculatorMode && paper.paperType && !isNonNegativeNumber(paperRatePerKg)) {
    missingFields.push("paper rate per kg");
  }
  if (!isPositiveInteger(paper.sheets)) missingFields.push("number of sheets");
  if (!isPositiveInteger(paper.totalBoxes)) {
    missingFields.push("total boxes");
  }
  if (!complexity) missingFields.push("die complexity");
  const activePvcPet = pasting.window === "NONE"
    ? []
    : pvcPet.filter(
        (material) => material.length.trim() !== "" || material.breadth.trim() !== "",
      );
  if (hotFoiling.required) {
    hotFoiling.patches.forEach((patch, index) => {
      if (!isPositiveNumber(patch.length)) missingFields.push(`foiling patch ${index + 1} length`);
      if (!isPositiveNumber(patch.breadth)) missingFields.push(`foiling patch ${index + 1} breadth`);
    });
    if (!calculatorMode && hotFoiling.blockRequired && !hotFoiling.blockType) {
      missingFields.push("hot foiling block type");
    }
    if (
      calculatorMode &&
      hotFoiling.blockRequired &&
      !isNonNegativeNumber(hotFoilingBlockCharge)
    ) {
      missingFields.push("hot foiling block rate");
    }
  }
  if (corrosion.required && !corrosion.type) {
    missingFields.push("corrosion type");
  }
  if (!calculatorMode && newDie.required && !newDie.type) {
    missingFields.push("die type");
  }
  if (
    calculatorMode &&
    newDie.required &&
    !isNonNegativeNumber(dieCreationCharge)
  ) {
    missingFields.push("new die rate");
  }
  if (
    calculatorMode &&
    embossBlockRequired &&
    !isNonNegativeNumber(embossBlockCharge)
  ) {
    missingFields.push("emboss block rate");
  }
  if (pasting.window !== "NONE") {
    pvcPet.forEach((material, index) => {
      if (material.length.trim() === "" && material.breadth.trim() === "") return;
      if (!isPositiveNumber(material.length)) {
        missingFields.push(`PVC/PET ${index + 1} length`);
      }
      if (!isPositiveNumber(material.breadth)) {
        missingFields.push(`PVC/PET ${index + 1} breadth`);
      }
      if (!isPositiveInteger(material.sides)) {
        missingFields.push(`PVC/PET ${index + 1} side count`);
      }
    });
  }

  const missingByStep = [
    missingFields.filter((field) =>
      ["draft quotation", "paper length", "paper breadth", "GSM", "paper type", "paper rate per kg", "number of sheets", "total boxes"].includes(field),
    ),
    [],
    [],
    missingFields.filter((field) => field.startsWith("foiling ") || field === "hot foiling block type" || field === "hot foiling block rate"),
    missingFields.filter((field) => field === "corrosion type"),
    missingFields.filter((field) => field === "die complexity" || field === "die type" || field === "new die rate" || field === "emboss block rate"),
    missingFields.filter((field) => field.startsWith("PVC/PET ")),
    [
      ...missingFields,
      ...(canSelectUplift && !selectedUpliftId ? ["selling-price slab"] : []),
    ],
  ];
  if (calculatorMode) {
    missingByStep[productionSteps.length - 1] = missingFields;
  }
  const currentStepMissing = finalizationOnly
    ? []
    : missingByStep[step] ?? missingFields;

  function changeDimensionUnit(nextUnit: DimensionUnit) {
    if (nextUnit === dimensionUnit) return;
    setPaper((current) => ({
      ...current,
      length: convertDimensionForDisplay(current.length, dimensionUnit, nextUnit),
      breadth: convertDimensionForDisplay(current.breadth, dimensionUnit, nextUnit),
    }));
    setHotFoiling((current) => ({
      ...current,
      patches: current.patches.map((patch) => ({
        length: convertDimensionForDisplay(patch.length, dimensionUnit, nextUnit),
        breadth: convertDimensionForDisplay(patch.breadth, dimensionUnit, nextUnit),
      })),
    }));
    setPvcPet((current) => current.map((material) => ({
      ...material,
      length: convertDimensionForDisplay(material.length, dimensionUnit, nextUnit),
      breadth: convertDimensionForDisplay(material.breadth, dimensionUnit, nextUnit),
    })));
    setDimensionUnit(nextUnit);
  }

  function applyPreset(id: string) {
    const preset = options?.presets.find((item) => item.id === id);
    setPaper(
      preset
        ? {
            presetId: id,
            length: convertDimensionForDisplay(String(preset.paperLength), "INCHES", dimensionUnit),
            breadth: convertDimensionForDisplay(String(preset.paperBreadth), "INCHES", dimensionUnit),
            gsm: String(preset.gsm),
            sheets: paper.sheets,
            totalBoxes: paper.totalBoxes,
            paperType: preset.paperType,
          }
        : { ...paper, presetId: "" },
    );
  }

  async function saveCalculatorPaperRates() {
    const invalidRate = paperTypes.find(
      ({ value }) =>
        calculatorPaperRates[value].trim() !== "" &&
        !isNonNegativeNumber(calculatorPaperRates[value]),
    );
    if (invalidRate) {
      setError(`Enter a valid non-negative rate for ${invalidRate.label}.`);
      setSuccess("");
      return;
    }

    setError("");
    setSuccess("");
    setCalculatorRatesSaving(true);
    try {
      const ratesPerKg = paperTypes.reduce<Record<PaperType, number | null>>(
        (rates, { value }) => {
          const rate = calculatorPaperRates[value].trim();
          rates[value] = rate === "" ? null : Number(rate);
          return rates;
        },
        {
          SBS: null,
          WHITE_BACK_DUPLEX: null,
          GREY_BACK_DUPLEX: null,
          ART_PAPER: null,
          ART_CARD: null,
        },
      );
      const response = await fetch("/api/admin/calculator-paper-rates", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ratesPerKg }),
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body.error ?? "Calculator paper rates could not be saved.");
      }
      setCalculatorPaperRates(calculatorRatesFromResponse(body.ratesPerKg));
      setSuccess("Calculator paper rates saved.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Calculator paper rates could not be saved.",
      );
    } finally {
      setCalculatorRatesSaving(false);
    }
  }

  async function finalizeSavedQuotation() {
    const currentQuote = quotations.find((quote) => quote._id === quotationId);
    const quoteToFinalize = savedQuote ?? currentQuote ?? {
      _id: quotationId,
      quotationNumber: "",
      status: "DRAFT",
    };
    if (!quoteToFinalize._id) {
      throw new Error("Select a draft quotation before finalizing.");
    }
    setSavedQuote(quoteToFinalize);
    const response = await fetch(`/api/quotations/${quoteToFinalize._id}/finalize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(selectedUpliftId ? { upliftSlabId: selectedUpliftId } : {}),
    });
    const body = await response.json();
    if (!response.ok) {
      throw new Error(body.error ?? "Selling price could not be applied.");
    }
    setFinalizedStatus(body.quotation.status);
    setFinalSellingPrice(body.quotation.finalSellingPrice ?? "");
    setSuccess(
      body.quotation.status === "PENDING_APPROVAL"
        ? "Costing saved and quotation submitted for administrator approval."
        : "Costing saved and quotation approved.",
    );
  }

  async function submit() {
    setError("");
    setSuccess("");
    setPending(true);
    if (!finalizationOnly) setAdminCostingResult(null);
    setFinalizedStatus("");
    setFinalSellingPrice("");
    if (finalizationOnly) {
      try {
        await finalizeSavedQuotation();
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Selling price could not be applied.");
      } finally {
        setPending(false);
      }
      return;
    }
    const payload = {
      ...(!calculatorMode
        ? {
            quotationId,
            ...(initialLineItemId ? { lineItemId: initialLineItemId } : {}),
          }
        : {}),
      dimensionUnit,
      paper: {
        ...(paper.presetId ? { presetId: paper.presetId } : {}),
        length: Number(paper.length),
        breadth: Number(paper.breadth),
        gsm: Number(paper.gsm),
        numberOfSheets: Number(paper.sheets),
        totalBoxes: Number(paper.totalBoxes),
        paperType: paper.paperType,
      },
      printing: {
        side,
        ...(calculatorMode && printingMachineOverride
          ? { machineId: printingMachineOverride }
          : {}),
      },
      laminations,
      laminationDoubleSide,
      treatment: {
        hotFoiling: {
          required: hotFoiling.required,
          ...(hotFoiling.required
            ? { patches: hotFoiling.patches.map((patch) => ({ length: Number(patch.length), breadth: Number(patch.breadth) })) }
            : {}),
          blockRequired: hotFoiling.blockRequired,
          ...(hotFoiling.blockRequired
            ? { blockType: hotFoiling.blockType || (calculatorMode ? "SMALL" : "") }
            : {}),
        },
        hybridUv,
        spotUv,
        varnishRequired,
      },
      corrosion: {
        required: corrosion.required,
        ...(corrosion.required ? { type: corrosion.type } : {}),
      },
      dieCutting: {
        complexity,
        newDieRequired: newDie.required,
        ...(newDie.required
          ? { dieType: newDie.type || (calculatorMode ? "NORMAL" : "") }
          : {}),
        embossBlockRequired,
      },
      pasting,
      pvcPet: activePvcPet.map((material) => ({
        ...material,
        length: Number(material.length),
        breadth: Number(material.breadth),
        sides: Number(material.sides),
      })),
    };

    try {
      const response = await fetch(
        calculatorMode ? "/api/costing/preview" : "/api/costing/calculate",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...payload,
            ...(calculatorMode
              ? {
                  rateOverrides: {
                    paperRatePerKg: parseRate(paperRatePerKg),
                    ...(hotFoiling.required && hotFoiling.blockRequired
                      ? { hotFoilingBlockCharge: parseRate(hotFoilingBlockCharge) }
                      : {}),
                    ...(newDie.required
                      ? { dieCreationCharge: parseRate(dieCreationCharge) }
                      : {}),
                    ...(embossBlockRequired
                      ? { embossBlockCharge: parseRate(embossBlockCharge) }
                      : {}),
                  },
                }
              : {}),
          }),
        },
      );
      const body = await response.json();
      if (!response.ok) {
        const details = Array.isArray(body.details) ? body.details.join(" ") : "";
        const version = body.pricingVersion ? ` (pricing v${body.pricingVersion})` : "";
        throw new Error([`${body.error ?? (calculatorMode ? "Price could not be calculated." : "Costing could not be saved.")}${version}`, details].filter(Boolean).join(" "));
      }
      if (calculatorMode) {
        const details = Object.fromEntries(
          Object.keys(body.moduleCosts).map((name) => [
            name,
            costingDetail(name, body.metrics),
          ]),
        );
        setAdminCostingResult({
          moduleCosts: body.moduleCosts,
          totalJobCost: body.totalJobCost,
          pricingVersion: body.pricingVersion,
          details,
          metrics: body.metrics,
        });
        setSuccess("Price calculated. This result has not been saved.");
        return;
      }
      const currentQuote = quotations.find((quote) => quote._id === quotationId);
      const quoteToFinalize = currentQuote ?? {
        _id: quotationId,
        quotationNumber: body.quotationNumber,
        status: "DRAFT",
      };
      setSavedQuote(quoteToFinalize);
      let lineCostingResult: AdminCostingResult | undefined;
      if (role === "ADMIN" && body.moduleCosts && body.totalJobCost !== undefined) {
        const details = Object.fromEntries(
          Object.keys(body.moduleCosts).map((name) => [
            name,
            costingDetail(name, body.metrics),
          ]),
        );
        lineCostingResult = {
          moduleCosts: body.moduleCosts,
          totalJobCost: body.totalJobCost,
          pricingVersion: body.pricingVersion,
          details,
          metrics: body.metrics,
        };
        setAdminCostingResult(lineCostingResult);
      }
      if (embedded && onLineCosted) {
        setSuccess("Production costing saved for this product.");
        onLineCosted(lineCostingResult);
        return;
      }
      await finalizeSavedQuotation();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Costing could not be saved.");
    } finally {
      setPending(false);
    }
  }

  function costingDetail(
    name: string,
    metrics: AdminCostingResult["metrics"] = adminCostingResult?.metrics,
  ) {
    const unit = dimensionUnitShortLabel(dimensionUnit);
    const paperTypeLabel = paperTypes.find((item) => item.value === paper.paperType)?.label ?? paper.paperType;
    const laminationLabels: Record<string, string> = {
      GLOSSY: "Glossy",
      MATT: "Matt",
      THERMAL: "Thermal",
      VELVET: "Velvet",
      GOLD_FOIL_MATT: "Gold foil matt",
      GOLD_FOIL_GLOSSY: "Gold foil gloss",
    };
    const treatmentDetails = [
      hotFoiling.required
        ? `Hot foiling · ${hotFoiling.patches.length} patch${hotFoiling.patches.length === 1 ? "" : "es"}${hotFoiling.blockRequired ? (calculatorMode ? " · Block required" : ` · ${hotFoiling.blockType === "SMALL" ? "Small" : "Big"} block`) : ""}`
        : "",
      hybridUv.required ? `Hybrid UV${hybridUv.blanketRequired ? " · blanket" : ""}${hybridUv.plateRequired ? " · plate" : ""}` : "",
      spotUv.required ? `Spot UV${spotUv.positiveRequired ? " · positive" : ""}${spotUv.frameRequired ? " · frame" : ""}` : "",
    ].filter(Boolean);
    const pastingLabels: Record<string, string> = {
      THREE_TO_FIVE_INCH: "3–5 inch window",
      SIX_TO_TEN_INCH: "6–10 inch window",
      AUTOMATIC: "Automatic side",
      MANUAL: "Manual side",
      FOUR_TO_SEVEN_INCH: "4–7 inch bottom",
      EIGHT_TO_TWELVE_INCH: "8–12 inch bottom",
    };

    switch (name) {
      case "paper":
        return `${paper.length} × ${paper.breadth} ${unit} · ${paper.gsm} GSM · ${paperTypeLabel} · ${paper.sheets} sheets`;
      case "printing": {
        if (side === "NONE") return "Not required";
        const machineId = metrics?.printingMachineId;
        const machineName = options?.printingMachines.find(
          (machine) => machine.id === machineId,
        )?.name ?? machineId;
        return [
          side === "SINGLE_SIDE" ? "Single side" : "Both sides",
          machineName ? `Machine ${machineName}` : "",
          metrics?.chargeablePrintingSheets ? `${metrics.chargeablePrintingSheets} chargeable sheets` : "",
        ].filter(Boolean).join(" · ");
      }
      case "lamination":
        return laminations.length
          ? `${laminations.map((item) => laminationLabels[item] ?? item).join(", ")} · ${laminationDoubleSide ? "Both sides" : "Single side"}`
          : "None selected";
      case "treatment":
        return treatmentDetails.join("; ") || "None selected";
      case "corrosion":
        return corrosion.required ? `${corrosion.type === "WHITE" ? "White" : "Brown"} corrosion` : "Not required";
      case "dieMaking":
        return newDie.required
          ? calculatorMode
            ? "New die"
            : `New ${newDie.type === "NORMAL" ? "normal" : "hard"} die`
          : "No new die";
      case "dieCutting":
        return [
          complexity === "LESS_TECHNICAL" ? "Easy" : complexity === "TECHNICAL" ? "Medium" : "Hard",
          metrics?.dieCuttingImpressions ? `${metrics.dieCuttingImpressions} impressions` : "",
          metrics?.chargeableDieCuttingImpressions ? `${metrics.chargeableDieCuttingImpressions} chargeable` : "",
        ].filter(Boolean).join(" · ");
      case "embossing":
        return embossBlockRequired ? "Emboss block required" : "No emboss block";
      case "pasting":
        return [pasting.window, pasting.side, pasting.bottom, pasting.sideTape]
          .filter((item) => item !== "NONE")
          .map((item) => pastingLabels[item] ?? item)
          .join(" · ") || "None selected";
      case "pvcPet":
        return (pasting.window === "NONE" ? [] : pvcPet)
          .filter((item) => item.length && item.breadth)
          .map((item) => `${item.material.replaceAll("_", " ")} ${item.length} × ${item.breadth} ${unit} · ${item.sides} window${item.sides === "1" ? "" : "s"}`)
          .join("; ") || "None selected";
      case "carriage":
        return `Inbound carriage · ${paper.totalBoxes} boxes`;
      case "labour":
        return "Configured fixed labour charge";
      default:
        return "—";
    }
  }

  const costSummaries = adminLineCostSummaries ?? (
    adminCostingResult
      ? [{ label: currentProductLabel || "Product", result: adminCostingResult }]
      : []
  );
  const showCostSummaries =
    role === "ADMIN" &&
    costSummaries.length > 0 &&
    (!embedded || finalizationOnly || Boolean(finalizedStatus));

  return (
    <section className="mx-auto max-w-5xl space-y-5">
      {embedded && !finalizationOnly && (
        <div className="rounded-md border border-[#d7e4e9] bg-[#f4f8fa] px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
            Product {currentProductIndex ?? 1}
          </p>
          <p className="mt-0.5 text-sm font-semibold text-slate-900">
            {currentProductLabel || "Product"}
          </p>
        </div>
      )}
      {!embedded && !finalizedStatus && (
        <header className={calculatorMode ? "flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between" : ""}>
          <div className="min-w-0 flex-1">
          <Link href="/admin" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#a51e2a]">
            <ArrowLeft size={14} /> Dashboard
          </Link>
          <p className="mt-3 text-xs font-medium text-slate-500">
            {calculatorMode ? "One-time calculation" : "Production workspace"}
          </p>
          <h1 className="mt-1 text-[25px] font-semibold tracking-tight text-slate-900">
            {calculatorMode ? "Price calculator" : "Production costing"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {calculatorMode
              ? "Calculate production cost without creating a quotation or saving a draft."
              : "Enter production specifications. Internal costs are calculated and stored securely on the server."}
          </p>
          {calculatorMode && (
            <p className="mt-3 rounded-lg border border-[#f5d2d5] bg-[#fff7f7] px-4 py-3 text-xs text-[#7f1d27]">
              Calculation results are temporary. Paper rates saved here are calculator-only defaults and do not change quotation pricing.
            </p>
          )}
          </div>
          {calculatorMode && role === "ADMIN" && (
            <section className="w-full rounded-lg border border-slate-200 bg-white p-3 shadow-sm xl:max-w-md" aria-label="Calculator paper rates">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-slate-800">Paper rates</h2>
                <span className="text-[10px] text-slate-500">₹ per kg</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {paperTypes.map((option) => (
                  <label key={option.value} className="block min-w-0 text-[10px] font-medium text-slate-600">
                    <span className="block truncate">{option.label}</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={calculatorPaperRates[option.value]}
                      onChange={(event) => setCalculatorPaperRates((current) => ({
                        ...current,
                        [option.value]: event.target.value,
                      }))}
                      className="mt-1 h-8 w-full rounded-md border border-slate-300 px-2 text-xs font-normal text-slate-900 outline-none focus:border-[#527b8d]"
                      aria-label={`${option.label} paper rate per kg`}
                    />
                  </label>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void saveCalculatorPaperRates()}
                disabled={calculatorRatesSaving}
                className="mt-2 h-8 rounded-md bg-[#214f66] px-3 text-[11px] font-semibold text-white hover:bg-[#173d50] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {calculatorRatesSaving ? "Saving..." : "Save paper rates"}
              </button>
            </section>
          )}
        </header>
      )}
      <Feedback error={error} success={success} />
      {showCostSummaries && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm" aria-live="polite">
          <header className="flex flex-wrap items-center justify-between gap-3 bg-[#214f66] px-5 py-4 text-white sm:px-6">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/70">Cost summary</p>
              <h2 className="mt-1 text-base font-semibold">Detailed costing</h2>
            </div>
            <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-semibold">
              {costSummaries.length} product{costSummaries.length === 1 ? "" : "s"}
            </span>
          </header>
          <div className="space-y-5 p-3 sm:p-5">
            {costSummaries.map(({ label, result }, productIndex) => (
              <section key={`${label}-${productIndex}`} className="space-y-2">
                <header className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-900">
                    Product {productIndex + 1}: {label}
                  </h3>
                  <span className="text-[10px] font-medium text-slate-500">
                    Pricing v{result.pricingVersion}
                  </span>
                </header>
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full min-w-[620px] border-collapse text-left text-xs">
                    <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                      <tr>
                        <th scope="col" className="px-4 py-3.5">Process</th>
                        <th scope="col" className="px-4 py-3.5">Details</th>
                        <th scope="col" className="px-4 py-3.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(result.moduleCosts).map(([name, amount], index) => {
                        const zeroAmount = Number(amount) === 0;
                        const labels: Record<string, string> = {
                          paper: "Paper",
                          printing: "Printing",
                          lamination: "Lamination",
                          treatment: "Treatment",
                          corrosion: "Corrosion",
                          dieMaking: "Die making",
                          dieCutting: "Die cutting",
                          embossing: "Embossing",
                          pasting: "Pasting",
                          pvcPet: "PVC / PET",
                          carriage: "Carriage",
                          labour: "Labour",
                        };
                        return (
                          <tr key={name} className={`border-t border-slate-100 transition-colors ${index % 2 === 0 ? "bg-white hover:bg-slate-50" : "bg-rose-50/60 hover:bg-rose-100/70"} ${zeroAmount ? "text-slate-400" : "text-slate-800"}`}>
                            <th scope="row" className={`px-4 py-3.5 font-semibold ${zeroAmount ? "text-slate-400" : "text-slate-800"}`}>{labels[name] ?? name}</th>
                            <td className={`max-w-xl px-4 py-3.5 leading-5 ${zeroAmount ? "text-slate-400" : "text-slate-500"}`}>{result.details[name] ?? costingDetail(name, result.metrics)}</td>
                            <td className={`whitespace-nowrap px-4 py-3.5 text-right font-semibold tabular-nums ${zeroAmount ? "text-slate-400" : "text-slate-900"}`}>
                              {formatSellingPrice(amount)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot className="border-t-2 border-[#c9d9e0] bg-[#edf4f6]">
                      <tr>
                        <th scope="row" colSpan={2} className="px-4 py-4 text-sm font-bold text-slate-900">Total job cost</th>
                        <td className="whitespace-nowrap px-4 py-4 text-right text-base font-bold tabular-nums text-[#214f66]">{formatSellingPrice(result.totalJobCost)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </section>
            ))}
          </div>
        </section>
      )}
      {role === "EMPLOYEE" && finalizedStatus && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm" aria-label="Selected production details">
          <header className="bg-[#214f66] px-5 py-4 text-white sm:px-6">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/70">Quotation specifications</p>
            <h2 className="mt-1 text-base font-semibold">Selected production details</h2>
          </header>
          <div className="p-3 sm:p-5">
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-3.5">Process</th>
                    <th scope="col" className="px-4 py-3.5">Selected details</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["paper", "Paper"],
                    ["printing", "Printing"],
                    ["lamination", "Lamination"],
                    ["treatment", "Treatment"],
                    ["corrosion", "Corrosion"],
                    ["dieMaking", "Die making"],
                    ["dieCutting", "Die cutting"],
                    ["embossing", "Embossing"],
                    ["pasting", "Pasting"],
                    ["pvcPet", "PVC / PET"],
                    ["carriage", "Carriage"],
                  ].map(([name, label], index) => {
                    const detail = costingDetail(name);
                    const notSelected = ["None selected", "Not required", "No new die", "No emboss block"].includes(detail);
                    return (
                      <tr key={name} className={`border-t border-slate-100 ${index % 2 === 0 ? "bg-white" : "bg-rose-50/60"}`}>
                        <th scope="row" className={`px-4 py-3.5 font-semibold ${notSelected ? "text-slate-400" : "text-slate-800"}`}>{label}</th>
                        <td className={`px-4 py-3.5 leading-5 ${notSelected ? "text-slate-400" : "text-slate-600"}`}>{detail}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
      {options?.warning && <Notice>{options.warning}</Notice>}
      {showQuotationReference && !embedded && !finalizedStatus && (
        <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
          <label className="block max-w-xl text-xs font-semibold text-slate-700">
            Quotation reference
            <select value={quotationId} onChange={(event) => setQuotationId(event.target.value)} className="mt-2 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-normal outline-none focus:border-[#527b8d]">
              {quotations.length === 0 && <option value="">No draft quotations</option>}
              {quotations.map((quote) => <option key={quote._id} value={quote._id}>{quote.quotationNumber}</option>)}
            </select>
          </label>
          {quotations.length === 0 && <p className="mt-2 text-[11px] text-slate-500">Create a quotation draft first, then return here to attach its costing snapshot.</p>}
        </div>
      )}

      {!embedded && !finalizedStatus && (
        <nav className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8" aria-label="Costing steps">
          {visibleSteps.map((label, index) => {
            const complete = missingByStep[index].length === 0;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setStep(index)}
                aria-current={step === index ? "step" : undefined}
                className={`rounded-md border px-3 py-2.5 text-left transition ${step === index ? "border-amber-500 bg-amber-100 text-amber-950" : complete ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100" : "border-red-300 bg-red-50 text-red-800 hover:bg-red-100"}`}
              >
                <span className="block text-[10px] font-semibold uppercase tracking-wide">Step {index + 1}</span>
                <span className="mt-0.5 block text-xs font-semibold">{label}</span>
                <span className="mt-1 block text-[10px] font-medium">
                  {complete ? "Ready" : `${missingByStep[index].length} required`}
                </span>
              </button>
            );
          })}
        </nav>
      )}

      {step === 0 && (
        <Panel title="Paper configuration" detail={`All dimensions are entered in ${dimensionUnitShortLabel(dimensionUnit)} and converted to inches before costing. Admin pricing rates and presets remain inch based. Enter total boxes directly for pasting and PVC/PET costing.`}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {!embedded && <Field label="Dimension unit">
              <select value={dimensionUnit} onChange={(event) => changeDimensionUnit(event.target.value as DimensionUnit)} className={controlClass}>
                {DIMENSION_UNIT_OPTIONS.map((unit) => <option key={unit.value} value={unit.value}>{unit.label}</option>)}
              </select>
            </Field>}
            {!calculatorMode && (
              <Field label="Product preset">
                <select value={paper.presetId} onChange={(event) => applyPreset(event.target.value)} className={controlClass}>
                  <option value="">Manual configuration</option>
                  {options?.presets.map((preset) => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
                </select>
              </Field>
            )}
            <NumberField label={`Paper length (${dimensionUnitShortLabel(dimensionUnit)})`} value={paper.length} onChange={(value) => setPaper({ ...paper, length: value, presetId: "" })} required />
            <NumberField label={`Paper breadth (${dimensionUnitShortLabel(dimensionUnit)})`} value={paper.breadth} onChange={(value) => setPaper({ ...paper, breadth: value, presetId: "" })} required />
            <NumberField label="GSM" value={paper.gsm} onChange={(value) => setPaper({ ...paper, gsm: value, presetId: "" })} required />
            <NumberField label="Number of sheets" value={paper.sheets} onChange={(value) => setPaper({ ...paper, sheets: value })} integer required />
            <NumberField label="Total boxes" value={paper.totalBoxes} onChange={(value) => setPaper({ ...paper, totalBoxes: value })} integer required />
            <Field label="Paper type">
              <select
                value={paper.paperType}
                onChange={(event) => {
                  setPaper({
                    ...paper,
                    paperType: event.target.value as PaperType | "",
                    presetId: "",
                  });
                }}
                className={controlClass}
              >
                <option value="">Select paper type</option>
                {paperTypes.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </Field>
          </div>
        </Panel>
      )}

      {step === 1 && (
        <Panel title="Printing" detail="The machine and chargeable slab are selected automatically. Both-side printing costs twice the single-side rate.">
          <div className="space-y-3">
            <Field label="Printing required?">
              <div className="flex flex-wrap gap-5">
                <Check
                  label="Yes"
                  checked={side !== "NONE"}
                  onChange={(checked) => setSide(checked ? "SINGLE_SIDE" : "NONE")}
                />
                <Check
                  label="No"
                  checked={side === "NONE"}
                  onChange={(checked) => setSide(checked ? "NONE" : "SINGLE_SIDE")}
                />
              </div>
            </Field>
            {side !== "NONE" && (
              <Field label="Printing side">
                <div className="flex flex-wrap gap-5">
                  <Check
                    label="Single side"
                    checked={side === "SINGLE_SIDE"}
                    onChange={(checked) => setSide(checked ? "SINGLE_SIDE" : "BOTH_SIDES")}
                  />
                  <Check
                    label="Both sides"
                    checked={side === "BOTH_SIDES"}
                    onChange={(checked) => setSide(checked ? "BOTH_SIDES" : "SINGLE_SIDE")}
                  />
                </div>
              </Field>
            )}
            {calculatorMode && side !== "NONE" && (
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <p className="text-xs text-slate-600">
                  Automatically selected machine:{" "}
                  <span className="font-semibold text-slate-800">
                    {automaticPrintingMachine
                      ? `${automaticPrintingMachine.name} (${automaticPrintingMachine.id})`
                      : "Enter a paper size to find a compatible machine"}
                  </span>
                </p>
                <Field label="Printing machine">
                  <select
                    value={printingMachineOverride}
                    onChange={(event) => setPrintingMachineOverride(event.target.value)}
                    className={controlClass}
                  >
                    <option value="">
                      Use automatic selection
                      {automaticPrintingMachine
                        ? ` — ${automaticPrintingMachine.name}`
                        : ""}
                    </option>
                    {options?.printingMachines.map((machine) => (
                      <option key={machine.id} value={machine.id}>
                        {machine.name} ({machine.id})
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            )}
          </div>
        </Panel>
      )}

      {step === 2 && (
        <Panel title="Lamination" detail="Choose one lamination type configured by the administrator, then choose whether to apply it to both sides.">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {laminationOptions.map(([value, label]) => (
              <Check key={value} label={label} checked={laminations.includes(value)} disabled={laminations.length > 0 && !laminations.includes(value)} onChange={(checked) => setLaminations(checked ? [value] : laminations.filter((item) => item !== value))} />
            ))}
          </div>
          <div className="mt-4 border-t border-slate-100 pt-3">
            <Check label="Lamination on both sides (double the lamination cost)" checked={laminationDoubleSide} onChange={setLaminationDoubleSide} />
          </div>
        </Panel>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <Panel title="Treatments" detail="Hot foiling can be combined with Spot UV. Hybrid UV cannot be combined with another treatment.">
            <div className="space-y-5">
              <ConditionalSection title="Hot foiling" checked={hotFoiling.required} disabled={!hotFoiling.required && hybridUv.required} onChange={(required) => setHotFoiling({ ...hotFoiling, required })}>
                {hotFoiling.required && <div className="space-y-3">
                  {hotFoiling.patches.map((patch, index) => (
                    <div key={index} className="grid gap-3 rounded-md border border-slate-200 p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                      <NumberField label={`Patch ${index + 1} length (${dimensionUnitShortLabel(dimensionUnit)})`} value={patch.length} onChange={(length) => setHotFoiling({ ...hotFoiling, patches: hotFoiling.patches.map((item, patchIndex) => patchIndex === index ? { ...item, length } : item) })} required />
                      <NumberField label={`Patch ${index + 1} breadth (${dimensionUnitShortLabel(dimensionUnit)})`} value={patch.breadth} onChange={(breadth) => setHotFoiling({ ...hotFoiling, patches: hotFoiling.patches.map((item, patchIndex) => patchIndex === index ? { ...item, breadth } : item) })} required />
                      <button type="button" aria-label={`Remove foil patch ${index + 1}`} disabled={hotFoiling.patches.length === 1} onClick={() => setHotFoiling({ ...hotFoiling, patches: hotFoiling.patches.filter((_, patchIndex) => patchIndex !== index) })} className="grid size-9 place-items-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-700 disabled:opacity-40"><Trash2 size={14} /></button>
                    </div>
                  ))}
                  <button type="button" disabled={hotFoiling.patches.length >= 20} onClick={() => setHotFoiling({ ...hotFoiling, patches: [...hotFoiling.patches, { length: "", breadth: "" }] })} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"><Plus size={13} /> Add foil patch</button>
                  <div className="grid gap-4 border-t border-slate-100 pt-3 sm:grid-cols-2">
                    <Check label="Block required" checked={hotFoiling.blockRequired} onChange={(blockRequired) => {
                      setHotFoiling({ ...hotFoiling, blockRequired, blockType: blockRequired ? hotFoiling.blockType : "" });
                      if (!blockRequired) setHotFoilingBlockCharge("");
                    }} />
                    {hotFoiling.blockRequired && !calculatorMode && <Field label="Block type">
                      <select value={hotFoiling.blockType} onChange={(event) => setHotFoiling({ ...hotFoiling, blockType: event.target.value as "" | "SMALL" | "BIG" })} className={controlClass}>
                        <option value="">Select block type</option>
                        <option value="SMALL">Small</option>
                        <option value="BIG">Big</option>
                      </select>
                    </Field>}
                    {calculatorMode && hotFoiling.blockRequired && (
                      <RateField
                        label="Hot foiling block charge (₹)"
                        value={hotFoilingBlockCharge}
                        onChange={setHotFoilingBlockCharge}
                        required
                      />
                    )}
                  </div>
                </div>}
              </ConditionalSection>
              <ConditionalSection title="Hybrid UV" checked={hybridUv.required} disabled={!hybridUv.required && (hotFoiling.required || spotUv.required)} onChange={(required) => setHybridUv({ ...hybridUv, required })}>
                {hybridUv.required && <div className="grid gap-3 sm:grid-cols-2">
                  <Check label="Blanket required" checked={hybridUv.blanketRequired} onChange={(blanketRequired) => setHybridUv({ ...hybridUv, blanketRequired })} />
                  <Check label="Plate required" checked={hybridUv.plateRequired} onChange={(plateRequired) => setHybridUv({ ...hybridUv, plateRequired })} />
                </div>}
              </ConditionalSection>
              <ConditionalSection title="Spot UV" checked={spotUv.required} disabled={!spotUv.required && hybridUv.required} onChange={(required) => setSpotUv({ ...spotUv, required })}>
                {spotUv.required && <div className="grid gap-3 sm:grid-cols-2">
                  <Check label="Positive required" checked={spotUv.positiveRequired} onChange={(positiveRequired) => setSpotUv({ ...spotUv, positiveRequired })} />
                  <Check label="Frame required" checked={spotUv.frameRequired} onChange={(frameRequired) => setSpotUv({ ...spotUv, frameRequired })} />
                </div>}
              </ConditionalSection>
            </div>
          </Panel>
        </div>
      )}

      {step === 4 && (
        <Panel title="Corrosion" detail="Corrosion is configured separately from the primary treatments.">
          <Check label="Corrosion required" checked={corrosion.required} onChange={(required) => setCorrosion({ ...corrosion, required, type: required ? corrosion.type : "" })} />
          {corrosion.required && <Field label="Corrosion type">
            <select value={corrosion.type} onChange={(event) => setCorrosion({ ...corrosion, type: event.target.value as typeof corrosion.type })} className={controlClass}>
              <option value="">Select type</option>
              <option value="WHITE">White corrosion</option>
              <option value="BROWN">Brown corrosion</option>
            </select>
          </Field>}
        </Panel>
      )}

      {step === 5 && (
        <Panel title="Die cutting and embossing" detail="Die cutting uses slab-rounded impressions after the configured buffer. Embossing production uses the actual sheet count.">
          <div className="space-y-4">
            <Field label="Die complexity">
              <select value={complexity} onChange={(event) => setComplexity(event.target.value)} className={controlClass}>
                <option value="">Select complexity</option>
                <option value="LESS_TECHNICAL">Easy</option>
                <option value="TECHNICAL">Medium</option>
                <option value="MORE_TECHNICAL">Hard</option>
              </select>
            </Field>
            <div />
            <ConditionalSection title="New die required" checked={newDie.required} onChange={(required) => {
              setNewDie({ required, type: required ? newDie.type : "" });
              if (!required) setDieCreationCharge("");
            }}>
              {newDie.required && !calculatorMode && <Field label="Die type">
                <select value={newDie.type} onChange={(event) => setNewDie({ ...newDie, type: event.target.value as typeof newDie.type })} className={controlClass}>
                  <option value="">Select die type</option>
                  <option value="NORMAL">Normal die</option>
                  <option value="HARD">Hard die</option>
                </select>
              </Field>}
              {calculatorMode && newDie.required && (
                <RateField
                  label="New die charge (₹)"
                  value={dieCreationCharge}
                  onChange={setDieCreationCharge}
                  required
                />
              )}
            </ConditionalSection>
            <div className="space-y-2">
              <Check label="Emboss block required" checked={embossBlockRequired} onChange={(required) => {
                setEmbossBlockRequired(required);
                if (!required) setEmbossBlockCharge("");
              }} />
              {calculatorMode && embossBlockRequired && (
                <RateField
                  label="Emboss block charge (₹)"
                  value={embossBlockCharge}
                  onChange={setEmbossBlockCharge}
                  required
                />
              )}
            </div>
          </div>
        </Panel>
      )}

      {step === 6 && (
        <div className="space-y-4">
          <Panel title="Pasting" detail="Choose whether window pasting is required. Window size options are labeled in inches.">
            <OptionalCheckGroup label="1. Window pasting" value={pasting.window} options={[["THREE_TO_FIVE_INCH", "3–5 inch window"], ["SIX_TO_TEN_INCH", "6–10 inch window"]]} onChange={(window) => setPasting({ ...pasting, window })} />
          </Panel>
          {pasting.window !== "NONE" && (
            <Panel title="PVC / PET materials" detail={`Enter each material's length, breadth, and side count in ${dimensionUnitShortLabel(dimensionUnit)}. Dimensions are converted to inches before applying the administrator's per-square-inch rate. Window pasting is multiplied by the total PVC/PET side count.`}>
              <div className="space-y-3">
                {pvcPet.map((item, index) => (
                  <div key={index} className="grid gap-3 rounded-md border border-slate-100 bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto] lg:items-end">
                    <EnumSelect label="Material" value={item.material} options={[["PVC_150_MICRON", "PVC 150 Micron"], ["PVC_250_MICRON", "PVC 250 Micron"], ["PET_250_MICRON", "PET 250 Micron"], ["PET_300_MICRON", "PET 300 Micron"]]} onChange={(material) => updatePvc(index, { material: material as PvcEntry["material"] })} />
                    <NumberField label={`Length (${dimensionUnitShortLabel(dimensionUnit)})`} value={item.length} onChange={(length) => updatePvc(index, { length })} required />
                    <NumberField label={`Breadth (${dimensionUnitShortLabel(dimensionUnit)})`} value={item.breadth} onChange={(breadth) => updatePvc(index, { breadth })} required />
                    <NumberField label="Number of window" value={item.sides} onChange={(sides) => updatePvc(index, { sides })} required integer />
                    <button type="button" aria-label={`Remove material ${index + 1}`} onClick={() => setPvcPet((items) => items.filter((_, itemIndex) => itemIndex !== index))} className="grid size-9 place-items-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button>
                  </div>
                ))}
                <button type="button" onClick={() => setPvcPet((items) => [...items, { material: "PVC_150_MICRON", length: "", breadth: "", sides: "1" }])} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Plus size={14} /> Add PVC/PET material</button>
              </div>
            </Panel>
          )}
          <Panel title="Other pasting operations" detail="Rates are applied to total boxes. Fixed box size options are labeled in inches.">
            <div className="space-y-4">
              <OptionalCheckGroup label="2. Side pasting" value={pasting.side} options={[["AUTOMATIC", "Automatic"], ["MANUAL", "Manual"]]} onChange={(side) => setPasting({ ...pasting, side })} />
              <OptionalCheckGroup label="3. Side-tape pasting" value={pasting.sideTape} options={[["THREE_TO_FIVE_INCH", "3–5 inch joint"], ["SIX_TO_TEN_INCH", "6–10 inch joint"]]} onChange={(sideTape) => setPasting({ ...pasting, sideTape })} />
              <OptionalCheckGroup label="4. Bottom pasting" value={pasting.bottom} options={[["FOUR_TO_SEVEN_INCH", "4–7 inch box"], ["EIGHT_TO_TWELVE_INCH", "8–12 inch box"]]} onChange={(bottom) => setPasting({ ...pasting, bottom })} />
            </div>
          </Panel>
        </div>
      )}

      {!calculatorMode && !finalizedStatus && step === 7 && (
        <Panel title="Selling-price uplift slabs" detail="Choose the administrator-configured uplift slab for this quotation.">
          {canSelectUplift ? (
            <Field label="Selling-price uplift slab">
              <select value={selectedUpliftId} onChange={(event) => setSelectedUpliftId(event.target.value)} className={controlClass}>
                <option value="">Select a pricing slab</option>
                {upliftOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}{option.percentage === undefined ? "" : ` · ${option.percentage}% uplift`}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <p className="text-xs text-slate-600">The administrator-configured default pricing slab will be applied.</p>
          )}
        </Panel>
      )}

      {!finalizedStatus && !formLoading && (
        <div
          role={currentStepMissing.length > 0 ? "alert" : "status"}
          className={`flex items-start gap-3 rounded-lg border px-4 py-3.5 text-xs ${currentStepMissing.length > 0 ? "border-red-300 bg-red-50 text-red-900" : "border-emerald-300 bg-emerald-50 text-emerald-900"}`}
        >
          {currentStepMissing.length > 0 ? (
            <AlertCircle size={17} className="mt-0.5 shrink-0 text-red-700" />
          ) : (
            <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-700" />
          )}
          <div>
            <p className="font-semibold">
              {currentStepMissing.length > 0
                ? step === visibleSteps.length - 1
                  ? finalizationOnly
                    ? "Complete these fields before finalizing:"
                    : "Complete these fields to calculate price:"
                  : "Complete these fields before continuing:"
                : step === visibleSteps.length - 1
                  ? finalizationOnly
                    ? "All products are ready. You can finalize the quotation."
                    : "All required fields are complete. You can calculate the price."
                  : "This step is ready. You can continue."}
            </p>
            {currentStepMissing.length > 0 && (
              <p className="mt-1 leading-5">{currentStepMissing.join(", ")}</p>
            )}
          </div>
        </div>
      )}

      {!finalizedStatus && <div className="flex items-center justify-between gap-3">
        <button type="button" disabled={step === 0} onClick={() => setStep(step - 1)} className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"><ArrowLeft size={14} /> Back</button>
        {step < visibleSteps.length - 1 ? (
          <button type="button" disabled={formLoading || currentStepMissing.length > 0} onClick={() => setStep(step + 1)} className="inline-flex h-10 items-center gap-2 rounded-md bg-[#214f66] px-4 text-xs font-semibold text-white hover:bg-[#193f52] disabled:cursor-not-allowed disabled:opacity-50">Continue <ArrowRight size={14} /></button>
        ) : (
          <button type="button" disabled={pending || formLoading || currentStepMissing.length > 0} onClick={() => void submit()} className="inline-flex h-10 items-center gap-2 rounded-md bg-[#214f66] px-4 text-xs font-semibold text-white hover:bg-[#193f52] disabled:cursor-not-allowed disabled:opacity-50">{pending ? (finalizationOnly ? "Finalizing quotation…" : "Calculating securely…") : finalizationOnly ? "Finalize quotation" : embedded ? "Save product costing" : "Calculate price"}</button>
        )}
      </div>}
      {savedQuote && finalizedStatus && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-5">
          <div>
            <p className="text-sm font-semibold text-emerald-900">{savedQuote.quotationNumber} · {finalizedStatus.replaceAll("_", " ")}</p>
              {finalSellingPrice && <p className="mt-1 text-xs font-medium text-emerald-900">Final selling price: {formatSellingPrice(finalSellingPrice)}</p>}
              {finalSellingPrice && Number(paper.totalBoxes) > 0 && <p className="mt-1 text-xs font-medium text-emerald-900">Unit selling price ({Number(paper.totalBoxes).toLocaleString("en-IN")} boxes): {formatSellingPrice((Number(finalSellingPrice) / Number(paper.totalBoxes)).toFixed(2))} per box</p>}
            <p className="mt-1 text-xs text-emerald-800">Internal costing remains available only to administrators.</p>
          </div>
          <div className="flex gap-2">
            <Link href={`/${role === "ADMIN" ? "admin" : "employee"}/quotation/${savedQuote._id}`} className="inline-flex h-9 items-center rounded-md border border-emerald-300 bg-white px-3 text-xs font-semibold text-emerald-900">Review quotation</Link>
            {["APPROVED", "SENT_TO_CLIENT", "ACCEPTED"].includes(finalizedStatus) && (
              <a href={`/api/quotations/${savedQuote._id}/pdf`} className="inline-flex h-9 items-center rounded-md bg-[#214f66] px-3 text-xs font-semibold text-white">Download PDF</a>
            )}
          </div>
        </section>
      )}
    </section>
  );

  function updatePvc(index: number, patch: Partial<PvcEntry>) {
    setPvcPet((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
  }
}

const controlClass = "mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-xs font-normal outline-none focus:border-[#527b8d] focus:ring-2 focus:ring-[#527b8d]/15";

function Panel({ title, detail, children }: { title: string; detail: string; children: ReactNode }) {
  return <section className="rounded-lg border border-slate-200 bg-white p-5">
    <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
    <p className="mt-1 mb-4 text-xs text-slate-500">{detail}</p>
    {children}
  </section>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block text-[11px] font-medium text-slate-600">{label}{children}</label>;
}

function NumberField({ label, value, onChange, required = false, integer = false }: { label: string; value: string; onChange: (value: string) => void; required?: boolean; integer?: boolean }) {
  return <Field label={label}>
    <input type="number" min="0.01" step={integer ? "1" : "any"} value={value} onChange={(event) => onChange(event.target.value)} required={required} className={controlClass} />
  </Field>;
}

function RateField({ label, value, onChange, required = false }: { label: string; value: string; onChange: (value: string) => void; required?: boolean }) {
  return <Field label={label}>
    <input type="number" min="0" step="any" value={value} onChange={(event) => onChange(event.target.value)} required={required} className={controlClass} />
  </Field>;
}

function Check({ label, checked, onChange, disabled = false }: { label: string; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }) {
  return <label className="flex min-h-9 items-center gap-2.5 text-xs text-slate-700">
    <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} className="size-4 rounded border-slate-300 accent-[#214f66] disabled:cursor-not-allowed disabled:opacity-40" />
    {label}
  </label>;
}

function OptionalCheckGroup({ label, value, options, onChange }: { label: string; value: string; options: Array<[string, string]>; onChange: (value: string) => void }) {
  return <Field label={label}>
    <div className="flex flex-wrap gap-5">
      <Check label="Yes" checked={value !== "NONE"} onChange={(checked) => onChange(checked ? options[0][0] : "NONE")} />
      <Check label="No" checked={value === "NONE"} onChange={(checked) => onChange(checked ? "NONE" : options[0][0])} />
    </div>
    {value !== "NONE" && (
      <div className="mt-2 flex flex-col">
        {options.map(([optionValue, optionLabel], index) => (
          <Check
            key={optionValue}
            label={optionLabel}
            checked={value === optionValue}
            onChange={(checked) => onChange(checked ? optionValue : options[index === 0 ? 1 : 0][0])}
          />
        ))}
      </div>
    )}
  </Field>;
}

function ConditionalSection({ title, checked, disabled = false, onChange, children }: { title: string; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void; children: ReactNode }) {
  return <fieldset className="rounded-md border border-slate-200 p-3">
    <legend className="px-1 text-xs font-semibold text-slate-800">{title}</legend>
    <Check label="Required" checked={checked} disabled={disabled} onChange={onChange} />
    {checked && <div className="mt-3 border-t border-slate-100 pt-3">{children}</div>}
  </fieldset>;
}

function EnumSelect({ label, value, options, onChange }: { label: string; value: string; options: ReadonlyArray<readonly [string, string]>; onChange: (value: string) => void }) {
  return <Field label={label}>
    <select value={value} onChange={(event) => onChange(event.target.value)} className={controlClass}>
      {options.map(([option, title]) => <option key={option} value={option}>{title}</option>)}
    </select>
  </Field>;
}

function Notice({ children }: { children: ReactNode }) {
  return <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">{children}</p>;
}

function isPositiveNumber(value: string) {
  const number = Number(value);
  return value.trim() !== "" && Number.isFinite(number) && number > 0;
}

function isNonNegativeNumber(value: string) {
  const number = Number(value);
  return value.trim() !== "" && Number.isFinite(number) && number >= 0;
}

function parseRate(value: string) {
  const number = Number(value);
  return value.trim() !== "" && Number.isFinite(number) ? number : undefined;
}

function calculatorRatesFromResponse(value: unknown): CalculatorPaperRates {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Calculator paper rates response is missing its rates.");
  }
  const ratesByType = value as Record<string, unknown>;
  return paperTypes.reduce<CalculatorPaperRates>(
    (rates, { value: paperType }) => {
      const rate = ratesByType[paperType];
      if (rate === undefined || rate === null) {
        rates[paperType] = "";
      } else if (typeof rate === "number" && Number.isFinite(rate) && rate >= 0) {
        rates[paperType] = String(rate);
      } else {
        throw new Error(`Calculator paper rate for ${paperType} is invalid.`);
      }
      return rates;
    },
    { ...emptyCalculatorPaperRates },
  );
}

function selectAutomaticPrintingMachine(
  paperLength: number,
  paperBreadth: number,
  machines: PrintingMachineOption[],
) {
  return machines
    .filter((machine) => {
      const direct =
        paperLength <= machine.machineLength &&
        paperBreadth <= machine.machineBreadth;
      const rotated =
        machine.allowRotation &&
        paperLength <= machine.machineBreadth &&
        paperBreadth <= machine.machineLength;
      return direct || rotated;
    })
    .sort(
      (left, right) =>
        left.machineLength * left.machineBreadth -
        right.machineLength * right.machineBreadth,
    )[0];
}

function isPositiveInteger(value: string) {
  return isPositiveNumber(value) && Number.isInteger(Number(value));
}

function formatSellingPrice(value: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
