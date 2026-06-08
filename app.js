const wheelSegments = [
  { label: "100", type: "points", value: 100, color: "#2878b9", weight: 1 },
  { label: "200", type: "points", value: 200, color: "#ffd44f", weight: 1 },
  { label: "BANKRUPT", type: "bankrupt", value: 0, color: "#172026", weight: 1 },
  { label: "150", type: "points", value: 150, color: "#55b867", weight: 1 },
  { label: "FREE", type: "free", value: 0, color: "#8d63c7", weight: 1 },
  { label: "300", type: "points", value: 300, color: "#ff6b5f", weight: 1 },
  { label: "MISS", type: "miss", value: 0, color: "#60717d", weight: 1 },
  { label: "250", type: "points", value: 250, color: "#00a798", weight: 1 },
  { label: "DOUBLE", type: "double", value: 0, color: "#f39c2f", weight: 1 },
  { label: "50", type: "points", value: 50, color: "#b7d96c", weight: 1 }
];

const state = {
  players: [],
  words: [],
  currentWord: "",
  revealed: new Set(),
  usedLetters: new Set(),
  playerIndex: 0,
  round: 1,
  spinValue: null,
  canGuess: false,
  wheelAngle: 0,
  doubleNext: false,
  mode: "normal",
  bonus: {
    running: false,
    intervalId: null,
    duration: 90,
    maxPoints: 1500,
    minPoints: 300,
    startedAt: 0,
    currentPoints: 1500
  }
};

const els = {
  setupScreen: document.querySelector("#setupScreen"),
  gameScreen: document.querySelector("#gameScreen"),
  setupForm: document.querySelector("#setupForm"),
  player3Wrap: document.querySelector("#player3Wrap"),
  roundNumber: document.querySelector("#roundNumber"),
  turnTitle: document.querySelector("#turnTitle"),
  scoreboard: document.querySelector("#scoreboard"),
  wheelCanvas: document.querySelector("#wheelCanvas"),
  spinButton: document.querySelector("#spinButton"),
  wheelResult: document.querySelector("#wheelResult"),
  puzzleWord: document.querySelector("#puzzleWord"),
  letterInput: document.querySelector("#letterInput"),
  guessLetterButton: document.querySelector("#guessLetterButton"),
  solveInput: document.querySelector("#solveInput"),
  solveButton: document.querySelector("#solveButton"),
  usedLetters: document.querySelector("#usedLetters"),
  messageLog: document.querySelector("#messageLog"),
  bonusRoundButton: document.querySelector("#bonusRoundButton"),
  bonusPanel: document.querySelector("#bonusPanel"),
  bonusPlayer: document.querySelector("#bonusPlayer"),
  bonusLettersInput: document.querySelector("#bonusLettersInput"),
  bonusStartButton: document.querySelector("#bonusStartButton"),
  bonusTimer: document.querySelector("#bonusTimer"),
  bonusValue: document.querySelector("#bonusValue"),
  bonusMeter: document.querySelector("#bonusMeter"),
  newRoundButton: document.querySelector("#newRoundButton"),
  resetButton: document.querySelector("#resetButton")
};

const ctx = els.wheelCanvas.getContext("2d");
const alphabet = "abcdefghijklmnopqrstuvwxyz";
const jacobBankruptWeight = 0.6;

function normalizeWord(word) {
  return word.trim().toLowerCase().replace(/[^a-z]/g, "");
}

function getPlayerCount() {
  return Number(document.querySelector("input[name='playerCount']:checked").value);
}

function drawWheel() {
  const canvas = els.wheelCanvas;
  const center = canvas.width / 2;
  const radius = center - 12;
  const layout = wheelLayout();

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(center, center);
  ctx.rotate(state.wheelAngle);

  layout.forEach(({ segment, start, end }) => {
    const arc = end - start;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, start, end);
    ctx.closePath();
    ctx.fillStyle = segment.color;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.82)";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.save();
    ctx.rotate(start + arc / 2);
    ctx.textAlign = "right";
    ctx.fillStyle = segment.color === "#172026" || segment.color === "#60717d" ? "#fff" : "#172026";
    ctx.font = segment.label.length > 5 ? "700 25px Trebuchet MS" : "900 34px Trebuchet MS";
    ctx.fillText(segment.label, radius - 24, 11);
    ctx.restore();
  });

  ctx.beginPath();
  ctx.arc(0, 0, 70, 0, Math.PI * 2);
  ctx.fillStyle = "#fffdf7";
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#172026";
  ctx.stroke();
  ctx.fillStyle = "#172026";
  ctx.font = "900 24px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("SPELL", 0, -4);
  ctx.fillText("SPIN", 0, 25);
  ctx.restore();
}

