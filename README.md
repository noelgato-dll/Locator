# [!] Locator — V0.1.0 DEV HF1
A local, single-purpose Bluetooth audio locator. No accounts, analytics or external dependencies.

## Install
Upload the contents of this folder to a GitHub repository and enable Pages from the branch/root. Open the HTTPS Pages URL in iPhone Safari. Use Share > Add to Home Screen. Offline caching requires a successful initial online visit. For desktop preview run `python -m http.server 8000` in this folder.

## Test
Connect earphones, select them as media output in Control Center, remove them from ears and set media volume low. Open Locator, select a tone, confirm nobody is wearing the earphones, and start. Increase level gradually if needed. Verify Stop, 30-second timeout, background stop, all three tones, and offline relaunch. Repeat with JBL Wave Flex and Marshall Minor IV. Stop if sound routes to the wrong device. Do not use while worn.

## Limits
Uses ordinary media audio, not proprietary find commands. No Bluetooth device detection, route verification, disconnected locating, measured sound pressure or guaranteed audible distance. The level slider is relative digital gain, not a hearing-safety guarantee. iOS can interrupt playback. Native hardware and offline installation have not been tested. Header/footer follow Card Archive markup and footer styling, with Routine title sizing and Locator’s existing light/dark palette.

## HF1 — Header and footer alignment
Revised header and copyright footer only; bumped offline cache version. Audio engine and main interface unchanged.
