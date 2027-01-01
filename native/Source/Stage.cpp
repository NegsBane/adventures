#include "Stage.h"

#include <Nothonics/Core/Log.h>
#include <Nothonics/Core/String.h>
#include <Nothonics/Core/Hash.h>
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
constexpr f32 kPortraitLens = 0.45f; // radians from top to bottom, for looking at somebody
constexpr StringView kSaddle = "saddle"; // what E is for beside a horse
enum Button : u32 { Attack, Heavy, Block, Dodge, Jump, Crouch, Sprint, Cast, Use, Next, Before, Whistle, Sail, Thrust };
constexpr f32 kHolds = 11.0f; // m from their post: so far those who defend a place go for a foe
enum Side : u32 { Party, Foes, Others, Allies }; // Allies: others who stand with the party, `defends`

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
    m_magic.create(engine);
    engine.renderer().settings.exposureCompensation = 0.5f;
    engine.renderer().settings.plantClearing = 3.2f; // in a wood, and on horseback under the crowns, the camera sees past what hangs before it
    m_sun = engine.world().create(LocalTransform{}, SunLight{});
    m_eye = engine.world().create(LocalTransform{Transform::fromTranslation({0, 2, 6})}, CameraView{});
    if (!m_things.make(engine)) return false;
    m_armory.create(engine, &m_placeKit.library);
    m_placeKit.create(engine), m_wardrobe.create(engine);
    using namespace basics;
    m_blood = makeHit(), m_clash = makeClash(), m_glitter = makeGlitter(), m_heal = makeSparkle();
    m_swing = makeWhoosh(0.24f, 3), m_thud = makeThud(5), m_clang = makeClang(1.0f, 7), m_twang = makeTwang(1.0f, 9), m_cast = makeWhoosh(0.5f, 8);
    m_fray.create(engine, *this, 11);
    m_fray.befriend(Party, Others), m_fray.befriend(Foes, Others), m_fray.befriend(Party, Allies), m_fray.befriend(Others, Allies);
    m_leader.create(engine, m_fray), m_guide.create(engine);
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

// Whether a new place has all its models: then the party can come. The app hears how much is on its way, from the frame in
// which the place was told, and shows a curtain until nothing is: the ground is there as far as one sees, with what grows on
// it, the party stands on it and is dressed, and the camera has been behind them for some frames.
bool Stage::arrived(f32 dt) {
    if (!m_curtain) return true;
    m_arriving += dt;
    const bool late = m_arriving > 60.0f; // a bad line should not keep anybody out forever
    // The first frames only find out what is needed
    const u32 models = m_placeKit.library.waiting() + m_placeKit.library.painting() + (m_arriving < 0.1f || !m_engine->assets().downloads().finished() ? 1 : 0);
    // Open country comes chunk by chunk, with the sea where none is yet, and plants grow patch by patch
    const u32 ground = m_where == Where::Land ? m_land.coming() + m_land.cover().growing() : m_where == Where::Place && !m_place.plan().inside ? m_cover.growing() + m_backdrop.coming() : 0u;
    const u32 rest = models + ground + m_wardrobe.waiting();
    m_settled = leading() && rest == 0 ? m_settled + 1 : 0;
    const u32 left = late ? 0 : rest + (m_settled < kSettled ? 1 : 0);
    if (left != m_left) m_left = left, say("{\"say\":\"loading\",\"left\":%u}", left);
    m_curtain = left > 0;
    if (!m_curtain) m_fray.frozen = m_paused;
    if (!m_curtain && m_scripted) NT_LOG_INFO("Stage", "The curtain goes in frame %u, after %.2f s", m_frame, static_cast<f64>(m_arriving));
    return late || models == 0;
}

void Stage::clearStage() {
    m_voyage.destroy(), m_embarks = false;
    m_leader.leave();
    m_led = {};
    m_fray.clear(), m_magic.clear();
    for (UniquePtr<Actor>& a : m_actors) {
        a->fighter.destroy(), a->creature.destroy();
        if (!a->wagon.isNull() && m_engine->world().alive(a->wagon)) m_engine->world().destroyRecursive(a->wagon);
    }
    m_actors.clear(), m_party.clear(), m_motions.clear(), m_roster.clear(), m_calm = 0.0f;
    m_redress = 0, m_redressed = nullptr, forgetLooks();
    while (!m_spots.empty()) unspot(String(m_spots.back().id).view());
    m_wildlife.clear(), m_cover.clear();
    m_backdrop.clear(), m_place.clear(), m_land.clear();
    m_engine->overlay().clear(), forgetFloats(), forgetWays();
    if (!m_lamp.isNull()) m_engine->world().destroy(m_lamp), m_lamp = {};
    if (!m_falling.isNull()) m_engine->world().destroy(m_falling), m_falling = {};
    m_focus = {}, m_crouches = false, m_ready = false, m_curtain = true, m_arriving = 0.0f;
    m_fray.frozen = !m_scripted; // whoever waits outside does not strike while nobody can see them
    m_left = 0, m_settled = 0; // the new place says at once how much of it is on its way
    if (m_scripted) NT_LOG_INFO("Stage", "Another place in frame %u", m_frame);
    m_leader.room = 3.4f, m_portrait = false, m_portraitOf = {}, m_portraitNow = {};
}

void Stage::onStop(Engine&) {
    clearStage();
    m_build.stop();
}

void Stage::onEvent(Engine&, const platform::Event& event) {
    if (event.type == platform::EventType::MouseButtonDown && !m_captured && m_wantsMouse && !m_paused && !m_portrait) { // browsers want a click
        m_buttons[Attack]->waitForRelease(), m_buttons[Block]->waitForRelease(), m_buttons[Heavy]->waitForRelease(); // it is no blow
        return capture(true);
    }
    if (event.type == platform::EventType::CursorLockLost || event.type == platform::EventType::FocusLost) capture(false); // a dialog has the keyboard: the mouse has to go along
}

