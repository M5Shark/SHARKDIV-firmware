# Changelog

## v1.7.38 (not released yet)

- Fix: some microSD cards (e.g. SanDisk Extreme 32GB) not detected; safer SD retry; SD test tool.
  - The SD data-out line (MISO) gets its pull-up back after every SPI start, so cards that wait before driving it are read correctly.
  - A mount is tried at 4 MHz, then at 1 MHz.
  - "Still mounted?" now reads the card instead of trusting a saved value, so a reseated card is mounted again without a reboot.
  - Failed mounts retry after a short pause (no more "gave up until reboot"); Settings > SD card, the home SD label and Tools > SD Test retry at once.
  - After SD use the card is made to let go of the shared bus, so CC1101 / nRF24 are not locked out.
  - Status bar and home screen show the real SD state: OK, no card, or card found but can't mount (format FAT32).
  - Flock log and the BLE ESB sniffer log now mount SD through the same shared helper.
- Fix: Flock menu Home button glitch and button layout (issues #1, #2).
  - Leaving the Flock menu now repaints the home screen in full (Flock rows showed under the home tiles).
  - Each tap has one reader and needs a second sample to agree, so Home no longer gets lost or opens Flock Settings.
  - Buttons are [Home] [Prev] [Open] [Next], like the other menus; moving the cursor repaints only two rows.
  - Scanner keys are labelled for what they do on each screen (the old "<Tab"/"Tab>" labels are gone; no hidden keys).
  - Flock Settings: the "iOS app link" row can be selected; ON/OFF text no longer covers the toggle knob.
- Fix: Touch Calibrate always said "Save FAILED" (issues #9, #10).
  - Saving was switched off in the tool; it now saves, in the device's own memory (works without SD) and in settings.json on SD.
  - Each corner is the median of several firm samples; the finger must lift between targets (one held press used to fill several targets).
  - Corrupt samples above 4095 are dropped; points that don't line up are rejected.
  - A check tap in the centre must land within 30 px before anything is kept, so a bad calibration can't lock the touchscreen.
- Fix: WiFi Scanner Prev/Next moved two rows per tap (issue #4).
- Fix: Beacon Spammer (issue #5): Ch-/Ch+ step by one; the screen says "Tap Start" / "Tap Stop" to match the real buttons; the flood shows a Stop button.
- Fix: SSID Rotator (issue #6): visible Start/Stop button (it was a hidden key). BLE Spam: visible Family button, text no longer drawn over the buttons.
- Fix: the More menu froze after leaving Detectors (issue #3). The screen was never redrawn, so the old Detectors list stayed up with dead buttons; More is now fully redrawn. A slow tap on the Detectors tile no longer opens a detector by itself.
- Fix: Flipper Zero detector also matches the Flipper's Bluetooth service IDs (0x3080-0x3083), so a renamed Flipper is found (issue #8). A Flipper connected to its phone app, or with Bluetooth off, sends nothing and can't be seen.
- Fix: Meshtastic and MeshCore detectors (issue #7). The scan is passive, so the device names (sent in the scan response) never arrived; they now match the service ID in the main advertisement (Meshtastic service; Nordic UART for MeshCore). Hits show as "Unnamed BLE / Match: service". Nodes are only visible while advertising over Bluetooth with no phone connected; LoRa adverts can't be received (no LoRa radio).
- Fix: boot loop right after the splash on some ESP32-DIV V2 units ("Guru Meditation ... StoreProhibited" in XPT2046 isrPin; v1.7.37 too). The touch library attached its IRQ before storing its object pointer; touch is now polled over SPI with no interrupt. Readings stuck on the 0/4095 rails (touch controller not answering) count as no touch instead of a press that never ends.
- FlockFinder iOS link: BLE GATT server for the iOS app (see ios/FlockFinder), Flock OUI e4:aa:ea baked in, "iOS app link" toggle in Flock Settings.
