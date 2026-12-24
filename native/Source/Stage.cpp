#include "Stage.h"

#include <Nothonics/Core/Log.h>
#include <Nothonics/Core/String.h>
#include <Nothonics/Math/Scalar.h>
#include <Nothonics/Packs/Basics/Effects.h>
#include <Nothonics/Packs/Basics/Sounds.h>
#include <Nothonics/Platform/FileSystem.h>
#include <Nothonics/Platform/HostMessages.h>
#include <Nothonics/Platform/Window.h>
#include <Nothonics/UI/Label.h>

namespace adventures {

using namespace nt::characters;
using namespace nt::packs;
using namespace nt::runtime;
using input::Control;
using input::MouseControl;
using platform::GamepadAxis;
using platform::GamepadButton;
using platform::Key;

namespace {
enum Button : u32 { Attack, Heavy, Block, Dodge, Jump, Crouch, Sprint, Cast, Use, Next, Before, Whistle, Sail, Thrust };
enum Side : u32 { Party, Foes, Others };

f32 number(const JsonValue& m, const char* key, f32 usual) { return static_cast<f32>(m[key].asNumber(static_cast<f64>(usual))); }
i32 whole(const JsonValue& m, const char* key, i32 usual = 0) { return static_cast<i32>(m[key].asInt(usual)); }
u32 colorOf(const JsonValue& value, u32 usual) {
    const StringView text = value.asString();
    if (text.size() != 7 || text[0] != '#') return usual;
    u32 color = 0;
    for (u32 i = 1; i < 7; ++i) {
        const char c = text[i];
        color = color * 16 + static_cast<u32>(c >= 'a' ? c - 'a' + 10 : c >= 'A' ? c - 'A' + 10 : c - '0');
    }
    return color;
}
// Names from the app, inside of JSON
String quoted(StringView text) {
    String out;
    for (u32 i = 0; i < text.size(); ++i) {
        if (text[i] == '"' || text[i] == '\\') out.append("\\");
        out.append(text.substr(i, 1));
    }
    return out;
}
} // namespace

void Stage::say(const char* format, ...) {
    VaList list;
    NT_VA_START(list, format);
    String text;
    text.appendFormatV(format, list);
    NT_VA_END(list);
    platform::tellHost(text.view());
    if (m_scripted) NT_LOG_INFO("Say", "%s", text.cStr());
}

// --- Beginning and end ---------------------------------------------------------------------------------------------------------------

bool Stage::onStart(Engine& engine) {
    m_engine = &engine;
    m_build.start(engine);
    engine.renderer().settings.exposureCompensation = 0.5f;
    m_sun = engine.world().create(LocalTransform{}, SunLight{});
    m_eye = engine.world().create(LocalTransform{Transform::fromTranslation({0, 2, 6})}, CameraView{});
    if (!m_things.make(engine)) return false;
    m_armory.create(engine);
    m_placeKit.create(engine);
    using namespace basics;
    m_bolt = makeFlames(), m_burst = makeSparkBurst(), m_blood = makeHit(), m_clash = makeClash(), m_glitter = makeGlitter(), m_heal = makeSparkle();
    m_swing = makeWhoosh(0.24f, 3), m_thud = makeThud(5), m_clang = makeClang(1.0f, 7), m_twang = makeTwang(1.0f, 9), m_cast = makeWhoosh(0.5f, 8);
    m_fray.create(engine, *this, 11);
    m_fray.befriend(Party, Others), m_fray.befriend(Foes, Others);
    m_leader.create(engine, m_fray);
    engine.unseenLayers |= places::Place::kBarrierLayer;

    input::InputContext& c = engine.input().addContext("stage");
    m_move = &c.addAction("walk", input::ActionType::Vector2);
    m_move->bindComposite2D(Control::key(Key::W), Control::key(Key::S), Control::key(Key::A), Control::key(Key::D));
    m_move->bindComposite2D(Control::key(Key::Up), Control::key(Key::Down), Control::key(Key::Left), Control::key(Key::Right));
    m_move->bindStick(Control::gamepadAxis(GamepadAxis::LeftX), Control::gamepadAxis(GamepadAxis::LeftY)).process(input::Processor::radialDeadZone(0.2f));
    m_turn = &c.addAction("turn", input::ActionType::Vector2);
    m_turn->bindStick(Control::gamepadAxis(GamepadAxis::RightX), Control::gamepadAxis(GamepadAxis::RightY)).process(input::Processor::radialDeadZone(0.2f));
    const struct {
        const char* name;
        Key key;
        GamepadButton pad;
    } kButtons[] = {{"attack", Key::Count, GamepadButton::X}, {"heavy", Key::R, GamepadButton::Y}, {"block", Key::Count, GamepadButton::LeftShoulder}, {"dodge", Key::LeftAlt, GamepadButton::B}, {"jump", Key::Space, GamepadButton::A}, {"crouch", Key::C, GamepadButton::LeftStick}, {"sprint", Key::LeftShift, GamepadButton::RightShoulder},
                    {"cast", Key::F, GamepadButton::DPadUp}, {"use", Key::E, GamepadButton::DPadDown}, {"next", Key::Q, GamepadButton::DPadRight}, {"before", Key::Z, GamepadButton::DPadLeft}, {"whistle", Key::H, GamepadButton::RightStick}, {"sail", Key::B, GamepadButton::Back}, {"thrust", Key::V, GamepadButton::Count}};
    for (u32 i = 0; i < 14; ++i) {
        m_buttons[i] = &c.addAction(kButtons[i].name, input::ActionType::Button);
        if (kButtons[i].key != Key::Count) m_buttons[i]->bind(Control::key(kButtons[i].key));
        if (kButtons[i].pad != GamepadButton::Count) m_buttons[i]->bind(Control::gamepadButton(kButtons[i].pad));
    }
    m_buttons[Attack]->bind(Control::mouse(MouseControl::Left)), m_buttons[Block]->bind(Control::mouse(MouseControl::Right)), m_buttons[Heavy]->bind(Control::mouse(MouseControl::Middle));

    engine.fixedSystems.add(ecs::SystemDesc("stage", [](ecs::SystemContext& s) { static_cast<Stage*>(s.user)->step(static_cast<f32>(s.deltaSeconds)); }, this).setExclusive().onMainThread());
    engine.lateSystems.add(ecs::SystemDesc("view", [](ecs::SystemContext& s) { static_cast<Stage*>(s.user)->follow(static_cast<f32>(s.deltaSeconds)); }, this).setExclusive().onMainThread());

    if (!script.empty()) {
        m_scripted = true;
        Array<u8> bytes;
        if (platform::readFile(script.cStr(), bytes) != platform::FileError::None) return NT_LOG_ERROR("Stage", "Could not read %s", script.cStr()), false;
        String line;
        for (const u8 c2 : bytes) {
            const char ch = static_cast<char>(c2);
            if (ch != '\n' && ch != '\r') line.append(StringView(&ch, 1));
            else if (!line.empty()) m_script.push(move(line)), line = {};
        }
        if (!line.empty()) m_script.push(move(line));
    }
    say("{\"say\":\"ready\"}");
    return true;
}

void Stage::clearStage() {
    m_voyage.destroy();
    m_leader.leave();
    m_led = {};
    m_fray.clear();
    for (UniquePtr<Actor>& a : m_actors) a->fighter.destroy(), a->creature.destroy();
    m_actors.clear(), m_party.clear();
    while (!m_spots.empty()) unspot(String(m_spots.back().id).view());
    m_place.clear(), m_land.clear();
    m_engine->overlay().clear();
    if (!m_lamp.isNull()) m_engine->world().destroy(m_lamp), m_lamp = {};
    if (!m_falling.isNull()) m_engine->world().destroy(m_falling), m_falling = {};
    m_focus = {}, m_crouches = false, m_ready = false;
    m_leader.room = 3.4f;
}

void Stage::onStop(Engine&) {
    clearStage();
    m_build.stop();
}

void Stage::onEvent(Engine&, const platform::Event& event) {
    if (event.type == platform::EventType::MouseButtonDown && !m_captured && m_wantsMouse && !m_paused) return capture(true); // browsers want a click
    if (event.type == platform::EventType::CursorLockLost || event.type == platform::EventType::FocusLost) {
        if (m_captured) say("{\"say\":\"mouse\",\"on\":false}");
        m_captured = false;
    }
}

void Stage::capture(bool on) {
    if (on == m_captured || m_scripted) return;
    m_captured = on;
    platform::setCursorMode(platform::windowAt(0), on ? platform::CursorMode::Locked : platform::CursorMode::Normal);
    say("{\"say\":\"mouse\",\"on\":%s}", on ? "true" : "false");
}

// --- What the app says ---------------------------------------------------------------------------------------------------------------

void Stage::obey(StringView text) {
    JsonDocument document;
    if (!document.parse(text)) return NT_LOG_WARNING("Stage", "Not JSON: %s", document.error().message);
    const JsonValue& m = document.root();
    const StringView what = m["do"].asString();
    if (what == "place") place(m);
    else if (what == "land") land(m);
    else if (what == "chunk") chunk(m);
    else if (what == "look") {
        Look& look = lookOf(m);
        if (m["now"].asBool() && !look.made) make(look);
    } else if (what == "party") party(m);
    else if (what == "spawn") {
        const u32 crowd = m["crowd"].isNumber() ? static_cast<u32>(whole(m, "crowd")) : 0u;
        bring(m, false, spotFor(m, crowd), m["yaw"].isNumber() ? number(m, "yaw", 0) : static_cast<f32>(crowd) * 1.7f);
    } else if (what == "stats") {
        if (Actor* const a = find(m["id"].asString())) stats(*a, m), dress(*a, m);
    } else if (what == "health") {
        Actor* const a = find(m["id"].asString());
        FrayMember* const who = a ? m_fray.find(a->member) : nullptr;
        if (!who) return;
        const f32 left = number(m, "health", who->health);
        if (left > who->health && !who->down && left > 0.0f) m_engine->effects().play(m_heal, who->middle());
        if (left <= 0.0f) m_fray.wound(who->id, 0.0f, -who->facing());
        else if (who->down) m_fray.heal(who->id, left), a->gone = 0.0f;
        else if (left < who->health) m_fray.wound(who->id, left);
        else m_fray.heal(who->id, left);
        if (m["note"].isString()) m_engine->overlay().note(who->feet() + Vec3{0, who->tall() + 0.2f, 0}, m["note"].asString(), {.color = ui::Color::hex(colorOf(m["color"], 0xFFFFFF)), .size = number(m, "size", 34.0f)});
        if (Health* const bar = m_engine->world().getMut<Health>(who->entity())) bar->now = who->health;
    } else if (what == "note") {
        const Actor* const a = find(m["id"].asString());
        const FrayMember* const who = a ? m_fray.find(a->member) : nullptr;
        if (who) m_engine->overlay().note(who->feet() + Vec3{0, who->tall() + 0.2f, 0}, m["note"].asString(), {.color = ui::Color::hex(colorOf(m["color"], 0xFFFFFF)), .seconds = number(m, "seconds", 1.6f)});
    } else if (what == "remove") remove(m["id"].asString());
    else if (what == "spot") {
        unspot(m["id"].asString());
        Spot spot;
        spot.id = String(m["id"].asString()), spot.label = String(m["label"].asString()), spot.reach = number(m, "reach", m_where == Where::Land ? 10.0f : 2.4f);
        spot.at = spotFor(m, 0) + Vec3{number(m, "dx", 0), 0, number(m, "dy", 0)};
        if (m["item"].isString()) { // something that lies there
            const u32 color = colorOf(m["color"], 0xB9853F);
            const StringView item = m["item"].asString();
            geometry::Mesh none;
            const bool coins = item == "gold", flask = item == "flask", scroll = item == "scroll";
            spot.shown = m_build.decor(spot.at + Vec3{0, flask ? 0.14f : coins ? 0.05f : 0.12f, 0}, flask || coins ? m_build.cylinder(coins ? 0.18f : 0.07f, coins ? 0.09f : 0.26f) : scroll ? m_build.cylinder(0.05f, 0.36f) : m_build.sphere(0.17f), m_build.paint(coins ? 0xE3B341 : color, coins ? 0.3f : 0.7f, coins ? 1.0f : 0.0f), scroll ? Quat::fromAxisAngle({0, 0, 1}, kHalfPi) : Quat{});
            spot.glint = m_engine->effects().play(m_glitter, spot.at + Vec3{0, 0.25f, 0});
        }
        m_spots.push(move(spot));
    } else if (what == "unspot") unspot(m["id"].asString());
    else if (what == "cell" && m_where == Where::Place) m_place.change(static_cast<u32>(whole(m, "x")), static_cast<u32>(whole(m, "y")), places::placeCell(m["kind"].asString()));
    else if (what == "cell" && m_where == Where::Land) m_land.put(whole(m, "x"), whole(m, "y"), m["kind"].asString().empty() ? 0u : places::placeCell(m["kind"].asString()));
    else if (what == "marks") {
        Array<places::Place::Mark> marks;
        for (const JsonValue& one : m["cells"].items()) marks.push(places::Place::Mark{static_cast<i32>(one[0u].asInt()), static_cast<i32>(one[1u].asInt()), colorOf(one[2u], 0xFFD27A)});
        if (m_where == Where::Place) m_place.mark(marks);
    } else if (what == "lock") m_place.lock(static_cast<u32>(whole(m, "x")), static_cast<u32>(whole(m, "y")), m["on"].asBool(true));
    else if (what == "move") {
        Actor* const a = find(m["id"].asString());
        if (!a) return;
        const Vec3 at = spotFor(m, static_cast<u32>(whole(m, "crowd")));
        if (a->human()) a->fighter.person.teleport(at, a->fighter.person.yaw);
        if (FrayMember* const who = m_fray.find(a->member)) {
            who->post = at;
            if (who->led) m_leader.camera.jump(at);
        }
    } else if (what == "lead") {
        if (const Actor* const a = find(m["id"].asString()); a && a->member != m_leader.led()) {
            if (const FrayMember* const who = m_fray.find(a->member); who && !who->down) m_leader.getOff(), m_leader.lead(a->member);
        }
    } else if (what == "pause") {
        m_paused = m["on"].asBool(true);
        m_fray.frozen = m_paused;
        if (m_paused) capture(false);
        else if (m["mouse"].asBool()) capture(true);
    } else if (what == "sail") sail(m["on"].asBool(true));
    else if (what == "sky") sky(m);
    else if (what == "options") {
        m_sensitivity = number(m, "sensitivity", m_sensitivity), m_inverted = m["inverted"].asBool(m_inverted);
        if (m["volume"].isNumber()) m_engine->audio().setBusVolume(audio::kMasterBus, number(m, "volume", 1.0f));
        if (const StringView quality = m["quality"].asString(); !quality.empty()) {
            const f32 exposure = m_engine->renderer().settings.exposureCompensation, ev = m_engine->renderer().settings.manualEv100;
            const bool automatic = m_engine->renderer().settings.autoExposure;
            render::RenderSettings& settings = m_engine->renderer().settings;
            settings = render::qualitySettings(quality == "low" ? render::QualityPreset::Low : quality == "medium" ? render::QualityPreset::Medium : quality == "ultra" ? render::QualityPreset::Ultra : render::QualityPreset::High, rhi::deviceInfo(m_engine->device()));
            settings.exposureCompensation = exposure, settings.manualEv100 = ev, settings.autoExposure = automatic;
        }
    } else if (what == "rules") m_ownRules = m["own"].asBool(true);
    else if (what == "act") { // for scripts: what a player would do
        m_scriptMove = {number(m, "x", 0), number(m, "y", 0)}, m_scriptLook = {number(m, "turn", 0), number(m, "tilt", 0)};
        m_scriptAttack = m["attack"].asBool(), m_high = m["high"].asBool(m_high);
        m_crouches = m["crouch"].asBool();
        Leader::Wish& wish = m_leader.wish;
        wish.jump = m["jump"].asBool(), wish.cast = m["cast"].asBool(), wish.dodge = m["dodge"].asBool(), wish.mount = m["mount"].asBool();
        if (m["camera"].isNumber()) m_leader.camera.angles.yaw = number(m, "camera", 0);
    } else NT_LOG_WARNING("Stage", "Nobody knows how to do '%.*s'", static_cast<int>(what.size()), what.data());
}

void Stage::sky(const JsonValue& m) {
    render::Scene& scene = m_engine->scene();
    render::RenderSettings& settings = m_engine->renderer().settings;
    m_dark = number(m, "dark", m_dark);
    const StringView weather = m["weather"].asString("clear");
    const f32 snow = m_where == Where::Place && m_place.plan().inside ? 0.0f : number(m, "snow", 0);
    m_placeKit.frost(number(m, "frost", snow)), m_land.snow(snow);
    if (m_where == Where::Place && m_place.plan().inside) {
        // A little light from everywhere, that has found its way around many corners
        const f32 light = lerp(0.95f, 0.5f, saturate(m_dark));
        m_build.dimSky(Vec3{11, 11, 13} * light, Vec3{7.6f, 7.2f, 7.0f} * light);
        m_engine->world().getMut<SunLight>(m_sun)->sun.illuminance = 0.0f;
        settings.autoExposure = false, settings.manualEv100 = 4.6f, settings.exposureCompensation = 0.0f;
        scene.fog.enabled = false;
        return;
    }
    if (!m_falling.isNull()) m_engine->world().destroy(m_falling), m_falling = {};
    if (const places::Falling falling = weather == "snow" ? places::Falling::Snow : weather == "rain" || weather == "storm" ? places::Falling::Rain : places::Falling::Nothing; falling != places::Falling::Nothing) {
        ParticleEmitter emitter;
        emitter.emitter = places::weatherOf(falling, weather == "storm" ? 2.0f : 1.0f);
        m_falling = m_engine->world().create(LocalTransform{Transform::fromTranslation(m_start + Vec3{0, 8, 0})}, emitter);
    }
    scene.clearSkybox();
    settings.autoExposure = true, settings.exposureCompensation = 0.5f;
    const f32 hour = number(m, "hour", 10.0f), day = sin((hour - 6.0f) / 12.0f * kPi); // 1 at noon
    const bool night = day < 0.05f, dull = weather != "clear";
    const f32 high = night ? 0.6f : max(asin(clamp(day, 0.12f, 0.96f)), 0.14f);
    m_engine->world().getMut<LocalTransform>(m_sun)->value.rotation = Quat::fromAxisAngle({0, 1, 0}, (hour - 12.0f) / 12.0f * kPi + 0.6f) * Quat::fromAxisAngle({1, 0, 0}, -high);
    render::SunDesc& sun = m_engine->world().getMut<SunLight>(m_sun)->sun;
    sun.illuminance = (night ? 900.0f : lerp(30000.0f, 90000.0f, saturate(day))) * (dull ? 0.35f : 1.0f);
    const LinearColor low = colorFromHex(0xFFB27A), noon = colorFromHex(0xFFF0DC), moon = colorFromHex(0x9DB4E8);
    const f32 t = saturate(day * 1.6f);
    sun.color = night ? moon : LinearColor{lerp(low.r, noon.r, t), lerp(low.g, noon.g, t), lerp(low.b, noon.b, t), 1};
    scene.fog.enabled = true, scene.fog.heightFalloff = 0.012f, scene.fog.maxOpacity = 1.0f;
    scene.fog.density = weather == "fog" ? 0.016f : weather == "storm" || weather == "snow" ? 0.008f : weather == "rain" ? 0.005f : 0.0014f;
    const f32 glow = night ? 0.02f : lerp(0.45f, 1.0f, saturate(day)) * (dull ? 0.6f : 1.0f);
    // Warm like the horizon while the sun is low
    scene.fog.color = {lerp(15500.0f, 13000.0f, t) * glow, lerp(14500.0f, 16000.0f, t) * glow, lerp(13500.0f, 19500.0f, t) * glow, 1};
    scene.atmosphere.groundVisible = false;
    // Clouds are not drawn one by one: a grey roof hides the blue
    if (dull) settings.exposureCompensation = 0.9f, m_build.dimSky(Vec3{0.62f, 0.68f, 0.78f} * (10500.0f * glow), Vec3{scene.fog.color.r, scene.fog.color.g, scene.fog.color.b} * 0.95f);
}

void Stage::place(const JsonValue& m) {
    clearStage();
    m_where = Where::Place;
    places::PlacePlan plan;
    plan.resize(static_cast<u32>(whole(m, "w", 1)), static_cast<u32>(whole(m, "h", 1)), m["inside"].asBool(true));
    plan.seed = static_cast<u32>(whole(m, "seed", 1)), plan.walls = colorOf(m["walls"], 0), plan.floors = colorOf(m["floors"], 0);
    if (const places::Ground around = places::groundOf(places::placeCell(m["around"].asString("grass"))); around < places::Ground::Count) plan.around = around;
    u8 cells[256] = {};
    for (u32 i = 0; i < min(m["legend"].size(), 256u); ++i) cells[i] = static_cast<u8>(places::placeCell(m["legend"][i].asString()));
    // Row after row: a number for each cell, or [number, how often]
    u32 at = 0;
    for (const JsonValue& cell : m["cells"].items()) {
        const u32 often = cell.isArray() ? static_cast<u32>(cell[1u].asInt(1)) : 1u, kind = static_cast<u32>(cell.isArray() ? cell[0u].asInt() : cell.asInt()) & 255u;
        for (u32 i = 0; i < often && at < plan.cells.size(); ++i) plan.cells[at++] = cells[kind];
    }
    m_place.build(*m_engine, m_placeKit, m_things, plan);
    for (const JsonValue& l : m["locked"].items()) m_place.lock(static_cast<u32>(l[0u].asInt()), static_cast<u32>(l[1u].asInt()), true);
    m_start = m_place.at(static_cast<i32>(m["start"][0u].asInt()), static_cast<i32>(m["start"][1u].asInt())), m_startYaw = static_cast<f32>(m["start"][2u].asNumber());
    sky(m);
    if (plan.inside) {
        LightSource lamp;
        lamp.light.color = {1, 0.78f, 0.52f, 1}, lamp.light.range = 14.0f, lamp.light.intensity = 260.0f, lamp.light.castShadows = false;
        m_lamp = m_engine->world().create(LocalTransform{Transform::fromTranslation(m_start + Vec3{0, 2.2f, 0})}, lamp);
    }
}

void Stage::land(const JsonValue& m) {
    clearStage();
    m_where = Where::Land;
    m_landCells.clear();
    for (const JsonValue& word : m["legend"].items()) m_landCells.push(String(word.asString()));
    m_land.create(*m_engine, m_placeKit);
    m_start = {(number(m, "x", 0) + 0.5f) * places::kTile, 0, (number(m, "y", 0) + 0.5f) * places::kTile};
    sky(m);
}

void Stage::chunk(const JsonValue& m) {
    // For each tile: biome (0 to 8), height (128: the sea), river, road, what stands there (in the legend)
    places::LandTile tiles[places::kLandChunk * places::kLandChunk];
    const JsonValue& all = m["tiles"];
    for (u32 i = 0; i < places::kLandChunk * places::kLandChunk; ++i) {
        const u32 cell = static_cast<u32>(all[i * 5 + 4].asInt());
        tiles[i].biome = static_cast<places::Biome>(clamp(static_cast<i32>(all[i * 5].asInt()), 0, 8));
        tiles[i].height = static_cast<u8>(all[i * 5 + 1].asInt(128)), tiles[i].river = static_cast<u8>(all[i * 5 + 2].asInt()), tiles[i].road = static_cast<u8>(all[i * 5 + 3].asInt());
        tiles[i].cell = cell > 0 && cell < m_landCells.size() ? static_cast<u8>(places::placeCell(m_landCells[cell].view())) : u8(0);
    }
    m_land.give(whole(m, "x"), whole(m, "y"), tiles);
}

// --- Who is there --------------------------------------------------------------------------------------------------------------------

Stage::Look& Stage::lookOf(const JsonValue& m) {
    const StringView key = m["look"].asString();
    for (UniquePtr<Look>& look : m_looks) {
        if (look->key == key) return *look;
    }
    m_looks.push(makeUnique<Look>());
    Look& look = *m_looks.back();
    look.key = String(key), look.folk = !m["creature"].isObject();
    look.asFolk.detail = 1.25f, look.asCreature.detail = 1.35f; // coarser than in films: there are many
    if (look.folk) readFolk(m["folk"], look.asFolk);
    else readCreature(m["creature"], look.asCreature);
    return look;
}

void Stage::make(Look& look) {
    if (look.folk) makeFolk(*m_engine, look.asFolk, look.person);
    else makeCreature(*m_engine, look.asCreature, look.creature);
    look.made = true;
}

Stage::Actor* Stage::find(StringView id) {
    for (UniquePtr<Actor>& a : m_actors) {
        if (a->id == id) return a.get();
    }
    return nullptr;
}
Stage::Actor* Stage::actorOf(u32 member) {
    for (UniquePtr<Actor>& a : m_actors) {
        if (member && a->member == member) return a.get();
    }
    return nullptr;
}

Vec3 Stage::groundAt(Vec3 at) const { return m_where == Where::Land ? m_land.on(at.x, at.z) : Vec3{at.x, 0, at.z}; }
void Stage::cellOf(Vec3 at, i32& x, i32& y) const {
    if (m_where == Where::Land) places::Land::tileAt(at, x, y);
    else if (m_where == Where::Place) m_place.cellAt(at, x, y);
    else x = y = 0;
}

// Not all on the same spot
Vec3 Stage::spotFor(const JsonValue& m, u32 crowd) {
    if (m["near"].isNumber()) return aroundLeader(crowd, number(m, "near", 14.0f));
    const JsonValue& at = m["at"];
    const i32 x = static_cast<i32>(at[0u].asInt()), y = static_cast<i32>(at[1u].asInt());
    const f32 a = 2.4f * static_cast<f32>(crowd), r = crowd ? 0.75f * sqrt(static_cast<f32>(crowd)) : 0.0f;
    if (m_where == Where::Land) return groundAt(m_land.middle(x, y) + Vec3{sin(a) * r * 2.0f, 0, cos(a) * r * 2.0f});
    const Vec3 middle = m_place.at(x, y), aside = middle + Vec3{sin(a) * r, 0, cos(a) * r};
    i32 cx, cy;
    m_place.cellAt(aside, cx, cy);
    return (cx == x && cy == y) || m_place.sees(middle + Vec3{0, 1, 0}, aside + Vec3{0, 1, 0}) ? aside : middle;
}
Vec3 Stage::aroundLeader(u32 index, f32 far) {
    const FrayMember* const lead = leading();
    const Vec3 from = lead ? lead->feet() : m_start;
    // From the front, in a loose bunch
    const f32 yaw = m_leader.camera.angles.yaw + 0.5f * sin(static_cast<f32>(m_frame % 97)), a = 2.4f * static_cast<f32>(index), r = 1.3f * sqrt(static_cast<f32>(index));
    for (u32 i = 0; i < 12; ++i) {
        const Vec3 way = Quat::fromAxisAngle({0, 1, 0}, yaw + (i % 2 ? 1.0f : -1.0f) * 0.5f * static_cast<f32>(i)).rotate({0, 0, -1}), at = from + way * far + Vec3{sin(a) * r, 0, cos(a) * r};
        if (m_where == Where::Land && !m_land.deep(at) && m_land.ready(at)) return groundAt(at);
        if (m_where == Where::Place && m_place.sees(from + Vec3{0, 1, 0}, at + Vec3{0, 1, 0})) return at;
    }
    return from;
}

void Stage::stats(Actor& actor, const JsonValue& m) {
    if (m["name"].isString()) actor.name = String(m["name"].asString());
    if (const JsonValue& s = m["spell"]; !s.isNull()) {
        actor.spell = Spell{};
        actor.spell.key = String(s["key"].asString()), actor.spell.color = colorOf(s["color"], 0xFFB050);
        actor.spell.speed = number(s, "speed", 16.0f), actor.spell.blast = number(s, "blast", 0.0f), actor.spell.own = s["own"].asBool();
    }
    FrayMember* const who = m_fray.find(actor.member);
    if (!who) return;
    who->skill = number(m, "skill", who->skill), who->sight = number(m, "sight", who->sight), who->keeps = number(m, "keeps", who->keeps);
    who->swift = number(m, "swift", who->swift), who->pace = number(m, "pace", who->pace), who->roams = number(m, "roams", who->roams);
    who->peaceful = m["peaceful"].asBool(who->peaceful);
    if (who->fighter && m["swift"].isNumber()) {
        const f32 share = who->swift / 3.2f;
        Fighter::Speeds usual;
        who->fighter->speeds.walk = usual.walk * share, who->fighter->speeds.run = usual.run * share, who->fighter->speeds.sprint = usual.sprint * share;
    }
}

void Stage::dress(Actor& actor, const JsonValue& m) {
    const JsonValue& arms = m["arms"];
    if (!arms.isObject() || !actor.human() || !actor.member) return;
    const medieval::Weapon weapon = medieval::weaponNamed(arms["weapon"].asString("fists"));
    actor.fighter.equip(m_armory.arms(weapon, medieval::offHandNamed(arms["other"].asString()), colorOf(arms["magic"], 0), colorOf(arms["shield"], 0)));
}

bool Stage::bring(const JsonValue& m, bool ofParty, Vec3 at, f32 yaw) {
    remove(m["id"].asString());
    Look& look = lookOf(m);
    if (!look.made) make(look);
    m_actors.push(makeUnique<Actor>());
    Actor& actor = *m_actors.back();
    actor.id = String(m["id"].asString()), actor.look = &look;
    const f32 size = number(m, "size", 1.0f);
    const u32 side = ofParty ? u32(Party) : static_cast<u32>(whole(m, "side", Foes));
    ecs::World& world = m_engine->world();
    if (m["ride"].asBool()) { // an animal with a saddle: it waits
        actor.creature.create(*m_engine, look.creature, at + Vec3{0, 0.1f, 0}, yaw, size);
        actor.mount.create(actor.creature);
        m_leader.mounts.push(&actor.mount);
        actor.name = String(m["name"].asString());
        return true;
    }
    if (look.folk) {
        const JsonValue& arms = m["arms"];
        const medieval::Weapon weapon = medieval::weaponNamed(arms["weapon"].asString("fists"));
        actor.fighter.create(*m_engine, look.person, m_armory.arms(weapon, medieval::offHandNamed(arms["other"].asString()), colorOf(arms["magic"], 0), colorOf(arms["shield"], 0)), at + Vec3{0, 0.05f, 0}, yaw, size);
        actor.fighter.speeds.runCost = 0.0f;
        actor.member = m_fray.add(actor.fighter, side);
    } else {
        actor.creature.create(*m_engine, look.creature, at + Vec3{0, 0.05f, 0}, yaw, size);
        actor.member = m_fray.add(actor.creature, side);
    }
    FrayMember& who = *m_fray.find(actor.member);
    if (side == Others) who.peaceful = true;
    actor.talks = m["talks"].asBool();
    stats(actor, m);
    who.health = saturate(number(m, "health", 1.0f));
    if (who.fighter) who.fighter->health = 100.0f * who.health;
    if (side == Foes) {
        world.add(who.entity(), HealthBar{.offset = {0, 0.55f * who.tall() + 0.3f, 0}, .width = clamp(0.7f * size, 0.6f, 2.0f), .name = actor.name, .whenHurt = !m["boss"].asBool(), .farthest = 24.0f});
        world.add(who.entity(), Health{who.health, 1.0f});
    }
    if (m["asleep"].asBool() && who.fighter) who.sight = 4.0f;
    if (who.health <= 0.0f) who.health = 0.01f, m_fray.wound(who.id, 0.0f);
    return true;
}

void Stage::remove(StringView id) {
    for (u32 i = 0; i < m_actors.size(); ++i) {
        Actor& a = *m_actors[i];
        if (a.id != id) continue;
        if (m_leader.mount() == &a.mount) m_leader.getOff();
        for (u32 k = m_leader.mounts.size(); k-- > 0;) {
            if (m_leader.mounts[k] == &a.mount) m_leader.mounts[k] = m_leader.mounts.back(), m_leader.mounts.pop();
        }
        if (a.member) m_fray.remove(a.member);
        a.fighter.destroy(), a.creature.destroy();
        for (u32 k = i + 1; k < m_actors.size(); ++k) m_actors[k - 1] = move(m_actors[k]);
        m_actors.pop();
        return;
    }
}

void Stage::unspot(StringView id) {
    for (u32 i = 0; i < m_spots.size(); ++i) {
        if (m_spots[i].id != id) continue;
        if (!m_spots[i].shown.isNull()) m_engine->world().destroy(m_spots[i].shown);
        if (m_spots[i].glint != render::kInvalidEffect) m_engine->effects().stop(m_spots[i].glint);
        m_spots[i] = move(m_spots.back()), m_spots.pop();
        return;
    }
}

// All of them, in the order in which they walk; those who are there already stay where they are
void Stage::party(const JsonValue& m) {
    const String led(m["led"].asString());
    Array<String> kept;
    for (const JsonValue& one : m["members"].items()) kept.push(String(one["id"].asString()));
    for (u32 i = m_party.size(); i-- > 0;) {
        const Actor* const a = actorOf(m_party[i]);
        bool stays = false;
        for (const String& id : kept) stays |= a && a->id == id;
        if (!stays && a) remove(String(a->id).view());
    }
    m_party.clear();
    u32 index = 0;
    u32 lead = 0;
    if (m_where == Where::Land) m_start = groundAt(m_start);
    for (const JsonValue& one : m["members"].items()) {
        const StringView id = one["id"].asString();
        Actor* actor = find(id);
        const FrayMember* const there = actor ? m_fray.find(actor->member) : nullptr;
        const bool changed = actor && !(actor->look->key == one["look"].asString());
        if (!there || changed) {
            const FrayMember* const front = m_party.empty() ? leading() : m_fray.find(m_party[0]);
            const f32 a = 1.3f * static_cast<f32>(index);
            Vec3 at = there ? there->feet() : front ? front->feet() + Vec3{sin(a), 0, cos(a)} : m_start + Quat::fromAxisAngle({0, 1, 0}, m_startYaw).rotate({index ? (index % 2 ? 0.75f : -0.75f) : 0.0f, 0, 0.9f * static_cast<f32>((index + 1) / 2)});
            const f32 yaw = there ? there->fighter->person.yaw : m_startYaw;
            if (m_where == Where::Land) at = groundAt(at) + Vec3{0, 0.1f, 0};
            const bool wasLed = there && there->led;
            bring(one, true, at, yaw);
            actor = find(id);
            if (wasLed) lead = actor->member;
        } else stats(*actor, one), dress(*actor, one);
        FrayMember& who = *m_fray.find(actor->member);
        who.place = index > 0 ? index - 1 : 0;
        m_party.push(actor->member);
        if (led == id && !who.down) lead = who.id;
        ++index;
    }
    const FrayMember* const now = leading();
    if (!now || now->down || (lead && m["force"].asBool())) {
        if (!lead && !m_party.empty()) lead = m_party[0];
        if (lead) m_leader.lead(lead), m_leader.camera.angles.yaw = m_startYaw;
    }
    for (const u32 id : m_party) {
        FrayMember* const who = m_fray.find(id);
        if (!who->led) who->leader = m_leader.led();
    }
    m_wantsMouse = true, m_ready = true;
}

// To sea, where there is some near; or ashore again
void Stage::sail(bool out) {
    FrayMember* const lead = leading();
    if (!lead || m_where != Where::Land || out == m_voyage.sails()) return;
    Vec3 at;
    f32 yaw = 0.0f;
    if (out) {
        if (!m_land.harbor(lead->feet(), at, yaw)) return say("{\"say\":\"sails\",\"on\":false,\"why\":\"water\"}");
        if (!m_shipKit) {
            m_shipKit = makeUnique<seafaring::ShipKit>();
            if (!m_shipKit->make(*m_engine)) return;
        }
        m_leader.getOff();
        m_land.shores(false);
        const seafaring::ShipLook look = seafaring::navyLook();
        m_voyage.create(*m_engine, *m_shipKit, at + Vec3{0, 0.1f, 0}, yaw, look);
        m_voyage.wind = 14.0f;
        m_voyage.board(m_fray, m_party);
        m_leader.room = 8.0f, m_leader.camera.angles.yaw = yaw;
    } else {
        if (!m_land.landing(m_voyage.ship.place().translation, at)) return say("{\"say\":\"sails\",\"on\":true,\"why\":\"land\"}");
        m_voyage.destroy();
        m_land.shores(true);
        u32 index = 0;
        for (const u32 id : m_party) {
            FrayMember& who = *m_fray.find(id);
            who.fighter->person.teleport(groundAt(at + Vec3{static_cast<f32>(index % 2) * 1.4f, 0, static_cast<f32>(index / 2) * 1.4f}) + Vec3{0, 0.2f, 0}, 0.0f);
            who.leader = who.led ? 0 : m_leader.led();
            ++index;
        }
        m_leader.room = 3.4f;
    }
    m_leader.camera.jump(leading()->feet());
    say("{\"say\":\"sails\",\"on\":%s}", out ? "true" : "false");
}

// --- What happens --------------------------------------------------------------------------------------------------------------------

f32 Stage::worth(const Strike& s) {
    const Actor* const by = actorOf(s.by);
    const Actor* const to = actorOf(s.to);
    if (!to) return -1.0f;
    m_engine->effects().play(m_blood, s.at);
    m_engine->playAt(s.at, m_thud, s.heavy ? 0.9f : 0.7f, s.heavy ? 0.85f : 1.0f);
    if (to->member == m_leader.led()) m_leader.shake.add(s.heavy ? 0.5f : 0.3f);
    if (m_ownRules) {
        const FrayMember& who = *m_fray.find(s.to);
        const f32 much = s.worth * (s.heavy ? 1.6f : 1.0f) / (who.side == Party ? 9.0f : 3.0f);
        m_engine->overlay().note(s.at + Vec3{0, 0.4f, 0}, String::format("%u", static_cast<u32>(much * 100.0f)).view(), {.color = ui::Color::hex(who.side ? 0xFFE28A : 0xFF7A66)});
        return much;
    }
    const String spell = s.spell >= 0 && static_cast<u32>(s.spell) < m_spells.size() ? quoted(m_spells[static_cast<u32>(s.spell)].view()) : String();
    say("{\"say\":\"strike\",\"by\":\"%s\",\"to\":\"%s\",\"heavy\":%s,\"behind\":%s,\"worth\":%.2f,\"shot\":%s,\"spell\":\"%s\"}", by ? quoted(by->id.view()).cStr() : "", quoted(to->id.view()).cStr(), s.heavy ? "true" : "false", s.behind ? "true" : "false", static_cast<f64>(s.worth), s.spell >= 0 ? "true" : "false", spell.cStr());
    return 0.0f; // the app knows how much that hurts
}

void Stage::falls(FrayMember& who, const Strike&) {
    const Actor* const a = actorOf(who.id);
    m_engine->world().remove<HealthBar>(who.entity());
    if (a) say("{\"say\":\"fell\",\"id\":\"%s\"}", quoted(a->id.view()).cStr());
    if (who.id != m_leader.led()) return;
    m_leader.getOff();
    m_leader.leadNext(m_party);
}

void Stage::stopped(const Strike& s, bool parried) {
    m_engine->effects().play(m_clash, s.at);
    m_engine->playAt(s.at, m_clang, parried ? 1.0f : 0.6f, parried ? 1.3f : 0.9f);
    const Actor* const by = actorOf(s.by);
    const Actor* const to = actorOf(s.to);
    if (by && to) say("{\"say\":\"%s\",\"by\":\"%s\",\"id\":\"%s\"}", parried ? "parried" : "blocked", quoted(by->id.view()).cStr(), quoted(to->id.view()).cStr());
}

void Stage::wakes(FrayMember& who) {
    if (const Actor* const a = actorOf(who.id)) say("{\"say\":\"wakes\",\"id\":\"%s\"}", quoted(a->id.view()).cStr());
}

void Stage::shoots(FrayMember& by, FrayMember* to) {
    const Actor* const actor = actorOf(by.id);
    if (!actor) return;
    const Spell& spell = actor->spell;
    const bool bow = by.fighter && by.fighter->arms().bow && spell.key.empty();
    if (by.led && !to) to = m_leader.meant();
    const Actor* const target = to ? actorOf(to->id) : nullptr;
    if (!bow) {
        m_engine->playAt(by.middle(), m_cast, 0.6f, 1.2f);
        if (!spell.key.empty() || by.led) say("{\"say\":\"cast\",\"by\":\"%s\",\"to\":\"%s\",\"spell\":\"%s\"}", quoted(actor->id.view()).cStr(), target ? quoted(target->id.view()).cStr() : "", quoted(spell.key.view()).cStr());
        if (spell.own || (spell.key.empty() && by.led)) return void(m_engine->effects().play(m_heal, by.middle()));
    }
    Shot shot;
    shot.by = by.id;
    shot.at = by.fighter ? by.fighter->castsFrom() : by.creature->mouth();
    const Vec3 at = by.led ? m_leader.aim() : to ? to->middle() : shot.at + by.facing() * 10.0f, off = at - shot.at;
    const f32 far = max(length(off), 0.1f), speed = bow ? 30.0f : spell.speed;
    shot.velocity = off * (speed / far);
    u32 name = 0;
    while (name < m_spells.size() && !(m_spells[name] == spell.key)) ++name;
    if (name == m_spells.size()) m_spells.push(spell.key);
    shot.spell = static_cast<i32>(name);
    if (bow) {
        shot.gravity = 6.0f, shot.velocity.y += 0.5f * shot.gravity * far / speed, shot.sticks = true;
        MeshRenderer arrow(m_armory.arrow, m_armory.steel);
        arrow.materials.pushAll(m_armory.wood, m_armory.color(0xD8D2C0));
        shot.shown = m_engine->world().create(LocalTransform{Transform::fromTranslation(shot.at)}, move(arrow));
        m_engine->playAt(shot.at, m_twang, 0.6f);
    } else {
        shot.blast = spell.blast, shot.stopped = false, shot.radius = 0.16f;
        if (to && !by.led) shot.seeks = to->id;
        // A ball of its own light
        const LinearColor color = colorFromHex(spell.color);
        const Entity ball = m_build.decor(shot.at, m_build.sphere(0.13f), m_build.glow(spell.color, 5200.0f));
        LightSource light;
        light.light.color = color, light.light.range = 6.0f, light.light.intensity = 320.0f, light.light.castShadows = false;
        m_engine->world().add(ball, light);
        shot.shown = ball;
        render::EffectDesc& trail = m_bolt;
        shot.trail = m_engine->effects().play(trail, shot.at);
    }
    m_fray.shoot(shot);
}

void Stage::ends(const Shot& shot, Vec3 at) {
    if (shot.sticks) return;
    m_engine->effects().play(m_burst, at);
    if (shot.blast > 0.0f) m_leader.shake.add(0.3f, at, m_engine->world().get<LocalTransform>(m_eye)->value.translation, 14.0f);
}

bool Stage::sees(Vec3 from, Vec3 to) const { return m_where == Where::Place ? m_place.sees(from, to) : FrayRules::sees(from, to); }
Vec3 Stage::way(const FrayMember& who, Vec3 from, Vec3 to) { return m_where == Where::Place ? m_place.way(who.id, from, to, min(who.radius(), 0.6f)) : to; }

// --- Each frame ----------------------------------------------------------------------------------------------------------------------

void Stage::controls(f32 dt) {
    Leader::Wish& wish = m_leader.wish;
    if (m_scripted) {
        wish.move = m_scriptMove, wish.look = m_scriptLook * dt, wish.crouch = m_crouches;
        wish.attack = m_scriptAttack && m_frame % 34 == 0;
        if (m_voyage.sails()) m_helm = m_scriptMove, wish.move = {};
        return;
    }
    if (m_paused || !m_ready) {
        wish = {}, m_helm = {};
        return;
    }
    const input::InputSystem& input = m_engine->input();
    const auto pressed = [&](Button b) { return m_buttons[b]->pressed(); };
    Vec2 turn = m_turn->vector() * (2.8f * dt);
    if (m_captured) turn += Vec2{input.value(Control::mouse(MouseControl::DeltaX)), -input.value(Control::mouse(MouseControl::DeltaY))} * 0.0024f;
    turn += Vec2{input.value(Control::touch(input::TouchControl::PanX)), -input.value(Control::touch(input::TouchControl::PanY))} * 0.004f;
    wish.look = Vec2{-turn.x, m_inverted ? -turn.y : turn.y} * m_sensitivity;
    wish.move = m_move->vector();
    wish.sprint = m_buttons[Sprint]->down(), wish.block = m_buttons[Block]->down();
    if (pressed(Crouch)) m_crouches = !m_crouches;
    if (wish.sprint || pressed(Jump)) m_crouches = false;
    wish.crouch = m_crouches;
    wish.attack |= pressed(Attack), wish.heavy |= pressed(Heavy), wish.thrust |= pressed(Thrust), wish.dodge |= pressed(Dodge), wish.jump |= pressed(Jump), wish.cast |= pressed(Cast);
    if (pressed(Next) || pressed(Before)) m_leader.getOff(), m_leader.leadNext(m_party, pressed(Next) ? 1 : -1);
    if (pressed(Sail) && m_where == Where::Land) say("{\"say\":\"sail\",\"on\":%s}", m_voyage.sails() ? "false" : "true");
    FrayMember* const lead = leading();
    if (lead && pressed(Whistle)) {
        // The horse comes from behind, where nobody looks
        for (UniquePtr<Actor>& a : m_actors) {
            if (a->member || m_leader.mount()) continue;
            if (distance(a->creature.feet(), lead->feet()) > 12.0f) bring(*a, {1.5f, 0, 7.0f});
            a->comes = true, a->waited = 0.0f;
            break;
        }
    }
    if (m_voyage.sails()) {
        const bool steers = m_voyage.helmsman() == m_leader.led();
        m_helm = steers ? wish.move : Vec2{};
        if (steers) wish.move = {};
        if (pressed(Use) && lead) {
            if (m_voyage.inWater(*lead)) m_voyage.climb(*lead);
            else if (steers) m_voyage.leaveHelm();
            else if (m_voyage.nearHelm(*lead)) m_voyage.takeHelm(*lead);
        }
        return;
    }
    if (!pressed(Use)) return;
    if (m_leader.mount()) wish.mount = true;
    else if (!m_focus.empty()) {
        if (lead && lead->fighter) say("{\"say\":\"use\",\"what\":\"%s\"}", quoted(m_focus.view()).cStr());
    } else if (m_leader.mountNear()) wish.mount = true;
}

// What stands in front of the leader and can be used, or spoken with, or helped up
void Stage::focus() {
    const FrayMember* const lead = leading();
    String best;
    if (lead && !m_voyage.sails() && !m_leader.mount()) {
        f32 nearest = 1e9f;
        const Vec3 feet = lead->feet(), ahead = Quat::fromAxisAngle({0, 1, 0}, m_leader.camera.angles.yaw).rotate({0, 0, -1});
        const auto offer = [&](StringView kind, const String& id, const String& label, Vec3 at, f32 reach) {
            const Vec3 to{at.x - feet.x, 0, at.z - feet.z};
            const f32 far = length(to), cost = far * (1.6f - 0.6f * (far > 0.1f ? dot(to, ahead) / far : 1.0f));
            if (far > reach || cost >= nearest) return;
            nearest = cost, best = String::format("%.*s:%s", static_cast<int>(kind.size()), kind.data(), id.cStr()), m_focusAt = at, m_focusLabel = label;
        };
        for (const Spot& spot : m_spots) offer("spot", spot.id, spot.label, spot.at + Vec3{0, m_where == Where::Land ? 2.2f : 1.0f, 0}, spot.reach);
        for (const UniquePtr<Actor>& a : m_actors) {
            const FrayMember* const who = m_fray.find(a->member);
            if (!who || who == lead) continue;
            if (who->side == Party && who->down) offer("who", a->id, String::format("Help %s up", a->name.cStr()), who->feet() + Vec3{0, 0.8f, 0}, 2.0f);
            else if (who->side == Others && a->talks && !who->down) offer("who", a->id, a->name, who->feet() + Vec3{0, who->tall() + 0.35f, 0}, 2.7f);
        }
    }
    if (best == m_focus) return;
    m_focus = move(best);
    say("{\"say\":\"focus\",\"what\":\"%s\"}", quoted(m_focus.view()).cStr());
}

void Stage::tell(const Actor& actor, i32 x, i32 y) { say("{\"say\":\"cell\",\"id\":\"%s\",\"x\":%d,\"y\":%d,\"led\":%s}", quoted(actor.id.view()).cStr(), x, y, actor.member == m_leader.led() ? "true" : "false"); }

void Stage::report(f32 dt) {
    if (const Actor* const a = actorOf(m_leader.led()); a && !(a->id == m_led)) {
        m_led = a->id;
        say("{\"say\":\"led\",\"id\":\"%s\"}", quoted(m_led.view()).cStr());
    }
    m_sinceReport += dt;
    for (UniquePtr<Actor>& a : m_actors) {
        const FrayMember* const who = m_fray.find(a->member);
        if (!who || (m_sinceReport < 0.2f && !who->led)) continue;
        i32 x, y;
        cellOf(who->feet(), x, y);
        if (x == a->x && y == a->y) continue;
        // Whoever is in the air has not set foot there: that is how one clears a trap
        if (m_where == Where::Place && who->fighter && !who->down && !who->fighter->person.grounded()) continue;
        a->x = x, a->y = y;
        tell(*a, x, y);
    }
    if (m_sinceReport < 0.2f) return;
    m_sinceReport = 0.0f;
    if (const FrayMember* const lead = leading(); lead && lead->fighter) {
        const Vec3 at = lead->feet();
        const f32 cell = m_where == Where::Land ? places::kTile : places::kCell;
        say("{\"say\":\"pose\",\"x\":%.2f,\"y\":%.2f,\"yaw\":%.2f,\"wind\":%.2f,\"fight\":%s,\"rides\":%s,\"wet\":%u}", static_cast<f64>(at.x / cell), static_cast<f64>(at.z / cell), static_cast<f64>(m_leader.camera.angles.yaw), static_cast<f64>(lead->fighter->stamina), m_fray.fighting(Party) ? "true" : "false", m_leader.mount() ? "true" : "false", m_voyage.overboard());
    }
}

void Stage::onUpdate(Engine& engine, f64 delta) {
    const f32 dt = static_cast<f32>(delta);
    ++m_frame;
    // The script speaks for the app
    if (m_wait > 0) --m_wait;
    while (m_wait == 0 && m_line < m_script.size()) {
        const StringView line = m_script[m_line++].view();
        if (line[0] == '#') continue;
        if (line.startsWith("wait ")) {
            for (u32 i = 5; i < line.size(); ++i) m_wait = m_wait * 10 + static_cast<u32>(line[i] - '0');
            break;
        }
        obey(line);
    }
    // New bodies take a moment each: not all in one frame
    String text;
    while (platform::nextHostMessage(text)) m_waiting.push(text);
    u32 done = 0;
    u32 before = 0;
    for (const UniquePtr<Look>& look : m_looks) before += look->made;
    for (; done < m_waiting.size(); ++done) {
        u32 now = 0;
        for (const UniquePtr<Look>& look : m_looks) now += look->made;
        if (now > before) break;
        obey(m_waiting[done].view());
    }
    if (done > 0) {
        for (u32 i = done; i < m_waiting.size(); ++i) m_waiting[i - done] = move(m_waiting[i]);
        m_waiting.resize(m_waiting.size() - done);
    }

    controls(dt);
    if (m_where == Where::Land) {
        const FrayMember* const lead = leading();
        const Vec3 at = lead ? lead->feet() : m_start;
        m_land.update(at, dt);
        for (i32 x, y; m_land.asks(x, y);) say("{\"say\":\"chunk\",\"x\":%d,\"y\":%d}", x, y);
        if (!m_ready && m_land.ready(m_start)) m_ready = true, m_start = groundAt(m_start), say("{\"say\":\"stands\"}"); // now the party can come
    } else if (m_where == Where::Place) {
        Array<Vec3> walkers;
        for (const UniquePtr<FrayMember>& who : m_fray.members()) {
            if (!who->down) walkers.push(who->feet());
        }
        m_place.update(dt, walkers, leading() ? leading()->feet() : m_start);
        if (!m_ready) m_ready = true, say("{\"say\":\"stands\"}");
    }
    if (!leading()) return;
    m_leader.update(dt);
    m_fray.update(dt);
    m_voyage.update(dt);
    const Vec3 at = leading()->feet();
    Array<String> gone;
    for (UniquePtr<Actor>& a : m_actors) {
        if (!a->member) {
            a->creature.update(dt);
            continue;
        }
        FrayMember* const who = m_fray.find(a->member);
        if (!who) continue;
        if (who->down && who->side != Party) {
            if ((a->gone += dt) > 8.0f) gone.push(a->id);
            continue;
        }
        // Nobody of the party is left behind
        if (who->side == Party && !who->led && !who->down && !m_voyage.sails() && distance(who->feet(), at) > (m_where == Where::Land ? 38.0f : 45.0f)) {
            const Vec3 back = Quat::fromAxisAngle({0, 1, 0}, m_leader.camera.angles.yaw).rotate({who->place % 2 ? 1.0f : -1.0f, 0, 5.0f});
            const Vec3 to = m_where == Where::Land ? groundAt(at + back) : m_place.sees(at + Vec3{0, 1, 0}, at + back + Vec3{0, 1, 0}) ? at + back : at;
            who->fighter->person.teleport(to + Vec3{0, 0.1f, 0}, m_leader.camera.angles.yaw);
        }
    }
    for (const String& id : gone) say("{\"say\":\"gone\",\"id\":\"%s\"}", quoted(id.view()).cStr()), remove(id.view());
    if (!m_lamp.isNull()) engine.world().getMut<LocalTransform>(m_lamp)->value.translation = at + Vec3{0, 2.3f, 0} + leading()->facing() * -0.4f;
    focus();
    report(dt);
}

// Puts an animal somewhere else, seen from the leader: right, up and back
void Stage::bring(Actor& animal, Vec3 to) {
    const f32 yaw = m_leader.camera.angles.yaw, size = animal.creature.size();
    animal.creature.destroy();
    animal.creature.create(*m_engine, animal.look->creature, groundAt(leading()->feet() + Quat::fromAxisAngle({0, 1, 0}, yaw).rotate(to)) + Vec3{0, 0.1f, 0}, yaw, size);
}

void Stage::step(f32 dt) {
    if (!leading()) return;
    m_voyage.step(dt, m_helm);
    m_leader.step(dt);
    // Whoever was whistled for comes up beside them
    for (UniquePtr<Actor>& a : m_actors) {
        if (a->member || !a->comes) continue;
        const Vec3 off = leading()->feet() - a->creature.feet(), flat{off.x, 0, off.z};
        const f32 far = length(flat);
        // Near enough for Mount::reachable, with some to spare
        if (m_leader.mount() || far < a->creature.radius() + 1.3f || far > 40.0f) a->comes = false;
        // Friends stand in its way: it comes up in front instead
        if (a->comes && (a->waited += dt) > 4.0f) bring(*a, {0.9f, 0, -1.3f}), a->comes = false;
        a->creature.walk(a->comes ? flat * (min(far * 1.5f, 6.0f) / far) : Vec3{}, atan2(-off.x, -off.z), dt);
    }
    m_fray.step(dt);
}

void Stage::follow(f32 dt) {
    if (!leading()) return;
    m_fray.late();
    LocalTransform& eye = *m_engine->world().getMut<LocalTransform>(m_eye);
    eye.value = m_leader.follow(dt);
    if (!m_falling.isNull()) m_engine->world().getMut<LocalTransform>(m_falling)->value.translation = places::weatherAbove(eye.value.translation, m_leader.camera.ahead());
    if (m_high) eye.value = Transform{leading()->feet() + Vec3{0, 34, 26}, Quat::fromAxisAngle({1, 0, 0}, -0.92f), Vec3{1.0f}};
}

void Stage::onUi(Engine& engine, ui::Context& ui) {
    if (m_paused || !leading()) return;
    const platform::Extent2D size = platform::windowFramebufferSize(platform::windowAt(0));
    const Vec2 screen{static_cast<f32>(size.width), static_cast<f32>(size.height)};
    const auto write = [&](Vec3 at, StringView text) {
        Vec2 pixel;
        if (engine.pixelOf(at, pixel)) ui::drawLabel(ui.background(), *ui.fontFamily(), pixel, 26.0f * screen.y / 1080.0f, text, ui::Color::hex(0xFFF3D6), ui::TextAlign::Center);
    };
    if (!m_focus.empty()) write(m_focusAt, String::format("E   %s", m_focusLabel.cStr()).view());
    else if (const Mount* const near = m_leader.mountNear()) write(near->animal()->middle() + Vec3{0, 1.2f, 0}, "E   Ride");
    if (m_voyage.sails()) {
        const FrayMember& lead = *leading();
        const Vec3 over = lead.feet() + Vec3{0, 2.2f, 0};
        if (m_voyage.inWater(lead)) write(over, m_voyage.reachable(lead) ? "E   Climb aboard" : "Swim to the ship");
        else if (m_voyage.helmsman() != lead.id && m_voyage.nearHelm(lead)) write(over, "E   Take the helm");
    }
    // Where a shot would go
    if (const FrayMember& lead = *leading(); lead.fighter && lead.fighter->arms().bow) ui::drawLabel(ui.background(), *ui.fontFamily(), screen * 0.5f, 22.0f * screen.y / 1080.0f, "+", ui::Color::hex(0xFFFFFF, 170), ui::TextAlign::Center);
}

} // namespace adventures
