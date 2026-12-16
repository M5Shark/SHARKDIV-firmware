#include <ArduinoJson.h>
#include <Preferences.h>
#include <SD.h>
#include "SettingsStore.h"
#include "utils.h"


static AppSettings g_settings;
AppSettings& settings() { return g_settings; }

// UI generation written to settings.json; older files are moved onto the Shark
// theme once when the UI generation changes.
static constexpr uint8_t kUiGeneration = 2;

static const AccentOption kAccentPresets[] = {
  {"Orange", 0xFBE4},
  {"Green",  0xB721},
  {"Red",    0xF800},
  {"Cyan",   0x07FF},
  {"Purple", 0xF81F},
  {"Yellow", 0xFFE0},
  {"White",  0xFFFF},
};

uint8_t accentPresetClamp(uint8_t preset) {
  if (preset >= ACCENT_PRESET_COUNT) return 0;
  return preset;
}

uint16_t accentColor565(uint8_t preset) {
  return kAccentPresets[accentPresetClamp(preset)].color565;
}

const char* accentPresetName(uint8_t preset) {
  return kAccentPresets[accentPresetClamp(preset)].name;
}

const char* settingsBoardProfileId() {
  return TOUCH_PROFILE_ID;
}

void settingsApplyBoardTouchDefaults() {
  auto& s = g_settings;
  s.touchXMin = TOUCH_X_MIN;
  s.touchXMax = TOUCH_X_MAX;
  s.touchYMin = TOUCH_Y_MIN;
  s.touchYMax = TOUCH_Y_MAX;
}

// Rejects calibrations that would make touch unusable (or divide by zero in
// map()): each axis must span a real part of the 12-bit raw range.
static bool touchCalPlausible(uint16_t xMin, uint16_t xMax, uint16_t yMin, uint16_t yMax) {
  const int sx = abs((int)xMax - (int)xMin);
  const int sy = abs((int)yMax - (int)yMin);
  return xMin <= 4095 && xMax <= 4095 && yMin <= 4095 && yMax <= 4095 &&
         sx >= 1000 && sy >= 1000;
}

bool settingsSaveTouchCal() {
  const auto& s = g_settings;
  if (!touchCalPlausible(s.touchXMin, s.touchXMax, s.touchYMin, s.touchYMax)) return false;
  Preferences prefs;
  if (!prefs.begin("shark_touch", false)) return false;
  bool ok = prefs.putString("board", TOUCH_PROFILE_ID) > 0;
  ok = (prefs.putUShort("xMin", s.touchXMin) == 2) && ok;
  ok = (prefs.putUShort("xMax", s.touchXMax) == 2) && ok;
  ok = (prefs.putUShort("yMin", s.touchYMin) == 2) && ok;
  ok = (prefs.putUShort("yMax", s.touchYMax) == 2) && ok;
  prefs.end();
  return ok;
}

bool settingsLoadTouchCal() {
  Preferences prefs;
  if (!prefs.begin("shark_touch", true)) return false;  // nothing saved yet
  bool ok = false;
  if (prefs.isKey("xMin") && prefs.getString("board", "") == TOUCH_PROFILE_ID) {
    const uint16_t xMin = prefs.getUShort("xMin", 0), xMax = prefs.getUShort("xMax", 0);
    const uint16_t yMin = prefs.getUShort("yMin", 0), yMax = prefs.getUShort("yMax", 0);
    if (touchCalPlausible(xMin, xMax, yMin, yMax)) {
      auto& s = g_settings;
      s.touchXMin = xMin;  s.touchXMax = xMax;
      s.touchYMin = yMin;  s.touchYMax = yMax;
      ok = true;
    }
  }
  prefs.end();
  return ok;
}

static bool settingsTouchSavedForBoard(const StaticJsonDocument<512>& doc) {
  JsonObjectConst touch = doc["touch"];
  if (touch.isNull()) {
    return false;
  }
  if (!touch["xMin"].is<uint16_t>() || !touch["xMax"].is<uint16_t>() ||
      !touch["yMin"].is<uint16_t>() || !touch["yMax"].is<uint16_t>()) {
    return false;
  }
  const char* savedBoard = doc["board"] | "";
  if (savedBoard[0] == '\0') {
    return true;
  }
  return strcmp(savedBoard, TOUCH_PROFILE_ID) == 0;
}

static bool sd_mounted = false;
static bool mountSD() {

  if (sd_mounted) {
    if (isSDCardAvailable()) return true;  // real I/O check, not the saved card type
    sd_mounted = false;
  }

  sd_mounted = isSDCardAvailable();
  return sd_mounted;
}

static bool ensureDir(const char* dirPath) {
  if (!mountSD()) return false;
  if (!SD.exists(dirPath)) {
    if (SD.mkdir(dirPath)) return true;

    if (dirPath && dirPath[0] == '/') {
      return SD.mkdir(dirPath + 1);
    }
    return false;
  }
  return true;
}