function selectedSegment() {
  const full = Math.PI * 2;
  const pointerAngle = -Math.PI / 2;
  const normalized = ((pointerAngle - state.wheelAngle + Math.PI / 2) % full + full) % full;
  return wheelLayout().find(({ start, end }) => {
    const fromZero = start + Math.PI / 2;
    const toZero = end + Math.PI / 2;
    return normalized >= fromZero && normalized < toZero;
  })?.segment || wheelSegments[wheelSegments.length - 1];
}

function wheelLayout() {
  const full = Math.PI * 2;
  const weights = wheelSegments.map((segment) => {
    if (segment.type === "bankrupt" && isJacobTurn()) return jacobBankruptWeight;
    return segment.weight;
  });
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let cursor = -Math.PI / 2;

  return wheelSegments.map((segment, index) => {
    const start = cursor;
    const end = start + full * (weights[index] / total);
    cursor = end;
    return { segment, start, end };
  });
}

function isJacobTurn() {
  return state.players.length === 0 || state.playerIndex === 0;
}

function spinWheel() {
  if (state.mode === "bonus" || state.canGuess) return;
  els.spinButton.disabled = true;
  state.spinValue = null;
  setInputs(false);
  message(`${currentPlayer().name} spins...`);

  const start = state.wheelAngle;
  const distance = Math.PI * 2 * (4 + Math.random() * 3) + Math.random() * Math.PI * 2;
  const duration = 1900;
  const started = performance.now();

  function animate(now) {
    const progress = Math.min(1, (now - started) / duration);
    const eased = 1 - Math.pow(1 - progress, 4);
    state.wheelAngle = start + distance * eased;
    drawWheel();

    if (progress < 1) {
      requestAnimationFrame(animate);
      return;
    }

    const segment = selectedSegment();
    applySegment(segment);
  }

  requestAnimationFrame(animate);
}

function applySegment(segment) {
  els.spinButton.disabled = false;
  els.wheelResult.textContent = `Wheel: ${segment.label}`;

  if (segment.type === "bankrupt") {
    currentPlayer().score = 0;
    state.doubleNext = false;
    message(`${currentPlayer().name} landed on Bankrupt. Points go to zero and the turn passes.`);
    nextPlayer();
    renderAll();
    return;
  }

  if (segment.type === "miss") {
    state.doubleNext = false;
    message(`${currentPlayer().name} landed on Miss a turn.`);
    nextPlayer();
    renderAll();
    return;
  }

  if (segment.type === "free") {
    revealFreeLetter();
    state.doubleNext = false;
    message(`${currentPlayer().name} gets a free letter.`);
    renderAll();
    return;
  }

  if (segment.type === "double") {
    state.spinValue = 100;
    state.doubleNext = true;
    state.canGuess = true;
    setInputs(true);
    message(`${currentPlayer().name} can double the next correct letter. Guess a letter.`);
    return;
  }

  state.spinValue = segment.value;
  state.canGuess = true;
  setInputs(true);
  message(`${currentPlayer().name}, guess a letter for ${segment.value} points each.`);
  els.letterInput.focus();
}

function revealFreeLetter() {
  const hiddenLetters = [...new Set(state.currentWord.split(""))].filter((letter) => !state.revealed.has(letter));
  if (hiddenLetters.length === 0) {
    finishRound(currentPlayer(), true);
    return;
  }
  const letter = hiddenLetters[Math.floor(Math.random() * hiddenLetters.length)];
  state.revealed.add(letter);
  state.usedLetters.add(letter);
  currentPlayer().score += 75;
  if (isSolved()) finishRound(currentPlayer(), true);
}

