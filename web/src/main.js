const canvas = document.querySelector("#gridCanvas");
const ctx = canvas.getContext("2d");

const ui = {
  algorithm: document.querySelector("#algorithmSelect"),
  status: document.querySelector("#statusText"),
  run: document.querySelector("#runButton"),
  pause: document.querySelector("#pauseButton"),
  step: document.querySelector("#stepButton"),
  reset: document.querySelector("#resetButton"),
  backStep: document.querySelector("#backStepButton"),
  forwardStep: document.querySelector("#forwardStepButton"),
  timeline: document.querySelector("#timelineInput"),
  speed: document.querySelector("#speedInput"),
  maze: document.querySelector("#mazeButton"),
  terrain: document.querySelector("#terrainButton"),
  clear: document.querySelector("#clearButton"),
  compare: document.querySelector("#compareButton"),
  export: document.querySelector("#exportButton"),
  aiTone: document.querySelector("#aiToneSelect"),
  aiReport: document.querySelector("#aiReportButton"),
  aiInterview: document.querySelector("#aiInterviewButton"),
  aiStep: document.querySelector("#aiStepButton"),
  aiStatus: document.querySelector("#aiStatusText"),
  aiReportOutput: document.querySelector("#aiReportOutput"),
  aiFab: document.querySelector("#aiFab"),
  aiChatPanel: document.querySelector("#aiChatPanel"),
  aiClose: document.querySelector("#aiCloseButton"),
  aiChatForm: document.querySelector("#aiChatForm"),
  aiChatInput: document.querySelector("#aiChatInput"),
  aiChatMessages: document.querySelector("#aiChatMessages"),
  aiChatSubtitle: document.querySelector("#aiChatSubtitle"),
  scenario: document.querySelector("#scenarioSelect"),
  loadScenario: document.querySelector("#loadScenarioButton"),
  runChallenge: document.querySelector("#runChallengeButton"),
  challengeText: document.querySelector("#challengeText"),
  customCode: document.querySelector("#customCodeInput"),
  customLineNumbers: document.querySelector("#customLineNumbers"),
  runCustom: document.querySelector("#runCustomButton"),
  resetCustom: document.querySelector("#resetCustomButton"),
  aiReviewCustom: document.querySelector("#aiReviewCustomButton"),
  customResult: document.querySelector("#customResultText"),
  heuristicWeight: document.querySelector("#heuristicWeightInput"),
  weightValue: document.querySelector("#weightValue"),
  tools: document.querySelectorAll("[data-tool]"),
  hover: document.querySelector("#hoverCell"),
  pseudo: document.querySelector("#pseudoCode"),
  operation: document.querySelector("#operationText"),
  traceLog: document.querySelector("#traceLog"),
  compareTable: document.querySelector("#compareTable"),
  metrics: {
    steps: document.querySelector("#stepsMetric"),
    visited: document.querySelector("#visitedMetric"),
    length: document.querySelector("#lengthMetric"),
    cost: document.querySelector("#costMetric"),
    open: document.querySelector("#openMetric"),
    closed: document.querySelector("#closedMetric"),
    time: document.querySelector("#timeMetric"),
    optimal: document.querySelector("#optimalMetric"),
  },
  watch: {
    current: document.querySelector("#watchCurrent"),
    g: document.querySelector("#watchG"),
    h: document.querySelector("#watchH"),
    f: document.querySelector("#watchF"),
    depth: document.querySelector("#watchDepth"),
    action: document.querySelector("#watchAction"),
  },
};

const COLS = 52;
const ROWS = 32;
const EMPTY = 0;
const WALL = 1;
const WEIGHT = 5;
const state = {
  grid: Array.from({ length: ROWS }, () => Array(COLS).fill(EMPTY)),
  start: { x: 6, y: 16 },
  goal: { x: 45, y: 16 },
  tool: "wall",
  trace: [],
  frame: 0,
  playing: false,
  lastTick: 0,
  cellW: 1,
  cellH: 1,
  mouseDown: false,
  metrics: null,
  compareRows: [],
  aiBusy: false,
  customRun: null,
  currentChallenge: null,
};

const scenarios = {
  astar_showcase: {
    title: "A* Showcase",
    target: "目标：让 A* 依靠启发函数明显少访问节点，同时保持最优路径。",
    summary: "中间多段错位墙体会扩大 Dijkstra 的搜索面，A* 会更坚定地向终点推进。",
  },
  greedy_trap: {
    title: "Greedy Trap",
    target: "目标：观察 Greedy 被离终点更近的假通道吸引，路径代价或访问节点劣于 A*。",
    summary: "终点附近做了口袋型障碍，单看 h 值很诱人，但正确路线需要先后撤绕行。",
  },
  weighted_corridor: {
    title: "Weighted Corridor",
    target: "目标：考验带权路径能力，短路铺满高权重，稳健算法应选择更便宜的长路。",
    summary: "上方是短但昂贵的权重带，下方是长但便宜的通道。",
  },
  bibfs_mirror: {
    title: "Bi-BFS Mirror",
    target: "目标：让双向 BFS 从两端夹击，比单向 BFS 更快相遇。",
    summary: "镜像式通道让两侧扩展规模相近，适合展示双向搜索的优势。",
  },
  theta_open: {
    title: "Theta* Open Field",
    target: "目标：在稀疏障碍开放场景中，让 Theta* 平滑路径少转弯、路径点更少。",
    summary: "大面积开放空间配合少量障碍，适合展示任意角路径平滑。",
  },
};

