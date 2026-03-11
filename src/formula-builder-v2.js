// formula-builder-v2.js
// Rule-based builder v2 with shared chemistry data

import {
  ALL_ANIONS_LIST,
  ALL_CATIONS_LIST,
  COVALENT_ORDER_RANK,
  ELEMENTAL_MOLECULES_MAP,
  HALOGENS_SET,
  POLYATOMIC_BASE_TOKENS_LIST,
  canonicalPolyatomic,
} from "./chemistry-data.js";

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

function isElementToken(value) {
  return /^[A-Z][a-z]?$/.test(value);
}

function isNumberToken(value) {
  return /^\d+$/.test(value);
}

function countTokens(tokens) {
  const counts = new Map();
  tokens.forEach((t) => {
    counts.set(t, (counts.get(t) ?? 0) + 1);
  });
  return counts;
}

function tokenizeFormula(formula) {
  const cleaned = formula.replace(/[()]/g, "");
  return cleaned.match(/[A-Z][a-z]?|\d+/g) || [];
}

function countsFromFormula(formula) {
  return countTokens(tokenizeFormula(formula));
}

function sameCounts(a, b) {
  if (a.size !== b.size) return false;
  for (const [key, value] of a.entries()) {
    if ((b.get(key) ?? 0) !== value) return false;
  }
  return true;
}

function matchesSelectedValues(formula, selectedValues) {
  return sameCounts(countTokens(selectedValues), countsFromFormula(formula));
}

function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    [x, y] = [y, x % y];
  }
  return x || 1;
}

function lcm(a, b) {
  return Math.abs(a * b) / gcd(a, b);
}

function pushUnique(list, seen, value) {
  if (!value) return;
  if (seen.has(value)) return;
  seen.add(value);
  list.push(value);
}

function renderUnit(formula, count, isPolyatomic) {
  if (count === 1) return formula;
  if (isPolyatomic) return `(${formula})${count}`;
  return `${formula}${count}`;
}

function renderIonicFormula(cation, cationCount, anion, anionCount) {
  return (
    renderUnit(cation.formula, cationCount, !!cation.polyatomic) +
    renderUnit(anion.formula, anionCount, !!anion.polyatomic)
  );
}

function tryMatchPolyatomicAt(values, startIndex) {
  for (const base of POLYATOMIC_BASE_TOKENS_LIST) {
    const baseTokens = tokenizeFormula(base);
    const slice = values.slice(startIndex, startIndex + baseTokens.length);
    if (slice.length !== baseTokens.length) continue;
    if (slice.join("") === baseTokens.join("")) {
      return {
        formula: canonicalPolyatomic(base),
        length: baseTokens.length,
        isPolyatomic: true,
      };
    }
  }
  return null;
}

function parseOrderedSequence(values) {
  const units = [];
  let i = 0;

  while (i < values.length) {
    const poly = tryMatchPolyatomicAt(values, i);

    if (poly) {
      let count = 1;
      const next = values[i + poly.length];
      if (isNumberToken(next)) {
        count = Number(next);
        i += 1;
      }

      units.push({
        formula: poly.formula,
        count,
        isPolyatomic: true,
      });

      i += poly.length;
      continue;
    }

    const current = values[i];

    if (isElementToken(current)) {
      let count = 1;
      const next = values[i + 1];
      if (isNumberToken(next)) {
        count = Number(next);
        i += 1;
      }

      units.push({
        formula: current,
        count,
        isPolyatomic: false,
      });

      i += 1;
      continue;
    }

    if (isNumberToken(current)) {
      units.push({
        formula: current,
        count: 1,
        isPolyatomic: false,
        isRawNumber: true,
      });
      i += 1;
      continue;
    }

    units.push({
      formula: current,
      count: 1,
      isPolyatomic: false,
    });
    i += 1;
  }

  return units;
}

function renderStructuredFormula(units) {
  return units
    .map((u) => {
      if (u.isRawNumber) return u.formula;
      return renderUnit(u.formula, u.count, u.isPolyatomic);
    })
    .join("");
}

