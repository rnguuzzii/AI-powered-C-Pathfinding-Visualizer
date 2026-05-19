#include "pathlab.hpp"

#include <iostream>

int main() {
    pathlab::Grid grid(20, 12);
    for (int y = 2; y < 10; ++y) {
        grid.set({9, y}, pathlab::Cell::Wall);
    }
    grid.set({9, 6}, pathlab::Cell::Empty);

    auto result = pathlab::search(grid, {2, 6}, {17, 6}, pathlab::Algorithm::AStar);
    std::cout << "found=" << result.metrics.found << "\n";
    std::cout << "steps=" << result.metrics.steps << "\n";
    std::cout << "visited=" << result.metrics.visited << "\n";
    std::cout << "pathLength=" << result.metrics.pathLength << "\n";
    std::cout << "pathCost=" << result.metrics.pathCost << "\n";
    return 0;
}