function guessLetter() {
  if (!state.canGuess) return;
  const letter = normalizeWord(els.letterInput.value);
  els.letterInput.value = "";

  if (!letter || letter.length !== 1 || !alphabet.includes(letter)) {
    message("Type one letter first.");
    return;
  }

  if (state.usedLetters.has(letter)) {
    message(`The letter ${letter.toUpperCase()} has already been used.`);
    return;
  }

  state.usedLetters.add(letter);
  const count = state.currentWord.split("").filter((char) => char === letter).length;

  if (count === 0) {
    state.canGuess = false;
    state.doubleNext = false;
    setInputs(false);
    message(`No ${letter.toUpperCase()} in this word. Next player.`);
    nextPlayer();
    renderAll();
    return;
  }

  state.revealed.add(letter);
  const multiplier = state.doubleNext ? 2 : 1;
  const points = count * (state.spinValue || 100) * multiplier;
  currentPlayer().score += points;
  state.canGuess = false;
  state.doubleNext = false;
  setInputs(false);

  if (isSolved()) {
    finishRound(currentPlayer(), true);
    return;
  }

  message(`${letter.toUpperCase()} appears ${count} time${count === 1 ? "" : "s"}. +${points} points.`);
  renderAll();
}

function solveWord() {
  if (state.mode === "bonus") {
    solveBonusWord();
    return;
  }

  const attempt = normalizeWord(els.solveInput.value);
  els.solveInput.value = "";

  if (!attempt) {
    message("Type the whole word to solve it.");
    return;
  }

  if (attempt === state.currentWord) {
    state.currentWord.split("").forEach((letter) => state.revealed.add(letter));
    currentPlayer().score += 500;
    finishRound(currentPlayer(), true);
    return;
  }

  message(`${currentPlayer().name} tried "${attempt}" but it was not right. Next player.`);
  state.canGuess = false;
  state.doubleNext = false;
  setInputs(false);
  nextPlayer();
  renderAll();
}

function keepFocusedControlVisible(event) {
  window.setTimeout(() => {
    event.target.scrollIntoView({ block: "center", behavior: "smooth" });
  }, 260);
}

function startBonusSetup() {
  if (state.players.length === 0) return;
  stopBonusTimer();
  const winnerIndex = leaderIndex();
  state.mode = "bonus";
  state.playerIndex = winnerIndex;
  state.currentWord = chooseNewWord();
  state.revealed = new Set();
  state.usedLetters = new Set();
  state.canGuess = false;
  state.spinValue = null;
  state.doubleNext = false;
  state.bonus.running = false;
  state.bonus.currentPoints = state.bonus.maxPoints;
  els.bonusLettersInput.value = "";
  els.solveInput.value = "";
  els.bonusPanel.classList.remove("is-hidden");
  els.bonusStartButton.disabled = false;
  els.bonusLettersInput.disabled = false;
  setInputs(false);
  renderAll();
  renderBonusStatus(state.bonus.duration, state.bonus.maxPoints);
  message(`${currentPlayer().name} is in the Bonus Round. Pick up to 5 letters, then spell the word before the bonus drops.`);
  els.bonusLettersInput.focus();
}

function startBonusTimer() {
  if (state.mode !== "bonus" || state.bonus.running) return;
  const letters = uniqueLetters(els.bonusLettersInput.value).slice(0, 5);

  if (letters.length === 0) {
    message("Pick at least one letter for the bonus round.");
    return;
  }

  letters.forEach((letter) => {
    state.usedLetters.add(letter);
    if (state.currentWord.includes(letter)) state.revealed.add(letter);
  });

  state.bonus.running = true;
  state.bonus.startedAt = Date.now();
  els.bonusStartButton.disabled = true;
  els.bonusLettersInput.disabled = true;
  els.solveInput.focus();
  message(`${currentPlayer().name}, now spell the whole word. The bonus goes down slowly.`);
  updateBonusTimer();
  state.bonus.intervalId = window.setInterval(updateBonusTimer, 250);
  renderAll();
}