const CUSTOM_TEMPLATE = `// You only need to implement this function.
// Available helpers:
// visit(Point p), logStep(string), neighbors4(grid, p), neighbors8(grid, p)
// blocked(grid, x, y), cellCost(grid, x, y), heuristic(a, b), key(p)
std::vector<Point> customSearch(const Grid& grid, Point start, Point goal) {
  std::queue<Point> q;
  std::unordered_map<std::string, std::string> parent;
  std::unordered_set<std::string> seen;

  q.push(start);
  seen.insert(key(start));
  logStep("push start");

  while (!q.empty()) {
    Point current = q.front();
    q.pop();
    visit(current);
    logStep("expand (" + std::to_string(current.x) + "," + std::to_string(current.y) + ")");

    if (current == goal) break;

    for (Point next : neighbors4(grid, current)) {
      std::string nk = key(next);
      if (seen.count(nk)) continue;
      seen.insert(nk);
      parent[nk] = key(current);
      q.push(next);
    }
  }

  std::vector<Point> path;
  std::string cur = key(goal);
  if (!seen.count(cur)) return path;

  while (true) {
    size_t comma = cur.find(',');
    path.push_back({std::stoi(cur.substr(0, comma)), std::stoi(cur.substr(comma + 1))});
    if (cur == key(start)) break;
    cur = parent[cur];
  }
  std::reverse(path.begin(), path.end());
  return path;
}`;

const pseudo = {
  bfs: ["push start into queue", "current = queue.pop()", "if current is goal, reconstruct path", "for each neighbor", "if neighbor is unvisited", "set parent and push neighbor"],
  dijkstra: ["dist[start] = 0", "current = node with lowest distance", "if current is goal, reconstruct path", "for each neighbor", "relax distance through current", "update parent and priority queue"],
  astar: ["openSet.push(start)", "current = node with lowest f = g + h", "if current is goal, reconstruct path", "for each neighbor", "tentativeG = current.g + cost", "if tentativeG improves neighbor", "update parent, g, h, f"],
  greedy: ["openSet.push(start)", "current = node with lowest h", "if current is goal, reconstruct path", "for each neighbor", "if neighbor is unvisited", "set parent and push by heuristic"],
  bidirectional: ["frontA starts at start", "frontB starts at goal", "expand smaller frontier", "check intersection", "store parents from both sides", "merge paths when fronts meet"],
  theta: ["openSet.push(start)", "current = node with lowest f", "for each neighbor", "if line of sight from parent", "relax using parent shortcut", "else relax using current", "reconstruct any-angle path"],
  weighted_astar: ["openSet.push(start)", "current = node with lowest f = g + w*h", "larger w expands fewer nodes", "for each neighbor", "tentativeG = current.g + cost", "if tentativeG improves neighbor", "update parent, g, weighted f"],
};

function key(p) {
  return `${p.x},${p.y}`;
}

function fromKey(k) {
  const [x, y] = k.split(",").map(Number);
  return { x, y };
}

function inBounds(x, y) {
  return x >= 0 && x < COLS && y >= 0 && y < ROWS;
}

function isWall(x, y) {
  return state.grid[y][x] === WALL;
}

function costAt(x, y) {
  return state.grid[y][x] === WEIGHT ? WEIGHT : 1;
}

