// chemistry-data.js
// Shared chemistry knowledge for builder and validator

export const METALS = new Set([
  "Li", "Be", "Na", "Mg", "Al", "K", "Ca",
  "Sc", "Ti", "V", "Cr", "Mn", "Fe", "Co", "Ni", "Cu", "Zn",
  "Ga", "Rb", "Sr", "Ag", "Sn", "Cs", "Ba", "Hg", "Pb",
]);

export const HALOGENS_SET = new Set(["F", "Cl", "Br", "I"]);

export const SIMPLE_COVALENT_ALLOWED_SET = new Set([
  "H", "B", "C", "N", "O", "F", "Si", "P", "S", "Cl", "Br", "I",
]);

export const COVALENT_VALENCE_MAP = {
  H: [1],
  B: [3],
  C: [4],
  N: [3],
  O: [2],
  F: [1],
  Si: [4],
  P: [3, 5],
  S: [2, 4, 6],
  Cl: [1, 3, 5, 7],
  Br: [1, 3, 5, 7],
  I: [1, 3, 5, 7],
};

export const FIXED_CATIONS_MAP = {
  Li: 1, Na: 1, K: 1, Rb: 1, Cs: 1, NH4: 1,
  Be: 2, Mg: 2, Ca: 2, Sr: 2, Ba: 2, Zn: 2, Hg: 2,
  Al: 3, Ga: 3, Ag: 1,
  B: 3,
};

export const VARIABLE_CATIONS_MAP = {
  Fe: [2, 3],
  Cu: [1, 2],
  Sn: [2, 4],
  Pb: [2, 4],
  Mn: [2, 4, 7],
  Co: [2, 3],
  Ni: [2, 3],
  Cr: [2, 3, 6],
  Ti: [2, 3, 4],
  V: [2, 3, 5],
  Sc: [3],
};

export const MONATOMIC_ANIONS_MAP = {
  H: -1,
  F: -1,
  Cl: -1,
  Br: -1,
  I: -1,
  O: -2,
  S: -2,
  N: -3,
  P: -3,
};

export const POLYATOMIC_IONS_MAP = {
  OH: -1,
  NO3: -1,
  NO2: -1,
  SO4: -2,
  SO3: -2,
  HSO4: -1,
  HSO3: -1,
  S2O8: -2,
  CO3: -2,
  HCO3: -1,
  PO4: -3,
  HPO4: -2,
  H2PO4: -1,
  CN: -1,
  MnO4: -1,
  CrO4: -2,
  Cr2O7: -2,
  NH4: 1,
  BH4: -1,
  AlH4: -1,
  ClO: -1,
  OCl: -1,
  ClO2: -1,
  ClO3: -1,
  ClO4: -1,
  BrO: -1,
  OBr: -1,
  BrO2: -1,
  BrO3: -1,
  BrO4: -1,
  IO: -1,
  OI: -1,
  IO2: -1,
  IO3: -1,
  IO4: -1,
};

export const POLYATOMIC_ALIAS_MAP = {
  OCl: "ClO",
  OBr: "BrO",
  OI: "IO",
};

export const POLYATOMIC_BASE_TOKENS_LIST = Object.keys(POLYATOMIC_IONS_MAP)
  .sort((a, b) => b.length - a.length);

export const POLYATOMIC_BASE_TOKENS_SET = new Set(POLYATOMIC_BASE_TOKENS_LIST);

export const COMMON_ACIDS_SET = new Set([
  "HF", "HCl", "HBr", "HI",
  "HNO3", "HNO2",
  "H2SO4", "H2SO3",
  "H2CO3",
  "H3PO4",
  "HClO", "HClO2", "HClO3", "HClO4",
  "HBrO", "HBrO2", "HBrO3", "HBrO4",
  "HIO", "HIO2", "HIO3", "HIO4",
]);

export const SPECIAL_WHITELIST_SET = new Set([
  "LiAlH4",
  "NaBH4",
  "NO",
  "NO2",
  "N2O",
  "N2O4",
  "N2O5",
]);

export const ELEMENTAL_MOLECULES_MAP = {
  H: [2],
  O: [2, 3],
  N: [2],
  F: [2],
  Cl: [2],
  Br: [2],
  I: [2],
  P: [4],
  S: [8],
};

export const ELEMENTAL_MOLECULES_SET = new Set(
  Object.entries(ELEMENTAL_MOLECULES_MAP).flatMap(([el, counts]) =>
    counts.map((n) => `${el}${n}`)
  )
);

export const MONATOMIC_ELEMENTS_SET = new Set([...METALS, "C"]);

export const COVALENT_ORDER_RANK = {
  C: 1,
  N: 2,
  P: 3,
  H: 4,
  S: 5,
  I: 6,
  Br: 7,
  Cl: 8,
  O: 9,
  F: 10,
};

export const VALID_ELEMENT_SYMBOLS_SET = new Set([
  "H", "He",
  "Li", "Be", "B", "C", "N", "O", "F", "Ne",
  "Na", "Mg", "Al", "Si", "P", "S", "Cl", "Ar",
  "K", "Ca", "Sc", "Ti", "V", "Cr", "Mn", "Fe", "Co", "Ni", "Cu", "Zn", "Ga",
  "Se", "Br", "Kr",
  "Rb", "Sr", "Ag", "Sn", "I",
  "Cs", "Ba", "Hg", "Pb",
]);

export function canonicalPolyatomic(token) {
  return POLYATOMIC_ALIAS_MAP[token] || token;
}

export function expandVariableCations() {
  const expanded = [];
  for (const [formula, charges] of Object.entries(VARIABLE_CATIONS_MAP)) {
    for (const charge of charges) {
      expanded.push({ formula, charge, polyatomic: false });
    }
  }
  return expanded;
}

export const FIXED_CATIONS_LIST = Object.entries(FIXED_CATIONS_MAP).map(([formula, charge]) => ({
  formula,
  charge,
  polyatomic: POLYATOMIC_BASE_TOKENS_SET.has(formula),
}));

export const MONATOMIC_ANIONS_LIST = Object.entries(MONATOMIC_ANIONS_MAP).map(([formula, charge]) => ({
  formula,
  charge,
  polyatomic: false,
}));

export const POLYATOMIC_ANIONS_LIST = Object.entries(POLYATOMIC_IONS_MAP)
  .filter(([formula, charge]) => charge < 0)
  .map(([formula, charge]) => ({ formula: canonicalPolyatomic(formula), charge, polyatomic: true }))
  .filter((item, index, arr) => arr.findIndex((x) => x.formula === item.formula) === index);

export const ALL_CATIONS_LIST = [
  ...FIXED_CATIONS_LIST,
  ...expandVariableCations(),
];

export const ALL_ANIONS_LIST = [
  ...MONATOMIC_ANIONS_LIST,
  ...POLYATOMIC_ANIONS_LIST,
];