function updateBonusTimer() {
  const elapsed = (Date.now() - state.bonus.startedAt) / 1000;
  const timeLeft = Math.max(0, state.bonus.duration - elapsed);
  const progress = 1 - timeLeft / state.bonus.duration;
  const rawPoints = state.bonus.maxPoints - (state.bonus.maxPoints - state.bonus.minPoints) * progress;
  const points = Math.max(state.bonus.minPoints, Math.ceil(rawPoints / 10) * 10);
  state.bonus.currentPoints = points;
  renderBonusStatus(timeLeft, points);

  if (timeLeft <= 0) {
    stopBonusTimer();
    state.bonus.running = false;
    state.currentWord.split("").forEach((letter) => state.revealed.add(letter));
    renderAll();
    message(`Time is up. The word was ${state.currentWord.toUpperCase()}.`);
  }
}

function renderBonusStatus(timeLeft, points) {
  els.bonusTimer.textContent = `${Math.ceil(timeLeft)}s`;
  els.bonusValue.textContent = points;
  const percent = Math.max(0, Math.min(100, (timeLeft / state.bonus.duration) * 100));
  els.bonusMeter.style.width = `${percent}%`;
}

function solveBonusWord() {
  if (!state.bonus.running) {
    message("Reveal your bonus letters first, then the timer will start.");
    return;
  }

  const attempt = normalizeWord(els.solveInput.value);
  els.solveInput.value = "";

  if (!attempt) {
    message("Type the whole bonus word first.");
    return;
  }

  if (attempt !== state.currentWord) {
    message(`Not quite. Keep trying while the timer is running.`);
    return;
  }

  const bonusPoints = state.bonus.running ? state.bonus.currentPoints : state.bonus.minPoints;
  stopBonusTimer();
  state.bonus.running = false;
  state.currentWord.split("").forEach((letter) => state.revealed.add(letter));
  currentPlayer().score += bonusPoints;
  renderAll();
  message(`${currentPlayer().name} solved the Bonus Round and wins ${bonusPoints} bonus points.`);
}

function stopBonusTimer() {
  if (state.bonus.intervalId) {
    window.clearInterval(state.bonus.intervalId);
    state.bonus.intervalId = null;
  }
}

function leaderIndex() {
  return state.players.reduce((bestIndex, player, index) => {
    return player.score > state.players[bestIndex].score ? index : bestIndex;
  }, 0);
}

function uniqueLetters(value) {
  return [...new Set(normalizeWord(value).split(""))].filter((letter) => alphabet.includes(letter));
}

function finishRound(player, solved) {
  state.currentWord.split("").forEach((letter) => state.revealed.add(letter));
  state.canGuess = false;
  setInputs(false);
  renderAll();
  if (solved) {
    message(`${player.name} solved ${state.currentWord.toUpperCase()} and gets a 500 point spelling bonus.`);
  }
}

function isSolved() {
  return state.currentWord.split("").every((letter) => state.revealed.has(letter));
}

function currentPlayer() {
  return state.players[state.playerIndex];
}

function nextPlayer() {
  state.playerIndex = (state.playerIndex + 1) % state.players.length;
  state.spinValue = null;
}

function nextWord() {
  if (state.words.length === 0) return;
  const hadWord = Boolean(state.currentWord);
  exitBonusMode();
  state.currentWord = chooseNewWord();
  state.revealed = new Set();
  state.usedLetters = new Set();
  state.canGuess = false;
  state.spinValue = null;
  state.doubleNext = false;
  state.round += hadWord ? 1 : 0;
  setInputs(false);
  els.wheelResult.textContent = "Spin to start your turn.";
  message(`New word ready. ${currentPlayer().name} starts.`);
  renderAll();
}

