from __future__ import annotations

import json
import os
import shutil
import subprocess
import tempfile
import textwrap
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib import error, request


ROOT = Path(__file__).resolve().parent
WEB_ROOT = ROOT / "web"
CONFIG_PATH = ROOT / "api-config.local.json"
RUN_ROOT = ROOT / "custom-runs"

DEFAULT_CONFIG = {
    "base_url": "https://api.deepseek.com",
    "model": "deepseek-v4-pro",
    "api_key": "",
}


def load_config() -> dict:
    config = DEFAULT_CONFIG.copy()
    env_key = os.environ.get("DEEPSEEK_API_KEY", "").strip()
    if CONFIG_PATH.exists():
        try:
            config.update(json.loads(CONFIG_PATH.read_text(encoding="utf-8")))
        except json.JSONDecodeError:
            pass
    if env_key:
        config["api_key"] = env_key
    return config


def json_response(handler: SimpleHTTPRequestHandler, status: int, payload: dict) -> None:
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(data)))
    handler.end_headers()
    handler.wfile.write(data)


def read_json(handler: SimpleHTTPRequestHandler) -> dict:
    length = int(handler.headers.get("Content-Length", "0") or "0")
    raw = handler.rfile.read(length) if length else b"{}"
    return json.loads(raw.decode("utf-8") or "{}")


def tone_instruction(tone: str) -> str:
    tones = {
        "teacher": "你是耐心的新手算法导师，用清楚、具体、鼓励的中文解释。",
        "interview": "你是严谨的面试教练，回答要适合项目展示和算法面试表达。",
        "optimizer": "你是性能优化专家，重点分析复杂度、访问节点、剪枝和工程实现。",
        "sharp": "你是嘴上犀利但不人身攻击的算法助教，可以轻微吐槽，但要给出有效建议。",
    }
    return tones.get(tone, tones["teacher"])


def build_messages(payload: dict) -> list[dict]:
    mode = payload.get("mode", "chat")
    tone = payload.get("tone", "teacher")
    context = payload.get("context", {})
    prompt = payload.get("prompt", "")
    context_text = json.dumps(context, ensure_ascii=False, indent=2)
    base = (
        f"{tone_instruction(tone)}\n"
        "你正在辅助一个名为 PathLab 的 C++/Web 寻路算法实验平台。"
        "回答必须结合给你的地图、算法、指标、执行轨迹或对比数据。"
        "如果数据不足，先说明缺少什么，再给出可操作建议。"
    )
    if mode == "report":
        user = (
            "请基于以下实验上下文生成 AI 算法战报，结构为："
            "1. 结论速览；2. 数据对比；3. 为什么会这样；4. 新手理解；5. 面试表达；6. 下一步优化建议。\n\n"
            f"实验上下文：\n{context_text}"
        )
    elif mode == "interview":
        user = (
            "请把当前项目和实验结果整理成面试表达稿，包含项目介绍、技术亮点、算法对比、"
            "C++ 核心价值、前端可视化价值、可继续扩展点。\n\n"
            f"实验上下文：\n{context_text}"
        )
    elif mode == "step":
        user = (
            "请解释当前寻路动画步骤：当前节点为什么被选择，open/closed 集合含义，"
            "这一帧对算法推进有什么意义。\n\n"
            f"实验上下文：\n{context_text}"
        )
    else:
        user = f"用户问题：{prompt}\n\n当前实验上下文：\n{context_text}"
    return [{"role": "system", "content": base}, {"role": "user", "content": user}]


