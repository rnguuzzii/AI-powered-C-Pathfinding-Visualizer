#include "pathlab.hpp"

#include <algorithm>
#include <cmath>
#include <functional>
#include <stdexcept>

namespace pathlab {

namespace {

constexpr double INF = std::numeric_limits<double>::infinity();

double heuristic(Node a, Node b) {
    const double dx = static_cast<double>(a.x - b.x);
    const double dy = static_cast<double>(a.y - b.y);
    return std::sqrt(dx * dx + dy * dy);
}

std::vector<Node> reconstruct(const std::unordered_map<Node, Node, NodeHash>& parent, Node end) {
    std::vector<Node> path;
    Node current = end;
    path.push_back(current);
    while (true) {
        auto it = parent.find(current);
        if (it == parent.end()) break;
        current = it->second;
        path.push_back(current);
    }
    std::reverse(path.begin(), path.end());
    return path;
}

std::vector<Node> setToVector(const std::unordered_set<Node, NodeHash>& set) {
    return {set.begin(), set.end()};
}

SearchStep makeStep(
    int step,
    int line,
    Node current,
    const std::unordered_set<Node, NodeHash>& open,
    const std::unordered_set<Node, NodeHash>& closed,
    const std::unordered_map<Node, Node, NodeHash>& parent,
    const std::string& operation
) {
    SearchStep out;
    out.step = step;
    out.highlightLine = line;
    out.current = current;
    out.open = setToVector(open);
    out.closed = setToVector(closed);
    out.pathSnapshot = reconstruct(parent, current);
    out.operation = operation;
    return out;
}

bool isOptimal(Algorithm algorithm) {
    return algorithm == Algorithm::Bfs || algorithm == Algorithm::Dijkstra || algorithm == Algorithm::AStar;
}

} // namespace

Grid::Grid(int width, int height)
    : width_(width), height_(height), cells_(static_cast<std::size_t>(width * height), Cell::Empty) {
    if (width <= 0 || height <= 0) {
        throw std::invalid_argument("Grid dimensions must be positive");
    }
}

bool Grid::inBounds(Node node) const {
    return node.x >= 0 && node.x < width_ && node.y >= 0 && node.y < height_;
}

bool Grid::passable(Node node) const {
    return inBounds(node) && at(node) != Cell::Wall;
}

double Grid::cost(Node node) const {
    return at(node) == Cell::Weight ? 5.0 : 1.0;
}

Cell Grid::at(Node node) const {
    return cells_[static_cast<std::size_t>(node.y * width_ + node.x)];
}

void Grid::set(Node node, Cell cell) {
    if (!inBounds(node)) return;
    cells_[static_cast<std::size_t>(node.y * width_ + node.x)] = cell;
}

std::vector<Node> Grid::neighbors(Node node, bool diagonal) const {
    static constexpr int dirs4[4][2] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
    static constexpr int dirs8[8][2] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}, {1, 1}, {1, -1}, {-1, 1}, {-1, -1}};
    const auto& dirs = diagonal ? dirs8 : dirs4;
    const int count = diagonal ? 8 : 4;
    std::vector<Node> out;
    out.reserve(static_cast<std::size_t>(count));
    for (int i = 0; i < count; ++i) {
        Node next{node.x + dirs[i][0], node.y + dirs[i][1]};
        if (!passable(next)) continue;
        if (diagonal && std::abs(dirs[i][0]) + std::abs(dirs[i][1]) == 2) {
            if (!passable({node.x + dirs[i][0], node.y}) || !passable({node.x, node.y + dirs[i][1]})) {
                continue;
            }
        }
        out.push_back(next);
    }
    return out;
}

SearchResult search(const Grid& grid, Node start, Node goal, Algorithm algorithm) {
    struct QueueItem {
        Node node;
        double priority;
        bool operator>(const QueueItem& other) const {
            return priority > other.priority;
        }
    };

    SearchResult result;
    std::priority_queue<QueueItem, std::vector<QueueItem>, std::greater<QueueItem>> frontier;
    std::unordered_set<Node, NodeHash> open;
    std::unordered_set<Node, NodeHash> closed;
    std::unordered_map<Node, Node, NodeHash> parent;
    std::unordered_map<Node, double, NodeHash> distance;

    frontier.push({start, 0.0});
    open.insert(start);
    distance[start] = 0.0;

    int step = 0;
    while (!frontier.empty()) {
        Node current = frontier.top().node;
        frontier.pop();
        if (closed.contains(current)) continue;
        open.erase(current);
        closed.insert(current);

        result.trace.push_back(makeStep(step++, 2, current, open, closed, parent, "pop best node from frontier"));

        if (current == goal) {
            auto path = reconstruct(parent, current);
            SearchStep finalStep = makeStep(step++, 3, current, open, closed, parent, "goal reached, reconstruct final path");
            finalStep.pathSnapshot = path;
            result.trace.push_back(finalStep);
            result.metrics = {
                static_cast<int>(result.trace.size()),
                static_cast<int>(closed.size()),
                static_cast<int>(path.size()),
                distance[current],
                true,
                isOptimal(algorithm),
            };
            return result;
        }

        const bool diagonal = algorithm != Algorithm::Bfs;
        for (Node next : grid.neighbors(current, diagonal)) {
            const double moveCost = heuristic(current, next) * grid.cost(next);
            const double nextDistance = distance[current] + moveCost;
            const bool improves = !distance.contains(next) || nextDistance < distance[next];

            result.trace.push_back(makeStep(step++, 4, next, open, closed, parent, "inspect neighbor and compute tentative cost"));

            if (!improves) continue;
            distance[next] = nextDistance;
            parent[next] = current;

            double priority = nextDistance;
            if (algorithm == Algorithm::AStar) priority += heuristic(next, goal);
            if (algorithm == Algorithm::GreedyBestFirst) priority = heuristic(next, goal);
            if (algorithm == Algorithm::Bfs) priority = static_cast<double>(step);

            frontier.push({next, priority});
            open.insert(next);
            result.trace.push_back(makeStep(step++, 6, next, open, closed, parent, "relax neighbor, update parent and priority"));
        }
    }

    result.metrics = {
        static_cast<int>(result.trace.size()),
        static_cast<int>(closed.size()),
        0,
        INF,
        false,
        isOptimal(algorithm),
    };
    return result;
}

} // namespace pathlab