void Stage::capture(bool on) {
    if (on == m_captured || m_scripted) return;
    m_captured = on;
    if (on) m_since = 0.0f;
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
        // At sea they come over the rail, and stay aboard
        const bool boards = m_voyage.sails() && m["near"].isNumber();
        bring(m, false, (boards ? m_voyage.rail(crowd) : spotFor(m, crowd)) + Vec3{number(m, "dx", 0), 0, number(m, "dy", 0)}, m["yaw"].isNumber() ? number(m, "yaw", 0) : static_cast<f32>(crowd) * 1.7f);
        if (const Actor* const a = boards ? find(m["id"].asString()) : nullptr; a && a->member) m_voyage.receive(a->member);
    } else if (what == "stats") {
        if (Actor* const a = find(m["id"].asString())) stats(*a, m), dress(*a, m);
    } else if (what == "health") {
        Actor* const a = find(m["id"].asString());
        // Somebody of the party who is not on the stage keeps it for when they come; whoever is down now lies there (Company.cpp)
        FrayMember* const who = !a ? nullptr : a->away ? fallen(*a, number(m, "health", a->health)) : m_fray.find(a->member);
        if (!who) return;
        const f32 left = number(m, "health", who->health);
        if (left > who->health && !who->down && left > 0.0f) m_engine->effects().play(m_heal, who->middle());
        if (left <= 0.0f) m_fray.wound(who->id, 0.0f, -who->facing());
        else if (who->down) {
            m_fray.heal(who->id, left), a->gone = 0.0f;
            if (who->side == Allies) bar(*a, false); // helped up
        }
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
        // A town or a dungeon of open country is entered where its gate is seen: before its front, and only from near there
        if (const JsonValue& at = m["at"]; m_where == Where::Land && at.isArray()) m_land.door(static_cast<i32>(at[0u].asInt()), static_cast<i32>(at[1u].asInt()), spot.at, spot.reach);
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
    else if (what == "cell" && m_where == Where::Place) {
        if (m["level"].isNumber()) m_place.raise(static_cast<u32>(whole(m, "x")), static_cast<u32>(whole(m, "y")), whole(m, "level"));
        // Something solid: whoever stands there steps aside first. Not for a chest that opens: whoever opens it stands before it
        const u32 was = m_place.plan().at(static_cast<i32>(whole(m, "x")), static_cast<i32>(whole(m, "y")));
        if (const u32 kind = places::placeCell(m["kind"].asString()); !places::walkable(kind) && !places::sameThing(was, kind)) m_fray.makeWay(m_place.at(whole(m, "x"), whole(m, "y")), {0.5f * places::kCell, 0.5f * places::kCell});
        m_place.change(static_cast<u32>(whole(m, "x")), static_cast<u32>(whole(m, "y")), places::placeCell(m["kind"].asString()), m["under"].asString().empty() ? 0u : places::placeCell(m["under"].asString()));
        m_cover.renew(m_place.at(whole(m, "x"), whole(m, "y")), 3.6f); // other plants grow there now, or none
    }
    else if (what == "cell" && m_where == Where::Land) m_land.put(whole(m, "x"), whole(m, "y"), m["kind"].asString().empty() ? 0u : places::placeCell(m["kind"].asString()));
    else if (what == "marks") {
        Array<places::Place::Mark> marks;
        for (const JsonValue& one : m["cells"].items()) { // [x, y, color], then what is planned there, and how far the work on it is
            const StringView planned = one[3u].asString();
            marks.push(places::Place::Mark{static_cast<i32>(one[0u].asInt()), static_cast<i32>(one[1u].asInt()), colorOf(one[2u], 0xFFD27A), planned.empty() ? 0u : places::placeCell(planned), one[4u].isNumber() ? static_cast<f32>(one[4u].asNumber()) : -1.0f});
        }
        if (m_where == Where::Place) m_place.mark(marks);
    } else if (what == "lock") m_place.lock(static_cast<u32>(whole(m, "x")), static_cast<u32>(whole(m, "y")), m["on"].asBool(true));
    else if (what == "move") {
        Actor* const a = find(m["id"].asString());
        if (!a || a->away) return;
        errand(*a, m); // walks somewhere by themselves, and works there
        if (!m["at"].isArray() && !m["near"].isNumber()) return;
        const Vec3 at = spotFor(m, static_cast<u32>(whole(m, "crowd")));
        if (a->human()) a->fighter.person.teleport(at, a->fighter.person.yaw);
        if (FrayMember* const who = m_fray.find(a->member)) {
            if (!who->goes) who->post = at;
            if (who->led) m_leader.camera.jump(at);
        }
    } else if (what == "lead") {
        if (Actor* const other = find(m["id"].asString()); other && other->away) { // not on the stage: takes the place of the one who is
            if (other->health > 0.0f) becomes(*other);
        } else if (const Actor* const a = find(m["id"].asString()); a && a->member != m_leader.led()) {
            if (const FrayMember* const who = m_fray.find(a->member); who && !who->down) m_leader.getOff(), m_leader.lead(a->member);
        }
    } else if (what == "pause") {
        m_paused = m["on"].asBool(true);
        m_fray.frozen = m_paused || (m_curtain && !m_scripted);
        if (m_paused) capture(false);
        else if (m["mouse"].asBool()) capture(true);
    } else if (what == "sail") sail(m["on"].asBool(true), static_cast<u32>(whole(m, "luck")), boatOf(m["ship"].asString()));
    else if (what == "sky") sky(m);
    else if (what == "watch") m_watched = m["on"].asBool(true); // for scripts
    else if (what == "memory") { // for scripts
        const render::MeshPool::Usage used = m_engine->scene().meshes().used();
        const places::Cover& cover = m_where == Where::Land ? m_land.cover() : m_cover; // the plants between the trees, and the animals
        say("{\"say\":\"memory\",\"vertices\":%u,\"indices\":%u,\"meshes\":%u,\"plants\":%u,\"plantTriangles\":%u,\"animals\":%u,\"instances\":%u}", used.vertices, used.indices, used.meshes, cover.shown(), cover.triangles(), m_wildlife.count(), m_engine->scene().instanceHighWater());
        const Array<render::MeshPool::Share> census = m_engine->scene().meshes().census();
        for (u32 i = 0; i < min(census.size(), static_cast<u32>(whole(m, "list"))); ++i) NT_LOG_INFO("Memory", "%7u vertices in %4u of %s", census[i].vertices, census[i].meshes, census[i].name.isEmpty() ? "(no name)" : census[i].name.cStr());
    }
    else if (what == "options") {
        m_sensitivity = number(m, "sensitivity", m_sensitivity), m_inverted = m["inverted"].asBool(m_inverted);
        if (const JsonValue& free = m["free"]; free.isArray()) {
            const auto part = [&](u32 i, f32 low, f32 high) { return clamp(static_cast<f32>(free[i].asNumber()), low, high); };
            m_free = {{part(0, 0.02f, 0.45f), part(1, 0.02f, 0.45f)}, {part(2, 0.55f, 0.98f), part(3, 0.5f, 0.98f)}};
        }
        if (m["volume"].isNumber()) m_engine->audio().setBusVolume(audio::kMasterBus, number(m, "volume", 1.0f));
        if (const StringView quality = m["quality"].asString(); !quality.empty()) {
            const f32 exposure = m_engine->renderer().settings.exposureCompensation, ev = m_engine->renderer().settings.manualEv100;
            const bool automatic = m_engine->renderer().settings.autoExposure;
            const render::ArtStyle style = m_engine->renderer().settings.style;
            render::RenderSettings& settings = m_engine->renderer().settings;
            settings = render::qualitySettings(quality == "low" ? render::QualityPreset::Low : quality == "medium" ? render::QualityPreset::Medium : quality == "ultra" ? render::QualityPreset::Ultra : render::QualityPreset::High, rhi::deviceInfo(m_engine->device()));
            settings.exposureCompensation = exposure, settings.manualEv100 = ev, settings.autoExposure = automatic, settings.style = style;
            m_scale.setMost(settings.renderScale);
            // Fewer plants between the trees and fewer animals on slow machines
            m_land.cover().density = m_cover.density = quality == "low" ? 0.45f : quality == "medium" ? 0.7f : 1.0f, m_wildlife.much = quality == "low" ? 0.6f : 1.0f;
            m_land.cover().renew(), m_cover.renew();
        }
        (void)render::findArtStyle(m["style"].asString(), m_engine->renderer().settings.style);
    } else if (what == "magic") { // a spell that the app has let happen: over those it names, around the caster, or ahead
        Actor* const a = find(m["id"].asString());
        FrayMember* const by = a ? m_fray.find(a->member) : nullptr;
        if (!by) return;
        const basics::SpellLook look{basics::spellKindNamed(m["kind"].asString()), colorFromHex(colorOf(m["color"], 0xFFB050))};
        if (by->fighter && by->fighter->cast()) a->shows = look, a->showing = 0.9f; // the gesture goes with it
        const StringView form = m["form"].asString();
        if (form == "wave") m_magic.wave(look, by->feet(), number(m, "reach", 6.0f));
        else if (form == "breath") m_magic.breathe(look, by->fighter ? by->fighter->castsFrom() : by->creature->mouth(), by->facing(), number(m, "reach", 9.0f));
        bool away = false, own = false; // somebody it is for is not on the stage: then it is seen over the caster, once
        for (const JsonValue& one : m["to"].items()) {
            const Actor* const t = find(one.asString());
            if (const FrayMember* const who = t ? m_fray.find(t->member) : nullptr) m_magic.bless(look, who->feet(), who->tall()), own |= t == a;
            else away = true;
        }
        if (away && !own) m_magic.bless(look, by->feet(), by->tall());
    } else if (what == "rules") {
        m_ownRules = m["own"].asBool(true);
        // For pictures: fewer plants between the trees, and animals that come nearer
        if (m["cover"].isNumber()) m_land.cover().density = m_cover.density = number(m, "cover", 1.0f), m_land.cover().renew(), m_cover.renew();
        m_wildlife.range = number(m, "wild", m_wildlife.range), m_wildlife.much = number(m, "animals", m_wildlife.much);
        m_metered = m["light"].asBool(m_metered); // the log says how bright each picture is: see shelter()
    }
    else if (what == "work") work(m); // Work.cpp: whoever is led swings at what is before them: a tree, a rock, a wall that is built
    else if (what == "throw") m_leader.wish.cast = m_ready && !m_paused; // the spell that is ready, as the key for it does
    else if (what == "float") floatText(m); // Floats.cpp: words that rise where the party has gained something
    else if (what == "guide") guide(m); // Ways.cpp: lights that lead somewhere
    else if (what == "walkalong") walkAlong(m); // Company.cpp: some of the party walk beside the leader for a while
    else if (what == "motion") { // for looking at a clip of recorded motion: somebody does it, over whatever else they do
        Actor* const a = find(m["id"].asString());
        if (!a || !a->human()) return;
        characters::Person& person = a->fighter.person;
        if (const StringView file = m["file"].asString(); !file.empty()) { // another file of motions than the pack's, for trying one out
            Array<u8> bytes;
            UniquePtr<characters::MotionSet> set = makeUnique<characters::MotionSet>();
            if (platform::readFile(String(file).cStr(), bytes) != platform::FileError::None || !set->load(bytes.span()) || set->find("Idle_Loop") == characters::MotionSet::kNone) return NT_LOG_WARNING("Stage", "No motions for people in '%.*s'", static_cast<int>(file.size()), file.data());
            a->motions = set.get(), person.motion.use(*set), m_motions.push(move(set));
        }
        const characters::MotionSet* const set = a->motions ? a->motions : person.kit().motions;
        if (!set || !person.walks()) return;
        const u32 clip = set->find(m["clip"].asString());
        if (clip == characters::MotionSet::kNone && !m["clip"].asString().empty()) NT_LOG_WARNING("Stage", "There is no motion '%.*s'", static_cast<int>(m["clip"].asString().size()), m["clip"].asString().data());
        person.motion.act(clip, number(m, "in", 0.1f), number(m, "out", 0.2f), number(m, "speed", 1.0f)); // no clip: ends the one that plays
    } else if (what == "portrait") { // somebody to look at, as when a character is made: nobody steers them
        m_portrait = m["on"].asBool(true), m_portraitTurn = number(m, "turn", m_portraitTurn), m_portraitFar = number(m, "far", m_portraitFar);
        if (m["angle"].isNumber()) m_portraitAngle = number(m, "angle", 0);
        m_portraitOf = String(m["of"].asString()), m_portraitZoom = clamp(number(m, "zoom", 1.0f), 0.3f, 4.0f), m_portraitTilt = clamp(number(m, "tilt", 0.0f), -1.2f, 1.2f);
    } else if (what == "catalog") { // what this game turns off and adds, before anybody comes (the engine's Customization)
        String own;
        JsonWriter writer(own);
        writeJson(writer, m["own"]);
        m_wardrobe.extend(own.view());
    } else if (what == "redress") { // somebody changes where they stand: clothes, face or body
        Actor* const a = find(m["id"].asString());
        if (!a || !a->look || !a->look->folk) return;
        Look& look = *a->look;
        look.asFolk = {}, look.asFolk.detail = 2.0f;
        readFolk(m["folk"], look.asFolk), configure(look, m["custom"]);
        look.key = String(m["look"].asString());
        make(look);
        m_redress = static_cast<u32>(whole(m, "n")), m_redressed = &look;
    } else if (what == "act") { // for scripts: what a player would do
        m_scriptMove = {number(m, "x", 0), number(m, "y", 0)}, m_scriptLook = {number(m, "turn", 0), number(m, "tilt", 0)};
        m_scriptAttack = m["attack"].asBool(), m_high = m["high"].asBool(m_high);
        m_scriptEvery = max(static_cast<u32>(whole(m, "every", 34)), 1u);
        if (const JsonValue& eye = m["view"]; eye.isArray()) m_view = {static_cast<f32>(eye[0u].asNumber()), static_cast<f32>(eye[1u].asNumber()), static_cast<f32>(eye[2u].asNumber())};
        m_scriptSprint = m["sprint"].asBool(), m_scriptWalk = m["walk"].asBool(), m_scriptBlock = m["block"].asBool();
        m_crouches = m["crouch"].asBool();
        if (m["door"].isBool()) m_voyage.ship.orders.door = m["door"].asBool();
        if (const JsonValue& to = m["aboard"]; to.isArray() && m_voyage.sails() && leading()) { // somewhere on the ship, in its space
            const Vec3 at = m_voyage.ship.toWorld({static_cast<f32>(to[0u].asNumber()), static_cast<f32>(to[1u].asNumber()), static_cast<f32>(to[2u].asNumber())});
            m_voyage.leaveHelm(), leading()->fighter->person.teleport(at, 0.0f), m_leader.camera.jump(at);
        }
        if (const JsonValue& to = m["to"]; to.isArray() && leading()) { // anywhere, m
            const Vec3 at{static_cast<f32>(to[0u].asNumber()), static_cast<f32>(to[1u].asNumber()), static_cast<f32>(to[2u].asNumber())};
            leading()->fighter->person.teleport(at, 0.0f), m_leader.camera.jump(at);
        }
        Leader::Wish& wish = m_leader.wish;
        wish.jump = m["jump"].asBool(), wish.cast = m["cast"].asBool(), wish.dodge = m["dodge"].asBool(), wish.mount = m["mount"].asBool();
        wish.heavy = m["heavy"].asBool(), wish.thrust = m["thrust"].asBool();
        if (m["camera"].isNumber()) m_leader.camera.angles.yaw = number(m, "camera", 0), m_yawKnown = false;
    } else NT_LOG_WARNING("Stage", "Nobody knows how to do '%.*s'", static_cast<int>(what.size()), what.data());
}