function generateElementalCandidates(selectedValues) {
  const seen = new Set();
  const candidates = [];

  const elements = selectedValues.filter(isElementToken);
  const numbers = selectedValues.filter(isNumberToken);

  if (elements.length === 1 && numbers.length === 0) {
    pushUnique(candidates, seen, elements[0]);
  }

  if (elements.length === 1 && numbers.length === 1) {
    const element = elements[0];
    const number = Number(numbers[0]);
    const allowed = ELEMENTAL_MOLECULES_MAP[element] || [];
    if (allowed.includes(number)) {
      pushUnique(candidates, seen, `${element}${number}`);
    }
  }

  return candidates;
}

function generateIonicCandidates(selectedValues) {
  const seen = new Set();
  const candidates = [];

  for (const cation of ALL_CATIONS_LIST) {
    for (const anion of ALL_ANIONS_LIST) {
      const cAbs = Math.abs(cation.charge);
      const aAbs = Math.abs(anion.charge);
      const common = lcm(cAbs, aAbs);
      const cationCount = common / cAbs;
      const anionCount = common / aAbs;

      const candidate = renderIonicFormula(
        cation,
        cationCount,
        anion,
        anionCount
      );

      if (matchesSelectedValues(candidate, selectedValues)) {
        pushUnique(candidates, seen, candidate);
      }
    }
  }

  return candidates;
}

function getCovalentOrder(a, b) {
  const ra = COVALENT_ORDER_RANK[a] ?? 999;
  const rb = COVALENT_ORDER_RANK[b] ?? 999;

  if (ra < rb) return [a, b];
  if (rb < ra) return [b, a];

  return [a, b].sort();
}

function generateTwoElementCovalentCandidates(selectedValues) {
  const seen = new Set();
  const candidates = [];

  const elements = selectedValues.filter(isElementToken);
  const numbers = selectedValues.filter(isNumberToken);

  if (elements.length !== 2) return candidates;

  const [firstPreferred, secondPreferred] = getCovalentOrder(
    elements[0],
    elements[1]
  );

  const orders = [
    [firstPreferred, secondPreferred],
    [secondPreferred, firstPreferred],
  ];

  for (const [a, b] of orders) {
    if (numbers.length === 0) {
      const candidate = `${a}${b}`;
      if (matchesSelectedValues(candidate, selectedValues)) {
        pushUnique(candidates, seen, candidate);
      }
    }

    if (numbers.length === 1) {
      const n = numbers[0];
      const c1 = `${a}${n}${b}`;
      const c2 = `${a}${b}${n}`;

      if (matchesSelectedValues(c1, selectedValues)) {
        pushUnique(candidates, seen, c1);
      }
      if (matchesSelectedValues(c2, selectedValues)) {
        pushUnique(candidates, seen, c2);
      }
    }

    if (numbers.length === 2) {
      const [n1, n2] = numbers;
      const variants = [
        `${a}${n1}${b}${n2}`,
        `${a}${n2}${b}${n1}`,
      ];

      for (const v of variants) {
        if (matchesSelectedValues(v, selectedValues)) {
          pushUnique(candidates, seen, v);
        }
      }
    }
  }

  return candidates;
}

function singleCarbonElementPriority(el) {
  const order = {
    C: 0,
    H: 1,
    O: 2,
    N: 3,
    S: 4,
    P: 5,
    F: 6,
    Cl: 7,
    Br: 8,
    I: 9,
  };
  return order[el] ?? 99;
}

function scoreFormulaOrder(formula) {
  const pieces = formula.match(/[A-Z][a-z]?\d*/g) || [];
  const elems = pieces.map((piece) => (piece.match(/^[A-Z][a-z]?/) || [""])[0]);
  const base = elems.map(singleCarbonElementPriority).join("-");
  const alcoholLikeBonus = /(OH|SH)$/.test(formula) ? "0-" : "1-";
  return alcoholLikeBonus + base;
}

