cmake_minimum_required(VERSION 3.30)

# The live 3D world of Adventures, on the Nothonics engine. The rules, the content and the menus are the app's (../src): it
# tells this program what is there, and hears what happens. See README.md.
project(AdventuresWorld VERSION 1.0.0 LANGUAGES CXX)
if(WIN32)
    enable_language(RC)
endif()

set(CMAKE_CXX_STANDARD 23)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(CMAKE_CXX_SCAN_FOR_MODULES OFF)

set(NOTHONICS "" CACHE PATH "The Nothonics repository")
option(NT_BUILD_TESTS "Build the engine's tests" OFF)
enable_testing()
add_subdirectory(${NOTHONICS}/Nothonics Nothonics)

file(GLOB_RECURSE sources CONFIGURE_DEPENDS Source/*.cpp Source/*.h)
nt_add_game(AdventuresWorld
    SOURCES ${sources}
    TITLE "Adventures"
    VERSION ${PROJECT_VERSION}
    COMPANY ""
    MODULES Characters Terrain
    PACKS Basics Models Medieval Seafaring Places)
