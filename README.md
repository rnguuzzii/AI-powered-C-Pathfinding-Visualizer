# PathLab - C++ / Web 寻路算法实验室

PathLab 是一个面向学习、展示和测试的寻路算法实验平台。

## 功能

- 多算法动态可视化：BFS、Dijkstra、A*、Greedy、Bidirectional BFS、Theta*、Weighted A*
- 执行轨迹回放、单步调试、伪代码高亮
- 变量监视器：逐帧查看当前节点、g/h/f、深度和动作
- 竞速对比表与 Markdown 报告导出
- 挑战场景：A* Showcase、Greedy Trap、Weighted Corridor、Bi-BFS Mirror、Theta* Open Field
- AI 悬浮球：结合当前地图、指标、执行帧和对比结果自由提问
- AI 自动战报：一键生成算法表现分析、新手解释、面试表达和优化建议
- 自定义 C++ 算法沙盒：带行号编辑器，网页输入 `customSearch`，本地编译运行并转成可视化轨迹
- AI 评测自定义算法：结合代码、路径结果、访问节点和耗时分析算法风格与优化方向
- C++20 核心：统一 Grid/SearchResult/SearchStep 接口，可继续扩展 WebAssembly

## 打开方式

```powershell
cd "D:\codex git\pathlab"
.\start-pathlab.bat
```

浏览器打开：

```text
http://127.0.0.1:5210
```

`start-pathlab.bat` 会启动 `server.py`，同时提供：

- 静态页面：`/`
- AI 健康检查：`/api/health`
- AI 自由聊天：`/api/chat`
- AI 战报/总结：`/api/report`
- 自定义 C++ 运行：`/api/run-custom`

API Key 放在 `api-config.local.json`，该文件已加入 `.gitignore`，准备上传 GitHub 前不要提交它。

## 自定义 C++ 算法

页面右侧的 `Custom C++ Algorithm` 面板可以直接运行 C++ 代码。你只需要实现：

```cpp
std::vector<Point> customSearch(const Grid& grid, Point start, Point goal);
```

可用辅助函数：

- `visit(Point p)`：记录访问节点，用于前端逐帧动画
- `logStep(string)`：记录运行日志
- `neighbors4(grid, p)` / `neighbors8(grid, p)`：获取邻居
- `blocked(grid, x, y)`：判断障碍
- `cellCost(grid, x, y)`：读取权重代价
- `heuristic(a, b)`：欧氏距离启发函数
- `key(p)`：生成 `"x,y"` 字符串 key

本地服务会调用 clang++ / g++ 编译，运行超时限制为 3 秒。编译错误、运行错误和 JSON 解析错误都会直接显示在页面里。

## 挑战场景

左侧 `Challenge Lab` 可以加载专门设计的测试地图：

- `A* Showcase`：展示 A* 比 Dijkstra 少访问节点
- `Greedy Trap`：让 Greedy 被局部启发误导
- `Weighted Corridor`：测试带权路径选择能力
- `Bi-BFS Mirror`：展示双向 BFS 的夹击优势
- `Theta* Open Field`：展示 Theta* 的路径平滑能力

点击 `挑战对比` 会自动加载场景、运行多算法对比，并给出挑战是否达成。

## C++ Core 构建

可以直接用 Clang 编译 demo：

```powershell
& "C:\Program Files\LLVM\bin\clang++.exe" -std=c++20 -I cpp-core\include cpp-core\src\pathlab.cpp cpp-core\tests\demo.cpp -o cpp-core\pathlab_demo.exe
cpp-core\pathlab_demo.exe
```

如果 CMake 已加入新终端 PATH，也可以：

```powershell
cd cpp-core
cmake -S . -B build
cmake --build build
.\build\Debug\pathlab_demo.exe
```

## 下一步路线

- 将自定义 C++ 沙盒升级为更完整的安全隔离环境
- 将 C++ core 编译为 WebAssembly
- 增加 JPS、D* Lite、LPA*、RRT / RRT* 等高级算法
- 增加 AI 地图生成：让模型生成适合展示某类算法优势或缺陷的迷宫
