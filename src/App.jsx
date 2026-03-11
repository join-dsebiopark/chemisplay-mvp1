import React, { useEffect, useMemo, useState } from "react";
import ValidatorCore from "./validator-core";
import { buildFormula, needsFivePlusChoice } from "./formula-builder-v2";
import { findPlayableAiMove } from "./ai-helper";

const STARTING_HAND_SIZE = 8;
const ROUNDS_PER_STAGE = 5;
const ATTACK_CARD_THRESHOLD = 5;
const ATTACK_DRAW_PENALTY = 2;

const STAGE_ORDER = ["chemunk", "chemel", "chemist"];

const CARD_COUNTS = {
  H: 10,
  O: 10,
  C: 5,
  N: 3,
  P: 3,
  S: 3,
  F: 4,
  Cl: 4,
  Br: 4,
  I: 4,

  Li: 1,
  Be: 1,
  Na: 1,
  Mg: 1,
  Al: 1,
  K: 1,
  Ca: 1,
  Fe: 1,
  Cu: 1,
  Zn: 1,
  Mn: 1,
  Cr: 1,
  Sn: 1,
  Pb: 1,
  Ag: 1,
  Hg: 1,

  "2": 15,
  "3": 5,
  "4": 5,
  "5+": 1,
};

const STAGES = {
  chemunk: {
    key: "chemunk",
    name: "Chemunk 🐿️",
    builderMode: "auto",
    description: "Stage 1: full auto canonical builder",
  },
  chemel: {
    key: "chemel",
    name: "Chemel 🐫",
    builderMode: "ordered",
    description: "Stage 2: player-ordered builder",
  },
  chemist: {
    key: "chemist",
    name: "Chemist 👨‍🔬",
    builderMode: "ordered",
    description: "Stage 3: player-ordered builder",
  },
};

function Panel({ title, children, style = {} }) {
  return (
    <div
      style={{
        border: "1px solid #d4d4d8",
        borderRadius: 18,
        padding: 14,
        background: "white",
        boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
        ...style,
      }}
    >
      {title && (
        <h3 style={{ marginTop: 0, marginBottom: 12, fontSize: 16 }}>{title}</h3>
      )}
      {children}
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div style={{ marginBottom: 8, lineHeight: 1.35 }}>
      <strong>{label}:</strong> {value}
    </div>
  );
}

function Banner({ text }) {
  return (
    <div
      style={{
        padding: "12px 16px",
        borderRadius: 14,
        background: "#111827",
        color: "white",
        fontWeight: 700,
        marginBottom: 12,
        textAlign: "center",
      }}
    >
      {text}
    </div>
  );
}

function BaseButton({ children, onClick, disabled = false, style = {} }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: "10px 12px",
        borderRadius: 12,
        border: "1px solid #999",
        background: "white",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        ...style,
      }}
    >
      {children}
    </button>
  );
}

function CardButton({ label, selected, onClick, disabled = false, style = {} }) {
  const isNumber = /^\d+$|^\d\+$/.test(label);

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        width: 68,
        height: 90,
        borderRadius: 14,
        border: selected ? "2px solid black" : "1px solid #999",
        background: isNumber ? "#fff7ed" : "white",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        fontSize: 18,
        fontWeight: 700,
        transform: selected ? "translateY(-8px)" : "translateY(0)",
        transition: "all 0.12s ease",
        boxShadow: selected
          ? "0 10px 20px rgba(0,0,0,0.14)"
          : "0 3px 8px rgba(0,0,0,0.08)",
        ...style,
      }}
    >
      {label}
    </button>
  );
}

function DisplayCard({ label, muted = false }) {
  const isNumber = /^\d+$|^\d\+$/.test(label);

  return (
    <div
      style={{
        width: 56,
        height: 76,
        borderRadius: 12,
        border: "1px solid #999",
        background: isNumber ? "#fff7ed" : "white",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 700,
        fontSize: 16,
        opacity: muted ? 0.65 : 1,
        boxShadow: "0 2px 6px rgba(0,0,0,0.06)",
      }}
    >
      {label}
    </div>
  );
}

