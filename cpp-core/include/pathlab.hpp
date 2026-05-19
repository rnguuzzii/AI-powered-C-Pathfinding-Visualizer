#pragma once

#include <cstdint>
#include <limits>
#include <queue>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <vector>

namespace pathlab {

enum class Cell : std::uint8_t {
    Empty = 0,
    Wall = 1,
    Weight = 5,
};

enum class Algorithm {
    Bfs,
    Dijkstra,
    AStar,
    GreedyBestFirst,
};

struct Node {
    int x = 0;
    int y = 0;

    bool operator==(const Node& other) const {
        return x == other.x && y == other.y;
    }
};

struct NodeHash {
    std::size_t operator()(const Node& node) const {
        return (static_cast<std::size_t>(node.x) << 32) ^ static_cast<std::size_t>(node.y);
    }
};

struct SearchStep {
    int step = 0;
    int highlightLine = 0;
    Node current{};
    std::vector<Node> open;
    std::vector<Node> closed;
    std::vector<Node> pathSnapshot;
    std::string operation;
};

struct SearchMetrics {
    int steps = 0;
    int visited = 0;
    int pathLength = 0;
    double pathCost = 0.0;
    bool found = false;
    bool optimal = false;
};

struct SearchResult {
    std::vector<SearchStep> trace;
    SearchMetrics metrics;
};

class Grid {
public:
    Grid(int width, int height);

    int width() const { return width_; }
    int height() const { return height_; }
    bool inBounds(Node node) const;
    bool passable(Node node) const;
    double cost(Node node) const;
    Cell at(Node node) const;
    void set(Node node, Cell cell);
    std::vector<Node> neighbors(Node node, bool diagonal) const;

private:
    int width_;
    int height_;
    std::vector<Cell> cells_;
};

SearchResult search(const Grid& grid, Node start, Node goal, Algorithm algorithm);

} // namespace pathlab
