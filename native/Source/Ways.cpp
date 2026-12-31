#include "Stage.h"

#include <Nothonics/Math/Scalar.h>
#include <Nothonics/Runtime/Overlay.h>

// Where the leader looks, for whoever builds; lights that lead them somewhere; and the end of where one can go. All of it is
// the engine's (Gaze and Guide of its pack Places, Leader::pushes): here it is only asked for and told.
namespace adventures {

using namespace nt::characters;
using namespace nt::packs;
using namespace nt::runtime;

namespace {
constexpr f32 kReach = 12.0f; // m: so far somebody builds, and no farther
}

// {"do":"guide","to":[x,y],"label":"Brannoc"}; without `to` it ends
void Stage::guide(const JsonValue& m) {
    const JsonValue& to = m["to"];
    if (!to.isArray() || m_where == Where::Nowhere) return m_guide.end();
    m_guideX = static_cast<i32>(to[0u].asInt()), m_guideY = static_cast<i32>(to[1u].asInt());
    m_guideLabel = String(m["label"].asString()), m_guideDue = 0.0f, m_guideIn = m["inside"].asBool();
    if (m_where != Where::Place) return m_guide.point(m_land.middle(m_guideX, m_guideY), 9.0f);
    // To somebody or something that stands on the cell: they are there when they stand beside it
    m_guide.lead(groundAt(m_place.at(m_guideX, m_guideY)), m_place.open(m_guideX, m_guideY) ? 1.9f : 3.4f);
}

void Stage::forgetWays() {
    m_guide.clear(), m_guideLabel = {};
    m_gaze.clear(), m_aimSaid = false;
}

// In open country: on free ground before what stands on the tile, looking at it, or the way the app has said. Whoever looks
// away from a gate stands a little further out, so that the camera is not in it
void Stage::arrive() {
    const bool before = m_land.before(m_start, m_start, m_startYaw);
    if (m_landYawKnown) {
        const Vec3 out{sin(m_startYaw), 0, cos(m_startYaw)}, ahead{-sin(m_landYaw), 0, -cos(m_landYaw)};
        const Vec3 further = m_start + out * 2.6f;
        if (before && dot(out, ahead) > 0.0f && m_land.ready(further) && !m_land.deep(further)) m_start = further;
        m_startYaw = m_landYaw;
    }
    m_start = groundAt(m_start);
}

void Stage::ways(f32 dt) {
    const FrayMember* const lead = leading();
    if (!lead || !m_ready) return;
    const Vec3 feet = lead->feet();
    // The lights
    if (m_guide.leads() && m_where == Where::Land && (m_guideDue -= dt) <= 0.0f) { // its ground may just have come
        m_guideDue = 1.0f;
        Vec3 at = m_land.middle(m_guideX, m_guideY);
        f32 reach = 0.0f;
        // Before the gate of a town or a dungeon, and until one can go in there: nine meters off one may be at its side wall,
        // and the light had gone out with no gate in sight
        const bool gate = m_land.door(m_guideX, m_guideY, at, reach);
        m_guide.point(at, gate ? max(reach, 2.5f) : 9.0f);
    }
    if (m_guide.leads() && m_guideIn && m_where == Where::Place) {
        i32 x = 0, y = 0;
        m_place.cellAt(feet, x, y);
        const u32 house = m_place.houseAt(x, y);
        bool there = false; // (a door between two rooms is in none)
        for (i32 dy = -1; dy <= 1; ++dy)
            for (i32 dx = -1; dx <= 1; ++dx) there = there || (house && m_place.houseAt(m_guideX + dx, m_guideY + dy) == house);
        if (there) m_guide.end(), say("{\"say\":\"guided\"}");
    }
    m_guide.snow = m_white;
    const auto way = [this](Vec3 from, Vec3 to, Array<Vec3>& points) { return m_place.course(from, to, points); };
    const auto ground = [this](Vec3 at) { return groundAt(at).y; };
    if (m_guide.update(dt, feet, way, ground)) say("{\"say\":\"guided\"}");
    // The cell in the middle of the view
    if (m_where == Where::Place && !m_portrait && !m_paused && !m_curtain) {
        const Transform eye = m_leader.camera.pose().transform();
        if (m_gaze.update(m_place, eye.translation, eye.rotation.rotate({0, 0, -1}), feet, kReach, dt) || !m_aimSaid) {
            m_aimSaid = true;
            say("{\"say\":\"aim\",\"x\":%d,\"y\":%d}", m_gaze.now().x, m_gaze.now().x < 0 ? -1 : m_gaze.now().y);
        }
    }
    // The end of where one can go: bodies that nobody sees stand there. A pond in a town has them, too, but is no end
    if (Vec3 beyond; !m_voyage.sails() && m_leader.pushes(places::Place::kBarrierLayer, dt, beyond)) {
        const char* end = nullptr;
        if (m_where == Where::Land) end = m_land.deep(beyond) || m_land.deep(beyond + normalize(Vec3{beyond.x - feet.x, 0, beyond.z - feet.z}) * 6.0f) ? "sea" : "land";
        else if (const places::PlacePlan& plan = m_place.plan(); m_where == Where::Place && !plan.inside) {
            // Water as far as the plan goes that way is the sea
            const Vec3 step = normalize(Vec3{beyond.x - feet.x, 0, beyond.z - feet.z}) * (0.5f * places::kCell);
            Vec3 at = beyond;
            bool water = false, solid = false;
            for (u32 i = 0; i < 400 && !solid; ++i, at += step) {
                const i32 x = static_cast<i32>(floor(at.x / places::kCell)), y = static_cast<i32>(floor(at.z / places::kCell));
                const u32 cell = plan.at(x, y);
                if (!plan.has(x, y) || places::whatIs(cell) == places::What::Nothing) {
                    end = water || plan.around == places::Ground::Water ? "sea" : "land";
                    break;
                }
                if (places::groundOf(cell) == places::Ground::Water) water = true;
                else solid = true;
            }
        }
        if (end) say("{\"say\":\"edge\",\"of\":\"%s\"}", end);
    }
}

// At the edge of the picture: which way it is, and how far. Also over it, when it is too far or the fog too thick to see it
void Stage::drawGuide(Engine& engine, ui::Context& ui, Vec2 screen) {
    if (!m_guide.leads() || !leading() || m_curtain) return;
    const Vec3 off = m_guide.goal() - leading()->feet();
    const f32 far = length(Vec3{off.x, 0, off.z});
    const String distance = far >= 1000.0f ? String::format("%.1f km", static_cast<f64>(far) * 0.001) : String::format("%u m", static_cast<u32>(far < 100.0f ? far + 0.5f : floor(far / 10.0f + 0.5f) * 10.0f));
    const String text = m_guideLabel.empty() ? distance : String::format("%s   %s", m_guideLabel.cStr(), distance.cStr());
    EdgeMarkStyle style;
    style.free = m_free;
    style.always = m_where == Where::Land && (far > places::Guide::kSeen || far * engine.scene().fog.density > 1.2f);
    Overlay::drawEdgeMark(engine, ui.background(), *ui.fontFamily(), m_guide.goal() + Vec3{0, m_where == Where::Land ? clamp(0.07f * far, 1.5f, 14.0f) : 1.5f, 0}, text.view(), screen, style);
}

} // namespace adventures