function LastPlayBadge({ label, value }) {
  return (
    <div
      style={{
        border: "1px solid #d4d4d8",
        borderRadius: 14,
        padding: "12px 14px",
        background: "#fafafa",
      }}
    >
      <div style={{ fontSize: 12, color: "#666", marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 24, fontWeight: 800, minHeight: 32 }}>{value}</div>
    </div>
  );
}

function shuffleArray(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildDeck() {
  const cards = [];
  let id = 1;

  Object.entries(CARD_COUNTS).forEach(([value, count]) => {
    for (let i = 0; i < count; i += 1) {
      cards.push({ id: id++, value });
    }
  });

  return shuffleArray(cards);
}

function drawCards(deck, n) {
  return {
    drawn: deck.slice(0, n),
    nextDeck: deck.slice(n),
  };
}

function reshuffleDiscardIntoDeck(discardPile) {
  if (!discardPile.length) return [];
  return shuffleArray([...discardPile]);
}

function drawWithReshuffle(deck, discardPile) {
  if (deck.length > 0) {
    return {
      drawn: deck[0],
      nextDeck: deck.slice(1),
      nextDiscardPile: discardPile,
      reshuffled: false,
    };
  }

  if (discardPile.length > 0) {
    const reshuffledDeck = reshuffleDiscardIntoDeck(discardPile);
    return {
      drawn: reshuffledDeck[0] || null,
      nextDeck: reshuffledDeck.slice(1),
      nextDiscardPile: [],
      reshuffled: true,
    };
  }

  return {
    drawn: null,
    nextDeck: deck,
    nextDiscardPile: discardPile,
    reshuffled: false,
  };
}

function drawMultipleWithReshuffle(deck, discardPile, count) {
  let currentDeck = deck;
  let currentDiscardPile = discardPile;
  const drawn = [];
  let reshuffledAny = false;

  for (let i = 0; i < count; i += 1) {
    const result = drawWithReshuffle(currentDeck, currentDiscardPile);

    if (!result.drawn) {
      break;
    }

    drawn.push(result.drawn);
    currentDeck = result.nextDeck;
    currentDiscardPile = result.nextDiscardPile;
    reshuffledAny = reshuffledAny || result.reshuffled;
  }

  return {
    drawn,
    nextDeck: currentDeck,
    nextDiscardPile: currentDiscardPile,
    reshuffled: reshuffledAny,
  };
}

function removeCardsFromHand(hand, cardsToRemove) {
  const removeIds = new Set(cardsToRemove.map((c) => c.id));
  return hand.filter((card) => !removeIds.has(card.id));
}

function createInitialGame() {
  const fullDeck = buildDeck();
  const playerDraw = drawCards(fullDeck, STARTING_HAND_SIZE);
  const aiDraw = drawCards(playerDraw.nextDeck, STARTING_HAND_SIZE);

  return {
    playerHand: playerDraw.drawn,
    aiHand: aiDraw.drawn,
    deck: aiDraw.nextDeck,
    discardPile: [],
    turn: "player",
    statusMessage: "Player turn.",
    winner: null,
    playResult: null,
    playerLastPlay: null,
    aiLastPlay: null,
  };
}

function getHandOverlap(count) {
  if (count <= 6) return 0;
  if (count <= 8) return -18;
  if (count <= 10) return -24;
  if (count <= 12) return -30;
  return -36;
}

function isAttackPlay(cards) {
  return cards.length >= ATTACK_CARD_THRESHOLD;
}

export default function App() {
  const [stage, setStage] = useState("chemunk");
  const [roundNumber, setRoundNumber] = useState(1);
  const [playerRoundPoints, setPlayerRoundPoints] = useState(0);
  const [aiRoundPoints, setAiRoundPoints] = useState(0);
  const [stageResult, setStageResult] = useState(null);
  const [showDebug, setShowDebug] = useState(false);

  const currentStage = STAGES[stage];
  const builderMode = currentStage.builderMode;

  const initialGame = useMemo(() => createInitialGame(), []);

  const [playerHand, setPlayerHand] = useState(initialGame.playerHand);
  const [aiHand, setAiHand] = useState(initialGame.aiHand);
  const [deck, setDeck] = useState(initialGame.deck);
  const [discardPile, setDiscardPile] = useState(initialGame.discardPile);
  const [selectedIds, setSelectedIds] = useState([]);
  const [chosenFive, setChosenFive] = useState(null);
  const [turn, setTurn] = useState(initialGame.turn);
  const [statusMessage, setStatusMessage] = useState(initialGame.statusMessage);
  const [playResult, setPlayResult] = useState(initialGame.playResult);
  const [playerLastPlay, setPlayerLastPlay] = useState(initialGame.playerLastPlay);
  const [aiLastPlay, setAiLastPlay] = useState(initialGame.aiLastPlay);
  const [winner, setWinner] = useState(initialGame.winner);

  function resetSelection() {
    setSelectedIds([]);
    setChosenFive(null);
  }

  function resetGameOnly(customMessage = "Player turn.") {
    const game = createInitialGame();
    setPlayerHand(game.playerHand);
    setAiHand(game.aiHand);
    setDeck(game.deck);
    setDiscardPile(game.discardPile);
    setSelectedIds([]);
    setChosenFive(null);
    setTurn("player");
    setStatusMessage(customMessage);
    setPlayResult(null);
    setPlayerLastPlay(null);
    setAiLastPlay(null);
    setWinner(null);
  }

  function toggleCard(id) {
    if (turn !== "player" || winner || stageResult) return;

    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  const selectedCards = useMemo(
    () =>
      selectedIds
        .map((id) => playerHand.find((card) => card.id === id))
        .filter(Boolean),
    [playerHand, selectedIds]
  );

  const mustChooseFive = useMemo(
    () => needsFivePlusChoice(selectedCards),
    [selectedCards]
  );

  const preview = useMemo(() => {
    return buildFormula({
      tokens: selectedCards,
      chosenFive,
      validateFn: (formula) => ValidatorCore.validate(formula),
      mode: builderMode,
    });
  }, [selectedCards, chosenFive, builderMode]);

  const discardTop = discardPile.length
    ? discardPile[discardPile.length - 1]
    : null;

  function finishRound(winnerKey) {
    if (winner) return winnerKey;

    if (winnerKey === "player") {
      setWinner("player");
      setStatusMessage("Player wins this round.");
      setPlayerRoundPoints((prev) => prev + 1);
      return "player";
    }

    if (winnerKey === "ai") {
      setWinner("ai");
      setStatusMessage("AI wins this round.");
      setAiRoundPoints((prev) => prev + 1);
      return "ai";
    }

    return null;
  }

  function checkWinner(nextPlayerHand, nextAiHand) {
    if (nextPlayerHand.length === 0) {
      return finishRound("player");
    }

    if (nextAiHand.length === 0) {
      return finishRound("ai");
    }

    return null;
  }

  function handlePlay() {
    if (turn !== "player" || winner || stageResult) return;

    if (selectedCards.length === 0) {
      setStatusMessage("Select cards first.");
      return;
    }

    if (mustChooseFive && !chosenFive) {
      setStatusMessage("Choose a value for 5+ first.");
      return;
    }

    const built = buildFormula({
      tokens: selectedCards,
      chosenFive,
      validateFn: (formula) => ValidatorCore.validate(formula),
      mode: builderMode,
    });

    const validation = ValidatorCore.validate(built.formula);
    setPlayResult({ built, validation });

    if (!validation.ok) {
      setStatusMessage(`Invalid play: ${validation.reason}`);
      return;
    }

    const nextPlayerHand = removeCardsFromHand(playerHand, selectedCards);
    const attackTriggered = isAttackPlay(selectedCards);

    let nextAiHand = aiHand;
    let nextDeck = deck;
    let nextDiscardPile = [...discardPile, ...selectedCards];
    let attackMessage = "";

    if (attackTriggered) {
      const attackDraw = drawMultipleWithReshuffle(
        deck,
        nextDiscardPile,
        ATTACK_DRAW_PENALTY
      );

      nextAiHand = [...aiHand, ...attackDraw.drawn];
      nextDeck = attackDraw.nextDeck;
      nextDiscardPile = attackDraw.nextDiscardPile;

      if (attackDraw.drawn.length > 0) {
        attackMessage = ` Attack! AI draws ${attackDraw.drawn.length} extra card${
          attackDraw.drawn.length > 1 ? "s" : ""
        }.`;
      } else {
        attackMessage = " Attack triggered, but no cards were available to draw.";
      }
    }

    setPlayerHand(nextPlayerHand);
    setAiHand(nextAiHand);
    setDeck(nextDeck);
    setDiscardPile(nextDiscardPile);
    setPlayerLastPlay({
      formula: built.formula,
      displayFormula: built.displayFormula,
      reason: attackTriggered
        ? `${validation.reason} | Attack: opponent draws extra cards`
        : validation.reason,
    });

    resetSelection();

    const roundWinner = checkWinner(nextPlayerHand, nextAiHand);
    if (roundWinner) return;

    setTurn("ai");
    setStatusMessage(`Player played ${built.displayFormula}. AI turn.${attackMessage}`);
  }

  function handlePlayerDraw() {
    if (turn !== "player" || winner || stageResult) return;

    const { drawn, nextDeck, nextDiscardPile, reshuffled } = drawWithReshuffle(
      deck,
      discardPile
    );

    if (!drawn) {
      setStatusMessage("Deck and discard pile are both empty. Cannot draw.");
      return;
    }

    setDeck(nextDeck);
    setDiscardPile(nextDiscardPile);
    setPlayerHand((prev) => [...prev, drawn]);
    resetSelection();
    setTurn("ai");
    setStatusMessage(
      reshuffled
        ? `Player reshuffled discard pile and drew ${drawn.value}. AI turn.`
        : `Player drew ${drawn.value}. AI turn.`
    );
  }

  useEffect(() => {
    if (turn !== "ai" || winner || stageResult) return;

    const timer = setTimeout(() => {
      const aiStrategy = stage === "chemist" ? "largest" : "first";

      const move = findPlayableAiMove(
        aiHand,
        (formula) => ValidatorCore.validate(formula),
        "auto",
        aiStrategy
      );

      if (!move) {
        const { drawn, nextDeck, nextDiscardPile, reshuffled } =
          drawWithReshuffle(deck, discardPile);

        if (!drawn) {
          setAiLastPlay({
            formula: "",
            displayFormula: "No move",
            reason: "AI found no valid move and both deck and discard pile are empty",
          });
          setTurn("player");
          setStatusMessage("AI found no move. No cards available to draw. Player turn.");
          return;
        }

        const nextAiHand = [...aiHand, drawn];
        setDeck(nextDeck);
        setDiscardPile(nextDiscardPile);
        setAiHand(nextAiHand);
        setAiLastPlay({
          formula: "",
          displayFormula: "Draw 1",
          reason: reshuffled
            ? `AI reshuffled and drew ${drawn.value}`
            : `AI drew ${drawn.value}`,
        });
        setTurn("player");
        setStatusMessage(
          reshuffled
            ? `AI reshuffled discard pile and drew ${drawn.value}. Player turn.`
            : `AI drew ${drawn.value}. Player turn.`
        );
        return;
      }

      const nextAiHandAfterPlay = removeCardsFromHand(aiHand, move.cards);
      const attackTriggered = isAttackPlay(move.cards);

      let nextPlayerHand = playerHand;
      let nextDeck = deck;
      let nextDiscardPile = [...discardPile, ...move.cards];
      let attackMessage = "";

      if (attackTriggered) {
        const attackDraw = drawMultipleWithReshuffle(
          deck,
          nextDiscardPile,
          ATTACK_DRAW_PENALTY
        );

        nextPlayerHand = [...playerHand, ...attackDraw.drawn];
        nextDeck = attackDraw.nextDeck;
        nextDiscardPile = attackDraw.nextDiscardPile;

        if (attackDraw.drawn.length > 0) {
          attackMessage = ` Attack! Player draws ${attackDraw.drawn.length} extra card${
            attackDraw.drawn.length > 1 ? "s" : ""
          }.`;
        } else {
          attackMessage = " Attack triggered, but no cards were available to draw.";
        }
      }

      setAiHand(nextAiHandAfterPlay);
      setPlayerHand(nextPlayerHand);
      setDeck(nextDeck);
      setDiscardPile(nextDiscardPile);
      setAiLastPlay({
        formula: move.formula,
        displayFormula: move.displayFormula,
        reason: attackTriggered
          ? `${move.reason} | Attack: opponent draws extra cards`
          : move.reason,
      });

      const roundWinner = checkWinner(nextPlayerHand, nextAiHandAfterPlay);
      if (roundWinner) return;

      setTurn("player");
      setStatusMessage(`AI played ${move.displayFormula}. Player turn.${attackMessage}`);
    }, 500);

    return () => clearTimeout(timer);
  }, [turn, winner, stageResult, aiHand, deck, discardPile, playerHand, builderMode]);

  function handleNextRound() {
    if (!winner || roundNumber >= ROUNDS_PER_STAGE) return;
    setRoundNumber((prev) => prev + 1);
    resetGameOnly(`Round ${roundNumber + 1}. Player turn.`);
  }

  function handleResolveStage() {
    if (roundNumber !== ROUNDS_PER_STAGE || !winner) return;

    if (playerRoundPoints > aiRoundPoints) {
      const currentIndex = STAGE_ORDER.indexOf(stage);

      if (currentIndex === STAGE_ORDER.length - 1) {
        setStageResult("cleared");
        setStatusMessage("Campaign cleared. You defeated Chemist 👨‍🔬.");
        return;
      }

      setStageResult("advance");
      setStatusMessage(`Stage cleared. Advance from ${currentStage.name}.`);
      return;
    }

    setStageResult("retry");
    setStatusMessage(`Stage failed against ${currentStage.name}. Retry required.`);
  }

  function handleAdvanceStage() {
    const currentIndex = STAGE_ORDER.indexOf(stage);
    if (currentIndex === -1 || currentIndex === STAGE_ORDER.length - 1) return;

    const nextStage = STAGE_ORDER[currentIndex + 1];
    setStage(nextStage);
    setRoundNumber(1);
    setPlayerRoundPoints(0);
    setAiRoundPoints(0);
    setStageResult(null);
    resetGameOnly(`Stage changed to ${STAGES[nextStage].name}. Player turn.`);
  }

  function handleRetryStage() {
    setRoundNumber(1);
    setPlayerRoundPoints(0);
    setAiRoundPoints(0);
    setStageResult(null);
    resetGameOnly(`Retry ${currentStage.name}. Player turn.`);
  }

  function handleFullReset() {
    setStage("chemunk");
    setRoundNumber(1);
    setPlayerRoundPoints(0);
    setAiRoundPoints(0);
    setStageResult(null);
    resetGameOnly("Player turn.");
  }

  const canShowNextRound =
    !!winner && roundNumber < ROUNDS_PER_STAGE && !stageResult;

  const canShowResolveStage =
    !!winner && roundNumber === ROUNDS_PER_STAGE && !stageResult;

  const turnBannerText =
    stageResult === "cleared"
      ? "Campaign cleared."
      : stageResult === "advance"
      ? "Stage cleared. Advance when ready."
      : stageResult === "retry"
      ? "Stage failed. Retry when ready."
      : winner === "player"
      ? "You won this round."
      : winner === "ai"
      ? `${currentStage.name} won this round.`
      : turn === "player"
      ? "Your turn"
      : `${currentStage.name} is thinking.`;

  const handOverlap = getHandOverlap(playerHand.length);

  return (
    <div
      style={{
        height: "100vh",
        padding: 16,
        boxSizing: "border-box",
        fontFamily: "Arial, sans-serif",
        background: "#eef2f7",
        color: "#111827",
      }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "280px 1fr",
          gap: 16,
          height: "100%",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateRows: "auto auto auto 1fr",
            gap: 12,
            minHeight: 0,
          }}
        >
          <Panel title="Campaign">
            <InfoRow label="Opponent" value={currentStage.name} />
            <InfoRow label="Mode" value={currentStage.builderMode} />
            <InfoRow label="Round" value={`${roundNumber} / ${ROUNDS_PER_STAGE}`} />
            <InfoRow label="Stage Score" value={`${playerRoundPoints} - ${aiRoundPoints}`} />
            <InfoRow label="Result" value={stageResult || "ongoing"} />
          </Panel>

          <Panel title="Status">
            <InfoRow label="Turn" value={turn} />
            <InfoRow label="Status" value={statusMessage} />
            <InfoRow label="Winner" value={winner || "(none)"} />
          </Panel>

          <Panel title="Pile Info">
            <InfoRow label="Deck" value={deck.length} />
            <InfoRow label="Discard" value={discardPile.length} />
            <InfoRow label="Top Discard" value={discardTop ? discardTop.value : "(none)"} />
          </Panel>

          <Panel title="Controls" style={{ overflowY: "auto" }}>
            <div style={{ marginBottom: 10 }}>
              <BaseButton
                onClick={() => setShowDebug((prev) => !prev)}
                style={{ width: "100%" }}
              >
                {showDebug ? "Hide debug info" : "Show debug info"}
              </BaseButton>
            </div>

            <BaseButton onClick={handleFullReset} style={{ width: "100%" }}>
              Full Reset
            </BaseButton>
          </Panel>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateRows: "auto 1fr auto",
            gap: 16,
            minHeight: 0,
          }}
        >
          <Panel title={`${currentStage.name} — Opponent Zone`}>
            <Banner text={turnBannerText} />
            <div style={{ marginBottom: 12, fontWeight: 700 }}>AI Hand</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {aiHand.map((card) => (
                <DisplayCard key={card.id} label={card.value} muted />
              ))}
            </div>
          </Panel>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: showDebug ? "1fr 320px" : "1fr",
              gap: 16,
              minHeight: 0,
            }}
          >
            <Panel
              title="Battlefield"
              style={{
                display: "grid",
                gridTemplateRows: "auto auto auto auto",
                gap: 14,
                alignContent: "start",
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 12,
                }}
              >
                <LastPlayBadge
                  label="Player last play"
                  value={playerLastPlay ? playerLastPlay.displayFormula : "(none)"}
                />
                <LastPlayBadge
                  label={`${currentStage.name} last play`}
                  value={aiLastPlay ? aiLastPlay.displayFormula : "(none)"}
                />
              </div>

              <div
                style={{
                  border: "1px solid #d4d4d8",
                  borderRadius: 18,
                  padding: 18,
                  background: "#f8fafc",
                  textAlign: "center",
                }}
              >
                <div style={{ fontSize: 12, color: "#666", marginBottom: 8 }}>
                  Preview Formula
                </div>
                <div style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.1 }}>
                  {preview.displayFormula || "(empty)"}
                </div>
              </div>

              <div
                style={{
                  border: "1px dashed #cbd5e1",
                  borderRadius: 18,
                  padding: 16,
                  background: "#f8fafc",
                }}
              >
                <div style={{ marginBottom: 10 }}>
                  <strong>Selected cards:</strong>{" "}
                  {selectedCards.length
                    ? selectedCards.map((c) => c.value).join(" ")
                    : "(none)"}
                </div>

                <div style={{ color: "#666", fontSize: 14 }}>
                  {currentStage.description}
                </div>
                <div style={{ color: "#666", fontSize: 14, marginTop: 8 }}>
                  Attack rule: play {ATTACK_CARD_THRESHOLD}+ cards in one valid formula to make the opponent draw{" "}
                  {ATTACK_DRAW_PENALTY} extra cards.
                </div>
              </div>

            
            </Panel>

            {showDebug && (
              <div style={{ display: "grid", gap: 16, minHeight: 0 }}>
                <Panel title="Debug: Play Result">
                  {!playResult ? (
                    <div>(not played yet)</div>
                  ) : (
                    <>
                      <InfoRow label="Built formula" value={playResult.built.formula} />
                      <InfoRow label="Display formula" value={playResult.built.displayFormula} />
                      <InfoRow label="Valid" value={playResult.validation.ok ? "Yes" : "No"} />
                      <InfoRow label="Kind" value={playResult.validation.kind || "(none)"} />
                      <InfoRow label="Reason" value={playResult.validation.reason} />
                    </>
                  )}
                </Panel>

                <Panel title="Debug: State">
                  <InfoRow label="Builder mode" value={builderMode} />
                  <InfoRow label="Player hand count" value={playerHand.length} />
                  <InfoRow label="AI hand count" value={aiHand.length} />
                  <InfoRow label="Deck count" value={deck.length} />
                  <InfoRow label="Discard pile count" value={discardPile.length} />
                  <InfoRow label="Selected ids" value={selectedIds.join(", ") || "(none)"} />
                </Panel>
              </div>
            )}
          </div>

          <Panel title="Your Hand">
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 170px",
                gap: 16,
                alignItems: "end",
              }}
            >
              <div
                style={{
                  minWidth: 0,
                  overflow: "hidden",
                  padding: "8px 0 6px 0",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-end",
                    paddingLeft: 24,
                  }}
                >
                  {playerHand.map((card, index) => (
                    <CardButton
                      key={card.id}
                      label={card.value}
                      selected={selectedIds.includes(card.id)}
                      disabled={turn !== "player" || !!winner || !!stageResult}
                      onClick={() => toggleCard(card.id)}
                      style={{
                        marginLeft: index === 0 ? 0 : handOverlap,
                        zIndex: selectedIds.includes(card.id) ? 200 + index : index + 1,
                      }}
                    />
                  ))}
                </div>
              </div>

              <div
  style={{
    display: "flex",
    flexDirection: "column",
    gap: 10,
    alignItems: "stretch",
  }}