function heuristic(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function neighbors(node, diagonal = true) {
  const dirs = diagonal
    ? [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]
    : [[1,0],[-1,0],[0,1],[0,-1]];
  const out = [];
  for (const [dx, dy] of dirs) {
    const x = node.x + dx;
    const y = node.y + dy;
    if (!inBounds(x, y) || isWall(x, y)) continue;
    if (Math.abs(dx) + Math.abs(dy) === 2 && (isWall(node.x + dx, node.y) || isWall(node.x, node.y + dy))) continue;
    out.push({ x, y, moveCost: Math.hypot(dx, dy) * costAt(x, y) });
  }
  return out;
}

function reconstruct(parent, endKey) {
  const path = [];
  let cur = endKey;
  while (cur) {
    path.push(fromKey(cur));
    cur = parent.get(cur);
  }
  return path.reverse();
}

function snapshot({ step, line, operation, current, open, closed, parent, path = [], meta = {} }) {
  return {
    step,
    line,
    operation,
    current,
    open: Array.from(open || []).map(fromKey),
    closed: Array.from(closed || []).map(fromKey),
    path: path.length ? path : current && parent ? reconstruct(parent, key(current)) : [],
    meta,
  };
}

function scoreMeta(kind, point, gValue, extra = {}) {
  const h = heuristic(point, state.goal);
  const weight = Number(ui.heuristicWeight.value) / 100;
  const f = kind === "dijkstra" ? gValue : kind === "greedy" ? h : kind === "weighted_astar" ? gValue + h * weight : gValue + h;
  return {
    g: Number.isFinite(gValue) ? gValue : null,
    h,
    f,
    depth: extra.depth ?? null,
    algorithm: algorithmLabel(kind),
    note: extra.note || "",
  };
}

function runWeighted(kind) {
  const startTime = performance.now();
  const trace = [];
  const startK = key(state.start);
  const goalK = key(state.goal);
  const openSet = new Set([startK]);
  const closed = new Set();
  const parent = new Map();
  const g = new Map([[startK, 0]]);
  let step = 0;

  while (openSet.size) {
    let currentK = null;
    let best = Infinity;
    for (const k of openSet) {
      const p = fromKey(k);
      const h = heuristic(p, state.goal);
      const weight = Number(ui.heuristicWeight.value) / 100;
      const score = kind === "dijkstra" ? g.get(k) : kind === "greedy" ? h : kind === "weighted_astar" ? g.get(k) + h * weight : g.get(k) + h;
      if (score < best) {
        best = score;
        currentK = k;
      }
    }
    const current = fromKey(currentK);
    openSet.delete(currentK);
    closed.add(currentK);
    trace.push(snapshot({
      step: step++,
      line: 2,
      operation: `取出当前节点 (${current.x}, ${current.y})`,
      current,
      open: openSet,
      closed,
      parent,
      meta: scoreMeta(kind, current, g.get(currentK), { depth: reconstruct(parent, currentK).length - 1, note: "select current" }),
    }));
    if (currentK === goalK) {
      const path = reconstruct(parent, goalK);
      trace.push(snapshot({ step: step++, line: 3, operation: "命中终点，回溯最终路径", current, open: openSet, closed, parent, path, meta: scoreMeta(kind, current, g.get(goalK), { depth: path.length - 1, note: "goal reached" }) }));
      return finish(trace, startTime, path, g.get(goalK), isOptimal(kind));
    }
    for (const nb of neighbors(current)) {
      const nk = key(nb);
      if (closed.has(nk)) continue;
      const tentative = g.get(currentK) + nb.moveCost;
      trace.push(snapshot({ step: step++, line: 4, operation: `检查邻居 (${nb.x}, ${nb.y})，tentativeG=${tentative.toFixed(2)}`, current: nb, open: openSet, closed, parent, meta: scoreMeta(kind, nb, tentative, { note: "inspect neighbor" }) }));
      if (!g.has(nk) || tentative < g.get(nk)) {
        parent.set(nk, currentK);
        g.set(nk, tentative);
        openSet.add(nk);
        trace.push(snapshot({ step: step++, line: kind === "astar" ? 7 : 6, operation: `更新 (${nb.x}, ${nb.y}) 的父节点和代价`, current: nb, open: openSet, closed, parent, meta: scoreMeta(kind, nb, tentative, { depth: reconstruct(parent, nk).length - 1, note: "relax edge" }) }));
      }
    }
  }
  return finish(trace, startTime, [], Infinity, "完整但未找到");
}

function runBfs() {
  const startTime = performance.now();
  const trace = [];
  const startK = key(state.start);
  const goalK = key(state.goal);
  const q = [state.start];
  const open = new Set([startK]);
  const closed = new Set();
  const parent = new Map();
  let step = 0;
  while (q.length) {
    const current = q.shift();
    const ck = key(current);
    open.delete(ck);
    closed.add(ck);
    trace.push(snapshot({ step: step++, line: 2, operation: `队列弹出 (${current.x}, ${current.y})`, current, open, closed, parent, meta: { depth: reconstruct(parent, ck).length - 1, algorithm: "BFS", note: "queue pop" } }));
    if (ck === goalK) {
      const path = reconstruct(parent, goalK);
      trace.push(snapshot({ step: step++, line: 3, operation: "BFS 找到终点，回溯路径", current, open, closed, parent, path, meta: { depth: path.length - 1, algorithm: "BFS", note: "goal reached" } }));
      return finish(trace, startTime, path, path.length, "无权图最优");
    }
    for (const nb of neighbors(current, false)) {
      const nk = key(nb);
      if (open.has(nk) || closed.has(nk)) continue;
      parent.set(nk, ck);
      open.add(nk);
      q.push(nb);
      trace.push(snapshot({ step: step++, line: 6, operation: `访问新邻居 (${nb.x}, ${nb.y})`, current: nb, open, closed, parent, meta: { depth: reconstruct(parent, nk).length - 1, algorithm: "BFS", note: "enqueue neighbor" } }));
    }
  }
  return finish(trace, startTime, [], Infinity, "完整但未找到");
}

function runBidirectional() {
  const startTime = performance.now();
  const trace = [];
  let frontA = new Set([key(state.start)]);
  let frontB = new Set([key(state.goal)]);
  const parentA = new Map();
  const parentB = new Map();
  const seenA = new Set(frontA);
  const seenB = new Set(frontB);
  let step = 0;
  while (frontA.size && frontB.size) {
    if (frontA.size > frontB.size) [frontA, frontB] = [frontB, frontA];
    const next = new Set();
    for (const ck of frontA) {
      const current = fromKey(ck);
      trace.push(snapshot({ step: step++, line: 3, operation: `双向扩展 (${current.x}, ${current.y})`, current, open: frontA, closed: seenA, parent: parentA }));
      if (seenB.has(ck)) return finish(trace, startTime, mergeBidirectional(ck, parentA, parentB), 0, "无权图最优");
      for (const nb of neighbors(current, false)) {
        const nk = key(nb);
        if (seenA.has(nk)) continue;
        seenA.add(nk);
        parentA.set(nk, ck);
        next.add(nk);
        if (seenB.has(nk)) {
          const path = mergeBidirectional(nk, parentA, parentB);
          trace.push(snapshot({ step: step++, line: 4, operation: "两侧搜索相遇，合并路径", current: nb, open: next, closed: seenA, parent: parentA, path }));
          return finish(trace, startTime, path, path.length, "无权图最优");
        }
      }
    }
    frontA = next;
  }
  return finish(trace, startTime, [], Infinity, "完整但未找到");
}

function mergeBidirectional(meet, parentA, parentB) {
  const left = reconstruct(parentA, meet);
  const right = [];
  let cur = parentB.get(meet);
  while (cur) {
    right.push(fromKey(cur));
    cur = parentB.get(cur);
  }
  return left.concat(right);
}

function lineOfSight(a, b) {
  let x0 = a.x, y0 = a.y, x1 = b.x, y1 = b.y;
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  while (true) {
    if (isWall(x0, y0)) return false;
    if (x0 === x1 && y0 === y1) return true;
    const e2 = err * 2;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
  }
}

function runTheta() {
  const result = runWeighted("astar");
  const path = result.metrics.path.slice();
  if (path.length < 3) return result;
  const smooth = [path[0]];
  let anchor = path[0];
  for (let i = 2; i < path.length; i++) {
    if (!lineOfSight(anchor, path[i])) {
      smooth.push(path[i - 1]);
      anchor = path[i - 1];
    }
  }
  smooth.push(path[path.length - 1]);
  result.trace.push({ ...result.trace[result.trace.length - 1], line: 5, operation: "Theta* 使用 Line of Sight 平滑路径", path: smooth });
  result.metrics.path = smooth;
  result.metrics.length = smooth.length;
  result.metrics.cost = pathCost(smooth);
  result.metrics.optimal = "近似最优 / 任意角";
  return result;
}

function pathCost(path) {
  let total = 0;
  for (let i = 1; i < path.length; i++) total += heuristic(path[i - 1], path[i]) * costAt(path[i].x, path[i].y);
  return total;
}

function isOptimal(kind) {
  if (kind === "dijkstra" || kind === "astar") return "带权图最优";
  if (kind === "weighted_astar") return "不保证最优 / 更快";
  if (kind === "greedy") return "不保证最优";
  return "--";
}

function finish(trace, startTime, path, cost, optimal) {
  return {
    trace,
    metrics: {
      steps: trace.length,
      visited: trace.at(-1)?.closed.length || 0,
      length: path.length,
      cost: Number.isFinite(cost) ? cost : pathCost(path),
      open: trace.at(-1)?.open.length || 0,
      closed: trace.at(-1)?.closed.length || 0,
      time: performance.now() - startTime,
      optimal,
      path,
    },
  };
}

function runAlgorithm() {
  const algorithm = ui.algorithm.value;
  const runners = {
    bfs: runBfs,
    dijkstra: () => runWeighted("dijkstra"),
    astar: () => runWeighted("astar"),
    greedy: () => runWeighted("greedy"),
    bidirectional: runBidirectional,
    theta: runTheta,
    weighted_astar: () => runWeighted("weighted_astar"),
  };
  const result = runners[algorithm]();
  state.trace = result.trace;
  state.metrics = result.metrics;
  state.customRun = null;
  state.frame = 0;
  state.playing = true;
  ui.timeline.max = Math.max(0, state.trace.length - 1);
  ui.status.textContent = `${ui.algorithm.selectedOptions[0].text} trace ready`;
  renderPseudo();
  renderFrame(0);
}

function algorithmLabel(keyName) {
  return {
    bfs: "BFS",
    dijkstra: "Dijkstra",
    astar: "A*",
    greedy: "Greedy",
    bidirectional: "Bi-BFS",
    theta: "Theta*",
    weighted_astar: `Weighted A* (${(Number(ui.heuristicWeight.value) / 100).toFixed(2)})`,
  }[keyName] || keyName;
}

function runAlgorithmByKey(keyName) {
  const previous = ui.algorithm.value;
  ui.algorithm.value = keyName;
  const runners = {
    bfs: runBfs,
    dijkstra: () => runWeighted("dijkstra"),
    astar: () => runWeighted("astar"),
    greedy: () => runWeighted("greedy"),
    bidirectional: runBidirectional,
    theta: runTheta,
    weighted_astar: () => runWeighted("weighted_astar"),
  };
  const result = runners[keyName]();
  ui.algorithm.value = previous;
  return result;
}

function compareAlgorithms() {
  const candidates = ["bfs", "dijkstra", "astar", "greedy", "bidirectional", "theta", "weighted_astar"];
  const rows = candidates.map((name) => {
    const result = runAlgorithmByKey(name);
    return {
      name,
      label: algorithmLabel(name),
      visited: result.metrics.visited,
      cost: result.metrics.cost,
      length: result.metrics.length,
      time: result.metrics.time,
      found: result.metrics.length > 0,
    };
  });
  const foundRows = rows.filter((row) => row.found);
  const bestVisited = Math.min(...foundRows.map((row) => row.visited));
  const bestCost = Math.min(...foundRows.map((row) => row.cost));
  ui.compareTable.innerHTML = rows.map((row) => {
    const best = row.found && (row.visited === bestVisited || Math.abs(row.cost - bestCost) < 0.001);
    return `
      <div class="compare-row ${best ? "best" : ""}">
        <strong>${row.label}</strong>
        <small>${row.found ? `${row.visited} visited` : "no path"}</small>
        <small>${row.found ? `${row.cost.toFixed(1)} cost` : "--"}</small>
        <small>${row.time.toFixed(2)}ms</small>
      </div>
    `;
  }).join("");
  ui.operation.textContent = "多算法对比完成：绿色高亮代表访问节点更少或路径代价优秀。";
  state.compareRows = rows;
  evaluateChallenge(rows);
  return rows;
}

function gridStats() {
  let walls = 0;
  let weights = 0;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (state.grid[y][x] === WALL) walls++;
      if (state.grid[y][x] === WEIGHT) weights++;
    }
  }
  const cells = COLS * ROWS;
  return {
    size: `${COLS}x${ROWS}`,
    cells,
    walls,
    weights,
    obstacleRate: `${((walls / cells) * 100).toFixed(1)}%`,
    weightedRate: `${((weights / cells) * 100).toFixed(1)}%`,
  };
}