function generateValidatedPermutationCandidates(selectedValues, validateFn) {
  if (typeof validateFn !== "function") return [];
  if (selectedValues.length > 7) return [];

  const elementCounts = new Map();
  const numberCounts = new Map();

  for (const value of selectedValues) {
    if (isElementToken(value)) {
      elementCounts.set(value, (elementCounts.get(value) ?? 0) + 1);
      continue;
    }
    if (isNumberToken(value)) {
      numberCounts.set(value, (numberCounts.get(value) ?? 0) + 1);
      continue;
    }
    return [];
  }

  const out = new Set();

  function backtrack(prefix, remainingElements, remainingNumbers) {
    if (remainingElements === 0) {
      if (remainingNumbers === 0) {
        const formula = prefix.join("");
        const result = validateFn(formula);
        if (result?.ok) out.add(formula);
      }
      return;
    }

    const elementKeys = Array.from(elementCounts.keys()).sort();
    for (const el of elementKeys) {
      const elCount = elementCounts.get(el) ?? 0;
      if (elCount <= 0) continue;

      elementCounts.set(el, elCount - 1);

      prefix.push(el);
      backtrack(prefix, remainingElements - 1, remainingNumbers);
      prefix.pop();

      const numberKeys = Array.from(numberCounts.keys()).sort((a, b) => Number(a) - Number(b));
      for (const num of numberKeys) {
        const numCount = numberCounts.get(num) ?? 0;
        if (numCount <= 0) continue;

        numberCounts.set(num, numCount - 1);
        prefix.push(el, num);
        backtrack(prefix, remainingElements - 1, remainingNumbers - 1);
        prefix.pop();
        prefix.pop();
        numberCounts.set(num, numCount);
      }

      elementCounts.set(el, elCount);
    }
  }

  backtrack([], selectedValues.filter(isElementToken).length, selectedValues.filter(isNumberToken).length);

  return Array.from(out).sort((a, b) => {
    const sa = scoreFormulaOrder(a);
    const sb = scoreFormulaOrder(b);
    if (sa !== sb) return sa.localeCompare(sb);
    return a.localeCompare(b);
  });
}

function generateSingleCarbonCandidates(selectedValues, validateFn) {
  const hasOneCarbon = selectedValues.filter((v) => v === "C").length === 1;
  if (!hasOneCarbon) return [];
  return generateValidatedPermutationCandidates(selectedValues, validateFn);
}

function buildFormulaOrdered(tokens, chosenFive) {
  if (!tokens.length) {
    return { formula: "", displayFormula: "" };
  }

  if (needsFivePlusChoice(tokens) && !chosenFive) {
    return { formula: "5+", displayFormula: "5+" };
  }

  const values = normalizeValues(tokens, chosenFive);
  const units = parseOrderedSequence(values);
  const formula = renderStructuredFormula(units);

  return {
    formula,
    displayFormula: prettyFormula(formula),
  };
}

function buildFormulaAuto(tokens, chosenFive, validateFn) {
  if (!tokens.length) {
    return { formula: "", displayFormula: "" };
  }

  if (needsFivePlusChoice(tokens) && !chosenFive) {
    return { formula: "5+", displayFormula: "5+" };
  }

  const selectedValues = normalizeValues(tokens, chosenFive);

  const candidates = [
    ...generateElementalCandidates(selectedValues),
    ...generateIonicCandidates(selectedValues),
    ...generateTwoElementCovalentCandidates(selectedValues),
    ...generateSingleCarbonCandidates(selectedValues, validateFn),
  ];

  const seen = new Set();
  const uniqueCandidates = candidates.filter((candidate) => {
    if (seen.has(candidate)) return false;
    seen.add(candidate);
    return true;
  });

  if (typeof validateFn === "function") {
    for (const candidate of uniqueCandidates) {
      const result = validateFn(candidate);
      if (result?.ok) {
        return {
          formula: candidate,
          displayFormula: prettyFormula(candidate),
        };
      }
    }
  } else if (uniqueCandidates.length > 0) {
    return {
      formula: uniqueCandidates[0],
      displayFormula: prettyFormula(uniqueCandidates[0]),
    };
  }

  return buildFormulaOrdered(tokens, chosenFive);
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