function chooseNewWord() {
  const previous = state.currentWord;
  const candidates = state.words.length > 1 ? state.words.filter((word) => word !== previous) : state.words;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function renderAll() {
  drawWheel();
  renderScores();
  renderPuzzle();
  renderUsedLetters();
  els.roundNumber.textContent = state.round;
  els.turnTitle.textContent = state.mode === "bonus" ? `Bonus Round: ${currentPlayer().name}` : `${currentPlayer().name}'s turn`;
  els.spinButton.disabled = state.mode === "bonus";
  els.newRoundButton.textContent = state.mode === "bonus" ? "Back to Game" : "Next Word";
  if (state.mode === "bonus") els.bonusPlayer.textContent = `${currentPlayer().name} plays solo`;
}

function renderScores() {
  els.scoreboard.innerHTML = "";
  state.players.forEach((player, index) => {
    const card = document.createElement("article");
    card.className = `score-card${index === state.playerIndex ? " is-active" : ""}`;
    card.innerHTML = `
      <div class="score-name">
        <span>${escapeHtml(player.name)}</span>
        <span>${index === state.playerIndex ? "Turn" : ""}</span>
      </div>
      <div class="score-value">${player.score}</div>
    `;
    els.scoreboard.appendChild(card);
  });
}

function renderPuzzle() {
  els.puzzleWord.innerHTML = "";
  state.currentWord.split("").forEach((letter) => {
    const tile = document.createElement("span");
    tile.className = `tile${state.revealed.has(letter) ? "" : " is-hidden-letter"}`;
    tile.textContent = state.revealed.has(letter) ? letter : "?";
    els.puzzleWord.appendChild(tile);
  });
}

function renderUsedLetters() {
  els.usedLetters.innerHTML = "";
  [...state.usedLetters].sort().forEach((letter) => {
    const chip = document.createElement("span");
    chip.className = "used-chip";
    chip.textContent = letter;
    els.usedLetters.appendChild(chip);
  });
}

function message(text) {
  els.messageLog.textContent = text;
}

function setInputs(enabled) {
  els.letterInput.disabled = !enabled;
  els.guessLetterButton.disabled = !enabled;
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function startGame(event) {
  event.preventDefault();
  const count = getPlayerCount();
  const names = [
    document.querySelector("#player1").value.trim() || "Player 1",
    document.querySelector("#player2").value.trim() || "Player 2",
    document.querySelector("#player3").value.trim() || "Player 3"
  ].slice(0, count);
  const words = document.querySelector("#wordInput").value
    .split(/\n|,/)
    .map(normalizeWord)
    .filter((word, index, list) => word.length > 1 && list.indexOf(word) === index);

  if (words.length === 0) {
    alert("Add at least one spelling word.");
    return;
  }

  state.players = names.map((name) => ({ name, score: 0 }));
  state.words = words;
  state.playerIndex = 0;
  state.round = 1;
  state.currentWord = "";
  exitBonusMode();

  els.setupScreen.classList.add("is-hidden");
  els.gameScreen.classList.remove("is-hidden");
  nextWord();
}

function resetGame() {
  exitBonusMode();
  els.gameScreen.classList.add("is-hidden");
  els.setupScreen.classList.remove("is-hidden");
}

function exitBonusMode() {
  stopBonusTimer();
  state.mode = "normal";
  state.bonus.running = false;
  els.bonusPanel.classList.add("is-hidden");
  els.bonusStartButton.disabled = false;
  els.bonusLettersInput.disabled = false;
}

document.querySelectorAll("input[name='playerCount']").forEach((input) => {
  input.addEventListener("change", () => {
    els.player3Wrap.classList.toggle("is-hidden", getPlayerCount() !== 3);
  });
});

els.setupForm.addEventListener("submit", startGame);
els.spinButton.addEventListener("click", spinWheel);
els.guessLetterButton.addEventListener("click", guessLetter);
els.solveButton.addEventListener("click", solveWord);
els.bonusRoundButton.addEventListener("click", startBonusSetup);
els.bonusStartButton.addEventListener("click", startBonusTimer);
els.newRoundButton.addEventListener("click", nextWord);
els.resetButton.addEventListener("click", resetGame);
els.letterInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") guessLetter();
});
els.solveInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") solveWord();
});
[els.letterInput, els.solveInput].forEach((input) => {
  input.setAttribute("autocomplete", "new-password");
  input.setAttribute("autocorrect", "off");
  input.setAttribute("autocapitalize", "none");
  input.setAttribute("spellcheck", "false");
  input.addEventListener("focus", keepFocusedControlVisible);
});
els.bonusLettersInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") startBonusTimer();
});
[els.bonusLettersInput].forEach((input) => {
  input.setAttribute("autocomplete", "new-password");
  input.setAttribute("autocorrect", "off");
  input.setAttribute("autocapitalize", "none");
  input.setAttribute("spellcheck", "false");
  input.addEventListener("focus", keepFocusedControlVisible);
});

if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", () => {
    const active = document.activeElement;
    if (active === els.letterInput || active === els.solveInput || active === els.bonusLettersInput) {
      keepFocusedControlVisible({ target: active });
    }
  });
}

setInputs(false);
drawWheel();