void Stage::sky(const JsonValue& m) {
    render::Scene& scene = m_engine->scene();
    render::RenderSettings& settings = m_engine->renderer().settings;
    m_dark = number(m, "dark", m_dark);
    const StringView weather = m["weather"].asString("clear");
    const f32 snow = m_where == Where::Place && m_place.plan().inside ? 0.0f : number(m, "snow", 0);
    m_whiteTo = snow, m_frostTo = number(m, "frost", snow);
    if (!(m["do"].asString() == "sky")) m_white = m_whiteTo, m_frost = m_frostTo, m_knowsRoof = false; // a new place is as it is: only later does snow come and go slowly
    m_placeKit.frost(m_frost), m_land.snow(m_white), m_backdrop.snow(m_white);
    if (m_where == Where::Place && m_place.plan().inside) {
        // A little light from everywhere, that has found its way around many corners
        const f32 light = lerp(0.95f, 0.5f, saturate(m_dark));
        m_build.dimSky(Vec3{11, 11, 13} * light, Vec3{7.6f, 7.2f, 7.0f} * light);
        m_engine->world().getMut<SunLight>(m_sun)->sun.illuminance = 0.0f;
        settings.autoExposure = false, settings.manualEv100 = 4.6f, settings.exposureCompensation = 0.0f;
        scene.fog.enabled = false, scene.environmentIntensity = 1.0f, m_roofed = 0.0f, scene.skyLights.own = false, scene.skybox.intensity = 1.0f;
        return;
    }
    if (!m_falling.isNull()) m_engine->world().destroy(m_falling), m_falling = {};
    if (const places::Falling falling = weather == "snow" ? places::Falling::Snow : weather == "rain" || weather == "storm" ? places::Falling::Rain : places::Falling::Nothing; falling != places::Falling::Nothing) {
        ParticleEmitter emitter;
        emitter.emitter = places::weatherOf(falling, weather == "storm" ? 2.0f : 1.0f);
        m_falling = m_engine->world().create(LocalTransform{Transform::fromTranslation(m_start - Vec3{0, 500, 0})}, emitter); // out of sight until follow() knows who it falls on
    }
    settings.autoExposure = true;
    // A new place has its hour at once. Later the sky glides there, forward and without a jump: a road goes through a night in a few steps
    const bool later = m["do"].asString() == "sky";
    const f32 hour = number(m, "hour", later ? m_clock.hour() : 10.0f);
    if (later) m_clock.set(hour);
    else m_clock.jump(hour);
    m_wildlife.rain = weather == "storm" ? 1.0f : weather == "rain" ? 0.8f : weather == "snow" ? 0.6f : weather == "fog" ? 0.3f : 0.0f;
    m_dull = weather == "clear" ? 0.0f : weather == "storm" ? 2.0f : 1.0f;
    scene.fog.enabled = true, scene.fog.heightFalloff = 0.012f, scene.fog.maxOpacity = 1.0f;
    m_haze = weather == "fog" ? 0.009f : weather == "storm" || weather == "snow" ? 0.006f : weather == "rain" ? 0.005f : 0.0014f;
    scene.atmosphere.groundVisible = false;
    if (m_dull <= 0.0f) scene.clearSkybox();
    m_cloudsWarm = -1.0f;
    daylight();
    shelter(0.0f);
}

// The light of the hour (the engine's Daylight): of the sun or the moon, of the sky and its haze, and of windows. How the eye
// sees it is in shelter()
void Stage::daylight() {
    render::Scene& scene = m_engine->scene();
    const places::Daylight& light = m_daylight = places::daylightAt(m_clock.hour(), m_dull);
    m_wildlife.hour = m_clock.hour();
    ecs::World& world = m_engine->world();
    world.getMut<LocalTransform>(m_sun)->value.rotation = light.rotation, world.getMut<SunLight>(m_sun)->sun = light.sun;
    scene.skyLights = light.sky, scene.fog.color = light.haze;
    // Windows: daylight falls in from outside, and at night the lamps within are seen
    m_placeKit.library.shine("Works_PaneDay", light.panes), m_placeKit.library.shine("Works_Pane", light.lamps);
    // Clouds are not drawn one by one: a grey roof hides the blue, painted for a noon and as bright as the hour
    if (m_dull > 0.0f && (m_cloudsWarm < 0.0f || abs(light.warm - m_cloudsWarm) > 0.08f)) {
        m_cloudsWarm = light.warm;
        m_build.dimSky(Vec3{0.62f, 0.68f, 0.78f} * 10500.0f, Vec3{light.haze.r, light.haze.g, light.haze.b} * (0.95f / light.glow));
    }
    // A real sky of clouds is much brighter than the ground below it, and would be white: here it is a grey one, which lights
    // the land as much as a white one would
    const f32 grey = lerp(1.0f, kGreySky, saturate(m_dull));
    scene.skybox.intensity = m_dull > 0.0f ? light.glow * grey : 1.0f;
    scene.fog.color = {light.haze.r * grey, light.haze.g * grey, light.haze.b * grey, 1};
}

// In a house there is no haze and no rain, and little light comes in from the sky
void Stage::shelter(f32 dt) {
    if (m_where == Where::Place && m_place.plan().inside) return;
    if (m_clock.update(dt)) daylight();
    // Snow comes and goes over two seconds: evenly on what grows, and on the ground in four steps, each of them chunk by chunk
    if (m_white != m_whiteTo || m_frost != m_frostTo) {
        const f32 step = dt / 2.0f;
        const auto toward = [step](f32& now, f32 to) { now = abs(to - now) <= step ? to : now + (to > now ? step : -step); };
        toward(m_white, m_whiteTo), toward(m_frost, m_frostTo);
        m_placeKit.frost(m_frost), m_land.snow(m_white == m_whiteTo ? m_white : floor(m_white * 4.0f + 0.5f) * 0.25f);
        m_backdrop.snow(m_white == m_whiteTo ? m_white : floor(m_white * 4.0f + 0.5f) * 0.25f);
    }
    const bool below = m_voyage.sails() && leading() && m_voyage.below(*leading());
    const bool roofed = below || (leading() && (m_where == Where::Place ? m_place.homes() : m_land.homes()).inside(leading()->feet()));
    if (m_voyage.sails()) m_leader.room = below ? 2.6f : m_voyage.ship.plan().room; // for the camera
    // Under the roof of a house of the town plan it is dry, but its light is that of the day
    const bool dry = !roofed && leading() && m_where == Where::Place && m_place.roofed(leading()->feet());
    // Day falls through the gratings, hatches and oar ports of a vessel: were its decks as dark as a cellar, whoever steps into the
    // sun below a hatch would be glaring white
    const bool lattice = below && !m_voyage.ship.plan().ways.empty();
    const f32 cover = lattice ? 0.55f : roofed ? 1.0f : dry ? 0.6f : 0.0f;
    m_roofed = m_knowsRoof ? m_roofed + (cover - m_roofed) * (1.0f - exp(-3.0f * dt)) : cover; // who just came is used to it
    m_knowsRoof = leading() != nullptr;
    render::Scene& scene = m_engine->scene();
    scene.fog.density = m_haze * max(0.0f, 1.0f - 1.7f * m_roofed);
    scene.environmentIntensity = lerp(1.0f, lerp(0.06f, 0.5f, m_daylight.night), m_roofed) / lerp(1.0f, kGreySky, saturate(m_dull));
    // The eye gets used to the dark, but a night should still look like one: at once for whoever steps out of a lit room,
    // where the light of the room goes slowly
    render::RenderSettings& settings = m_engine->renderer().settings;
    settings.exposureCompensation = lerp(m_daylight.compensation, max(m_daylight.compensation, 0.5f), (roofed && !lattice ? m_roofed : m_roofed * m_roofed * m_roofed));
    // By day the eye does not get used to the dark all the way: a room with windows is as bright as ever, but a cellar
    // stays dark, and the step out of any door is no more than so many stops. At night there is nothing bright to step into
    settings.exposureLowest = lerp(m_daylight.ev - (lattice ? 1.9f : kOpens), -6.0f, m_daylight.night);
    settings.exposureHighlights = 0.5f; // the day seen through a door makes the room darker before anybody steps out
    if (render::Renderer::Exposure seen; m_metered && m_engine->renderer().exposure(seen)) NT_LOG_INFO("Light", "%u ev %.2f over %.2f contrast %.2f roofed %.2f", m_frame, static_cast<f64>(seen.ev100), static_cast<f64>(seen.over), static_cast<f64>(seen.contrast), static_cast<f64>(m_roofed));
}

// The far country around a place under the sky, as the app says the land is there: "country" has `here` and, for the eight
// directions from the north on clockwise, `near`, `mid` and `far`: a word for each, or one for all eight
static places::BackdropPlan countryOf(const JsonValue& m, const places::PlacePlan& plan) {
    places::BackdropPlan far;
    far.high = {static_cast<f32>(plan.width) * places::kCell, 0, static_cast<f32>(plan.height) * places::kCell};
    far.seed = plan.seed, far.ground = plan.around, far.groundLuck = plan.seed, far.snow = static_cast<f32>(m["snow"].asNumber(0.0));
    const JsonValue& country = m["country"];
    far.all(country["here"].isString() ? places::biomeNamed(country["here"].asString()) : plan.around == places::Ground::Sand ? places::Biome::Desert : places::Biome::Grass);
    static constexpr const char* const kRings[] = {"near", "mid", "far"};
    for (u32 ring = 0; ring < 3; ++ring) {
        const JsonValue& ways = country[kRings[ring]];
        for (u32 way = 0; way < 8; ++way) {
            const JsonValue& word = ways.isArray() ? ways[way] : ways;
            if (word.isString()) far.country[ring][way] = places::biomeNamed(word.asString());
        }
    }
    return far;
}

