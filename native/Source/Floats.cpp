#include "Stage.h"

#include <Nothonics/Math/Scalar.h>
#include <Nothonics/Platform/Window.h>
#include <Nothonics/UI/Label.h>

// Words that rise where the party has gained something ("+3 Iron ore" over the chest, the vein, the fallen), and the news
// that somebody has smashed a chest. The words stay at their place in the world as the camera turns, are as large on the
// screen however far away that is, and stand above each other where several are said of the same thing.
namespace adventures {

using namespace nt::characters;
using namespace nt::packs;
using namespace nt::runtime;

namespace {
constexpr f32 kSeconds = 2.2f;  // that a line is seen
constexpr f32 kBetween = 0.25f; // seconds from one line to the next over the same thing
constexpr u32 kRows = 8;        // above each other; more than that begin at the bottom again

u32 colorOf(const JsonValue& value, u32 usual) { // "#RRGGBB"
    const StringView text = value.asString();
    if (text.size() != 7 || text[0] != '#') return usual;
    u32 color = 0;
    for (u32 i = 1; i < 7; ++i) {
        const char c = text[i];
        color = color * 16 + static_cast<u32>(c >= 'a' ? c - 'a' + 10 : c >= 'A' ? c - 'A' + 10 : c - '0');
    }
    return color;
}
} // namespace

// {"do":"float","text":…}: over the cell or tile `at`, over somebody (`id`), or over whoever is led
void Stage::floatText(const JsonValue& m) {
    const FrayMember* const lead = leading();
    Vec3 at = lead ? lead->feet() + Vec3{0, lead->tall() + 0.3f, 0} : m_start + Vec3{0, 2.0f, 0};
    if (const JsonValue& cell = m["at"]; cell.isArray()) {
        const i32 x = static_cast<i32>(cell[0u].asInt()), y = static_cast<i32>(cell[1u].asInt());
        at = m_where == Where::Land ? groundAt(m_land.middle(x, y)) + Vec3{0, 2.4f, 0} : groundAt(m_place.at(x, y)) + Vec3{0, 1.5f, 0};
    } else if (const Actor* const a = find(m["id"].asString()); a && !a->away) {
        if (const FrayMember* const who = m_fray.find(a->member)) at = who->feet() + Vec3{0, who->down ? 1.0f : who->tall() + 0.3f, 0};
    }
    Float one;
    one.at = at, one.text = String(m["text"].asString()), one.color = colorOf(m["color"], 0xFFE9A8), one.still = m["still"].asBool();
    one.wait = static_cast<f32>(m["wait"].asNumber(0.0));
    // Over the same thing as others that are still seen, or so near them in the picture that the letters would lie on each
    // other (the leader stands before the chest): above them, and a moment later, and at their place from then on
    const f32 high = static_cast<f32>(platform::windowFramebufferSize(platform::windowAt(0)).height);
    Vec2 here, there;
    const bool shown = m_engine->pixelOf(at, here);
    bool others = false;
    for (const Float& other : m_floats) {
        const bool beside = shown && m_engine->pixelOf(other.at, there) && abs(there.x - here.x) < 0.22f * high && abs(there.y - here.y) < 0.12f * high;
        if (distance(other.at, at) > 0.6f && !beside) continue;
        if (!others) one.at = other.at;
        one.row = max(one.row, other.row + 1), one.wait = max(one.wait, other.wait - other.age + kBetween), others = true;
    }
    if (others && one.row >= kRows) one.row = 0;
    m_floats.push(move(one));
}

void Stage::forgetFloats() {
    m_floats.clear();
    m_engine->world().read(m_smashes, [](const SmashEvent&) {});
}

void Stage::floats(f32 dt) {
    if (!m_paused) m_floats.removeIf([dt](Float& one) { return (one.age += dt) > one.wait + kSeconds; });
    // A chest that was smashed, by whomever: the app counts it as opened. Nothing else that breaks is told
    if (m_where != Where::Place) return static_cast<void>(m_engine->world().read(m_smashes, [](const SmashEvent&) {}));
    struct Cell {
        i32 x, y;
    };
    Array<Cell> broken;
    ecs::World& world = m_engine->world();
    const places::PlacePlan& plan = m_place.plan();
    const u32 shut = places::placeCell("chest"), open = places::placeCell("open_chest");
    world.read(m_smashes, [&](const SmashEvent& e) {
        if (!e.ruined) return;
        const LocalTransform* const where = world.alive(e.entity) ? world.get<LocalTransform>(e.entity) : nullptr;
        const Vec3 tries[2] = {where ? where->value.translation : e.at, e.at}; // where it stands, or else where it was struck
        for (const Vec3 at : tries) {
            const i32 x = static_cast<i32>(floor(at.x / places::kCell)), y = static_cast<i32>(floor(at.z / places::kCell));
            if (!plan.has(x, y) || (plan.at(x, y) != shut && plan.at(x, y) != open)) continue;
            broken.push({x, y});
            return;
        }
    });
    for (const Cell& cell : broken) say("{\"say\":\"broke\",\"x\":%d,\"y\":%d,\"kind\":\"chest\"}", cell.x, cell.y);
}

void Stage::drawFloats(Engine& engine, ui::Context& ui, Vec2 screen) {
    const f32 unit = screen.y / 1080.0f, size = max(32.0f * unit, 18.0f);
    for (const Float& one : m_floats) {
        const f32 seen = one.age - one.wait;
        Vec2 pixel;
        if (seen < 0.0f || !engine.pixelOf(one.at, pixel)) continue;
        // There in a moment, a while to read, then gone; each row has room for its letters
        const f32 alpha = saturate(seen / 0.12f) * saturate((kSeconds - seen) / 0.6f);
        const f32 up = static_cast<f32>(one.row) * size * 1.3f + (one.still ? 0.0f : seen * 24.0f * unit);
        // A dark edge all around the letters, thicker than a label's shadow: pale words have to be read on snow too
        ui::TextStyle style;
        style.family = ui.fontFamily(), style.size = size;
        ui::TextLayout layout;
        layout.build(style, one.text.view());
        const Vec2 extent = layout.size(), at = pixel - Vec2{extent.x * 0.5f, up + extent.y * 0.5f};
        const ui::Color dark = ui::Color::hex(0x14100A).faded(alpha);
        const f32 edge = max(size * 0.075f, 1.5f);
        const f32 around[8][2] = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}, {-0.7f, -0.7f}, {0.7f, -0.7f}, {-0.7f, 0.7f}, {0.7f, 0.7f}};
        for (const auto& way : around) ui.background().text(at + Vec2{way[0], way[1]} * edge, layout, dark);
        ui.background().text(at, layout, ui::Color::hex(one.color).faded(alpha));
    }
}

} // namespace adventures
