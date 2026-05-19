cmake_minimum_required(VERSION 3.20)
project(pathlab_core LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

add_library(pathlab_core
  src/pathlab.cpp
)

target_include_directories(pathlab_core PUBLIC include)

add_executable(pathlab_demo tests/demo.cpp)
target_link_libraries(pathlab_demo PRIVATE pathlab_core)
