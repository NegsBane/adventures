#include "Stage.h"

#include <Nothonics/Core/CommandLine.h>
#include <Nothonics/Platform/Crash.h>
#include <Nothonics/Platform/FileSystem.h>

// On the Web, the app around the canvas talks to the stage. On a desktop, for trying things out:
//   AdventuresWorld --messages=Scenes/Halls.txt [--frames=300 --hidden --picture=halls.png]
int main(int argc, char** argv) {
    nt::platform::setApplicationName(NT_GAME_TITLE);
    nt::platform::installCrashHandler();
    const nt::CommandLine arguments(argc, argv);

    nt::runtime::GameDesc desc;
    desc.title = NT_GAME_TITLE;
    nt::u32 frames = 0;
    if (arguments.getU32("frames", frames)) desc.frames = frames;
    desc.hidden = arguments.has("hidden");
    const nt::String picture(arguments.value("picture").valueOr(nt::StringView()));
    if (!picture.empty()) desc.picture = picture.cStr();

    adventures::Stage stage;
    stage.script = nt::String(arguments.value("messages").valueOr(nt::StringView()));
    return nt::runtime::runGame(stage, desc);
}