bool settingsSetDetectionSound(bool enabled) {
  g_settings.detectionSound = enabled;
  Preferences prefs;
  if (!prefs.begin("shark_audio", false)) return false;
  const bool ok = prefs.putBool("enabled", enabled) == 1;
  prefs.end();
  return ok;
}

static bool soundStored = false;
void settingsLoadSound() {
  soundStored = false;
  Preferences prefs;
  if (prefs.begin("shark_audio", true)) {
    soundStored = prefs.isKey("enabled");
    g_settings.detectionSound = prefs.getBool("enabled", true);
    prefs.end();
  }
}

bool settingsLoad() {
  settingsApplyBoardTouchDefaults();
  const bool touchFromNvs = settingsLoadTouchCal();
  settingsLoadSound();
  // initSDCard() just tried (twice for a slow card); don't add a third boot try.
  if (!mountSD()) return false;
  if (!SD.exists(SETTINGS_PATH)) return true;

  File f = SD.open(SETTINGS_PATH, FILE_READ);
  if (!f) return false;

  StaticJsonDocument<512> doc;
  DeserializationError err = deserializeJson(doc, f);
  f.close();
  if (err) return false;

  auto& s = g_settings;
  s.brightness      = doc["brightness"]      | s.brightness;
  if (s.brightness < 16) s.brightness = 16;
  {
    // Accept the stored theme, mapping legacy values safely into 0-3.
    uint8_t t = doc["theme"] | (uint8_t)s.theme;
    if (t > (uint8_t)Theme::Shark) t = (uint8_t)s.theme;
    s.theme = (Theme)t;
  }
  // One-time UI migrations: settings written before the current UI generation
  // move onto the Shark theme (the SHARKDIV brand palette) once; after that
  // the stored choice wins. uiV 1 = M5SHARK UI, 2 = SHARKDIV brand UI.
  if ((doc["uiV"] | (uint8_t)0) < kUiGeneration) {
    s.theme = Theme::Shark;
  }
  s.accentColor     = accentPresetClamp(doc["accentColor"] | s.accentColor);
  s.neopixelEnabled = doc["neopixelEnabled"] | s.neopixelEnabled;
  if (!soundStored) s.detectionSound = doc["detectionSound"] | s.detectionSound;

  s.autoWifiScan    = doc["autoWifiScan"]    | s.autoWifiScan;
  s.autoBleScan     = doc["autoBleScan"]     | s.autoBleScan;

  if (s.autoWifiScan != s.autoBleScan) {
    bool en = (s.autoWifiScan || s.autoBleScan);
    s.autoWifiScan = en;
    s.autoBleScan  = en;
  }

  if (touchFromNvs) {
    // The calibration in NVS is the newest one; keep it.
  } else if (settingsTouchSavedForBoard(doc)) {
    JsonObjectConst touch = doc["touch"];
    const uint16_t xMin = touch["xMin"] | s.touchXMin, xMax = touch["xMax"] | s.touchXMax;
    const uint16_t yMin = touch["yMin"] | s.touchYMin, yMax = touch["yMax"] | s.touchYMax;
    if (touchCalPlausible(xMin, xMax, yMin, yMax)) {
      s.touchXMin = xMin;  s.touchXMax = xMax;
      s.touchYMin = yMin;  s.touchYMax = yMax;
    } else {
      settingsApplyBoardTouchDefaults();
    }
  } else {
    settingsApplyBoardTouchDefaults();
  }

  return true;
}

bool settingsSave() {
  sdRetryMount();

  if (!ensureDir("/config")) {
    sd_mounted = false;
    if (!ensureDir("/config")) return false;
  }

  File f = SD.open(SETTINGS_PATH, FILE_WRITE);
  if (!f) {
    sd_mounted = false;
    if (!mountSD()) return false;
    f = SD.open(SETTINGS_PATH, FILE_WRITE);
    if (!f) return false;
  }

  auto& s = g_settings;
  StaticJsonDocument<512> doc;
  doc["board"]           = TOUCH_PROFILE_ID;
  doc["uiV"]             = kUiGeneration;  // UI generation marker (see settingsLoad)
  doc["brightness"]      = s.brightness;
  doc["theme"]           = (uint8_t)s.theme;
  doc["accentColor"]     = s.accentColor;
  doc["neopixelEnabled"] = s.neopixelEnabled;
  doc["detectionSound"] = s.detectionSound;

  doc["autoWifiScan"]    = s.autoWifiScan;
  doc["autoBleScan"]     = s.autoBleScan;

  JsonObject t = doc.createNestedObject("touch");
  t["xMin"] = s.touchXMin;
  t["xMax"] = s.touchXMax;
  t["yMin"] = s.touchYMin;
  t["yMax"] = s.touchYMax;

  bool ok = serializeJson(doc, f) > 0;
  f.close();
  return ok;
}
