// validator-core.js
// ChemIsPlay validator core with shared chemistry data

import {
  COMMON_ACIDS_SET,
  COVALENT_VALENCE_MAP,
  ELEMENTAL_MOLECULES_SET,
  FIXED_CATIONS_MAP,
  HALOGENS_SET,
  METALS,
  MONATOMIC_ANIONS_MAP,
  MONATOMIC_ELEMENTS_SET,
  POLYATOMIC_BASE_TOKENS_SET,
  POLYATOMIC_IONS_MAP,
  SIMPLE_COVALENT_ALLOWED_SET,
  SPECIAL_WHITELIST_SET,
  VALID_ELEMENT_SYMBOLS_SET,
  VARIABLE_CATIONS_MAP,
  canonicalPolyatomic,
} from "./chemistry-data.js";

const ValidatorCore = (() => {
  function normalizeFormula(input) {
    return String(input || "").replace(/\s+/g, "");
  }

  function hasUnresolvedFivePlus(formula) {
    return formula.includes("5+");
  }

  function isPositiveIntegerString(s) {
    return /^[1-9]\d*$/.test(s);
  }

  function isElementSymbol(sym) {
    return VALID_ELEMENT_SYMBOLS_SET.has(sym);
  }

  function countOf(composition, el) {
    return composition[el] || 0;
  }

  function pass(reason, kind) {
    return { ok: true, kind, reason };
  }

  function fail(reason) {
    return { ok: false, kind: null, reason };
  }

  function gcd(a, b) {
    let x = Math.abs(a);
    let y = Math.abs(b);

    while (y) {
      [x, y] = [y, x % y];
    }

    return x || 1;
  }

  function parseFormula(formula) {
    let i = 0;

    function parseGroup() {
      const composition = {};

      while (i < formula.length) {
        const ch = formula[i];

        if (ch === "(") {
          i += 1;
          const inner = parseGroup();
          if (formula[i] !== ")") throw new Error("Unmatched parenthesis");
          i += 1;
          const count = parseNumber();
          mergeComposition(composition, inner, count);
          continue;
        }

        if (ch === ")") break;

        if (/[A-Z]/.test(ch)) {
          const symbol = parseElement();
          if (!isElementSymbol(symbol)) {
            throw new Error(`Unknown element: ${symbol}`);
          }
          const count = parseNumber();
          composition[symbol] = (composition[symbol] || 0) + count;
          continue;
        }

        throw new Error(`Invalid character: ${ch}`);
      }

      return composition;
    }

    function parseElement() {
      let symbol = formula[i++];
      while (i < formula.length && /[a-z]/.test(formula[i])) {
        symbol += formula[i++];
      }
      return symbol;
    }

    function parseNumber() {
      let start = i;
      while (i < formula.length && /\d/.test(formula[i])) i += 1;
      if (start === i) return 1;
      const s = formula.slice(start, i);
      if (!isPositiveIntegerString(s)) {
        throw new Error(`Invalid number: ${s}`);
      }
      return Number(s);
    }

    function mergeComposition(target, source, multiplier) {
      for (const [el, count] of Object.entries(source)) {
        target[el] = (target[el] || 0) + count * multiplier;
      }
    }

    const composition = parseGroup();
    if (i !== formula.length) throw new Error("Unexpected trailing content");
    return composition;
  }

  function splitMinimalTopLevelSegments(formula) {
    const parts = [];
    let i = 0;

    while (i < formula.length) {
      if (formula[i] === "(") {
        let depth = 1;
        let j = i + 1;
        while (j < formula.length && depth > 0) {
          if (formula[j] === "(") depth += 1;
          else if (formula[j] === ")") depth -= 1;
          j += 1;
        }
        if (depth !== 0) return null;

        let k = j;
        while (k < formula.length && /\d/.test(formula[k])) k += 1;
        parts.push(formula.slice(i, k));
        i = k;
        continue;
      }

      if (/[A-Z]/.test(formula[i])) {
        let j = i + 1;
        while (j < formula.length && /[a-z]/.test(formula[j])) j += 1;
        while (j < formula.length && /\d/.test(formula[j])) j += 1;
        parts.push(formula.slice(i, j));
        i = j;
        continue;
      }

      return null;
    }

    return parts;
  }

  function parseElementLikeSegment(segment) {
    const m = segment.match(/^([A-Z][a-z]?)(\d+)?$/);
    if (!m) return null;
    return {
      base: m[1],
      count: m[2] ? Number(m[2]) : 1,
    };
  }

  function parseParenthesizedSegment(segment) {
    const m = segment.match(/^\((.+)\)(\d+)?$/);
    if (!m) return null;
    return {
      token: canonicalPolyatomic(m[1]),
      count: m[2] ? Number(m[2]) : 1,
    };
  }

  function combineMinimalSegmentsToTokens(segments) {
    const tokens = [];
    let i = 0;

    while (i < segments.length) {
      const seg = segments[i];

      if (seg.startsWith("(")) {
        const parsed = parseParenthesizedSegment(seg);
        if (!parsed) return null;
        tokens.push(parsed);
        i += 1;
        continue;
      }

      let matched = false;

      for (let len = 3; len >= 1; len -= 1) {
        if (i + len > segments.length) continue;
        const slice = segments.slice(i, i + len);
        if (slice.some((s) => s.startsWith("("))) continue;

        const parsedSlice = slice.map(parseElementLikeSegment);
        if (parsedSlice.some((x) => !x)) continue;

        const combinedBase = parsedSlice
          .map((x) => x.base + (x.count === 1 ? "" : String(x.count)))
          .join("");

        if (POLYATOMIC_BASE_TOKENS_SET.has(combinedBase)) {
          tokens.push({ token: canonicalPolyatomic(combinedBase), count: 1 });
          i += len;
          matched = true;
          break;
        }
      }

      if (matched) continue;

      const parsed = parseElementLikeSegment(seg);
      if (!parsed) return null;
      tokens.push({ token: parsed.base, count: parsed.count });
      i += 1;
    }

    return tokens;
  }

  function parseTopLevelTokens(formula) {
    const segments = splitMinimalTopLevelSegments(formula);
    if (!segments) return null;
    return combineMinimalSegmentsToTokens(segments);
  }

  function isAcceptedPureElement(formula, composition) {
    if (Object.keys(composition).length !== 1) return false;
    if (MONATOMIC_ELEMENTS_SET.has(formula)) return true;
    if (ELEMENTAL_MOLECULES_SET.has(formula)) return true;
    return false;
  }

  function isSingleCarbonAllowed(formula, composition) {
    const cCount = countOf(composition, "C");
    if (cCount !== 1) return false;

    const elements = Object.keys(composition);
    if (!elements.every((e) => SIMPLE_COVALENT_ALLOWED_SET.has(e))) return false;

    if (formula === "CO") return true;

    const h = countOf(composition, "H");
    const f = countOf(composition, "F");
    const cl = countOf(composition, "Cl");
    const br = countOf(composition, "Br");
    const i = countOf(composition, "I");
    const o = countOf(composition, "O");
    const n = countOf(composition, "N");
    const s = countOf(composition, "S");
    const p = countOf(composition, "P");
    const b = countOf(composition, "B");
    const si = countOf(composition, "Si");

    if (b > 0 || si > 0 || p > 0) return false;

    const halogenCount = f + cl + br + i;

    if (n === 1 && o === 0 && s === 0) {
      return halogenCount === 0 && h === 1 && formula === "HCN";
    }
    if (n > 0) return false;

    const heavySlots = [];
    for (let idx = 0; idx < o; idx += 1) heavySlots.push("O");
    for (let idx = 0; idx < s; idx += 1) heavySlots.push("S");
    if (heavySlots.length > 2) return false;

    function dfsHeavy(index, hydrogensLeft, carbonBondSum) {
      if (index === heavySlots.length) {
        return halogenCount + hydrogensLeft + carbonBondSum === 4;
      }

      for (const hydrogensOnHeavy of [0, 1]) {
        if (hydrogensOnHeavy > hydrogensLeft) continue;
        const carbonToHeavyBondOrder = 2 - hydrogensOnHeavy;
        if (
          dfsHeavy(
            index + 1,
            hydrogensLeft - hydrogensOnHeavy,
            carbonBondSum + carbonToHeavyBondOrder
          )
        ) {
          return true;
        }
      }
      return false;
    }

    return dfsHeavy(0, h, 0);
  }

  function isCommonAcid(formula) {
    return COMMON_ACIDS_SET.has(formula);
  }

  function isHydrogenPeroxide(formula, composition) {
    return (
      formula === "H2O2" &&
      countOf(composition, "H") === 2 &&
      countOf(composition, "O") === 2 &&
      Object.keys(composition).length === 2
    );
  }

  function isInterhalogen(formula, composition) {
    const elements = Object.keys(composition);
    if (elements.length !== 2) return false;
    if (!elements.every((e) => HALOGENS_SET.has(e))) return false;

    const counts = elements.map((e) => composition[e]).sort((a, b) => a - b);
    return (
      (counts[0] === 1 && counts[1] === 1) ||
      (counts[0] === 1 && counts[1] === 3) ||
      (counts[0] === 1 && counts[1] === 5) ||
      (counts[0] === 1 && counts[1] === 7)
    );
  }

  function isSimpleBinaryCovalent(formula, composition) {
    const elements = Object.keys(composition);
    if (elements.length !== 2) return false;
    if (!elements.every((e) => SIMPLE_COVALENT_ALLOWED_SET.has(e))) return false;
    if (elements.every((e) => HALOGENS_SET.has(e))) return false;
    if (isAcceptedPureElement(formula, composition)) return false;
    if (isHydrogenPeroxide(formula, composition)) return false;

    const [a, b] = elements;
    const aCount = composition[a];
    const bCount = composition[b];
    const aIsHalogen = HALOGENS_SET.has(a);
    const bIsHalogen = HALOGENS_SET.has(b);

    if (aIsHalogen !== bIsHalogen) {
      const central = aIsHalogen ? b : a;
      const terminalCount = aIsHalogen ? aCount : bCount;
      const centralCount = composition[central];
      if (centralCount !== 1) return false;
      return (COVALENT_VALENCE_MAP[central] || []).includes(terminalCount);
    }

    for (const va of COVALENT_VALENCE_MAP[a] || []) {
      for (const vb of COVALENT_VALENCE_MAP[b] || []) {
        if (va * aCount === vb * bCount) return true;
      }
    }

    return false;
  }

  function isBinaryIonic(formula) {
    const tokens = parseTopLevelTokens(formula);
    if (!tokens || tokens.length !== 2) return false;

    const [left, right] = tokens;
    const cation = left.token;
    const anion = right.token;

    if (!(anion in MONATOMIC_ANIONS_MAP)) return false;

    if (gcd(left.count, right.count) > 1) return false;

    const anionCharge = Math.abs(MONATOMIC_ANIONS_MAP[anion]) * right.count;

    if (cation in FIXED_CATIONS_MAP) {
      return FIXED_CATIONS_MAP[cation] * left.count === anionCharge;
    }

    if (cation in VARIABLE_CATIONS_MAP) {
      return VARIABLE_CATIONS_MAP[cation].some(
        (ch) => ch * left.count === anionCharge
      );
    }

    return false;
  }

  function tokenToPossibleCharges(token) {
    if (token in FIXED_CATIONS_MAP) return [FIXED_CATIONS_MAP[token]];
    if (token in VARIABLE_CATIONS_MAP) return VARIABLE_CATIONS_MAP[token];
    if (token in MONATOMIC_ANIONS_MAP) return [MONATOMIC_ANIONS_MAP[token]];
    if (token in POLYATOMIC_IONS_MAP) return [POLYATOMIC_IONS_MAP[token]];
    return [];
  }

  function isPolyatomicIonic(formula) {
    const tokens = parseTopLevelTokens(formula);
    if (!tokens || tokens.length !== 2) return false;

    const [left, right] = tokens;

    if (gcd(left.count, right.count) > 1) return false;

    const leftCharges = tokenToPossibleCharges(left.token);
    const rightCharges = tokenToPossibleCharges(right.token);
    if (!leftCharges.length || !rightCharges.length) return false;

    for (const lch of leftCharges) {
      for (const rch of rightCharges) {
        if (!(lch > 0 && rch < 0)) continue;
        if (lch * left.count === Math.abs(rch) * right.count) {
          return true;
        }
      }
    }

    return false;
  }

  function isRejectedNeutralThreeElementCovalent(composition) {
    const elements = Object.keys(composition);
    if (elements.length !== 3) return false;
    if (countOf(composition, "C") === 1) return false;
    return elements.every((e) => SIMPLE_COVALENT_ALLOWED_SET.has(e));
  }

  function hasTooManyCarbons(composition) {
    return countOf(composition, "C") > 1;
  }

  function validate(input) {
    const formula = normalizeFormula(input);

    if (!formula) return fail("Empty formula");
    if (/[+\-\s]/.test(formula)) {
      return fail("Random mixed bag or unsupported charge notation");
    }
    if (hasUnresolvedFivePlus(formula)) return fail("Unresolved 5+");

    let composition;
    try {
      composition = parseFormula(formula);
    } catch (err) {
      return fail(`Parse error: ${err.message}`);
    }

    if (SPECIAL_WHITELIST_SET.has(formula)) {
      return pass("Accepted special whitelist compound", "special-whitelist");
    }

    if (isAcceptedPureElement(formula, composition)) {
      return pass("Accepted pure element / elemental molecule", "pure-element");
    }

    if (isHydrogenPeroxide(formula, composition)) {
      return pass("Accepted hydrogen peroxide", "special-covalent");
    }

    if (isSingleCarbonAllowed(formula, composition)) {
      return pass("Accepted single-carbon compound", "single-carbon");
    }

    if (isCommonAcid(formula)) {
      return pass("Accepted common acid", "acid");
    }

    if (isBinaryIonic(formula)) {
      return pass("Accepted binary ionic compound", "binary-ionic");
    }

    if (isPolyatomicIonic(formula)) {
      return pass("Accepted polyatomic ionic compound", "polyatomic-ionic");
    }

    if (hasTooManyCarbons(composition)) {
      return fail("Multi-carbon compounds are not accepted");
    }

    if (isInterhalogen(formula, composition)) {
      return pass("Accepted interhalogen compound", "interhalogen");
    }

    if (isRejectedNeutralThreeElementCovalent(composition)) {
      return fail("Neutral three-element covalent compounds are not accepted");
    }

    if (isSimpleBinaryCovalent(formula, composition)) {
      return pass("Accepted simple binary covalent compound", "binary-covalent");
    }

    return fail("No matching accepted rule");
  }

  return {
    validate,
    _internals: {
      parseFormula,
      parseTopLevelTokens,
      isAcceptedPureElement,
      isSingleCarbonAllowed,
      isHydrogenPeroxide,
      isCommonAcid,
      isBinaryIonic,
      isPolyatomicIonic,
      isInterhalogen,
      isSimpleBinaryCovalent,
      METALS,
      ELEMENTAL_MOLECULES_SET,
      POLYATOMIC_IONS_MAP,
      COMMON_ACIDS_SET,
      SPECIAL_WHITELIST_SET,
    },
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = ValidatorCore;
}

export default ValidatorCore;