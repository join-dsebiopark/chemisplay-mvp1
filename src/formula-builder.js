// formula-builder.js

export const FORMULA_SCOPE = [
  "C",
  "O2",
  "O3",
  "N2",
  "Cl2",
  "Br2",
  "I2",
  "P4",
  "S8",

  "HF",
  "HCl",
  "HBr",
  "HI",
  "HNO3",
  "HNO2",
  "H2SO4",
  "H2SO3",
  "H2CO3",
  "H3PO4",
  "HClO",
  "HClO2",
  "HClO3",
  "HClO4",
  "HBrO",
  "HBrO2",
  "HBrO3",
  "HBrO4",
  "HIO",
  "HIO2",
  "HIO3",
  "HIO4",

  "LiCl",
  "NaCl",
  "BeCl2",
  "MnO",
  "MnO2",
  "MnF2",
  "LiH",
  "NaH",
  "CaH2",
  "AlH3",
  "FeH2",
  "FeH3",
  "HgO",

  "NaOH",
  "Ca(NO3)2",
  "NH4F",
  "NH4Cl",
  "K2SO4",
  "Na2CO3",
  "CaCO3",
  "NaHCO3",
  "K2Cr2O7",
  "K2S2O8",
  "Na2S2O8",
  "CaS2O8",
  
  "NO",
  "NF3",
  "BrI",
  "ICl3",
  "ICl5",
  "H2O",
  "H2O2",
  "N2O5",

  "CO",
  "CO2",
  "CS2",
  "HCN",
  "CH4",
  "CF4",
  "CCl4",
  "CBr4",
  "CI4",
  "CH3Cl",
  "CH2Cl2",
  "CHCl3",
  "CH2Br2",
  "CHF3",

  "LiAlH4",
  "NaBH4",
];

const keyOf = (...parts) => [...parts].sort().join("|");

const SPECIAL_FORMULA_MAP = {
  [keyOf("2", "O")]: "O2",
  [keyOf("3", "O")]: "O3",
  [keyOf("2", "N")]: "N2",
  [keyOf("2", "Cl")]: "Cl2",
  [keyOf("2", "Br")]: "Br2",
  [keyOf("2", "I")]: "I2",
  [keyOf("4", "P")]: "P4",
  [keyOf("8", "S")]: "S8",

  [keyOf("Na", "Cl")]: "NaCl",
  [keyOf("Li", "Cl")]: "LiCl",
  [keyOf("Be", "Cl", "2")]: "BeCl2",
  [keyOf("Mn", "O")]: "MnO",
  [keyOf("Mn", "O", "2")]: "MnO2",
  [keyOf("Mn", "F", "2")]: "MnF2",
  [keyOf("Li", "H")]: "LiH",
  [keyOf("Na", "H")]: "NaH",
  [keyOf("Ca", "H", "2")]: "CaH2",
  [keyOf("Al", "H", "3")]: "AlH3",
  [keyOf("Fe", "H", "2")]: "FeH2",
  [keyOf("Fe", "H", "3")]: "FeH3",
  [keyOf("Hg", "O")]: "HgO",

  [keyOf("Na", "O", "H")]: "NaOH",
  [keyOf("Ca", "N", "O", "3", "2")]: "Ca(NO3)2",
  [keyOf("N", "H", "4", "F")]: "NH4F",
  [keyOf("N", "H", "4", "Cl")]: "NH4Cl",
  [keyOf("K", "2", "S", "O", "4")]: "K2SO4",
  [keyOf("Na", "2", "C", "O", "3")]: "Na2CO3",
  [keyOf("Ca", "C", "O", "3")]: "CaCO3",
  [keyOf("Na", "H", "C", "O", "3")]: "NaHCO3",
  [keyOf("K", "2", "Cr", "2", "O", "7")]: "K2Cr2O7",
  [keyOf("K", "2", "S", "2", "O", "8")]: "K2S2O8",
  [keyOf("Na", "2", "S", "2", "O", "8")]: "Na2S2O8",
  [keyOf("Ca", "S", "2", "O", "8")]: "CaS2O8",

  [keyOf("N", "O")]: "NO",
  [keyOf("N", "F", "3")]: "NF3",
  [keyOf("Br", "I")]: "BrI",
  [keyOf("I", "Cl", "3")]: "ICl3",
  [keyOf("I", "Cl", "5")]: "ICl5",

  [keyOf("H", "2", "O")]: "H2O",
  [keyOf("H", "2", "O", "2")]: "H2O2",
  [keyOf("N", "2", "O", "5")]: "N2O5",

  [keyOf("C", "O")]: "CO",
  [keyOf("C", "O", "2")]: "CO2",
  [keyOf("C", "S", "2")]: "CS2",
  [keyOf("H", "C", "N")]: "HCN",
  [keyOf("C", "H", "4")]: "CH4",
  [keyOf("C", "F", "4")]: "CF4",
  [keyOf("C", "Cl", "4")]: "CCl4",
  [keyOf("C", "Br", "4")]: "CBr4",
  [keyOf("C", "I", "4")]: "CI4",
  [keyOf("C", "H", "3", "Cl")]: "CH3Cl",
  [keyOf("C", "H", "2", "Cl", "2")]: "CH2Cl2",
  [keyOf("C", "H", "Cl", "3")]: "CHCl3",
  [keyOf("C", "H", "2", "Br", "2")]: "CH2Br2",
  [keyOf("C", "H", "F", "3")]: "CHF3",
};

