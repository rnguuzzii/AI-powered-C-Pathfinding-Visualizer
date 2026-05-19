# PathLab WebAssembly 接入计划

第一版前端已经用 JavaScript 跑同构算法，目的是尽快验证交互、可视化和数据面板。

下一步把 `cpp-core` 编译成 WebAssembly：

```bash
emcmake cmake -S cpp-core -B build-wasm
cmake --build build-wasm
```

计划导出接口：

```cpp
extern "C" const char* run_search_json(
  int width,
  int height,
  const int* cells,
  int startX,
  int startY,
  int goalX,
  int goalY,
  int algorithm
);
```

返回 JSON：

```json
{
  "trace": [
    {
      "step": 1,
      "highlightLine": 4,
      "current": {"x": 12, "y": 8},
      "open": [],
      "closed": [],
      "pathSnapshot": [],
      "operation": "relax neighbor"
    }
  ],
  "metrics": {
    "visited": 128,
    "pathLength": 32,
    "pathCost": 41.2,
    "optimal": true
  }
}
```