function setChallengeText(text, type = "") {
  ui.challengeText.textContent = text;
  ui.challengeText.classList.toggle("pass", type === "pass");
  ui.challengeText.classList.toggle("warn", type === "warn");
}

function resetRunState() {
  state.trace = [];
  state.metrics = null;
  state.compareRows = [];
  state.customRun = null;
  state.frame = 0;
  ui.timeline.value = 0;
  ui.timeline.max = 0;
}

function setWall(x, y) {
  if (inBounds(x, y) && !(x === state.start.x && y === state.start.y) && !(x === state.goal.x && y === state.goal.y)) {
    state.grid[y][x] = WALL;
  }
}

function setWeight(x, y) {
  if (inBounds(x, y) && state.grid[y][x] !== WALL && !(x === state.start.x && y === state.start.y) && !(x === state.goal.x && y === state.goal.y)) {
    state.grid[y][x] = WEIGHT;
  }
}

function clearGridOnly() {
  state.grid = Array.from({ length: ROWS }, () => Array(COLS).fill(EMPTY));
}

function drawVerticalWall(x, y1, y2, gapY = null) {
  for (let y = y1; y <= y2; y++) {
    if (y !== gapY) setWall(x, y);
  }
}

function drawHorizontalWall(y, x1, x2, gapX = null) {
  for (let x = x1; x <= x2; x++) {
    if (x !== gapX) setWall(x, y);
  }
}

