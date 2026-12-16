#pragma once

#include <Arduino.h>
#include "shared.h"

#ifndef SETTINGS_PATH
#define SETTINGS_PATH "/config/settings.json"
#endif

struct AppSettings {

  uint8_t  brightness = BKL_LEVEL_MED;
  Theme    theme      = Theme::Shark;
  uint8_t  accentColor = 0;

  bool     neopixelEnabled = false;
  bool     detectionSound = true;

  bool     autoWifiScan    = true;
  bool     autoBleScan     = true;

  uint16_t touchXMin = TOUCH_X_MIN;
  uint16_t touchXMax = TOUCH_X_MAX;
  uint16_t touchYMin = TOUCH_Y_MIN;
  uint16_t touchYMax = TOUCH_Y_MAX;

};

struct AccentOption {
  const char* name;
  uint16_t color565;
};

constexpr uint8_t ACCENT_PRESET_COUNT = 7;

AppSettings& settings();
uint8_t accentPresetClamp(uint8_t preset);
uint16_t accentColor565(uint8_t preset);
const char* accentPresetName(uint8_t preset);

const char* settingsBoardProfileId();
void settingsApplyBoardTouchDefaults();
// Sound is also stored in NVS, so mute survives without an SD card.
bool settingsSetDetectionSound(bool enabled);
void settingsLoadSound();
// Touch calibration is also stored in NVS (tagged with the board id), so it
// works without an SD card and a stale settings.json cannot undo it.
bool settingsSaveTouchCal();
bool settingsLoadTouchCal();
bool settingsLoad();
bool settingsSave();
