(() => {
  const board = document.querySelector("#game-board");
  const scoreElement = document.querySelector("#score");
  const highScoreElement = document.querySelector("#high-score");
  const message = document.querySelector("#game-message");
  const startButton = document.querySelector("#start-game");
  const pauseButton = document.querySelector("#pause-game");
  const restartButton = document.querySelector("#restart-game");
  const exitButton = document.querySelector("#exit-game");
  const menuToggle = document.querySelector("#menu-toggle");
  const nav = document.querySelector("#site-nav");
  const year = document.querySelector("#current-year");
  const size = 20;
  const directions = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
  const opposite = { up: "down", down: "up", left: "right", right: "left" };
  const keyDirections = { ArrowUp: "up", w: "up", W: "up", ArrowDown: "down", s: "down", S: "down", ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right" };
  let worm = [];
  let food = null;
  let enemy = null;
  let direction = "right";
  let queuedDirection = "right";
  let score = 0;
  let highScore = readHighScore();
  let timerId = null;
  let running = false;
  let paused = false;

  function readHighScore() {
    try { return Number.parseInt(localStorage.getItem("kk-worm-high-score") || "0", 10) || 0; } catch { return 0; }
  }

  function saveHighScore() {
    try { localStorage.setItem("kk-worm-high-score", String(highScore)); } catch { /* storage is optional */ }
  }

  function cellKey(point) { return `${point.x},${point.y}`; }
  function samePoint(a, b) { return a && b && a.x === b.x && a.y === b.y; }
  function inside(point) { return point.x >= 0 && point.x < size && point.y >= 0 && point.y < size; }

  function resetGame() {
    worm = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
    direction = "right";
    queuedDirection = "right";
    score = 0;
    enemy = { x: 3, y: 3 };
    food = placeFood();
    running = false;
    paused = false;
    stopTimer();
    updateScore();
    render();
    setMessage("시작 버튼을 눌러 게임을 시작하세요.");
    updateButtons();
  }

  function placeFood() {
    const occupied = new Set(worm.map(cellKey));
    if (enemy) occupied.add(cellKey(enemy));
    const free = [];
    for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    return free[Math.floor(Math.random() * free.length)] || { x: 1, y: 1 };
  }

  function render() {
    board.replaceChildren();
    const wormKeys = new Set(worm.map(cellKey));
    const headKey = cellKey(worm[0]);
    for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
      const cell = document.createElement("div");
      const key = `${x},${y}`;
      cell.className = "game-cell";
      cell.setAttribute("role", "gridcell");
      if (key === headKey) cell.classList.add("worm", "worm-head");
      else if (wormKeys.has(key)) cell.classList.add("worm");
      if (samePoint(food, { x, y })) cell.classList.add("food");
      if (samePoint(enemy, { x, y })) cell.classList.add("enemy");
      board.append(cell);
    }
  }

  function updateScore() {
    scoreElement.textContent = String(score);
    highScoreElement.textContent = String(highScore);
  }

  function setMessage(text) { message.textContent = text; }

  function updateButtons() {
    startButton.disabled = running;
    pauseButton.disabled = !running;
    pauseButton.textContent = paused ? "계속하기" : "일시정지";
  }

  function stopTimer() {
    if (timerId !== null) { clearTimeout(timerId); timerId = null; }
  }

  function scheduleTick() {
    stopTimer();
    if (running && !paused) timerId = setTimeout(() => { timerId = null; tick(); }, Math.max(75, 180 - score * 6));
  }

  function startGame() {
    if (running) return;
    if (!worm.length || !paused) resetGame();
    running = true;
    paused = false;
    setMessage("게임 진행 중 — 음식을 먹고 적을 피하세요!");
    updateButtons();
    scheduleTick();
  }

  function pauseGame() {
    if (!running) return;
    paused = !paused;
    setMessage(paused ? "일시정지되었습니다." : "게임 진행 중 — 음식을 먹고 적을 피하세요!");
    updateButtons();
    if (paused) stopTimer(); else scheduleTick();
  }

  function gameOver(reason) {
    running = false;
    paused = false;
    stopTimer();
    if (score > highScore) { highScore = score; saveHighScore(); }
    updateScore();
    setMessage(`게임 오버: ${reason} 현재 점수 ${score}점. 재도전 또는 종료를 선택하세요.`);
    updateButtons();
  }

  function moveEnemy() {
    const choices = Object.values(directions).map((step) => ({ x: enemy.x + step.x, y: enemy.y + step.y })).filter(inside);
    const safe = choices.filter((point) => !worm.some((part) => samePoint(part, point)));
    const next = (safe.length ? safe : choices)[Math.floor(Math.random() * (safe.length || choices.length))];
    if (next) enemy = next;
  }

  function tick() {
    if (!running || paused) return;
    direction = queuedDirection;
    const step = directions[direction];
    const head = { x: worm[0].x + step.x, y: worm[0].y + step.y };
    const ateFood = samePoint(head, food);
    const bodyToCheck = ateFood ? worm : worm.slice(0, -1);
    if (!inside(head) || bodyToCheck.some((part) => samePoint(part, head))) return gameOver("벽 또는 몸에 부딪혔습니다.");
    worm.unshift(head);
    if (ateFood) { score += 1; food = placeFood(); } else worm.pop();
    moveEnemy();
    if (samePoint(head, enemy)) return gameOver("적과 부딪혔습니다.");
    updateScore();
    render();
    scheduleTick();
  }

  function requestDirection(next) {
    if (!directions[next] || (running && opposite[direction] === next)) return;
    queuedDirection = next;
  }

  document.addEventListener("keydown", (event) => {
    const next = keyDirections[event.key];
    if (!next) return;
    event.preventDefault();
    requestDirection(next);
  });
  document.querySelectorAll("[data-direction]").forEach((button) => button.addEventListener("click", () => requestDirection(button.dataset.direction)));
  startButton.addEventListener("click", startGame);
  pauseButton.addEventListener("click", pauseGame);
  restartButton.addEventListener("click", () => { resetGame(); startGame(); });
  exitButton.addEventListener("click", () => { running = false; paused = false; stopTimer(); setMessage(`게임을 종료했습니다. 현재 점수 ${score}점.`); updateButtons(); });
  menuToggle.addEventListener("click", () => { const open = nav.classList.toggle("open"); menuToggle.setAttribute("aria-expanded", String(open)); });
  nav.addEventListener("click", (event) => { if (event.target.matches("a")) { nav.classList.remove("open"); menuToggle.setAttribute("aria-expanded", "false"); } });
  year.textContent = new Date().getFullYear();
  resetGame();
})();