function applyScenario(id) {
  const scenario = scenarios[id] || scenarios.astar_showcase;
  clearGridOnly();
  state.currentChallenge = { id, ...scenario };
  state.start = { x: 4, y: 16 };
  state.goal = { x: 47, y: 16 };

  if (id === "astar_showcase") {
    drawVerticalWall(12, 2, 29, 25);
    drawVerticalWall(21, 3, 30, 7);
    drawVerticalWall(30, 1, 28, 23);
    drawVerticalWall(39, 4, 31, 11);
    for (let x = 8; x < 45; x += 4) setWeight(x, 16);
  } else if (id === "greedy_trap") {
    state.start = { x: 5, y: 16 };
    state.goal = { x: 44, y: 16 };
    drawHorizontalWall(8, 16, 45, 16);
    drawHorizontalWall(24, 16, 45, 16);
    drawVerticalWall(45, 8, 24, null);
    drawVerticalWall(16, 9, 23, 23);
    drawVerticalWall(33, 10, 22, 10);
    for (let x = 34; x < 44; x++) setWeight(x, 16);
  } else if (id === "weighted_corridor") {
    state.start = { x: 4, y: 9 };
    state.goal = { x: 47, y: 9 };
    drawHorizontalWall(14, 2, 49, 48);
    drawHorizontalWall(4, 8, 46, 8);
    for (let x = 10; x <= 41; x++) {
      setWeight(x, 8);
      setWeight(x, 9);
      setWeight(x, 10);
    }
    drawVerticalWall(24, 14, 28, 28);
    drawHorizontalWall(28, 10, 45, 45);
  } else if (id === "bibfs_mirror") {
    state.start = { x: 4, y: 16 };
    state.goal = { x: 47, y: 16 };
    for (let x = 9; x <= 42; x += 6) {
      drawVerticalWall(x, 5, 27, x % 12 === 9 ? 9 : 23);
    }
    drawHorizontalWall(5, 9, 42, 25);
    drawHorizontalWall(27, 9, 42, 7);
  } else if (id === "theta_open") {
    state.start = { x: 4, y: 27 };
    state.goal = { x: 47, y: 5 };
    for (let i = 0; i < 12; i++) {
      const x = 12 + i * 3;
      const y = 8 + (i % 4) * 5;
      setWall(x, y);
      setWall(x + 1, y);
      setWall(x, y + 1);
    }
  }

  resetRunState();
  setChallengeText(`${scenario.title}：${scenario.target} ${scenario.summary}`);
  ui.status.textContent = `${scenario.title} loaded`;
  draw();
}

function rowByName(rows, name) {
  return rows.find((row) => row.name === name);
}

function evaluateChallenge(rows) {
  const id = state.currentChallenge?.id;
  if (!id || !rows.length) return;
  const astar = rowByName(rows, "astar");
  const dijkstra = rowByName(rows, "dijkstra");
  const greedy = rowByName(rows, "greedy");
  const bfs = rowByName(rows, "bfs");
  const bibfs = rowByName(rows, "bidirectional");
  const theta = rowByName(rows, "theta");
  const weighted = rowByName(rows, "weighted_astar");
  let passed = false;
  let detail = "";

  if (id === "astar_showcase" && astar?.found && dijkstra?.found) {
    const saved = dijkstra.visited - astar.visited;
    passed = saved > 0;
    detail = `A* 比 Dijkstra 少访问 ${saved} 个节点，路径代价 ${astar.cost.toFixed(1)}。`;
  } else if (id === "greedy_trap" && greedy?.found && astar?.found) {
    const costGap = greedy.cost - astar.cost;
    const visitGap = greedy.visited - astar.visited;
    passed = costGap > 0.5 || visitGap > 0;
    detail = `Greedy 比 A* 代价高 ${costGap.toFixed(1)}，访问节点差 ${visitGap}。`;
  } else if (id === "weighted_corridor" && dijkstra?.found && greedy?.found) {
    const costGap = greedy.cost - dijkstra.cost;
    passed = costGap > 0.5 || weighted?.cost >= dijkstra.cost;
    detail = `Dijkstra 代价 ${dijkstra.cost.toFixed(1)}，Greedy 代价 ${greedy.cost.toFixed(1)}。`;
  } else if (id === "bibfs_mirror" && bfs?.found && bibfs?.found) {
    const saved = bfs.visited - bibfs.visited;
    passed = saved > 0;
    detail = `Bi-BFS 比 BFS 少访问 ${saved} 个节点。`;
  } else if (id === "theta_open" && theta?.found && astar?.found) {
    const pointGap = astar.length - theta.length;
    passed = pointGap > 0;
    detail = `Theta* 比 A* 少 ${pointGap} 个路径点，路径更平滑。`;
  }

  const prefix = passed ? "挑战达成" : "挑战未完全达成";
  setChallengeText(`${prefix}：${state.currentChallenge.title}。${detail} ${state.currentChallenge.summary}`, passed ? "pass" : "warn");
}

function summarizeMetrics(metrics = state.metrics) {
  if (!metrics) return null;
  return {
    steps: metrics.steps,
    visited: metrics.visited,
    pathLength: metrics.length,
    pathCost: Number.isFinite(metrics.cost) ? Number(metrics.cost.toFixed(2)) : null,
    open: metrics.open,
    closed: metrics.closed,
    timeMs: Number(metrics.time.toFixed(3)),
    optimality: metrics.optimal,
  };
}

function currentFrameSummary() {
  const frame = state.trace[state.frame];
  if (!frame) return null;
  return {
    frame: state.frame,
    step: frame.step,
    pseudoLine: frame.line,
    operation: frame.operation,
    current: frame.current,
    openCount: frame.open.length,
    closedCount: frame.closed.length,
    pathPreviewLength: frame.path.length,
  };
}

function createAIContext() {
  return {
    project: "PathLab: C++/Web 寻路算法可视化实验室",
    selectedAlgorithm: algorithmLabel(ui.algorithm.value),
    heuristicWeight: Number(ui.heuristicWeight.value) / 100,
    start: state.start,
    goal: state.goal,
    map: gridStats(),
    currentRun: summarizeMetrics(),
    currentFrame: currentFrameSummary(),
    compareResults: state.compareRows.map((row) => ({
      algorithm: row.label,
      found: row.found,
      visited: row.visited,
      pathLength: row.length,
      cost: row.found ? Number(row.cost.toFixed(2)) : null,
      timeMs: Number(row.time.toFixed(3)),
    })),
    challenge: state.currentChallenge ? {
      title: state.currentChallenge.title,
      target: state.currentChallenge.target,
      summary: state.currentChallenge.summary,
    } : null,
    customAlgorithm: state.customRun ? {
      found: state.customRun.found,
      visited: state.customRun.visited,
      pathLength: state.customRun.length,
      cost: state.customRun.cost,
      timeMs: state.customRun.time,
      compiler: state.customRun.compiler,
      codePreview: ui.customCode.value.slice(0, 4000),
    } : null,
    recentOperations: state.trace.slice(Math.max(0, state.frame - 6), state.frame + 1).map((item) => item.operation),
  };
}