void Stage::place(const JsonValue& m) {
    clearStage();
    m_where = Where::Place;
    places::PlacePlan plan;
    plan.resize(static_cast<u32>(whole(m, "w", 1)), static_cast<u32>(whole(m, "h", 1)), m["inside"].asBool(true));
    plan.seed = static_cast<u32>(whole(m, "seed", 1)), plan.walls = colorOf(m["walls"], 0), plan.floors = colorOf(m["floors"], 0);
    if (const JsonValue& at = m["origin"]; at.isArray()) plan.east = static_cast<i32>(at[0u].asInt()), plan.south = static_cast<i32>(at[1u].asInt()); // of a base, which grows
    if (const places::Ground around = places::groundOf(places::placeCell(m["around"].asString("grass"))); around < places::Ground::Count) plan.around = around;
    u8 cells[256] = {};
    for (u32 i = 0; i < min(m["legend"].size(), 256u); ++i) cells[i] = static_cast<u8>(places::placeCell(m["legend"][i].asString()));
    // Row after row: a number for each cell, or [number, how often]
    u32 at = 0;
    for (const JsonValue& cell : m["cells"].items()) {
        const u32 often = cell.isArray() ? static_cast<u32>(cell[1u].asInt(1)) : 1u, kind = static_cast<u32>(cell.isArray() ? cell[0u].asInt() : cell.asInt()) & 255u;
        for (u32 i = 0; i < often && at < plan.cells.size(); ++i) plan.cells[at++] = cells[kind];
    }
    at = 0;
    for (const JsonValue& cell : m["under"].items()) { // the floor under what stands on a cell, coded alike. 0: what is around it
        const u32 often = cell.isArray() ? static_cast<u32>(cell[1u].asInt(1)) : 1u, kind = static_cast<u32>(cell.isArray() ? cell[0u].asInt() : cell.asInt()) & 255u;
        for (u32 i = 0; i < often && at < plan.cells.size(); ++i, ++at) {
            if (kind) plan.lay(at % plan.width, at / plan.width, cells[kind]);
        }
    }
    if (m["heights"].isArray()) { // how high each cell lies, in half meters: row after row, a number or [number, how often]
        plan.heights.resize(plan.cells.size());
        u32 to = 0;
        for (const JsonValue& level : m["heights"].items()) {
            const u32 often = level.isArray() ? static_cast<u32>(level[1u].asInt(1)) : 1u;
            for (u32 i = 0; i < often && to < plan.heights.size(); ++i) plan.heights[to++] = static_cast<i8>(level.isArray() ? level[0u].asInt() : level.asInt());
        }
    }
    plan.crags = m["faces"].asString() == "rock";
    for (const JsonValue& h : m["homes"].items()) { // whole houses: [kind, x, y, w, h, door, luck]
        const auto n = [&](u32 i) { return static_cast<i32>(h[i].asInt()); };
        plan.homes.push({.kind = models::findKind(h[0u].asString()), .x = n(1), .y = n(2), .w = n(3), .h = n(4), .door = static_cast<u32>(n(5)), .luck = static_cast<u32>(n(6))});
    }
    // Under the sky the country goes on around it, from where the place's own ground ends
    const bool country = !plan.inside && plan.around < places::Ground::Water && m["country"].asBool(true); // (false: for scenes, to see what it costs)
    if (country) plan.beyond = places::BackdropPlan{}.apron;
    if (const JsonValue& here = m["country"]["here"]; here.isString()) plan.wood = places::woodOf(places::biomeNamed(here.asString())); // what stands in the mist
    m_place.build(*m_engine, m_placeKit, m_things, plan);
    if (country) m_backdrop.build(*m_engine, m_placeKit, countryOf(m, plan));
    if (!plan.inside) m_wildlife.create(*m_engine, m_placeKit.library, &m_wardrobe), m_cover.create(*m_engine, m_placeKit.library);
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
    m_wildlife.create(*m_engine, m_placeKit.library, &m_wardrobe);
    m_start = {(number(m, "x", 0) + 0.5f) * places::kTile, 0, (number(m, "y", 0) + 0.5f) * places::kTile};
    if (m_landYawKnown = m["yaw"].isNumber(); m_landYawKnown) m_landYaw = m_startYaw = number(m, "yaw", 0);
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

Stage::Look& Stage::lookOf(const JsonValue& m, bool ofParty) {
    const StringView key = m["look"].asString();
    const JsonValue& custom = m["custom"];
    const u32 version = m["crowd"].isNumber() && !custom.isObject() ? static_cast<u32>(whole(m, "crowd")) % 4 : 0u; // somebody in particular looks like nobody else
    for (UniquePtr<Look>& look : m_looks) {
        if (look->key == key && look->version == version) return look->used = ++m_looksUsed, *look;
    }
    m_looks.push(makeUnique<Look>());
    Look& look = *m_looks.back();
    look.key = String(key), look.version = version, look.folk = !m["creature"].isObject(), look.used = ++m_looksUsed;
    look.asFolk.detail = 1.25f, look.asCreature.detail = 1.35f; // coarser than in films: there are many
    if (look.folk) readFolk(m["folk"], look.asFolk);
    else readCreature(m["creature"], look.asCreature);
    configure(look, custom);
    // How finely skin and hair are made: the party is always near, and the others are seen from some steps away
    if (!look.config.empty()) look.asFolk.detail = ofParty ? 2.0f : 1.0f;
    return look;
}

void Stage::configure(Look& look, const JsonValue& custom) {
    look.config = {}, look.seed = static_cast<u32>(custom["seed"].asInt());
    if (!custom.isObject() || !look.folk) return;
    JsonWriter writer(look.config);
    writeJson(writer, custom);
}

// The bodies of a place stay for the next one, where many of them are wanted again; but not those of everybody who was ever met
void Stage::forgetLooks() {
    constexpr u32 kKept = 48;
    while (m_looks.size() > kKept) {
        u32 oldest = 0;
        for (u32 i = 1; i < m_looks.size(); ++i) {
            if (m_looks[i]->used < m_looks[oldest]->used) oldest = i;
        }
        m_wardrobe.release(m_looks[oldest]->person), m_wardrobe.forget(&m_looks[oldest]->creature);
        m_looks.removeAt(oldest);
    }
}

void Stage::make(Look& look) {
    const u32 luck = look.config.empty() ? packs::models::mixLuck(static_cast<u32>(fnv1a64(look.key.cStr(), look.key.size())), look.version) : packs::models::mixLuck(look.seed, 0xC107);
    if (look.folk && !look.config.empty()) m_wardrobe.dress(look.asFolk, luck, look.person, look.config.view());
    else if (look.folk) m_wardrobe.dress(look.asFolk, luck, look.person);
    else m_wardrobe.dress(look.asCreature, luck, look.creature);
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

// A town under the sky: plants and animals keep to its grass, and to the ground around it
bool Stage::siteOf(f32 x, f32 z, places::Site& s) const {
    if (m_where == Where::Land) return m_land.site(x, z, s);
    if (m_where != Where::Place || m_place.plan().inside) return false;
    const places::PlacePlan& plan = m_place.plan();
    const i32 cx = static_cast<i32>(floor(x / places::kCell)), cy = static_cast<i32>(floor(z / places::kCell));
    const auto groundOf = [&](i32 a, i32 b) { return places::whatIs(plan.at(a, b)) != places::What::Nothing ? places::groundOf(plan.at(a, b)) : plan.around; }; // (nothing, and beyond the plan: the land around)
    const places::Ground ground = groundOf(cx, cy);
    const bool soil = ground == places::Ground::Grass || ground == places::Ground::Sand || ground == places::Ground::Snow;
    s = {};
    s.biome = ground == places::Ground::Sand ? places::Biome::Desert : ground == places::Ground::Snow ? places::Biome::Tundra : places::Biome::Grass;
    s.snow = ground == places::Ground::Snow ? 1.0f : 0.0f;
    s.height = m_place.relief().at(x, z), s.slope = m_place.relief().slope(x, z), s.road = soil ? 3.0f : 0.0f; // streets are never far
    s.floor = m_place.toFloor(x, z), s.verge = m_place.toPath(x, z);
    s.free = soil && (places::whatIs(plan.at(cx, cy)) == places::What::Nothing || (m_place.open(cx, cy) && places::whatIs(plan.at(cx, cy)) == places::What::Floor));
    if (m_backdrop.built() && !m_backdrop.level(x, z)) s.free = false; // there the far country begins: nothing of the town grows on it
    for (i32 b = cy - 1; b <= cy + 1; ++b) { // a pond or a moat next to it
        for (i32 a = cx - 1; a <= cx + 1; ++a) {
            if (groundOf(a, b) != places::Ground::Water) continue;
            const f32 lowX = static_cast<f32>(a) * places::kCell, lowZ = static_cast<f32>(b) * places::kCell;
            s.water = min(s.water, length(Vec2{max(max(lowX - x, x - lowX - places::kCell), 0.0f), max(max(lowZ - z, z - lowZ - places::kCell), 0.0f)})), s.surface = s.height - 0.3f;
        }
    }
    return true;
}

Vec3 Stage::groundAt(Vec3 at) const { return m_where == Where::Land ? m_land.on(at.x, at.z) : Vec3{at.x, m_where == Where::Place ? m_place.floorAt(at) : 0.0f, at.z}; }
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
    return (cx == x && cy == y) || m_place.sees(middle + Vec3{0, 1, 0}, aside + Vec3{0, 1, 0}) ? groundAt(aside) : groundAt(middle);
}
// A horse is as wide as this, and nobody comes to stand in a tree, a rock or somebody else
// Behind a camp's tents or the wall of a town they would wait for somebody who does not know of them
bool Stage::seenFrom(Vec3 from, Vec3 ground) const {
    const Vec3 eye = from + Vec3{0, 1.6f, 0}, way = ground + Vec3{0, 1.4f, 0} - eye;
    const f32 far = length(way);
    physics::QueryFilter solid;
    solid.dynamics = solid.kinematics = false;
    physics::RayHit hit;
    return far < 0.1f || !m_engine->physics().raycast(eye, way / far, far, hit, solid);
}
bool Stage::roomAt(Vec3 ground) const {
    return !m_engine->physics().overlaps(physics::Shape::makeSphere(0.8f), {ground + Vec3{0, 1.3f, 0}, Quat::identity()});
}
Vec3 Stage::aroundLeader(u32 index, f32 far) {
    const FrayMember* const lead = leading();
    const Vec3 from = lead ? lead->feet() : m_start;
    // From the front, in a loose bunch
    const f32 yaw = m_leader.camera.angles.yaw + 0.5f * sin(static_cast<f32>(m_frame % 97)), a = 2.4f * static_cast<f32>(index), r = 1.3f * sqrt(static_cast<f32>(index));
    Vec3 tight = from;
    bool some = false;
    for (u32 i = 0; i < 12; ++i) {
        const Vec3 way = Quat::fromAxisAngle({0, 1, 0}, yaw + (i % 2 ? 1.0f : -1.0f) * 0.5f * static_cast<f32>(i)).rotate({0, 0, -1}), at = from + way * far + Vec3{sin(a) * r, 0, cos(a) * r};
        const Vec3 ground = groundAt(at);
        const bool can = m_where == Where::Land ? !m_land.deep(at) && m_land.ready(at) && seenFrom(from, ground) : m_where == Where::Place && m_place.sees(from + Vec3{0, 1, 0}, ground + Vec3{0, 1, 0});
        if (!can) continue;
        if (roomAt(ground)) return ground;
        if (!some) tight = ground, some = true; // better there than on top of the leader
    }
    return tight;
}

void Stage::stats(Actor& actor, const JsonValue& m) {
    if (m["name"].isString()) actor.name = String(m["name"].asString());
    if (const JsonValue& s = m["spell"]; !s.isNull()) {
        actor.spell = Spell{};
        actor.spell.key = String(s["key"].asString()), actor.spell.color = colorOf(s["color"], 0xFFB050);
        actor.spell.speed = number(s, "speed", 16.0f), actor.spell.blast = number(s, "blast", 0.0f), actor.spell.own = s["own"].asBool();
        actor.spell.kind = basics::spellKindNamed(s["kind"].asString());
    }
    FrayMember* const who = m_fray.find(actor.member);
    if (!who) return;
    who->skill = number(m, "skill", who->skill), who->sight = number(m, "sight", who->sight), who->keeps = number(m, "keeps", who->keeps);
    who->swift = number(m, "swift", who->swift), who->pace = number(m, "pace", who->pace), who->roams = number(m, "roams", who->roams);
    who->peaceful = m["peaceful"].asBool(who->peaceful);
    who->hunts = m["hunts"].asBool(who->hunts); // comes for the party from anywhere
    if (m["defends"].isBool() && who->side >= Others) who->side = m["defends"].asBool() ? Allies : Others, who->peaceful = who->side == Others, who->holds = who->side == Allies ? kHolds : 0.0f;
    if (who->fighter && m["swift"].isNumber()) {
        const f32 share = who->swift / 3.2f;
        Fighter::Speeds usual;
        who->fighter->speeds.walk = usual.walk * share, who->fighter->speeds.run = usual.run * share, who->fighter->speeds.sprint = usual.sprint * share;
    }
}

// {"weapon":"sword","other":"shield","model":"Katana","otherModel":"KiteShield","magic":…,"shield":…,"trim":…}
medieval::InHand heldIn(const JsonValue& arms) {
    return {.weapon = medieval::weaponNamed(arms["weapon"].asString("fists")),
            .other = medieval::offHandNamed(arms["other"].asString()),
            .model = arms["model"].asString(),
            .otherModel = arms["otherModel"].asString(),
            .magic = colorOf(arms["magic"], 0),
            .shield = colorOf(arms["shield"], 0),
            .trim = colorOf(arms["trim"], 0)};
}

void Stage::dress(Actor& actor, const JsonValue& m) {
    const JsonValue& arms = m["arms"];
    if (!arms.isObject() || !actor.human() || !actor.member) return;
    actor.fighter.equip(m_armory.arms(heldIn(arms)));
}

bool Stage::bring(const JsonValue& m, bool ofParty, Vec3 at, f32 yaw) {
    remove(m["id"].asString());
    Look& look = lookOf(m, ofParty);
    if (!look.made) make(look);
    m_actors.push(makeUnique<Actor>());
    Actor& actor = *m_actors.back();
    actor.id = String(m["id"].asString()), actor.look = &look;
    f32 size = look.folk && look.person.size > 0.0f ? look.person.size : number(m, "size", 1.0f); // whose body is their own knows it better
    // Under a ceiling nobody is larger than the room: a giant fills it, and does not stand in the rock from the chest up
    if (m_where == Where::Place && (m_place.plan().inside || m_place.roofed(at))) {
        const f32 high = (look.folk ? 1.9f * look.asFolk.height : look.creature.rig.height) * size;
        if (const f32 room = m_place.tall() - 0.15f; high > room) size *= room / high;
    }
    const u32 side = ofParty ? u32(Party) : static_cast<u32>(whole(m, "side", Foes));
    if (m["ride"].asBool()) { // an animal with a saddle: it waits
        actor.creature.create(*m_engine, look.creature, at + Vec3{0, 0.1f, 0}, yaw, size);
        actor.mount.create(actor.creature);
        m_leader.mounts.push(&actor.mount);
        actor.name = String(m["name"].asString());
        if (const StringView tows = m["tows"].asString(); !tows.empty()) actor.wagon = m_placeKit.library.place(tows, 1, Transform::fromTranslation(at), {.version = 1, .collides = false});
        return true;
    }
    if (look.folk) {
        const JsonValue& arms = m["arms"];
        actor.fighter.create(*m_engine, look.person, m_armory.arms(heldIn(arms)), at + Vec3{0, 0.05f, 0}, yaw, size);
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
    if (who.side == Foes || who.side == Allies) bar(actor, m["boss"].asBool());
    if (m["asleep"].asBool() && who.fighter) who.sight = 4.0f;
    if (!ofParty) { // what they hold, for when they have worked with something else; and where they go
        JsonWriter words(actor.words = {});
        writeJson(words, m);
        errand(actor, m);
    }
    if (who.health <= 0.0f) who.health = 0.01f, m_fray.wound(who.id, 0.0f);
    return true;
}

void Stage::bar(const Actor& actor, bool always) {
    const FrayMember* const who = m_fray.find(actor.member);
    ecs::World& world = m_engine->world();
    if (!who || world.get<HealthBar>(who->entity())) return;
    const f32 size = who->fighter ? who->fighter->person.size() : who->creature->size();
    world.add(who->entity(), HealthBar{.offset = {0, 0.55f * who->tall() + 0.3f, 0}, .width = clamp(0.7f * size, 0.6f, 2.0f), .name = actor.name, .whenHurt = !always, .farthest = 24.0f});
    if (!world.get<Health>(who->entity())) world.add(who->entity(), Health{who->health, 1.0f});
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
        if (!a.wagon.isNull() && m_engine->world().alive(a.wagon)) m_engine->world().destroyRecursive(a.wagon);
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
    for (u32 i = m_roster.size(); i-- > 0;) { // on the stage or not
        bool stays = false;
        for (const String& id : kept) stays |= m_roster[i] == id;
        if (!stays) remove(m_roster[i].view());
    }
    m_party.clear(), m_roster.clear();
    for (const String& id : kept) m_roster.push(id);
    // While nothing threatens them only one of them is there: the others come when it is attacked (Company.cpp)
    const String only = alone(m);
    const bool all = m_fray.fighting(Party);
    u32 index = 0;
    u32 lead = 0;
    if (m_where == Where::Land) arrive(); // out of the camp or town that stands there
    for (const JsonValue& one : m["members"].items()) {
        const StringView id = one["id"].asString();
        Actor* actor = find(id);
        const FrayMember* const there = actor ? m_fray.find(actor->member) : nullptr;
        const bool changed = actor && !(actor->look->key == one["look"].asString());
        if (!there && !all && !(only == id) && number(one, "health", 1.0f) > 0.0f) { // whoever is down lies there, to be helped up
            stays(one);
            ++index;
            continue;
        }
        if (!there || changed) {
            const FrayMember* const front = m_party.empty() ? leading() : m_fray.find(m_party[0]);
            const f32 a = 1.3f * static_cast<f32>(index);
            Vec3 at = there ? there->feet() : front ? front->feet() + Vec3{sin(a), 0, cos(a)} : m_start + Quat::fromAxisAngle({0, 1, 0}, m_startYaw).rotate({index ? (index % 2 ? 0.75f : -0.75f) : 0.0f, 0, 0.9f * static_cast<f32>((index + 1) / 2)});
            const f32 yaw = there ? there->fighter->person.yaw : m_startYaw;
            if (m_where != Where::Nowhere && !there) at = groundAt(at) + Vec3{0, m_where == Where::Land ? 0.1f : 0.02f, 0};
            else if (m_where == Where::Land) at = groundAt(at) + Vec3{0, 0.1f, 0};
            const bool wasLed = there && there->led;
            bring(one, true, at, yaw);
            actor = find(id);
            if (wasLed) lead = actor->member;
        } else stats(*actor, one), dress(*actor, one);
        JsonWriter words(actor->words = {});
        writeJson(words, one);
        actor->away = false, actor->tool = false;
        FrayMember& who = *m_fray.find(actor->member);
        who.place = index > 0 ? index - 1 : 0;
        m_party.push(actor->member);
        // While only one of them is there that is who is led, also where the app has named another one: after a gate whoever
        // was led before it is, and somebody who is down lies there too
        if (!who.down && (led == id || (!lead && only == id))) lead = who.id;
        ++index;
    }
    const FrayMember* const now = leading();
    if (!now || now->down || (lead && m["force"].asBool())) {
        for (u32 i = 0; !lead && i < m_party.size(); ++i) {
            if (const FrayMember* const who = m_fray.find(m_party[i]); who && !who->down) lead = who->id;
        }
        if (!lead && !m_party.empty()) lead = m_party[0];
        // Only those who arrive look the way they came. Later, when the one who is led wears something else and was made
        // anew, or lies there and the app says something about the party, the view stays as the player has turned it
        const bool arrives = m_leader.led() == 0;
        if (lead) m_leader.lead(lead);
        if (lead && arrives) m_leader.camera.angles.pitch = -0.2f, m_leader.look(m_startYaw), m_yawKnown = false; // (or beside it, if the camera had no room there; and not down at the ground, where the last place was left)
    }
    for (const u32 id : m_party) {
        FrayMember* const who = m_fray.find(id);
        if (!who->led) who->leader = m_leader.led();
    }
    m_wantsMouse = true, m_ready = true;
}

// The app's boats, by their ids (src/features/party/types/Conveyance.ts)
seafaring::ShipKind Stage::boatOf(StringView id) {
    using seafaring::ShipKind;
    return id == "fishing_boat" ? ShipKind::FishingBoat : id == "coastal_cog" ? ShipKind::Cog : id == "unireme" ? ShipKind::Unireme : id == "bireme" ? ShipKind::Bireme : id == "rowboat" ? ShipKind::RowBoat : id == "canoe" ? ShipKind::Canoe : ShipKind::GreatShip;
}

// To sea, where there is some near; or ashore again
void Stage::sail(bool out, u32 luck, seafaring::ShipKind kind) {
    FrayMember* const lead = leading();
    m_embarks = false;
    if (!lead || m_where != Where::Land || out == m_voyage.sails()) return;
    Vec3 at;
    f32 yaw = 0.0f;
    if (out) {
        if (!m_land.harbor(lead->feet(), at, yaw)) return say("{\"say\":\"sails\",\"on\":false,\"why\":\"water\"}");
        // One of its versions, by luck, and it has to arrive first
        if (const u32 version = 1 + luck % seafaring::ShipKit::versions(kind); !m_shipKit || version != m_shipVersion || kind != m_shipKind) {
            m_shipKit = makeUnique<seafaring::ShipKit>(), m_shipVersion = version, m_shipKind = kind;
            if (!m_shipKit->make(*m_engine, &m_placeKit.library, version, kind)) return m_shipKit.reset();
        }
        if (!m_shipKit->update()) return m_embarks = true, m_shipLuck = luck, static_cast<void>(0);
        m_leader.getOff();
        m_land.shores(false);
        const seafaring::ShipLook look = seafaring::vesselLook(kind, luck);
        m_voyage.create(*m_engine, *m_shipKit, at + Vec3{0, 0.1f, 0}, yaw, look);
        m_voyage.wind = 14.0f;
        // In a boat for two both are seen: the other one takes the second seat
        for (u32 i = 0; m_voyage.seated() && i < m_roster.size() && m_party.size() < m_voyage.seats(); ++i) {
            if (Actor* const a = find(m_roster[i].view()); a && a->away && a->health > 0.0f) comes(*a, m_voyage.freePost(), yaw);
        }
        m_voyage.board(m_fray, m_party);
        m_leader.room = m_shipKit->plan.room, m_leader.camera.angles.yaw = yaw, m_yawKnown = false;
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
    // Whoever is struck stands within reach of a blade: a bow is worth less there
    const FrayMember *const from = m_fray.find(s.by), *const struck = m_fray.find(s.to);
    const bool near = from && struck && distance(from->feet(), struck->feet()) - from->radius() - struck->radius() < 1.4f;
    const String spell = s.spell >= 0 && static_cast<u32>(s.spell) < m_spells.size() ? quoted(m_spells[static_cast<u32>(s.spell)].view()) : String();
    say("{\"say\":\"strike\",\"by\":\"%s\",\"to\":\"%s\",\"heavy\":%s,\"behind\":%s,\"worth\":%.2f,\"shot\":%s,\"near\":%s,\"shaft\":%s,\"spell\":\"%s\"}", by ? quoted(by->id.view()).cStr() : "", quoted(to->id.view()).cStr(), s.heavy ? "true" : "false", s.behind ? "true" : "false", static_cast<f64>(s.worth), s.spell >= 0 ? "true" : "false", near ? "true" : "false", s.shaft ? "true" : "false", spell.cStr());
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
    Actor* const actor = actorOf(by.id);
    if (!actor) return;
    m_magic.release(by.id);
    if (actor->showing > 0.0f) return void(actor->showing = 0.0f); // the app has let it happen already
    const Spell& spell = actor->spell;
    // Whoever is led says which of the two it is. The others shoot when they have no spell ready
    const bool bow = by.fighter && by.fighter->arms().bow && (by.led ? by.fighter->looses() : spell.key.empty());
    // A spell is for the foe near the middle of the picture: aimed by the ray alone it burst on the floor before one's feet
    if (by.led && !to) to = spell.own && !bow ? m_leader.meant() : m_leader.sought();
    const Actor* const target = to ? actorOf(to->id) : nullptr;
    if (!bow) {
        m_engine->playAt(by.middle(), m_cast, 0.6f, 1.2f);
        if (!spell.key.empty() || by.led) say("{\"say\":\"cast\",\"by\":\"%s\",\"to\":\"%s\",\"spell\":\"%s\"}", quoted(actor->id.view()).cStr(), target ? quoted(target->id.view()).cStr() : "", quoted(spell.key.view()).cStr());
        if (spell.key.empty() && by.led) return void(m_engine->effects().play(m_heal, by.middle()));
        if (spell.own) return m_magic.bless(spell.look(), by.feet(), by.tall());
    }
    Shot shot;
    shot.by = by.id;
    shot.at = by.fighter ? by.fighter->castsFrom() : by.creature->mouth();
    const Vec3 at = by.led && !(to && !bow) ? m_leader.aim() : to ? to->middle() : shot.at + by.facing() * 10.0f, off = at - shot.at;
    const f32 far = max(length(off), 0.1f), speed = bow ? 30.0f : spell.speed;
    shot.velocity = off * (speed / far);
    const String key = bow ? String() : spell.key;
    u32 name = 0;
    while (name < m_spells.size() && !(m_spells[name] == key)) ++name;
    if (name == m_spells.size()) m_spells.push(key);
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
        // What flies is made by the kind of the spell, with a light of its own
        const basics::SpellShow::Flight flight = m_magic.fly(spell.look(), shot.at, at, speed);
        shot.velocity = flight.velocity, shot.gravity = flight.gravity, shot.shown = flight.shown, shot.trail = flight.trail;
        while (m_spellLooks.size() < m_spells.size()) m_spellLooks.emplace();
        m_spellLooks[name] = spell.look();
    }
    m_fray.shoot(shot);
}

void Stage::ends(const Shot& shot, Vec3 at) {
    if (shot.sticks) return;
    const u32 name = static_cast<u32>(shot.spell);
    m_magic.land(shot.spell >= 0 && name < m_spellLooks.size() ? m_spellLooks[name] : basics::SpellLook{}, at, shot.blast);
    if (shot.blast > 0.0f) m_leader.shake.add(0.3f, at, m_engine->world().get<LocalTransform>(m_eye)->value.translation, 14.0f);
}

bool Stage::sees(Vec3 from, Vec3 to) const { return m_where == Where::Place ? m_place.sees(from, to) : FrayRules::sees(from, to); }
Vec3 Stage::way(const FrayMember& who, Vec3 from, Vec3 to) { return m_where == Where::Place ? m_place.way(who.id, from, to, min(who.radius(), 0.6f), who.hunts) : m_voyage.sails() ? m_voyage.ship.way(from, to) : m_where == Where::Land ? m_land.way(from, to) : to; }

// --- Each frame ----------------------------------------------------------------------------------------------------------------------

void Stage::controls(f32 dt) {
    Leader::Wish& wish = m_leader.wish;
    if (m_scripted) {
        wish.move = m_scriptMove, wish.look = m_scriptLook * dt, wish.crouch = m_crouches;
        wish.sprint = m_scriptSprint, wish.walk = m_scriptWalk, wish.block = m_scriptBlock;
        wish.attack = m_scriptAttack && m_frame % m_scriptEvery == 0;
        if (m_voyage.sails()) m_helm = m_scriptMove, wish.move = {};
        return;
    }
    if (m_paused || !m_ready || m_portrait) {
        wish = {}, m_helm = {};
        return;
    }
    const input::InputSystem& input = m_engine->input();
    const auto pressed = [&](Button b) { return m_buttons[b]->pressed(); };
    Vec2 turn = m_turn->vector() * (2.8f * min(dt, 0.05f)); // a frame that hangs does not turn the view further for it
    const Vec2 mouse = m_captured ? Vec2{input.value(Control::mouse(MouseControl::DeltaX)), -input.value(Control::mouse(MouseControl::DeltaY))} : Vec2{};
    const Vec2 touch = Vec2{input.value(Control::touch(input::TouchControl::PanX)), -input.value(Control::touch(input::TouchControl::PanY))} * 0.004f;
    m_asked = {mouse.x, turn.x, touch.x}; // for the log of turns that are too fast: see follow()
    turn += mouse * 0.0024f + touch;
    wish.look = Vec2{-turn.x, m_inverted ? -turn.y : turn.y} * m_sensitivity;
    wish.move = m_move->vector();
    wish.sprint = m_buttons[Sprint]->down(), wish.block = m_buttons[Block]->down();
    if (pressed(Crouch)) m_crouches = !m_crouches;
    if (wish.sprint || pressed(Jump)) m_crouches = false;
    wish.crouch = m_crouches;
    // The click that takes the mouse is no blow and no spell, whether it is told before the order to go on or after it
    if ((m_since += dt) > 0.25f) wish.attack |= pressed(Attack), wish.heavy |= pressed(Heavy);
    wish.thrust |= pressed(Thrust), wish.dodge |= pressed(Dodge), wish.jump |= pressed(Jump), wish.cast |= pressed(Cast);
    if (pressed(Next) || pressed(Before)) leadNext(pressed(Next) ? 1 : -1); // of all of them, on the stage or not: Company.cpp
    if (pressed(Sail) && m_where == Where::Land) say("{\"say\":\"sail\",\"on\":%s}", m_voyage.sails() ? "false" : "true");
    FrayMember* const lead = leading();
    if (lead && pressed(Whistle)) {
        // The horse comes from behind, where nobody looks
        for (UniquePtr<Actor>& a : m_actors) {
            if (a->member || a->away || m_leader.mount()) continue;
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
            if (m_voyage.inWater(*lead)) m_voyage.hail(*lead);
            else if (steers) m_voyage.leaveHelm();
            else if (m_voyage.nearHelm(*lead)) m_voyage.takeHelm(*lead);
            else if (m_voyage.nearDoor(*lead)) m_voyage.ship.orders.door = !m_voyage.ship.orders.door;
        }
        return;
    }
    if (!pressed(Use)) return;
    // From the saddle only a gate is of use; anywhere else one gets off
    if (m_focus == kSaddle || (m_focus.empty() && (m_leader.mount() || m_leader.mountNear()))) wish.mount = true;
    else if (!m_focus.empty() && lead && lead->fighter) say("{\"say\":\"use\",\"what\":\"%s\"}", quoted(m_focus.view()).cStr());
}

// What stands in front of the leader and can be used, or spoken with, or helped up
void Stage::focus() {
    const FrayMember* const lead = leading();
    String best;
    if (lead && !m_voyage.sails()) {
        const bool rides = m_leader.mount() != nullptr;
        f32 nearest = 1e9f;
        const Vec3 feet = lead->feet(), ahead = Quat::fromAxisAngle({0, 1, 0}, m_leader.camera.angles.yaw).rotate({0, 0, -1});
        const auto offer = [&](StringView kind, const String& id, const String& label, Vec3 at, f32 reach, f32 weighs = 1.0f) {
            const Vec3 to{at.x - feet.x, 0, at.z - feet.z};
            const f32 far = length(to), cost = weighs * far * (1.6f - 0.6f * (far > 0.1f ? dot(to, ahead) / far : 1.0f));
            if (far > reach || cost >= nearest) return;
            nearest = cost, best = String::format("%.*s:%s", static_cast<int>(kind.size()), kind.data(), id.cStr()), m_focusAt = at, m_focusLabel = label;
        };
        for (const Spot& spot : m_spots) if (!rides || spot.id.view().startsWith("site:")) offer("spot", spot.id, spot.label, spot.at + Vec3{0, m_where == Where::Land ? 2.2f : 1.0f, 0}, spot.reach);
        for (const UniquePtr<Actor>& a : m_actors) {
            const FrayMember* const who = m_fray.find(a->member);
            if (rides || !who || who == lead) continue;
            // Before whatever else is there: those who fell at the way out were left lying, and the town left instead
            if ((who->side == Party || who->side == Allies) && who->down) offer("who", a->id, String::format("Help %s up", a->name.cStr()), who->feet() + Vec3{0, 0.8f, 0}, 2.0f, 0.15f);
            else if (who->side >= Others && a->talks) offer("who", a->id, a->name, who->feet() + Vec3{0, who->down ? 0.8f : who->tall() + 0.35f, 0}, 2.7f);
        }
        // The horse beside a gate, for whoever looks at the horse
        if (const Mount* const near = m_leader.mountNear(); near && !rides) {
            const f32 before = nearest;
            offer("saddle", {}, String("Ride"), near->animal()->middle() + Vec3{0, 1.2f, 0}, 4.0f);
            if (nearest < before) best = String(kSaddle);
        }
    }
    if (best == m_focus) return;
    m_focus = move(best);
    say("{\"say\":\"focus\",\"what\":\"%s\"}", m_focus == kSaddle ? "" : quoted(m_focus.view()).cStr()); // nothing the app would have to know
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
    // A script that plays has no eyes: where everybody stands, to the hand's breadth
    if (m_watched) {
        const f32 cell = m_where == Where::Land ? places::kTile : places::kCell;
        String all;
        for (const UniquePtr<Actor>& a : m_actors) {
            const FrayMember* const who = m_fray.find(a->member);
            if (who) all += String::format("%s[\"%s\",%.3f,%.3f,%d]", all.empty() ? "" : ",", quoted(a->id.view()).cStr(), static_cast<f64>(who->feet().x / cell), static_cast<f64>(who->feet().z / cell), who->down ? 1 : 0);
        }
        say("{\"say\":\"watch\",\"all\":[%s]}", all.cStr());
    }
    if (const FrayMember* const lead = leading(); lead && lead->fighter) {
        const Vec3 at = lead->feet();
        const f32 cell = m_where == Where::Land ? places::kTile : places::kCell;
        say("{\"say\":\"pose\",\"x\":%.2f,\"y\":%.2f,\"yaw\":%.2f,\"pitch\":%.2f,\"wind\":%.2f,\"fight\":%s,\"rides\":%s,\"wet\":%u}", static_cast<f64>(at.x / cell), static_cast<f64>(at.z / cell), static_cast<f64>(m_leader.camera.angles.yaw), static_cast<f64>(m_leader.camera.angles.pitch), static_cast<f64>(lead->fighter->stamina), m_fray.fighting(Party) ? "true" : "false", m_leader.mount() ? "true" : "false", m_voyage.overboard());
    }
}

void Stage::onUpdate(Engine& engine, f64 delta) {
    const f32 dt = static_cast<f32>(delta);
    ++m_frame;
    if (!m_scripted) engine.renderer().settings.renderScale = m_scale.update(dt, m_ready && !m_curtain);
    // The script speaks for the app
    if (m_wait > 0) --m_wait;
    while (m_wait == 0 && m_line < m_script.size()) {
        const StringView line = m_script[m_line++].view();
        if (line[0] == '#') continue;
        if (line == "wait stands" || line == "wait there") { // as the app does: until the place wants its people, or the curtain goes
            if (line == "wait stands" ? m_ready : m_ready && !m_curtain) continue;
            --m_line;
            break;
        }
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

    // What the wind does to hair and tails: a breeze outside that comes and goes, more of it at sea, none under a roof
    m_breeze += dt;
    const f32 blows = m_where == Where::Place && m_place.plan().inside ? 0.0f : (m_voyage.sails() ? 4.0f : 1.4f) * (0.7f + 0.3f * sin(m_breeze * 0.7f) + 0.25f * sin(m_breeze * 1.9f));
    for (const UniquePtr<Actor>& a : m_actors) {
        if (a->human()) a->fighter.person.wind = Vec3{0.8f, 0.0f, 0.6f} * blows;
    }
    m_wardrobe.update();
    if (m_redressed && m_wardrobe.waiting() == 0) say("{\"say\":\"dressed\",\"n\":%u}", m_redress), m_redressed = nullptr;
    // A weapon whose file has come is in the hand from now on
    if (m_armory.update()) {
        for (UniquePtr<Actor>& a : m_actors) {
            if (!a->human()) continue;
            characters::Arms arms = a->fighter.arms();
            if (m_armory.complete(arms)) a->fighter.equip(arms);
        }
    }
    controls(dt);
    Array<Vec3> walkers; // doors open for them
    for (const UniquePtr<FrayMember>& who : m_fray.members()) {
        if (!who->down) walkers.push(who->feet());
    }
    if (m_where == Where::Land) {
        const FrayMember* const lead = leading();
        const Vec3 at = lead ? lead->feet() : m_start;
        m_land.update(at, dt, walkers.span());
        // Behind the curtain nobody minds a long frame: the country is there sooner
        for (u32 i = 0; m_curtain && i < kHaste && m_land.coming() + m_land.cover().growing() > 0; ++i) m_land.update(at, 0.0f, walkers.span());
        for (i32 x, y; m_land.asks(x, y);) say("{\"say\":\"chunk\",\"x\":%d,\"y\":%d}", x, y);
        const bool all = arrived(dt); // in every frame: the app hears how much is on its way before there is ground
        if (m_land.ready(m_start) && all && !m_ready) m_ready = true, arrive(), say("{\"say\":\"stands\"}"); // now the party can come
    } else if (m_where == Where::Place) {
        m_place.update(dt, walkers, leading() ? leading()->feet() : m_start);
        m_backdrop.update();
        if (arrived(dt) && !m_ready) m_ready = true, say("{\"say\":\"stands\"}");
    }
    if (m_ready && (m_where == Where::Land || (m_where == Where::Place && !m_place.plan().inside))) { // what lives and grows there
        const Vec3 seen = leading() ? leading()->feet() : m_start;
        const auto site = [this](f32 x, f32 z, places::Site& s) { return siteOf(x, z, s); };
        m_wildlife.update(dt, seen, walkers.span(), site);
        if (m_where == Where::Place) m_cover.update(seen, site);
        for (u32 i = 0; m_where == Where::Place && m_curtain && i < kHaste && m_cover.growing() > 0; ++i) m_cover.update(seen, site);
    }
    if (!leading()) return;
    m_leader.update(dt);
    m_fray.update(dt);
    m_voyage.update(dt);
    company(dt), tools(); // who of the party is there, and what they hold: Company.cpp, Work.cpp
    floats(dt);           // words that rise, and a chest that somebody has smashed: Floats.cpp
    ways(dt);             // where the leader looks, is led, and can go no further: Ways.cpp
    if (m_embarks && m_shipKit->update()) sail(true, m_shipLuck, m_shipKind);
    const Vec3 at = leading()->feet();
    Array<String> gone;
    for (UniquePtr<Actor>& a : m_actors) {
        if (a->away) continue; // of the party, and not there
        if (!a->member) {
            a->creature.update(dt);
            continue;
        }
        FrayMember* const who = m_fray.find(a->member);
        if (!who) continue;
        if (who->down && who->side != Party) {
            if (who->side == Allies || a->talks) continue; // lies there until somebody helps them up, or they have mended
            if ((a->gone += dt) > 8.0f) gone.push(a->id);
            continue;
        }
        // Nobody of the party is left behind
        if (who->side == Party && !who->led && !who->down && !m_voyage.sails() && distance(who->feet(), at) > (m_where == Where::Land ? 38.0f : 45.0f)) {
            const Vec3 back = Quat::fromAxisAngle({0, 1, 0}, m_leader.camera.angles.yaw).rotate({who->place % 2 ? 1.0f : -1.0f, 0, 5.0f});
            const Vec3 to = m_where == Where::Land ? groundAt(at + back) : m_place.sees(at + Vec3{0, 1, 0}, groundAt(at + back) + Vec3{0, 1, 0}) ? groundAt(at + back) : at;
            who->fighter->person.teleport(to + Vec3{0, 0.1f, 0}, m_leader.camera.angles.yaw);
        }
    }
    // What a horse pulls goes behind it, and the camera looks over it
    f32 over = 0.0f;
    for (UniquePtr<Actor>& a : m_actors) {
        if (a->wagon.isNull() || !m_engine->world().alive(a->wagon)) continue;
        const Vec3 ahead = a->creature.facing(), hitch = a->creature.feet() - ahead * (0.95f * a->creature.size());
        m_engine->world().getMut<LocalTransform>(a->wagon)->value = a->towed.follow(hitch, ahead, [&](Vec3 at) { return groundAt(at); });
        if (m_leader.mount() == &a->mount) over = 2.3f;
    }
    if (!m_voyage.sails()) m_leader.lift += (over - m_leader.lift) * saturate(3.0f * dt), m_leader.room = (m_where == Where::Land ? 3.4f + 1.3f * m_leader.lift : m_leader.room);
    else m_leader.lift += ((m_voyage.helmsman() == m_leader.led() || m_voyage.ship.astern(at) ? m_voyage.ship.plan().lift : 0.0f) - m_leader.lift) * saturate(2.0f * dt); // over the flag or the ornament at the stern
    for (const String& id : gone) say("{\"say\":\"gone\",\"id\":\"%s\"}", quoted(id.view()).cStr()), remove(id.view());
    if (!m_lamp.isNull()) engine.world().getMut<LocalTransform>(m_lamp)->value.translation = at + Vec3{0, 2.3f, 0} + leading()->facing() * -0.4f;
    shelter(dt);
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
    m_wildlife.step(dt);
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
    // Whoever gathers a spell has it in the hand, or in the mouth
    for (UniquePtr<Actor>& a : m_actors) {
        a->showing = max(a->showing - dt, 0.0f);
        const FrayMember* const who = a->member ? m_fray.find(a->member) : nullptr;
        if (!who || who->down || (a->spell.key.empty() && a->showing <= 0.0f)) continue;
        if (who->led && who->fighter && who->fighter->looses() && a->showing <= 0.0f) continue; // it is an arrow
        const bool casts = who->fighter ? who->fighter->act() == Fighter::Act::Cast : who->creature->doing() == Creature::Act::Cast || who->creature->doing() == Creature::Act::Breath;
        if (casts) m_magic.gather(who->id, a->showing > 0.0f ? a->shows : a->spell.look(), who->fighter ? who->fighter->castsFrom() : who->creature->mouth());
    }
    LocalTransform& eye = *m_engine->world().getMut<LocalTransform>(m_eye);
    eye.value = m_leader.follow(dt);
    // Leaves between the camera and them give way: with a wagon behind the horse the camera is up in the crowns
    if (const FrayMember* const seen = leading()) m_engine->renderer().settings.plantAisle = max(distance(eye.value.translation, seen->middle()) - 0.8f, 0.0f);
    // A view that turns further in one frame than a hand turns it is a fault, of a device or of the stage. The log says
    // what asked for it, so that whoever sees it happen can say why
    if (const f32 turned = abs(wrapAngle(m_leader.camera.angles.yaw - m_yawSeen)), asked = min(abs(m_leader.wish.look.x), m_leader.mostTurn); m_yawKnown && turned > 0.6f) {
        NT_LOG_WARNING("Stage", "The view turned %.2f rad in a frame of %.0f ms. Asked for: %.2f rad (the mouse %.0f counts, the stick %.2f rad, touch %.2f rad). Not asked for: %.2f rad", static_cast<f64>(turned), static_cast<f64>(dt * 1000.0f), static_cast<f64>(asked), static_cast<f64>(m_asked.x), static_cast<f64>(m_asked.y), static_cast<f64>(m_asked.z), static_cast<f64>(max(turned - asked, 0.0f)));
    }
    m_yawSeen = m_leader.camera.angles.yaw, m_yawKnown = true;
    if (!m_falling.isNull()) m_engine->world().getMut<LocalTransform>(m_falling)->value.translation = places::weatherAbove(eye.value.translation, m_leader.camera.ahead()) - Vec3{0, m_roofed > 0.5f || (m_voyage.sails() && leading() && m_voyage.below(*leading())) ? 500.0f : 0.0f, 0};
    if (m_high) eye.value = Transform{leading()->feet() + Vec3{0, 34, 26}, Quat::fromAxisAngle({1, 0, 0}, -0.92f), Vec3{1.0f}};
    if (length(m_view) > 0.1f) eye.value = Transform{leading()->feet() + m_view, Quat::lookRotation(normalize(Vec3{0, 1.1f, 0} - m_view), {0, 1, 0}), Vec3{1.0f}};
    if (m_portrait) { // before them, far enough for all of them to be in the picture, and slowly around
        m_portraitAngle += m_portraitTurn * dt;
        const FrayMember& who = *leading();
        if (who.fighter) who.fighter->person.atEase = true;
        const Vec3 ahead = who.facing();
        m_portraitSeen = m_portraitNow.y > 0.0f ? m_portraitSeen + wrapAngle(m_portraitAngle - m_portraitSeen) * (1.0f - exp(-14.0f * dt)) : m_portraitAngle;
        const Quat around = Quat::fromAxisAngle({0, 1, 0}, atan2(ahead.x, ahead.z) + m_portraitSeen);
        eye.value = Transform{who.feet() + Vec3{0, 0.45f * who.tall(), 0} + around.rotate({0, 0, m_portraitFar * who.tall()}), around, Vec3{1.0f}};
        if (!m_portraitOf.empty()) lookAtPart(eye.value, who, dt);
    }
    // From further away and enlarged: a face from very near has a nose that is too large
    CameraView& lens = *m_engine->world().getMut<CameraView>(m_eye);
    const bool looks = m_portrait && !m_portraitOf.empty();
    if (looks) m_engine->seeThrough({}, 0.0f); // in play whoever is that near to the camera is not drawn; here they are what it is for
    lens.lens.fovY = looks ? kPortraitLens : render::Camera{}.fovY, lens.lens.nearPlane = looks ? 0.03f : render::Camera{}.nearPlane;
}

// One part of somebody, so that it fills the picture: a creator looks at what is being changed
void Stage::lookAtPart(Transform& eye, const FrayMember& who, f32 dt) {
    struct Part {
        const char* name;
        f32 middle, tall; // shares of the body from the feet to the neck; or, with `head`, of the head from the neck up
        bool head;
    };
    static constexpr Part kParts[] = {{"body", 0.60f, 1.45f, false}, {"back", 0.60f, 1.45f, false}, {"upper", 0.92f, 0.72f, false}, {"arms", 0.70f, 0.80f, false}, {"lower", 0.32f, 0.78f, false}, {"feet", 0.06f, 0.28f, false},
                                      {"head", 0.55f, 2.1f, true}, {"side", 0.55f, 1.9f, true}, {"face", 0.46f, 1.45f, true}, {"eyes", 0.49f, 0.62f, true}, {"mouth", 0.24f, 0.62f, true}};
    const Part* part = &kParts[0];
    for (const Part& one : kParts) {
        if (m_portraitOf == one.name) part = &one;
    }
    f32 neck = 0.86f * who.tall();
    if (who.fighter && who.fighter->person.joints().size() > characters::kHead) neck = who.fighter->person.joints()[characters::kHead].translation.y * who.fighter->person.size();
    const f32 head = max(who.tall() - neck, 0.05f);
    const Vec3 wanted{part->head ? neck + part->middle * head : part->middle * neck, (part->head ? part->tall * head : part->tall * neck) / m_portraitZoom, m_portraitTilt};
    m_portraitNow = m_portraitNow.y > 0.0f ? lerp(wanted, m_portraitNow, exp(-7.0f * dt)) : wanted;
    const f32 far = m_portraitNow.y * 0.5f / tan(kPortraitLens * 0.5f);
    const Quat turned = eye.rotation * Quat::fromAxisAngle({1, 0, 0}, -m_portraitNow.z);
    // A head is as deep as it is high: near things are seen from before its face, and not from its middle
    eye = Transform{who.feet() + Vec3{0, m_portraitNow.x, 0} + turned.rotate({0, 0, far + 0.7f * head}), turned, Vec3{1.0f}};
    eye.translation.y = max(eye.translation.y, who.feet().y + 0.05f); // not from under the ground
}

void Stage::onUi(Engine& engine, ui::Context& ui) {
    if (m_paused || m_portrait || !leading()) return;
    const platform::Extent2D size = platform::windowFramebufferSize(platform::windowAt(0));
    const Vec2 screen{static_cast<f32>(size.width), static_cast<f32>(size.height)};
    const auto write = [&](Vec3 at, StringView text) {
        Vec2 pixel;
        if (engine.pixelOf(at, pixel)) ui::drawLabel(ui.background(), *ui.fontFamily(), pixel, 26.0f * screen.y / 1080.0f, text, ui::Color::hex(0xFFF3D6), ui::TextAlign::Center);
    };
    if (!m_focus.empty()) write(m_focusAt, String::format("E   %s", m_focusLabel.cStr()).view());
    if (m_voyage.sails()) {
        const FrayMember& lead = *leading();
        const Vec3 over = lead.feet() + Vec3{0, 2.2f, 0};
        if (m_voyage.inWater(lead)) write(over, m_voyage.reachable(lead) ? "E   Climb aboard" : "E   Hail the ship");
        else if (m_voyage.helmsman() == lead.id && m_voyage.aground()) write(over, m_voyage.ship.orders.set > 0.0f ? "Aground: hold S to take in the sails" : "Aground: hold S to row her off");
        else if (m_voyage.helmsman() != lead.id && m_voyage.nearHelm(lead)) write(over, "E   Take the helm");
        else if (m_voyage.helmsman() != lead.id && m_voyage.nearDoor(lead)) write(over, m_voyage.ship.orders.door ? "E   Close the door" : "E   Open the door");
    }
    // Where a shot would go
    if (const FrayMember& lead = *leading(); lead.fighter && lead.fighter->arms().bow) ui::drawLabel(ui.background(), *ui.fontFamily(), screen * 0.5f, 22.0f * screen.y / 1080.0f, "+", ui::Color::hex(0xFFFFFF, 170), ui::TextAlign::Center);
    drawFloats(engine, ui, screen); // Floats.cpp
    drawGuide(engine, ui, screen);  // Ways.cpp
}

} // namespace adventures
