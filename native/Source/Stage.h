#pragma once

#include <Nothonics/Characters/Folk.h>
#include <Nothonics/Characters/Leader.h>
#include <Nothonics/Core/Json.h>
#include <Nothonics/Packs/Medieval/Armory.h>
#include <Nothonics/Packs/Places/Land.h>
#include <Nothonics/Packs/Places/Weather.h>
#include <Nothonics/Packs/Seafaring/Voyage.h>
#include <Nothonics/Runtime/Game.h>
#include <Nothonics/Runtime/WorldBuilder.h>

namespace adventures {

using namespace nt;

// The world is a stage. The app says what is there ({"do": ...}): places, the party, monsters, things to use. The stage lets it
// all live: people walk, fight, ride and sail in real time. And it says what happens ({"say": ...}): the app has the rules,
// so a blow that lands is told, and the health that is left comes back. All messages: README.md.
class Stage final : public runtime::Game, private characters::FrayRules {
public:
    bool onStart(runtime::Engine& engine) override;
    void onEvent(runtime::Engine& engine, const platform::Event& event) override;
    void onUpdate(runtime::Engine& engine, f64 deltaSeconds) override;
    void onUi(runtime::Engine& engine, ui::Context& ui) override;
    void onStop(runtime::Engine& engine) override;
    String script; // a file with messages, a line each; "wait 60" lets so many frames pass

private:
    enum class Where : u8 { Nowhere, Place, Land };
    struct Look { // of a race, a kind of monster, somebody: made when the first one comes
        String key;
        bool folk = true, made = false;
        characters::FolkLook asFolk;
        characters::CreatureLook asCreature;
        characters::PersonKit person;
        characters::CreatureKit creature;
    };
    struct Spell {
        String key;              // empty: arrows, or nothing
        u32 color = 0xFFB050;
        f32 speed = 16.0f, blast = 0.0f;
        bool own = false;        // for the caster or a friend: nothing flies
    };
    struct Actor {
        String id, name;
        Look* look = nullptr;
        characters::Fighter fighter;
        characters::Creature creature;
        characters::Mount mount;
        u32 member = 0;          // 0: an animal to ride
        Spell spell;
        bool talks = false;
        bool comes = false;      // an animal that was whistled for
        f32 waited = 0.0f; // since the whistle
        f32 gone = 0.0f;         // seconds since it fell
        i32 x = -9999, y = 0;    // the cell that was told last
        bool human() const { return look->folk; }
    };
    struct Spot { // something to use
        String id, label;
        Vec3 at{};
        f32 reach = 2.2f;
        runtime::Entity shown;
        render::EffectId glint = render::kInvalidEffect;
    };

    // --- What the app says
    void obey(StringView text);
    void place(const JsonValue& m);
    void land(const JsonValue& m);
    void chunk(const JsonValue& m);
    void party(const JsonValue& m);
    void sail(bool out);
    void sky(const JsonValue& m);
    bool bring(const JsonValue& m, bool ofParty, Vec3 at, f32 yaw); // false: its look has to be made first
    void dress(Actor& actor, const JsonValue& m);
    void stats(Actor& actor, const JsonValue& m);
    void remove(StringView id);
    Vec3 spotFor(const JsonValue& m, u32 crowd);
    Vec3 aroundLeader(u32 index, f32 far);
    Look& lookOf(const JsonValue& m);
    void make(Look& look);
    void unspot(StringView id);

    // --- What happens
    void say(const char* format, ...);
    f32 worth(const characters::Strike& strike) override;
    void falls(characters::FrayMember& who, const characters::Strike& strike) override;
    void stopped(const characters::Strike& strike, bool parried) override;
    void shoots(characters::FrayMember& by, characters::FrayMember* to) override;
    void ends(const characters::Shot& shot, Vec3 at) override;
    void wakes(characters::FrayMember& who) override;
    bool sees(Vec3 from, Vec3 to) const override;
    Vec3 way(const characters::FrayMember& who, Vec3 from, Vec3 to) override;

    void clearStage();
    void controls(f32 dt);
    void step(f32 dt);
    void bring(Actor& animal, Vec3 to);
    void follow(f32 dt);
    void focus();
    void report(f32 dt);
    void capture(bool on);
    void tell(const Actor& actor, i32 x, i32 y);
    Actor* find(StringView id);
    Actor* actorOf(u32 member);
    characters::FrayMember* leading() { return m_leader.member(); }
    void cellOf(Vec3 at, i32& x, i32& y) const;
    Vec3 groundAt(Vec3 at) const;

    runtime::Engine* m_engine = nullptr;
    runtime::WorldBuilder m_build;
    Where m_where = Where::Nowhere;
    packs::medieval::MedievalKit m_things;
    packs::medieval::Armory m_armory;
    packs::places::PlaceKit m_placeKit;
    packs::places::Place m_place;
    packs::places::Land m_land;
    UniquePtr<packs::seafaring::ShipKit> m_shipKit;
    packs::seafaring::Voyage m_voyage;
    characters::Fray m_fray;
    characters::Leader m_leader;
    Array<UniquePtr<Look>> m_looks;
    Array<UniquePtr<Actor>> m_actors;
    Array<u32> m_party;
    Array<Spot> m_spots;
    Array<String> m_spells;      // by the number that shots carry
    Array<String> m_waiting;     // messages, in order
    Array<String> m_landCells;   // what tiles have on them
    String m_led;
    Vec3 m_start{};
    f32 m_startYaw = 0.0f;

    runtime::Entity m_sun, m_eye, m_lamp, m_falling;
    f32 m_dark = 0.0f;
    render::EffectDesc m_bolt, m_burst, m_blood, m_clash, m_glitter, m_heal;
    audio::Sound m_swing, m_thud, m_clang, m_twang, m_cast;

    input::Action* m_move = nullptr;
    input::Action* m_turn = nullptr;
    input::Action* m_buttons[14] = {};
    Vec2 m_helm{};
    bool m_crouches = false, m_paused = false, m_captured = false, m_wantsMouse = false, m_ownRules = false, m_ready = false;
    f32 m_sensitivity = 1.0f, m_sinceReport = 0.0f;
    bool m_inverted = false;
    String m_focus;              // what would be used now: "spot:id", "who:id"
    Vec3 m_focusAt{};
    String m_focusLabel;
    u32 m_wait = 0, m_line = 0, m_frame = 0;
    Array<String> m_script;
    Vec2 m_scriptMove{}, m_scriptLook{};
    bool m_scriptAttack = false, m_scripted = false, m_high = false;
};

} // namespace adventures