function setAIStatus(text, busy = false) {
  state.aiBusy = busy;
  ui.aiStatus.textContent = text;
  ui.aiStatus.classList.toggle("busy", busy);
  [ui.aiReport, ui.aiInterview, ui.aiStep].forEach((button) => {
    button.disabled = busy;
  });
}

function setReportText(text) {
  ui.aiReportOutput.innerHTML = "";
  const block = document.createElement("div");
  block.className = "ai-rich-text";
  block.textContent = text;
  ui.aiReportOutput.appendChild(block);
}

async function askAI(mode, prompt = "") {
  const endpoint = mode === "chat" ? "/api/chat" : "/api/report";
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mode,
      tone: ui.aiTone.value,
      prompt,
      context: createAIContext(),
    }),
  });
  const data = await response.json().catch(() => ({ ok: false, error: "AI 返回内容不是合法 JSON。" }));
  if (!response.ok || !data.ok) throw new Error(data.error || `AI 请求失败：HTTP ${response.status}`);
  return data.text || "模型没有返回文本。";
}

async function generateAIReport(mode) {
  if (mode === "report" && state.compareRows.length === 0) compareAlgorithms();
  setAIStatus(mode === "interview" ? "AI 正在整理面试总结..." : mode === "step" ? "AI 正在解释当前步骤..." : "AI 正在生成算法战报...", true);
  setReportText("正在请求本地 AI 代理，请稍等...");
  try {
    const text = await askAI(mode);
    setReportText(text);
    setAIStatus("AI 分析完成");
  } catch (error) {
    setReportText(`AI 暂时没接上：${error.message}`);
    setAIStatus("AI 请求失败");
  }
}

function appendChatMessage(role, text) {
  const message = document.createElement("div");
  message.className = `ai-message ${role}`;
  message.textContent = text;
  ui.aiChatMessages.appendChild(message);
  ui.aiChatMessages.scrollTop = ui.aiChatMessages.scrollHeight;
  return message;
}

async function sendChatMessage(text) {
  appendChatMessage("user", text);
  const pending = appendChatMessage("assistant", "思考中，正在读取当前实验上下文...");
  try {
    const answer = await askAI("chat", text);
    pending.textContent = answer;
  } catch (error) {
    pending.textContent = `AI 暂时没接上：${error.message}`;
  }
}

async function checkAIHealth() {
  try {
    const response = await fetch("/api/health");
    const data = await response.json();
    if (data.ok && data.has_key) {
      ui.aiChatSubtitle.textContent = `${data.model} 已连接`;
      setAIStatus(`${data.model} 已连接`);
    } else {
      ui.aiChatSubtitle.textContent = "本地代理未配置 key";
      setAIStatus("本地代理未配置 key");
    }
  } catch {
    ui.aiChatSubtitle.textContent = "请用 start-pathlab.bat 启动 AI 服务";
    setAIStatus("请用 start-pathlab.bat 启动 AI 服务");
  }
}

function setCustomResult(text, isError = false) {
  ui.customResult.textContent = text;
  ui.customResult.classList.toggle("error", isError);
}

function serializeGrid() {
  return state.grid.map((row) => row.slice());
}

function traceFromCustomResult(result) {
  const visited = Array.isArray(result.visited) ? result.visited : [];
  const path = Array.isArray(result.path) ? result.path : [];
  const logs = Array.isArray(result.logs) ? result.logs : [];
  const trace = [];
  const closed = [];
  for (let i = 0; i < visited.length; i++) {
    const current = visited[i];
    closed.push(current);
    trace.push({
      step: i,
      line: 0,
      operation: logs[i] || `Custom C++ expand (${current.x}, ${current.y})`,
      current,
      open: [],
      closed: closed.slice(),
      path: [],
      meta: {
        depth: i,
        algorithm: "Custom C++",
        note: logs[i] || "visited by custom runner",
      },
    });
  }
  trace.push({
    step: trace.length,
    line: 0,
    operation: path.length ? "Custom C++ returned final path" : "Custom C++ finished without a path",
    current: path.at(-1) || visited.at(-1) || state.start,
    open: [],
    closed: closed.slice(),
    path,
    meta: {
      g: Number(result.cost || 0),
      depth: path.length ? path.length - 1 : null,
      algorithm: "Custom C++",
      note: path.length ? "custom path returned" : "custom search ended",
    },
  });
  return trace;
}

function updateLineNumbers() {
  const lines = ui.customCode.value.split("\n").length || 1;
  ui.customLineNumbers.textContent = Array.from({ length: lines }, (_, i) => i + 1).join("\n");
}

function syncEditorScroll() {
  ui.customLineNumbers.scrollTop = ui.customCode.scrollTop;
}

async function runCustomAlgorithm() {
  ui.runCustom.disabled = true;
  state.customRun = null;
  setCustomResult("正在编译并运行 C++ 自定义算法...");
  try {
    const response = await fetch("/api/run-custom", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: ui.customCode.value,
        grid: serializeGrid(),
        start: state.start,
        goal: state.goal,
      }),
    });
    const data = await response.json().catch(() => ({ ok: false, error: "后端返回内容不是合法 JSON。" }));
    if (!response.ok || !data.ok) throw new Error(data.error || `运行失败：HTTP ${response.status}`);

    state.trace = traceFromCustomResult(data);
    state.metrics = {
      steps: state.trace.length,
      visited: data.visited?.length || 0,
      length: data.path?.length || 0,
      cost: Number(data.cost || 0),
      open: 0,
      closed: data.visited?.length || 0,
      time: Number(data.timeMs || 0),
      optimal: "自定义算法 / 待评测",
      path: data.path || [],
    };
    state.customRun = {
      found: Boolean(data.path?.length),
      visited: state.metrics.visited,
      length: state.metrics.length,
      cost: Number(state.metrics.cost.toFixed(2)),
      time: Number(state.metrics.time.toFixed(3)),
      compiler: data.compiler || "unknown",
    };
    state.frame = 0;
    state.playing = true;
    ui.timeline.max = Math.max(0, state.trace.length - 1);
    ui.status.textContent = "Custom C++ trace ready";
    renderFrame(0);
    setCustomResult(`运行成功：visited ${state.metrics.visited}，path ${state.metrics.length}，cost ${state.metrics.cost.toFixed(1)}，${state.metrics.time.toFixed(3)}ms`);
  } catch (error) {
    setCustomResult(error.message, true);
  } finally {
    ui.runCustom.disabled = false;
  }
}

