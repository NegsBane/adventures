#include "Stage.h"

#include <Nothonics/Math/Scalar.h>
#include <Nothonics/Packs/Basics/Effects.h>

// Who of the party is on the stage. While nothing threatens it, only the one whom the player leads is there, and the
// player can become any other one on the same spot. When somebody is after the party, the others come: where there is
// room near the leader, behind the camera if they can. When that is over for a while they go again, where nobody looks.
// Whoever is not there is in no fight, in nobody's way and costs nothing; whoever is down lies there, to be helped up.
namespace adventures {

using namespace nt::characters;
using namespace nt::packs;
using namespace nt::runtime;

namespace {
constexpr u32 kParty = 0;       // the side, as in Stage.cpp
constexpr f32 kCalm = 4.0f;     // seconds with nobody after them until the others go
constexpr f32 kLingers = 3.0f;  // seconds more for which they wait to be out of sight
String quoted(StringView text) { // names from the app, inside of JSON
    String out;
    for (u32 i = 0; i < text.size(); ++i) {
        if (text[i] == '"' || text[i] == '\\') out.append("\\");
        out.append(text.substr(i, 1));
    }
    return out;
}
f32 number(const JsonValue& m, const char* key, f32 usual) { return static_cast<f32>(m[key].asNumber(static_cast<f64>(usual))); }
u32 colorOf(const JsonValue& value) { // "#rrggbb"; 0: none
    const StringView text = value.asString();
    if (text.size() != 7 || text[0] != '#') return 0;
    u32 color = 0;
    for (u32 i = 1; i < 7; ++i) color = color * 16 + static_cast<u32>(text[i] >= 'a' ? text[i] - 'a' + 10 : text[i] >= 'A' ? text[i] - 'A' + 10 : text[i] - '0');
    return color;
}
} // namespace

// The one who is there when nobody else is: whoever is led now, or was led in the place before, or the one the app names,
// or the first who can stand
String Stage::alone(const JsonValue& party) const {
    const StringView led = party["led"].asString();
    const FrayMember* const now = m_leader.member();
    StringView first, standing, wanted, stays;
    for (const JsonValue& one : party["members"].items()) {
        const StringView id = one["id"].asString();
        const bool up = number(one, "health", 1.0f) > 0.0f;
        if (first.empty()) first = id;
        if (up && standing.empty()) standing = id;
        if (up && id == led && wanted.empty()) wanted = id;
        if (up && id == m_chosen.view() && !party["force"].asBool()) wanted = id;
        for (const UniquePtr<Actor>& a : m_actors) {
            if (now && !now->down && a->member == now->id && a->id == id) stays = id;
        }
    }
    if (!stays.empty() && !(party["force"].asBool() && !wanted.empty())) return String(stays);
    return String(!wanted.empty() ? wanted : !standing.empty() ? standing : first);
}

// Of the party, but not brought on: only what is needed to bring them later. Their body is made now, so that they are
// there at once when they are needed
void Stage::stays(const JsonValue& member) {
    const StringView id = member["id"].asString();
    Actor* actor = find(id);
    if (!actor) m_actors.push(makeUnique<Actor>()), actor = m_actors.back().get(), actor->id = String(id);
    Look& look = lookOf(member);
    if (!look.made) make(look);
    if (!actor->away) say("{\"say\":\"away\",\"id\":\"%s\",\"on\":true}", quoted(actor->id.view()).cStr()); // the app hears who is not there
    actor->look = &look, actor->away = true, actor->tool = false, actor->member = 0, actor->x = -9999;
    actor->name = String(member["name"].asString());
    JsonWriter words(actor->words = {});
    writeJson(words, member);
    actor->health = saturate(number(member, "health", 1.0f));
}

void Stage::enlist() {
    m_party.clear();
    u32 index = 0;
    for (const String& id : m_roster) {
        const Actor* const a = find(id.view());
        if (FrayMember* const who = a && !a->away ? m_fray.find(a->member) : nullptr) {
            who->place = index > 0 ? index - 1 : 0;
            if (!who->led && !m_voyage.sails()) who->leader = m_leader.led();
            m_party.push(who->id);
        }
        ++index;
    }
}

FrayMember* Stage::comes(Actor& a, Vec3 at, f32 yaw) {
    JsonDocument document;
    if (!a.away || !document.parse(a.words.view())) return nullptr;
    const JsonValue& m = document.root();
    Look& look = lookOf(m);
    if (!look.made) make(look);
    a.look = &look;
    const f32 size = number(m, "size", 1.0f);
    if (look.folk) {
        const JsonValue& arms = m["arms"];
        a.fighter.create(*m_engine, look.person, m_armory.arms(medieval::weaponNamed(arms["weapon"].asString("fists")), medieval::offHandNamed(arms["other"].asString()), colorOf(arms["magic"]), colorOf(arms["shield"])), at + Vec3{0, 0.05f, 0}, yaw, size);
        a.fighter.speeds.runCost = 0.0f;
        a.member = m_fray.add(a.fighter, kParty);
    } else {
        a.creature.create(*m_engine, look.creature, at + Vec3{0, 0.05f, 0}, yaw, size);
        a.member = m_fray.add(a.creature, kParty);
    }
    a.away = false, a.x = -9999;
    stats(a, m);
    FrayMember& who = *m_fray.find(a.member);
    who.health = saturate(a.health);
    if (who.fighter) who.fighter->health = 100.0f * who.health;
    enlist();
    say("{\"say\":\"away\",\"id\":\"%s\",\"on\":false}", quoted(a.id.view()).cStr());
    return &who;
}

// Where there is room beside the one who is led: behind the camera if there is some, else with a puff of dust
FrayMember* Stage::comesNear(Actor& a, u32 index) {
    const FrayMember* const lead = leading();
    if (!lead) return nullptr;
    const Transform eye = m_engine->world().get<LocalTransform>(m_eye)->value;
    Vec3 at;
    bool unseen = false;
    // Nowhere: right behind them, and the bodies make room for each other
    if (!m_fray.roomNear(*lead, index, eye.translation, eye.rotation.rotate({0, 0, -1}), [this](Vec3 place) { return allowed(place); }, at, unseen)) at = lead->feet() - lead->facing() * 0.5f, unseen = false;
    // Behind whoever steers a small vessel is the sea: they come to their places on the deck
    if (m_voyage.sails() && m_voyage.ship.plan().kind != seafaring::ShipKind::GreatShip) at = m_voyage.freePost(), unseen = false;
    FrayMember* const who = comes(a, at, lead->fighter ? lead->fighter->person.yaw : 0.0f);
    if (who && m_voyage.sails()) m_voyage.relieve(0, who->id); // a hand on the ship, with a place on its deck
    if (who && !unseen && seen(who->middle())) m_engine->effects().play(m_puff, who->middle());
    return who;
}

// The app says how somebody is who is not there. They keep it for later; but whoever is down lies beside the others
FrayMember* Stage::fallen(Actor& a, f32 health) {
    a.health = saturate(health);
    if (health > 0.0f || !leading()) return nullptr;
    a.health = 0.01f;
    u32 index = 0;
    while (index < m_roster.size() && !(m_roster[index] == a.id)) ++index;
    return comesNear(a, index);
}

void Stage::goes(Actor& a) {
    FrayMember* const who = a.away ? nullptr : m_fray.find(a.member);
    if (!who || who->led) return;
    a.health = who->health;
    m_magic.release(who->id);
    m_fray.remove(a.member);
    a.fighter.destroy(), a.creature.destroy();
    a.member = 0, a.away = true, a.tool = false, a.showing = 0.0f, a.x = -9999;
    enlist();
    say("{\"say\":\"away\",\"id\":\"%s\",\"on\":true}", quoted(a.id.view()).cStr());
}

// The player is another one now: on the same spot, looking the same way, and the one before is gone in the same frame
void Stage::becomes(Actor& next) {
    m_leader.getOff();
    FrayMember* const now = leading();
    if (!now || !now->fighter || !next.away || next.health <= 0.0f) return;
    Actor* const before = actorOf(now->id);
    const u32 old = now->id;
    FrayMember* const who = comes(next, now->feet(), now->fighter->person.yaw);
    if (!who) return;
    const bool crouched = now->fighter->person.crouches();
    m_leader.lead(who->id);
    if (leading() != who) return;
    if (crouched && who->fighter) who->fighter->person.crouch(true);
    if (m_voyage.sails()) m_voyage.relieve(old, who->id);
    // While they are in a fight the one before stays, and fights on by themselves
    if (before && !now->down && !m_fray.fighting(kParty)) goes(*before);
    else if (m_voyage.sails()) m_voyage.relieve(0, old);
    enlist();
}

// The next of all who can stand, on the stage or not
void Stage::leadNext(i32 step) {
    const Actor* const now = actorOf(m_leader.led());
    const i32 count = static_cast<i32>(m_roster.size());
    if (!now || count < 2) return;
    i32 at = 0;
    for (i32 i = 0; i < count; ++i) at = m_roster[static_cast<u32>(i)] == now->id ? i : at;
    for (i32 i = 1; i < count; ++i) {
        Actor* const a = find(m_roster[static_cast<u32>(((at + step * i) % count + count) % count)].view());
        if (!a) continue;
        if (a->away) {
            if (a->health <= 0.0f) continue;
            return becomes(*a);
        }
        const FrayMember* const who = m_fray.find(a->member);
        if (!who || who->down || who->led) continue;
        m_leader.getOff();
        return m_leader.lead(who->id);
    }
}

bool Stage::allowed(Vec3 at) const {
    if (m_voyage.sails()) return m_voyage.ship.aboard(at + Vec3{0, 0.2f, 0});
    if (m_where == Where::Land) return m_land.ready(at) && !m_land.deep(at);
    if (m_where != Where::Place) return true;
    const places::PlacePlan& plan = m_place.plan();
    const i32 x = static_cast<i32>(floor(at.x / places::kCell)), y = static_cast<i32>(floor(at.z / places::kCell));
    if (plan.has(x, y) && places::groundOf(plan.at(x, y)) == places::Ground::Water) return false;
    const FrayMember* const lead = m_leader.member(); // and not beyond a door that is shut
    return !lead || m_place.sees(lead->feet() + Vec3{0, 1, 0}, at + Vec3{0, 1, 0});
}

bool Stage::seen(Vec3 at) const {
    const Transform eye = m_engine->world().get<LocalTransform>(m_eye)->value;
    const Vec3 to = at - eye.translation;
    const f32 far = length(to);
    if (far < 0.3f) return true;
    if (far > 70.0f || dot(to, eye.rotation.rotate({0, 0, -1})) < 0.42f * far) return false; // beside the picture, with room to spare
    return FrayRules::sees(eye.translation, at);
}

// {"do":"walkalong","ids":["c"],"seconds":30}: they come, or stay, and walk beside the one who is led for so long. `instead`:
// somebody on the stage who has just joined them, and is this one now: they come where that one stands, who goes
void Stage::walkAlong(const JsonValue& m) {
    const f32 seconds = number(m, "seconds", 0.0f);
    if (seconds <= 0.0f || m["ids"].size() == 0) {
        for (Along& one : m_along) {
            bool named = m["ids"].size() == 0;
            for (const JsonValue& id : m["ids"].items()) named = named || one.id == id.asString();
            if (named) one.left = min(one.left, 0.0f);
        }
        return;
    }
    const Actor* const before = find(m["instead"].asString());
    const FrayMember* stood = before && !before->away ? m_fray.find(before->member) : nullptr;
    for (const JsonValue& id : m["ids"].items()) {
        Along* one = alongOf(id.asString());
        if (!one) one = &m_along.emplace(), one->id = String(id.asString());
        one->left = seconds;
        if (stood && stood->side != kParty) one->at = stood->feet(), one->instead = before->id;
        stood = nullptr; // only the first of them was that one
    }
}

Stage::Along* Stage::alongOf(StringView id) {
    for (Along& one : m_along) {
        if (one.id == id) return &one;
    }
    return nullptr;
}

void Stage::company(f32 dt) {
    FrayMember* const lead = leading();
    if (!lead || m_paused || m_portrait) return;
    if (!m_puffMade) m_puffMade = true, basics::addDust(m_puff, {0.62f, 0.58f, 0.52f, 1}, 16, 0.55f, 0.45f, 0.7f, 0.3f);
    const bool threat = m_fray.fighting(kParty);
    m_calm = threat ? 0.0f : m_calm + dt;
    if (const Actor* const led = actorOf(lead->id); led && !lead->down && !(led->id == m_chosen)) m_chosen = led->id;
    // The one who is led has fallen: another one who stands there takes over, or one who was away
    if (lead->down) {
        m_leader.leadNext(m_party);
        u32 index = 0;
        for (const String& id : m_roster) {
            Actor* const a = leading()->down ? find(id.view()) : nullptr;
            if (a && a->away && a->health > 0.0f) {
                if (const FrayMember* const who = comesNear(*a, index)) m_leader.lead(who->id);
                return;
            }
            ++index;
        }
    }
    if (threat) { // they come, one in a frame, and nobody strolls
        for (const Along& one : m_along) {
            Actor* const a = find(one.id.view());
            if (FrayMember* const who = a && !a->away ? m_fray.find(a->member) : nullptr) who->beside = false;
        }
        u32 index = 0;
        for (const String& id : m_roster) {
            Actor* const a = find(id.view());
            if (a && a->away && a->health > 0.0f) return static_cast<void>(comesNear(*a, index));
            ++index;
        }
        return;
    }
    // Some walk along for a while although all is quiet. The app may have named them before it has said that they are of the party
    for (u32 i = m_along.size(); i-- > 0;) {
        Along& one = m_along[i];
        Actor* const a = find(one.id.view());
        one.left -= dt;
        if (FrayMember* const who = a && !a->away ? m_fray.find(a->member) : nullptr) who->beside = one.left > 0.0f; // where one sees them
        if (one.left < -kLingers - 1.0f || (a && !a->away && a->member == lead->id)) {
            m_along.removeAt(i); // it is over, or it is they who are led now
            continue;
        }
        if (one.left <= 0.0f || !a || !a->away || a->health <= 0.0f || m_voyage.sails()) continue;
        // In the place of whoever they were before, or beside the leader. One in a frame
        const Vec3 at = one.at, off = at - lead->feet();
        if (const String instead = move(one.instead); !instead.empty() && length(off) < 25.0f) {
            one.instead = {};
            remove(instead.view()); // (it may be gone already)
            return static_cast<void>(comes(*find(one.id.view()), at, atan2(off.x, off.z))); // looking at the leader
        }
        u32 index = 0;
        while (index < m_roster.size() && !(m_roster[index] == one.id)) ++index;
        return static_cast<void>(comesNear(*a, index));
    }
    if (m_calm < kCalm) return;
    // It is over. They go where nobody looks, or after a while in a puff of dust; never in the middle of something
    for (const String& id : m_roster) {
        Actor* const a = find(id.view());
        FrayMember* const who = a && !a->away ? m_fray.find(a->member) : nullptr;
        if (!who || who->led || who->down || !who->fighter || who->fighter->act() != Fighter::Act::Ready || who->fighter->works()) continue;
        const Along* const along = alongOf(id.view());
        if (along && along->left > 0.0f) continue;
        const bool inSight = seen(who->middle());
        if (inSight && (m_calm < kCalm + kLingers || (along && along->left > -kLingers))) continue;
        if (inSight) m_engine->effects().play(m_puff, who->middle());
        return goes(*a);
    }
}

} // namespace adventures
