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
- FlockFinder iOS link: BLE GATT server for the iOS app (see ios/FlockFinder), Flock OUI e4:aa:ea baked in, "iOS app link" toggle in Flock Settings.