async function reviewCustomAlgorithm() {
  if (!state.customRun) {
    await runCustomAlgorithm();
    if (!state.customRun) return;
  }
  setAIStatus("AI 正在评测自定义算法...", true);
  setReportText("正在让模型分析你的 C++ 算法实现...");
  try {
    const text = await askAI("chat", "请评测我刚运行的自定义 C++ 寻路算法，指出它像哪类算法、性能表现、可能的问题、优化方向，以及面试时怎么讲。");
    setReportText(text);
    setAIStatus("AI 评测完成");
  } catch (error) {
    setReportText(`AI 暂时没接上：${error.message}`);
    setAIStatus("AI 请求失败");
  }
}

function exportReport() {
  const rows = compareAlgorithms();
  const report = [
    "# PathLab Algorithm Report",
    "",
    `Grid: ${COLS}x${ROWS}`,
    `Start: (${state.start.x}, ${state.start.y})`,
    `Goal: (${state.goal.x}, ${state.goal.y})`,
    `Heuristic Weight: ${(Number(ui.heuristicWeight.value) / 100).toFixed(2)}`,
    "",
    "| Algorithm | Found | Visited | Path Length | Cost | Time |",
    "|---|---:|---:|---:|---:|---:|",
    ...rows.map((row) => `| ${row.label} | ${row.found ? "yes" : "no"} | ${row.visited} | ${row.length} | ${row.found ? row.cost.toFixed(2) : "--"} | ${row.time.toFixed(2)}ms |`),
  ].join("\n");
  const blob = new Blob([report], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "pathlab-report.md";
  a.click();
  URL.revokeObjectURL(url);
}

function renderPseudo() {
  const lines = pseudo[ui.algorithm.value] || [];
  ui.pseudo.innerHTML = lines.map((line) => `<li>${line}</li>`).join("");
}

function renderFrame(index) {
  state.frame = Math.max(0, Math.min(index, state.trace.length - 1));
  ui.timeline.value = state.frame;
  const frame = state.trace[state.frame];
  draw(frame);
  updateInspector(frame);
}

function updateInspector(frame) {
  const m = state.metrics || {};
  ui.metrics.steps.textContent = m.steps || 0;
  ui.metrics.visited.textContent = frame?.closed.length || 0;
  ui.metrics.length.textContent = m.length || 0;
  ui.metrics.cost.textContent = Number.isFinite(m.cost) ? m.cost.toFixed(1) : "--";
  ui.metrics.open.textContent = frame?.open.length || 0;
  ui.metrics.closed.textContent = frame?.closed.length || 0;
  ui.metrics.time.textContent = m.time ? `${m.time.toFixed(2)}ms` : "0ms";
  ui.metrics.optimal.textContent = m.optimal || "--";
  ui.operation.textContent = frame?.operation || "等待运行";
  updateWatch(frame);
  [...ui.pseudo.children].forEach((li, i) => li.classList.toggle("active", i + 1 === frame?.line));
  ui.traceLog.innerHTML = state.trace.slice(Math.max(0, state.frame - 10), state.frame + 1).reverse()
    .map((s) => `<span>#${s.step} ${s.operation}</span>`).join("");
}

function formatWatchValue(value, digits = 2) {
  return Number.isFinite(value) ? value.toFixed(digits) : "--";
}

function updateWatch(frame) {
  const meta = frame?.meta || {};
  ui.watch.current.textContent = frame?.current ? `(${frame.current.x}, ${frame.current.y})` : "--";
  ui.watch.g.textContent = formatWatchValue(meta.g);
  ui.watch.h.textContent = formatWatchValue(meta.h);
  ui.watch.f.textContent = formatWatchValue(meta.f);
  ui.watch.depth.textContent = Number.isFinite(meta.depth) ? String(meta.depth) : "--";
  ui.watch.action.textContent = meta.note || frame?.operation || "等待运行";
}

function draw(frame = null) {
  const rect = canvas.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(rect.width * ratio);
  canvas.height = Math.floor(rect.height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  state.cellW = rect.width / COLS;
  state.cellH = rect.height / ROWS;
  ctx.clearRect(0, 0, rect.width, rect.height);
  ctx.fillStyle = "#08131d";
  ctx.fillRect(0, 0, rect.width, rect.height);

  const open = new Set((frame?.open || []).map(key));
  const closed = new Set((frame?.closed || []).map(key));
  const path = new Set((frame?.path || state.metrics?.path || []).map(key));
  const currentK = frame?.current ? key(frame.current) : "";

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const k = `${x},${y}`;
      let fill = "rgba(255,255,255,0.035)";
      if (state.grid[y][x] === WALL) fill = "#162331";
      if (state.grid[y][x] === WEIGHT) fill = "rgba(255, 211, 107, 0.28)";
      if (closed.has(k)) fill = "rgba(183, 148, 255, 0.45)";
      if (open.has(k)) fill = "rgba(94, 231, 255, 0.48)";
      if (path.has(k)) fill = "#ffd36b";
      if (k === currentK) fill = "#ffffff";
      if (x === state.start.x && y === state.start.y) fill = "#65ffc7";
      if (x === state.goal.x && y === state.goal.y) fill = "#ff6b8d";
      roundCell(x, y, fill);
    }
  }
  ctx.strokeStyle = "rgba(255,255,255,0.035)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x++) {
    ctx.beginPath();
    ctx.moveTo(x * state.cellW, 0);
    ctx.lineTo(x * state.cellW, rect.height);
    ctx.stroke();
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * state.cellH);
    ctx.lineTo(rect.width, y * state.cellH);
    ctx.stroke();
  }
}

function roundCell(x, y, fill) {
  const pad = 1.3;
  const px = x * state.cellW + pad;
  const py = y * state.cellH + pad;
  const w = state.cellW - pad * 2;
  const h = state.cellH - pad * 2;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(px, py, Math.max(1, w), Math.max(1, h), 4);
  ctx.fill();
}

function cellFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: Math.floor(((event.clientX - rect.left) / rect.width) * COLS),
    y: Math.floor(((event.clientY - rect.top) / rect.height) * ROWS),
  };
}

function paintCell(cell) {
  if (!inBounds(cell.x, cell.y)) return;
  if (state.tool === "start") state.start = cell;
  else if (state.tool === "goal") state.goal = cell;
  else if (cell.x === state.start.x && cell.y === state.start.y) return;
  else if (cell.x === state.goal.x && cell.y === state.goal.y) return;
  else if (state.tool === "wall") state.grid[cell.y][cell.x] = WALL;
  else if (state.tool === "weight") state.grid[cell.y][cell.x] = WEIGHT;
  else if (state.tool === "erase") state.grid[cell.y][cell.x] = EMPTY;
  state.trace = [];
  state.metrics = null;
  state.compareRows = [];
  state.customRun = null;
  draw();
}

function randomMaze() {
  clearMap();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (Math.random() < 0.26 && !(x === state.start.x && y === state.start.y) && !(x === state.goal.x && y === state.goal.y)) {
        state.grid[y][x] = WALL;
      }
    }
  }
  draw();
}

function randomTerrain() {
  state.compareRows = [];
  state.customRun = null;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (state.grid[y][x] !== WALL && Math.random() < 0.18) state.grid[y][x] = WEIGHT;
    }
  }
  draw();
}

function clearMap() {
  clearGridOnly();
  state.trace = [];
  state.metrics = null;
  state.compareRows = [];
  state.customRun = null;
  state.currentChallenge = null;
  state.frame = 0;
  ui.timeline.value = 0;
  setChallengeText("选择一个场景，观察不同算法在特定地图下的表现。");
  draw();
}

function tick(now) {
  if (state.playing && state.trace.length && now - state.lastTick > (250 - Number(ui.speed.value))) {
    state.lastTick = now;
    if (state.frame < state.trace.length - 1) renderFrame(state.frame + 1);
    else state.playing = false;
  }
  requestAnimationFrame(tick);
}

ui.run.addEventListener("click", runAlgorithm);
ui.pause.addEventListener("click", () => {
  state.playing = !state.playing;
  ui.pause.textContent = state.playing ? "暂停" : "继续";
});
ui.step.addEventListener("click", () => {
  state.playing = false;
  renderFrame(state.frame + 1);
});
ui.backStep.addEventListener("click", () => {
  state.playing = false;
  renderFrame(state.frame - 1);
});
ui.forwardStep.addEventListener("click", () => {
  state.playing = false;
  renderFrame(state.frame + 1);
});
ui.timeline.addEventListener("input", () => {
  state.playing = false;
  renderFrame(Number(ui.timeline.value));
});
ui.reset.addEventListener("click", () => {
  state.frame = 0;
  renderFrame(0);
});
ui.maze.addEventListener("click", randomMaze);
ui.terrain.addEventListener("click", randomTerrain);
ui.clear.addEventListener("click", clearMap);
ui.compare.addEventListener("click", compareAlgorithms);
ui.export.addEventListener("click", exportReport);
ui.loadScenario.addEventListener("click", () => applyScenario(ui.scenario.value));
ui.runChallenge.addEventListener("click", () => {
  applyScenario(ui.scenario.value);
  compareAlgorithms();
});
ui.aiReport.addEventListener("click", () => generateAIReport("report"));
ui.aiInterview.addEventListener("click", () => generateAIReport("interview"));
ui.aiStep.addEventListener("click", () => generateAIReport("step"));
ui.aiFab.addEventListener("click", () => {
  ui.aiChatPanel.classList.toggle("open");
  if (ui.aiChatPanel.classList.contains("open")) ui.aiChatInput.focus();
});
ui.aiClose.addEventListener("click", () => ui.aiChatPanel.classList.remove("open"));
ui.aiChatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = ui.aiChatInput.value.trim();
  if (!text) return;
  ui.aiChatInput.value = "";
  sendChatMessage(text);
});
ui.runCustom.addEventListener("click", runCustomAlgorithm);
ui.resetCustom.addEventListener("click", () => {
  ui.customCode.value = CUSTOM_TEMPLATE;
  updateLineNumbers();
  state.customRun = null;
  setCustomResult("Template reset. You can run the BFS example now.");
});
ui.customCode.addEventListener("input", () => {
  state.customRun = null;
  updateLineNumbers();
});
ui.customCode.addEventListener("scroll", syncEditorScroll);
ui.customCode.addEventListener("keydown", (event) => {
  if (event.key === "Tab") {
    event.preventDefault();
    const start = ui.customCode.selectionStart;
    const end = ui.customCode.selectionEnd;
    ui.customCode.setRangeText("  ", start, end, "end");
    updateLineNumbers();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    runCustomAlgorithm();
  }
});
ui.aiReviewCustom.addEventListener("click", reviewCustomAlgorithm);
ui.heuristicWeight.addEventListener("input", () => {
  ui.weightValue.textContent = (Number(ui.heuristicWeight.value) / 100).toFixed(1);
});
ui.algorithm.addEventListener("change", () => {
  renderPseudo();
  state.trace = [];
  state.metrics = null;
  state.compareRows = [];
  state.customRun = null;
  draw();
});
ui.tools.forEach((button) => {
  button.addEventListener("click", () => {
    state.tool = button.dataset.tool;
    ui.tools.forEach((b) => b.classList.toggle("active", b === button));
  });
});

canvas.addEventListener("pointerdown", (event) => {
  state.mouseDown = true;
  paintCell(cellFromEvent(event));
});
canvas.addEventListener("pointermove", (event) => {
  const cell = cellFromEvent(event);
  ui.hover.textContent = `x: ${cell.x} y: ${cell.y}`;
  if (state.mouseDown) paintCell(cell);
});
window.addEventListener("pointerup", () => {
  state.mouseDown = false;
});
window.addEventListener("resize", () => draw(state.trace[state.frame]));

renderPseudo();
clearMap();
ui.customCode.value = CUSTOM_TEMPLATE;
updateLineNumbers();
checkAIHealth();
requestAnimationFrame(tick);