const METALS = new Set([
  "Li",
  "Be",
  "Na",
  "Mg",
  "Al",
  "K",
  "Ca",
  "Fe",
  "Cu",
  "Zn",
  "Mn",
  "Cr",
  "Sn",
  "Pb",
  "Ag",
  "Hg",
]);

const NONMETALS = new Set([
  "H",
  "C",
  "N",
  "O",
  "P",
  "S",
  "F",
  "Cl",
  "Br",
  "I",
]);

export function toSubscript(str) {
  const map = {
    "0": "₀",
    "1": "₁",
    "2": "₂",
    "3": "₃",
    "4": "₄",
    "5": "₅",
    "6": "₆",
    "7": "₇",
    "8": "₈",
    "9": "₉",
  };

  return String(str).replace(/\d+/g, (m) =>
    m.split("").map((d) => map[d] ?? d).join("")
  );
}

export function prettyFormula(formula) {
  return toSubscript(formula);
}

export function needsFivePlusChoice(tokens) {
  return tokens.some((t) => t.value === "5+");
}

function normalizeValues(tokens, chosenFive) {
  return tokens.map((t) =>
    t.value === "5+" ? String(chosenFive ?? "5+") : t.value
  );
}

function tokenizeFormula(formula) {
  const cleaned = formula.replace(/[()]/g, "");
  return cleaned.match(/[A-Z][a-z]?|\d+/g) || [];
}

function countFormulaTokens(tokens) {
  const counts = new Map();

  tokens.forEach((t) => {
    counts.set(t, (counts.get(t) ?? 0) + 1);
  });

  return counts;
}

function sameCounts(a, b) {
  if (a.size !== b.size) return false;

  for (const [key, value] of a.entries()) {
    if ((b.get(key) ?? 0) !== value) return false;
  }

  return true;
}

function isElementToken(value) {
  return /^[A-Z][a-z]?$/.test(value);
}

function isNumberToken(value) {
  return /^\d+$/.test(value);
}

function findCanonicalFormulaFromScope(tokens, chosenFive, validateFn) {
  const values = normalizeValues(tokens, chosenFive);
  const selectedCounts = countFormulaTokens(values);

  for (const formula of FORMULA_SCOPE) {
    const formulaTokens = tokenizeFormula(formula);
    const formulaCounts = countFormulaTokens(formulaTokens);

    if (!sameCounts(selectedCounts, formulaCounts)) continue;

    if (typeof validateFn === "function") {
      const result = validateFn(formula);
      if (!result?.ok) continue;
    }

    return formula;
  }

  return null;
}

