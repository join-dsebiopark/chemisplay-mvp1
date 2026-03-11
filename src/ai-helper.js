import { buildFormula } from "./formula-builder-v2";

function combinations(arr, size) {
  const result = [];

  function backtrack(start, path) {
    if (path.length === size) {
      result.push([...path]);
      return;
    }

    for (let i = start; i < arr.length; i += 1) {
      path.push(arr[i]);
      backtrack(i + 1, path);
      path.pop();
    }
  }

  backtrack(0, []);
  return result;
}

function possibleFiveValues(cards) {
  const hasFivePlus = cards.some((c) => c.value === "5+");
  return hasFivePlus ? [5, 6, 7, 8] : [null];
}

function scoreMove(move) {
  const cardCount = move.cards.length;
  const formulaLength = move.formula.length;
  const hasAttack = cardCount >= 5 ? 1 : 0;

  return {
    hasAttack,
    cardCount,
    formulaLength,
  };
}

function isBetterMove(candidate, best) {
  if (!best) return true;

  const a = scoreMove(candidate);
  const b = scoreMove(best);

  if (a.hasAttack !== b.hasAttack) return a.hasAttack > b.hasAttack;
  if (a.cardCount !== b.cardCount) return a.cardCount > b.cardCount;
  if (a.formulaLength !== b.formulaLength) return a.formulaLength > b.formulaLength;

  return candidate.formula.localeCompare(best.formula) < 0;
}

export function findPlayableAiMove(
  hand,
  validateFn,
  mode = "auto",
  strategy = "first"
) {
  const maxCardsToTry = Math.min(hand.length, 6);
  let bestMove = null;

  for (let size = 1; size <= maxCardsToTry; size += 1) {
    const groups = combinations(hand, size);

    for (const cards of groups) {
      const fiveChoices = possibleFiveValues(cards);

      for (const chosenFive of fiveChoices) {
        const built = buildFormula({
          tokens: cards,
          chosenFive,
          validateFn,
          mode,
        });

        if (!built?.formula || built.formula === "5+") continue;

        const result = validateFn(built.formula);
        if (!result?.ok) continue;

        const move = {
          cards,
          formula: built.formula,
          displayFormula: built.displayFormula,
          reason: result.reason,
        };

        if (strategy === "first") {
          return move;
        }

        if (strategy === "largest") {
          if (isBetterMove(move, bestMove)) {
            bestMove = move;
          }
        }
      }
    }
  }

  return bestMove;
}