>
  {mustChooseFive && (
    <div
      style={{
        border: "1px solid #d4d4d8",
        borderRadius: 12,
        padding: 10,
        background: "#fafafa",
      }}
    >
      <div style={{ fontSize: 12, color: "#666", marginBottom: 8 }}>
        5+ value
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        {[5, 6, 7, 8].map((n) => (
          <button
            key={n}
            onClick={() => setChosenFive(n)}
            disabled={turn !== "player" || !!winner || !!stageResult}
            style={{
              padding: "8px 0",
              borderRadius: 10,
              border: chosenFive === n ? "2px solid black" : "1px solid #999",
              background: chosenFive === n ? "#e5e7eb" : "white",
              cursor:
                turn !== "player" || winner || stageResult
                  ? "not-allowed"
                  : "pointer",
              opacity: turn !== "player" || winner || stageResult ? 0.5 : 1,
            }}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  )}

  {canShowNextRound && (
    <BaseButton onClick={handleNextRound}>Next Round</BaseButton>
  )}

  {canShowResolveStage && (
    <BaseButton onClick={handleResolveStage}>Resolve Stage</BaseButton>
  )}

  {stageResult === "advance" && (
    <BaseButton onClick={handleAdvanceStage}>Advance Stage</BaseButton>
  )}

  {stageResult === "retry" && (
    <BaseButton onClick={handleRetryStage}>Retry Stage</BaseButton>
  )}

  {stageResult === "cleared" && (
    <div
      style={{
        border: "1px solid #d4d4d8",
        borderRadius: 12,
        padding: 12,
        background: "#fafafa",
        textAlign: "center",
      }}
    >
      Campaign cleared.
      <div style={{ marginTop: 6, color: "#666", fontSize: 14 }}>
        Use Full Reset to start again.
      </div>
    </div>
  )}

  {!winner && !stageResult && (
    <>
      <BaseButton
        onClick={handlePlay}
        disabled={turn !== "player" || !!winner || !!stageResult}
      >
        Play Selected
      </BaseButton>

      <BaseButton
        onClick={handlePlayerDraw}
        disabled={turn !== "player" || !!winner || !!stageResult}
      >
        Draw 1
      </BaseButton>
    </>
  )}
</div>

            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}