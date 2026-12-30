#pragma once

#include <Nothonics/Characters/Folk.h>
#include <Nothonics/Characters/Leader.h>
#include <Nothonics/Core/Json.h>
#include <Nothonics/Packs/Basics/Spells.h>
#include <Nothonics/Packs/Medieval/Armory.h>
#include <Nothonics/Packs/Models/Wardrobe.h>
#include <Nothonics/Packs/Places/Backdrop.h>
#include <Nothonics/Packs/Places/Land.h>
#include <Nothonics/Packs/Places/Weather.h>
#include <Nothonics/Packs/Places/Wildlife.h>
#include <Nothonics/Packs/Seafaring/Voyage.h>
#include <Nothonics/Render/AdaptiveScale.h>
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
        u32 version = 0; // of a crowd: they are not all the same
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
        packs::basics::SpellKind kind = packs::basics::SpellKind::Plain; // what it looks like
        packs::basics::SpellLook look() const { return {kind, colorFromHex(color)}; }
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
        packs::basics::SpellLook shows; // a spell that the app has let happen: the gesture for it lets nothing fly
        f32 showing = 0.0f;             // seconds left of that
        bool comes = false;      // an animal that was whistled for
        f32 waited = 0.0f; // since the whistle
        f32 gone = 0.0f;         // seconds since it fell
        i32 x = -9999, y = 0;    // the cell that was told last
        const characters::MotionSet* motions = nullptr; // other than the pack's: `motion` with a file
        String words;            // of somebody of the party: what the app said of them, for when they come back
        f32 health = 1.0f;       // the part that was left when they went
        bool away = false;       // of the party, but not on the stage: nothing threatens it (Company.cpp)
        bool tool = false;       // holds what the work wants, and not their own (Work.cpp)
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
    void sail(bool out, u32 luck = 0);
    void sky(const JsonValue& m);
    void shelter(f32 dt);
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

    bool arrived(f32 dt);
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
    bool siteOf(f32 x, f32 z, packs::places::Site& site) const; // what the ground is like, for plants and animals

    // --- The others of the party are only there while somebody is after it: Company.cpp
    void company(f32 dt);                              // each frame: they come when it is attacked, and go when that is over
    void stays(const JsonValue& member);               // somebody of the party who is not brought onto the stage
    characters::FrayMember* comes(Actor& away, Vec3 at, f32 yaw); // onto the stage
    characters::FrayMember* comesNear(Actor& away, u32 index); // where there is room beside the one who is led
    characters::FrayMember* fallen(Actor& away, f32 health); // `health` for somebody who is away: whoever is down lies there
    void goes(Actor& member);                          // off it
    void becomes(Actor& away);                         // the one who is led is another one now, on the same spot
    void leadNext(i32 step);                           // of all who can stand, on the stage or not
    void enlist();                                     // m_party again: who is there, in the order of the roster
    bool allowed(Vec3 at) const;                       // not water, and on the ship while they sail
    bool seen(Vec3 at) const;                          // in the picture, with nothing before it
    String alone(const JsonValue& party) const;        // who is there when nobody else is
    Array<String> m_roster;      // everybody of the party, in the order in which they walk
    String m_chosen;             // whom the player led last: they are the one who is there in the next place too
    f32 m_calm = 0.0f;           // seconds since nobody was after the party
    render::EffectDesc m_puff;   // where somebody comes or goes in plain sight
    bool m_puffMade = false;
    // --- Work that is seen: Work.cpp
    void work(const JsonValue& m);
    void tools();                                      // each frame: whoever has done their work holds their own again
    // --- Words that rise where the party has gained something, and chests that somebody has smashed: Floats.cpp
    struct Float {
        Vec3 at{};               // where in the world it began
        String text;
        u32 color = 0xFFE9A8;
        f32 age = 0.0f, wait = 0.0f; // seconds since it was said, and before it is seen
        u32 row = 0;             // lines over the same thing stand above each other
        bool still = false;      // does not rise: for those who want little motion
    };
    void floatText(const JsonValue& m);
    void floats(f32 dt);                               // each frame: they age, and a chest that broke is told
    void drawFloats(runtime::Engine& engine, ui::Context& ui, Vec2 screen);
    void forgetFloats();                               // another place: none of them, and no news of what broke in the old one
    Array<Float> m_floats;
    ecs::EventCursor<runtime::SmashEvent> m_smashes;

    runtime::Engine* m_engine = nullptr;
    runtime::WorldBuilder m_build;
    Where m_where = Where::Nowhere;
    packs::medieval::MedievalKit m_things;
    packs::medieval::Armory m_armory;
    packs::places::PlaceKit m_placeKit;
    packs::models::Wardrobe m_wardrobe;
    packs::places::Place m_place;
    packs::places::Land m_land;
    packs::places::Backdrop m_backdrop; // the far country around a place under the sky
    packs::places::Wildlife m_wildlife; // birds, butterflies, deer: they only live there
    packs::places::Cover m_cover;       // what grows on the grass of a town; the open country has its own
    UniquePtr<packs::seafaring::ShipKit> m_shipKit;
    packs::seafaring::Voyage m_voyage;
    u32 m_shipVersion = 0, m_shipLuck = 0;
    bool m_embarks = false; // as soon as the ship has been loaded
    characters::Fray m_fray;
    characters::Leader m_leader;
    Array<UniquePtr<Look>> m_looks;
    Array<UniquePtr<Actor>> m_actors;
    Array<UniquePtr<characters::MotionSet>> m_motions; // files that `motion` has read, for as long as the actors are there
    Array<u32> m_party;
    Array<Spot> m_spots;
    Array<String> m_spells;      // by the number that shots carry
    Array<packs::basics::SpellLook> m_spellLooks; // of each of them, as it was cast last
    packs::basics::SpellShow m_magic;
    Array<String> m_waiting;     // messages, in order
    Array<String> m_landCells;   // what tiles have on them
    String m_led;
    Vec3 m_start{};
    f32 m_startYaw = 0.0f;

    runtime::Entity m_sun, m_eye, m_lamp, m_falling;
    f32 m_haze = 0.0f, m_roofed = 0.0f; // of the weather; whether the leader is in a house, from 0 to 1
    bool m_night = false;
    bool m_metered = false;      // for scripts: the log says how bright each picture is
    f32 m_dayEv = 0.0f;          // the exposure under the open sky by day, about: in a house it opens only so far beyond
    static constexpr f32 kOpens = 8.0f;  // stops
    f32 m_dark = 0.0f;
    f32 m_white = 0.0f, m_whiteTo = 0.0f, m_frost = 0.0f, m_frostTo = 0.0f; // snow on the ground and on what grows: as it is shown, and where it is going
    render::EffectDesc m_blood, m_clash, m_glitter, m_heal;
    audio::Sound m_swing, m_thud, m_clang, m_twang, m_cast;

    input::Action* m_move = nullptr;
    input::Action* m_turn = nullptr;
    input::Action* m_buttons[14] = {};
    Vec2 m_helm{};
    bool m_crouches = false, m_paused = false, m_captured = false, m_wantsMouse = false, m_ownRules = false, m_ready = false, m_curtain = false;
    render::AdaptiveScale m_scale{{.slow = 1.0f / 42.0f, .least = 0.6f}}; // of the picture, for slow computers
    u32 m_left = 0;       // what of a new place is on its way, as last said
    u32 m_settled = 0;    // frames in a row for which the one who is led has been there, with nothing else on its way
    static constexpr u32 kSettled = 4, kHaste = 5; // frames for the camera to be behind them; more of the country in a frame behind the curtain
    f32 m_arriving = 0.0f; // seconds since it was built
    f32 m_sensitivity = 1.0f, m_sinceReport = 0.0f;
    bool m_inverted = false;
    Vec3 m_asked{};              // what asked for a turn in this frame: the mouse in counts, the stick and touch in radians
    f32 m_yawSeen = 0.0f;        // of the camera in the frame before: a turn that is too fast for a hand goes into the log
    bool m_yawKnown = false;     // false after the stage itself has turned the view
    String m_focus;              // what would be used now: "spot:id", "who:id"
    Vec3 m_focusAt{};
    String m_focusLabel;
    u32 m_wait = 0, m_line = 0, m_frame = 0;
    Array<String> m_script;
    Vec2 m_scriptMove{}, m_scriptLook{};
    bool m_scriptAttack = false, m_scripted = false, m_high = false;
    bool m_scriptSprint = false, m_scriptWalk = false, m_scriptBlock = false;
    u32 m_scriptEvery = 34;      // frames between two blows of a script
    Vec3 m_view{};               // not 0: the eye of a script, from the feet of the one who is led
    bool m_portrait = false;     // somebody to look at: the camera stands before the one who is led, and goes around them
    f32 m_portraitAngle = 0.0f, m_portraitTurn = 0.0f, m_portraitFar = 1.15f; // radians, 0 in front; a second; in their heights
};

} // namespace adventures