function tryBinaryReorderCandidate(tokens, chosenFive, validateFn) {
  if (typeof validateFn !== "function") return null;

  const values = normalizeValues(tokens, chosenFive);
  const elements = values.filter(isElementToken);
  const numbers = values.filter(isNumberToken);
  const seen = new Set();
  const candidates = [];

  // Case 1: one element + numbers => element first, then numbers
  // e.g. 2 + H -> H2, 4 + P -> P4, 8 + S -> S8
  if (elements.length === 1 && numbers.length >= 1) {
    const [el] = elements;
    candidates.push(el + numbers.join(""));
  }

  // Case 2: two elements + optional numbers
  if (elements.length === 2) {
    const [a, b] = elements;
    const numSuffix = numbers.join("");

    // metal first for simple binary ionic / oxide / halide
    if (METALS.has(a) && NONMETALS.has(b)) {
      candidates.push(a + b + numSuffix);
    }
    if (METALS.has(b) && NONMETALS.has(a)) {
      candidates.push(b + a + numSuffix);
    }

    // acid style: H first
    if (a === "H" && b !== "H") {
      candidates.push("H" + b + numSuffix);
    }
    if (b === "H" && a !== "H") {
      candidates.push("H" + a + numSuffix);
    }

    // generic fallback orders
    candidates.push(a + b + numSuffix);
    candidates.push(b + a + numSuffix);
  }

  for (const candidate of candidates) {
    if (seen.has(candidate)) continue;
    seen.add(candidate);

    const result = validateFn(candidate);
    if (result?.ok) {
      return candidate;
    }
  }

  return null;
}

function buildFormulaAuto(tokens, chosenFive, validateFn) {
  if (!tokens.length) {
    return { formula: "", displayFormula: "" };
  }

  if (needsFivePlusChoice(tokens) && !chosenFive) {
    return { formula: "5+", displayFormula: "5+" };
  }

  const values = normalizeValues(tokens, chosenFive);
  const sortedKey = [...values].sort().join("|");

  const special = SPECIAL_FORMULA_MAP[sortedKey];
  if (special) {
    return {
      formula: special,
      displayFormula: prettyFormula(special),
    };
  }

  const canonical = findCanonicalFormulaFromScope(tokens, chosenFive, validateFn);
  if (canonical) {
    return {
      formula: canonical,
      displayFormula: prettyFormula(canonical),
    };
  }

  const binaryReordered = tryBinaryReorderCandidate(tokens, chosenFive, validateFn);
  if (binaryReordered) {
    return {
      formula: binaryReordered,
      displayFormula: prettyFormula(binaryReordered),
    };
  }

  const raw = values.join("");
  return {
    formula: raw,
    displayFormula: prettyFormula(raw),
  };
}

function buildFormulaOrdered(tokens, chosenFive) {
  if (!tokens.length) {
    return { formula: "", displayFormula: "" };
  }

  if (needsFivePlusChoice(tokens) && !chosenFive) {
    return { formula: "5+", displayFormula: "5+" };
  }

  const values = normalizeValues(tokens, chosenFive);
  const raw = values.join("");

  return {
    formula: raw,
    displayFormula: prettyFormula(raw),
  };
}

export function buildFormula(optionsOrTokens, chosenFiveArg, validateFnArg) {
  if (Array.isArray(optionsOrTokens)) {
    return buildFormulaAuto(optionsOrTokens, chosenFiveArg, validateFnArg);
  }

  const {
    tokens = [],
    chosenFive = null,
    validateFn,
    mode = "auto",
  } = optionsOrTokens || {};

  if (mode === "ordered") {
    return buildFormulaOrdered(tokens, chosenFive);
  }

  return buildFormulaAuto(tokens, chosenFive, validateFn);
}

export function buildFormulaFromSelection(tokens, chosenFive, validateFn) {
  return buildFormula({
    tokens,
    chosenFive,
    validateFn,
    mode: "auto",
  });
}