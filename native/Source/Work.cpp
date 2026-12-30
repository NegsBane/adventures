#include "Stage.h"

#include <Nothonics/Core/Log.h>
#include <Nothonics/Math/Scalar.h>

// Work that is seen: the one who is led fells, quarries, digs, reaps, picks and fishes as people were recorded doing it,
// turned to what they work on, with a tool in the hand where the armory has one. Going somewhere ends it.
namespace adventures {

using namespace nt::characters;
using namespace nt::packs;

namespace {
struct Kind {
    const char* name;
    const char* clip;        // of the engine's motions (Packs/Models/Motions/clips.txt)
    f32 times, speed;        // how often one that goes round is done, and how fast
    medieval::Weapon tool;   // Fists: empty hands
    Vec3 grip;               // how the tool is turned in the hand, in radians about x, y and z
};
// There is no pick, sickle or rod among the models: stone is broken with the hammer, the rest is done with bare hands.
constexpr Kind kKinds[] = {
    {"chop", "TreeChopping_Loop", 3.0f, 1.0f, medieval::Weapon::Axe, {-0.7f, 0, 0}},     // wood
    {"mine", "TreeChopping_Loop", 3.0f, 0.85f, medieval::Weapon::Hammer, {-0.7f, 0, 0}}, // ore and stone
    {"dig", "Fixing_Kneeling", 1.0f, 1.5f, medieval::Weapon::Fists, {}},      // on one knee, both hands in the ground
    {"reap", "Farm_Harvest", 1.0f, 1.0f, medieval::Weapon::Fists, {}},        // bent over what grows low
    {"pick", "Farm_PlantSeed", 1.0f, 1.0f, medieval::Weapon::Fists, {}},      // down on one knee for herbs and mushrooms
    {"pluck", "Interact", 1.0f, 1.0f, medieval::Weapon::Fists, {}},           // from a bush or a branch, standing
    {"fish", "OverhandThrow", 1.0f, 0.9f, medieval::Weapon::Fists, {}},       // casts a line
    {"kneel", "Fixing_Kneeling", 1.0f, 1.5f, medieval::Weapon::Fists, {}},    // at a carcass, or an animal that is tended
    {"take", "Farm_Harvest", 1.0f, 1.1f, medieval::Weapon::Fists, {}},        // picks something up from the ground
};
} // namespace

// {"do":"work"}: a swing at what is before them, as ever. With `kind`: that work, turned to the cell or tile `at`
void Stage::work(const JsonValue& m) {
    const StringView kind = m["kind"].asString();
    if (kind.empty()) return static_cast<void>(m_leader.wish.heavy = true);
    const Kind* found = nullptr;
    for (const Kind& one : kKinds) found = kind == one.name ? &one : found;
    if (!found) return NT_LOG_WARNING("Stage", "Nobody knows the work '%.*s'", static_cast<int>(kind.size()), kind.data());
    FrayMember* const lead = leading();
    Actor* const a = lead ? actorOf(lead->id) : nullptr;
    if (!a || !lead->fighter || lead->down || m_leader.mount() || m_fray.fighting(0)) return; // not now
    Fighter& fighter = *lead->fighter;
    f32 yaw = fighter.person.yaw;
    if (const JsonValue& at = m["at"]; at.isArray()) {
        const i32 x = static_cast<i32>(at[0u].asInt()), y = static_cast<i32>(at[1u].asInt());
        const Vec3 to = (m_where == Where::Land ? m_land.middle(x, y) : m_place.at(x, y)) - lead->feet();
        if (length(Vec3{to.x, 0, to.z}) > 0.5f) yaw = atan2(-to.x, -to.z); // on top of it: as they stand
    }
    const Quat grip = Quat::fromAxisAngle({0, 0, 1}, found->grip.z) * Quat::fromAxisAngle({0, 1, 0}, found->grip.y) * Quat::fromAxisAngle({1, 0, 0}, found->grip.x);
    if (!fighter.work(found->clip, yaw, found->times, found->speed, grip)) return;
    // In the hands: what the work is done with, and not what they fight with
    a->tool = true;
    fighter.equip(m_armory.arms(found->tool));
}

// Whoever has done their work, or has gone, holds their own again
void Stage::tools() {
    for (UniquePtr<Actor>& a : m_actors) {
        if (!a->tool || (a->member && !a->away && a->fighter.works())) continue;
        a->tool = false;
        JsonDocument words;
        if (a->member && !a->away && words.parse(a->words.view())) dress(*a, words.root());
    }
}

} // namespace adventures
