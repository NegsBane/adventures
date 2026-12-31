#include "Stage.h"

#include <Nothonics/Core/CommandLine.h>
#include <Nothonics/Platform/Crash.h>
#include <Nothonics/Platform/FileSystem.h>

// On the Web, the app around the canvas talks to the stage. On a desktop, for trying things out:
//   AdventuresWorld --messages=Scenes/Halls.txt [--frames=300 --hidden --picture=halls.png --timings --novsync --without=counts --integrated]
int main(int argc, char** argv) {
    nt::platform::setApplicationName(NT_GAME_TITLE);
    nt::platform::installCrashHandler();
    const nt::CommandLine arguments(argc, argv);

    nt::runtime::GameDesc desc;
    desc.title = NT_GAME_TITLE;
    nt::u32 frames = 0;
    if (arguments.getU32("frames", frames)) desc.frames = frames;
    desc.hidden = arguments.has("hidden");
    desc.timings = arguments.has("timings"); // with --frames: the log says what a frame took, by part
    if (arguments.has("novsync")) desc.vsync = false;
    desc.integratedGpu = arguments.has("integrated"); // the small graphics chip, where there are two
    const nt::String without(arguments.value("without").valueOr(nt::StringView())); // with --timings: see GameDesc::without
    if (!without.empty()) desc.without = without.cStr();
    const nt::String picture(arguments.value("picture").valueOr(nt::StringView()));
    if (!picture.empty()) desc.picture = picture.cStr();
    // A film: --film=120 saves every frame from the 120th on, as <picture>_0001.png …, and 30 frames are a second of the game
    nt::u32 film = 0;
    if (arguments.getU32("film", film)) desc.filmFrom = film, desc.step = 1.0 / 30.0;
    desc.engine.scene.meshes.maxIndices = 3u << 22; // where many landscapes meet, there are many kinds of trees
    desc.engine.scene.meshes.maxVertices = 7u << 19; // 168 MB: somebody in armor takes 45,000, and in a town there are twenty

    adventures::Stage stage;
    stage.script = nt::String(arguments.value("messages").valueOr(nt::StringView()));
    return nt::runtime::runGame(stage, desc);
}
