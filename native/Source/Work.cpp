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
    const char* model = "";
};
// The tool, by its way in the hand and by its model; the rest is done with bare hands.
constexpr Kind kKinds[] = {
    {"chop", "TreeChopping_Loop", 3.0f, 1.0f, medieval::Weapon::Axe, {-0.7f, 0, 0}, "WoodAxe"},     // wood
    {"mine", "TreeChopping_Loop", 3.0f, 0.85f, medieval::Weapon::Hammer, {-0.7f, 0, 0}, "Pickaxe"}, // ore and stone
    {"dig", "Fixing_Kneeling", 1.0f, 1.5f, medieval::Weapon::Fists, {}},      // on one knee, both hands in the ground
    {"cut", "Farm_Harvest", 2.0f, 1.25f, medieval::Weapon::Dagger, {}, "Sickle"}, // bent over brush and tall grass
    {"build", "TreeChopping_Loop", 3.0f, 1.15f, medieval::Weapon::Mace, {-0.7f, 0, 0}, "SmithHammer"}, // a wall, a post
    {"reap", "Farm_Harvest", 1.0f, 1.0f, medieval::Weapon::Dagger, {}, "Sickle"},        // bent over what grows low
    {"pick", "Farm_PlantSeed", 1.0f, 1.0f, medieval::Weapon::Fists, {}},      // down on one knee for herbs and mushrooms
    {"pluck", "Interact", 1.0f, 1.0f, medieval::Weapon::Fists, {}},           // from a bush or a branch, standing
    {"fish", "OverhandThrow", 1.0f, 0.9f, medieval::Weapon::Staff, {}, "FishingRod"},       // casts a line
    {"kneel", "Fixing_Kneeling", 1.0f, 1.5f, medieval::Weapon::Fists, {}},    // at a carcass, or an animal that is tended
    {"take", "Farm_Harvest", 1.0f, 1.1f, medieval::Weapon::Fists, {}},        // picks something up from the ground
};
const Kind* kindNamed(StringView name) {
    for (const Kind& one : kKinds) {
        if (name == one.name) return &one;
    }
    NT_LOG_WARNING("Stage", "Nobody knows the work '%.*s'", static_cast<int>(name.size()), name.data());
    return nullptr;
}
Quat gripOf(const Kind& kind) { return Quat::fromAxisAngle({0, 0, 1}, kind.grip.z) * Quat::fromAxisAngle({0, 1, 0}, kind.grip.y) * Quat::fromAxisAngle({1, 0, 0}, kind.grip.x); }
} // namespace

// {"do":"work"}: a swing at what is before them, as ever. With `kind`: that work, turned to the cell or tile `at`
void Stage::work(const JsonValue& m) {
    const StringView kind = m["kind"].asString();
    if (kind.empty()) return static_cast<void>(m_leader.wish.heavy = true);
    const Kind* const found = kindNamed(kind);
    if (!found) return;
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
    if (!fighter.work(found->clip, yaw, found->times, found->speed, gripOf(*found))) return;
    // In the hands: what the work is done with, and not what they fight with
    a->tool = true;
    fighter.equip(m_armory.arms({.weapon = found->tool, .model = found->model}));
}

// Somebody who is not in the party walks to a cell by themselves (`goes`) and stays about there, or works there on and on
// (`work`), turned to the cell. Whoever fights lets go of it, and comes back to it afterwards: the engine's Fray does that
void Stage::errand(Actor& a, const JsonValue& m) {
    FrayMember* const who = a.member && !a.away ? m_fray.find(a.member) : nullptr;
    const JsonValue& to = m["goes"];
    const bool walks = to.isArray(), works = m["work"].isString();
    if (!who || who->side == 0 || (!walks && !works)) return;
    if (who->fighter && who->fighter->works()) who->fighter->rest();
    who->work = {}, a.worker = false;
    Vec3 middle = who->feet() + who->facing();
    if (walks) {
        const i32 x = static_cast<i32>(to[0u].asInt()), y = static_cast<i32>(to[1u].asInt());
        middle = m_where == Where::Land ? m_land.middle(x, y) : m_place.at(x, y);
        who->post = middle, who->goes = true;
        if (m_where == Where::Place) {
            if (!m_place.beside(x, y, who->feet(), who->post)) who->post = middle;
            // Several who work at the same thing stand beside each other
            const Vec3 off{middle.x - who->post.x, 0, middle.z - who->post.z};
            const f32 far = length(off), aside = 0.95f * (static_cast<f32>(who->id % 3) - 1.0f);
            if (const Vec3 next = who->post + (far > 0.5f ? Vec3{-off.z, 0, off.x} * (aside / far) : Vec3{aside, 0, 0}); m_place.sees(who->post + Vec3{0, 1, 0}, next + Vec3{0, 1, 0})) who->post = next;
        }
    }
    const Kind* const kind = works && !m["work"].asString().empty() && a.human() ? kindNamed(m["work"].asString()) : nullptr;
    if (!kind) return;
    who->work = {.clip = String(kind->clip), .at = middle, .times = kind->times + 1.0f, .speed = kind->speed, .grip = gripOf(*kind), .rest = 2.2f};
    a.worker = true, a.task = kind->tool, a.taskModel = kind->model;
}

// Whoever has done their work, or has gone, holds their own again. Those who work on and on keep the tool as long as nobody
// has woken them
void Stage::tools() {
    for (UniquePtr<Actor>& a : m_actors) {
        const FrayMember* const who = a->member && !a->away ? m_fray.find(a->member) : nullptr;
        const bool wants = who && !who->down && ((a->worker && !who->awake) || (a->tool && a->human() && a->fighter.works()));
        if (wants == a->tool) continue;
        a->tool = wants;
        if (wants) {
            a->fighter.equip(m_armory.arms({.weapon = a->task, .model = a->taskModel}));
            continue;
        }
        if (!who || !a->human()) continue;
        JsonDocument words;
        if (words.parse(a->words.view()) && words.root()["arms"].isObject()) dress(*a, words.root());
        else a->fighter.equip(m_armory.arms(medieval::Weapon::Fists));
    }
}

} // namespace adventures