def call_model(payload: dict) -> dict:
    config = load_config()
    api_key = config.get("api_key", "").strip()
    if not api_key:
        return {"ok": False, "error": "本地代理没有配置 API Key。"}

    base_url = config.get("base_url", DEFAULT_CONFIG["base_url"]).rstrip("/")
    model = config.get("model", DEFAULT_CONFIG["model"])
    body = {
        "model": model,
        "messages": build_messages(payload),
        "temperature": 0.72,
        "stream": False,
    }
    req = request.Request(
        f"{base_url}/chat/completions",
        data=json.dumps(body, ensure_ascii=False).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with request.urlopen(req, timeout=45) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        text = data.get("choices", [{}])[0].get("message", {}).get("content", "")
        return {"ok": True, "text": text, "model": model}
    except error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        return {"ok": False, "error": f"HTTP {exc.code}: {detail[:800]}"}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def cpp_string(value: str) -> str:
    return json.dumps(value, ensure_ascii=False)


def cpp_grid(grid: list[list[int]]) -> str:
    rows = []
    for row in grid:
        rows.append("{" + ",".join(str(int(cell)) for cell in row) + "}")
    return "{" + ",".join(rows) + "}"


def validate_custom_payload(payload: dict) -> tuple[bool, str]:
    grid = payload.get("grid")
    start = payload.get("start")
    goal = payload.get("goal")
    if not isinstance(grid, list) or not grid or not isinstance(grid[0], list) or not grid[0]:
        return False, "Grid payload is missing."
    width = len(grid[0])
    if len(grid) > 120 or width > 160:
        return False, "Grid is too large for the local custom runner."
    for row in grid:
        if not isinstance(row, list) or len(row) != width:
            return False, "Grid rows must be rectangular."
        for cell in row:
            if not isinstance(cell, int) or cell not in {0, 1, 5}:
                return False, "Grid cells must be 0, 1, or 5."
    for name, point in {"start": start, "goal": goal}.items():
        if not isinstance(point, dict) or not isinstance(point.get("x"), int) or not isinstance(point.get("y"), int):
            return False, f"{name} point is missing."
        if point["x"] < 0 or point["x"] >= width or point["y"] < 0 or point["y"] >= len(grid):
            return False, f"{name} point is out of bounds."
        if grid[point["y"]][point["x"]] == 1:
            return False, f"{name} point cannot be inside a wall."
    return True, ""


def find_compiler() -> str | None:
    candidates = [
        shutil.which("clang++"),
        r"C:\Program Files\LLVM\bin\clang++.exe",
        r"C:\Program Files (x86)\LLVM\bin\clang++.exe",
        shutil.which("g++"),
    ]
    for candidate in candidates:
        if candidate and Path(candidate).exists():
            return candidate
    return None


def build_custom_source(payload: dict) -> str:
    grid = payload.get("grid") or []
    start = payload.get("start") or {"x": 0, "y": 0}
    goal = payload.get("goal") or {"x": 0, "y": 0}
    code = str(payload.get("code") or "")
    return textwrap.dedent(
        f"""
        #include <algorithm>
        #include <chrono>
        #include <cmath>
        #include <iostream>
        #include <queue>
        #include <sstream>
        #include <string>
        #include <unordered_map>
        #include <unordered_set>
        #include <vector>

        struct Point {{
          int x;
          int y;
        }};

        using Grid = std::vector<std::vector<int>>;
        constexpr int EMPTY = 0;
        constexpr int WALL = 1;
        constexpr int WEIGHT = 5;

        std::vector<Point> __visited;
        std::vector<std::string> __logs;

        bool operator==(Point a, Point b) {{ return a.x == b.x && a.y == b.y; }}
        std::string key(Point p) {{ return std::to_string(p.x) + "," + std::to_string(p.y); }}
        void visit(Point p) {{ __visited.push_back(p); }}
        void logStep(const std::string& value) {{ if (__logs.size() < 5000) __logs.push_back(value); }}
        bool inBounds(const Grid& grid, int x, int y) {{
          return y >= 0 && y < static_cast<int>(grid.size()) && x >= 0 && !grid.empty() && x < static_cast<int>(grid[0].size());
        }}
        bool blocked(const Grid& grid, int x, int y) {{ return !inBounds(grid, x, y) || grid[y][x] == WALL; }}
        int cellCost(const Grid& grid, int x, int y) {{ return grid[y][x] == WEIGHT ? WEIGHT : 1; }}
        double heuristic(Point a, Point b) {{
          const double dx = static_cast<double>(a.x - b.x);
          const double dy = static_cast<double>(a.y - b.y);
          return std::sqrt(dx * dx + dy * dy);
        }}
        std::vector<Point> neighbors4(const Grid& grid, Point p) {{
          const int dirs[4][2] = {{ {{1, 0}}, {{-1, 0}}, {{0, 1}}, {{0, -1}} }};
          std::vector<Point> out;
          for (auto& d : dirs) {{
            int x = p.x + d[0], y = p.y + d[1];
            if (!blocked(grid, x, y)) out.push_back({{x, y}});
          }}
          return out;
        }}
        std::vector<Point> neighbors8(const Grid& grid, Point p) {{
          const int dirs[8][2] = {{ {{1,0}}, {{-1,0}}, {{0,1}}, {{0,-1}}, {{1,1}}, {{1,-1}}, {{-1,1}}, {{-1,-1}} }};
          std::vector<Point> out;
          for (auto& d : dirs) {{
            int x = p.x + d[0], y = p.y + d[1];
            if (!blocked(grid, x, y)) out.push_back({{x, y}});
          }}
          return out;
        }}
        double pathCost(const Grid& grid, const std::vector<Point>& path) {{
          double total = 0.0;
          for (size_t i = 1; i < path.size(); ++i) {{
            total += heuristic(path[i - 1], path[i]) * cellCost(grid, path[i].x, path[i].y);
          }}
          return total;
        }}
        std::string escapeJson(const std::string& input) {{
          std::ostringstream out;
          for (char c : input) {{
            if (c == '\\\\') out << "\\\\\\\\";
            else if (c == '"') out << "\\\\\\"";
            else if (c == '\\n') out << "\\\\n";
            else if (c == '\\r') out << "\\\\r";
            else if (c == '\\t') out << "\\\\t";
            else out << c;
          }}
          return out.str();
        }}
        void printPoints(const char* name, const std::vector<Point>& points) {{
          std::cout << "\\\"" << name << "\\\":[";
          for (size_t i = 0; i < points.size(); ++i) {{
            if (i) std::cout << ",";
            std::cout << "{{\\\"x\\\":" << points[i].x << ",\\\"y\\\":" << points[i].y << "}}";
          }}
          std::cout << "]";
        }}
        void printLogs() {{
          std::cout << "\\\"logs\\\":[";
          for (size_t i = 0; i < __logs.size(); ++i) {{
            if (i) std::cout << ",";
            std::cout << "\\\"" << escapeJson(__logs[i]) << "\\\"";
          }}
          std::cout << "]";
        }}

        {code}

        int main() {{
          Grid grid = {cpp_grid(grid)};
          Point start{{{int(start.get("x", 0))}, {int(start.get("y", 0))}}};
          Point goal{{{int(goal.get("x", 0))}, {int(goal.get("y", 0))}}};
          auto begin = std::chrono::steady_clock::now();
          std::vector<Point> path = customSearch(grid, start, goal);
          auto end = std::chrono::steady_clock::now();
          double elapsed = std::chrono::duration<double, std::milli>(end - begin).count();
          std::cout << "{{\\\"ok\\\":true,";
          printPoints("visited", __visited);
          std::cout << ",";
          printPoints("path", path);
          std::cout << ",\\\"cost\\\":" << pathCost(grid, path);
          std::cout << ",\\\"timeMs\\\":" << elapsed;
          std::cout << ",";
          printLogs();
          std::cout << "}}";
          return 0;
        }}
        """
    )


def run_custom_algorithm(payload: dict) -> dict:
    code = str(payload.get("code") or "")
    if len(code) > 30000:
        return {"ok": False, "error": "Code is too long. Keep it under 30000 characters."}
    valid, validation_error = validate_custom_payload(payload)
    if not valid:
        return {"ok": False, "error": validation_error}

    compiler = find_compiler()
    if not compiler:
        return {"ok": False, "error": "clang++ or g++ was not found. Install LLVM or add compiler to PATH."}

    RUN_ROOT.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="run-", dir=RUN_ROOT) as temp_dir:
      temp = Path(temp_dir)
      source = temp / "custom_pathlab.cpp"
      exe = temp / "custom_pathlab.exe"
      source.write_text(build_custom_source(payload), encoding="utf-8")
      compile_result = subprocess.run(
          [compiler, "-std=c++20", "-O2", str(source), "-o", str(exe)],
          capture_output=True,
          text=True,
          encoding="utf-8",
          errors="replace",
          timeout=20,
      )
      if compile_result.returncode != 0:
          return {
              "ok": False,
              "phase": "compile",
              "error": (compile_result.stderr or compile_result.stdout)[-5000:],
          }
      try:
          run_result = subprocess.run(
              [str(exe)],
              capture_output=True,
              text=True,
              encoding="utf-8",
              errors="replace",
              timeout=3,
          )
      except subprocess.TimeoutExpired:
          return {"ok": False, "phase": "runtime", "error": "Program timed out after 3 seconds."}
      if run_result.returncode != 0:
          return {
              "ok": False,
              "phase": "runtime",
              "error": (run_result.stderr or run_result.stdout)[-5000:],
          }
      try:
          data = json.loads(run_result.stdout)
      except json.JSONDecodeError:
          return {
              "ok": False,
              "phase": "parse",
              "error": "Program output is not valid JSON.",
              "stdout": run_result.stdout[-5000:],
          }
      data["compiler"] = Path(compiler).name
      return data


class PathLabHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB_ROOT), **kwargs)

    def do_GET(self) -> None:
        if self.path == "/api/health":
            config = load_config()
            json_response(self, 200, {
                "ok": True,
                "model": config.get("model", ""),
                "base_url": config.get("base_url", ""),
                "has_key": bool(config.get("api_key", "").strip()),
            })
            return
        super().do_GET()

    def do_POST(self) -> None:
        if self.path in {"/api/chat", "/api/report"}:
            try:
                payload = read_json(self)
                result = call_model(payload)
                json_response(self, 200 if result.get("ok") else 502, result)
            except Exception as exc:
                json_response(self, 500, {"ok": False, "error": str(exc)})
            return
        if self.path == "/api/run-custom":
            try:
                payload = read_json(self)
                result = run_custom_algorithm(payload)
                json_response(self, 200 if result.get("ok") else 400, result)
            except Exception as exc:
                json_response(self, 500, {"ok": False, "error": str(exc)})
            return
        json_response(self, 404, {"ok": False, "error": "unknown endpoint"})


def main() -> None:
    host = os.environ.get("PATHLAB_HOST", "127.0.0.1")
    port = int(os.environ.get("PATHLAB_PORT", "5210"))
    server = ThreadingHTTPServer((host, port), PathLabHandler)
    print(f"PathLab server running at http://{host}:{port}")
    server.serve_forever()


if __name__ == "__main__":
    main()
