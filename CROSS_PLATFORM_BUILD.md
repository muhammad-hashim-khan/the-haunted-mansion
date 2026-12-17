# The Haunted Mansion — Cross-Platform Build & Packaging Guide

One shared React + TypeScript + Three.js codebase builds and runs natively across **Web Browser**, **Android APK (Capacitor)**, and **Windows EXE (Electron)**.

> **Environment Note:** Cloud build containers verify the TypeScript/Vite web bundle and Electron TypeScript compilation. Compiling the final `.apk` binary requires a local **Android SDK + Java 17** installation (or Android Studio), and packaging the `.exe` installer requires **Windows** (or Linux/macOS with Electron Builder + Wine).

---

## 1. Shared Architecture Summary

- **Web, Android & Windows Gameplay Core (`src/`)**: Identical 3D mansion (Ground Floor, First Floor, Basement, Attic), 10 missions, 7 evidence items, 5 interactive puzzles, Ghost AI finite-state machine, paranormal Horror Director, spatial Web Audio, and 3 endings (`escape`, `true_ending`, `bad_ending`).
- **Centralized Platform & Input Abstraction (`src/platform/`)**:
  - `InputManager.ts`: Auto-detects `keyboard_mouse`, `touch`, or `gamepad`, or honors manual Settings overrides (`auto`, `desktop`, `touch`). Hides desktop `[E]`/`WASD` hints on touchscreens and hides mobile joystick/touch buttons on Windows/desktop.
  - `PlatformManager.ts`: Handles Capacitor Android fullscreen StatusBar, SplashScreen hide, background pause/resume, Android hardware Back button stack, Windows Electron `[F11]` fullscreen toggling, and clean app exit.
  - `SaveStorage.ts`: Mirrors saves/settings/credits seamlessly to `localStorage` (Web), `@capacitor/preferences` (Android), and `app.getPath('userData')/saves/*.json` (Windows Electron).

---

## 2. Android APK Build (Capacitor + Android Studio)

### Prerequisites (Local Machine)
1. Node.js 20+ and npm
2. Java JDK 17
3. Android Studio (with Android SDK Platform 35 & Build Tools installed)

### Install Capacitor Android Tooling Locally
```bash
npm install -D @capacitor/cli @capacitor/android
```

### Build & Sync Web Assets into Android Project
```bash
npm run cap:sync
```

### Debug APK (Command Line or Android Studio)
```bash
# Option A: Open directly in Android Studio
npm run cap:open:android

# Option B: Build Debug APK directly via Gradle
npm run cap:build:apk:debug
```
- **Debug APK output path:**
  `android/app/build/outputs/apk/debug/app-debug.apk`

### Release APK Signing (No Hardcoded Passwords)
Generate an upload keystore if you do not already have one:
```bash
keytool -genkey -v -keystore haunted-mansion-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias blackwood
```
Provide signing credentials via environment variables **or** a gitignored `android/keystore.properties` file:
```properties
storeFile=../haunted-mansion-release.jks
storePassword=YOUR_KEYSTORE_PASSWORD
keyAlias=blackwood
keyPassword=YOUR_KEY_PASSWORD
```
Then build the signed release APK:
```bash
npm run cap:build:apk:release
```
- **Release APK output path:**
  `android/app/build/outputs/apk/release/app-release.apk`

### Install on Android Device via USB
```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

---

## 3. Windows EXE Build (Electron + Electron Builder)

### Prerequisites (Local Windows Machine)
1. Node.js 20+ and npm
2. Windows 10/11 (x64)

### Install Electron Packaging Dependencies Locally
```bash
npm install -D electron electron-builder
```

### Package Windows Installer & Portable EXE
```bash
npm run electron:build:win
```
This runs `vite build`, compiles `electron/tsconfig.json` into `dist-electron/`, and invokes `electron-builder` using `electron-builder.yml` and `build/icon.ico`.

- **NSIS Installer EXE output path:**
  `release-win/TheHauntedMansion-Setup-1.0.0-x64.exe`
- **Portable Standalone EXE output path:**
  `release-win/TheHauntedMansion-Portable-1.0.0-x64.exe`

### Save Data Location on Windows
Settings and progress JSON files are written safely via allowlisted IPC to:
`%APPDATA%\The Haunted Mansion\saves\`
(Never inside `Program Files` or temporary extraction folders.)

---

## 4. Cross-Platform QA Verification Checklists

### Android APK Checklist
1. [ ] App launches cleanly in landscape fullscreen with splash screen fade-out and hidden system bars.
2. [ ] Main Menu, Pause Menu, Settings, Inventory, Journal, and Puzzle modals scale and scroll properly on phone & tablet aspect ratios.
3. [ ] Left analog virtual joystick moves smoothly in all 360° directions and syncs cleanly with the Sprint toggle button.
4. [ ] Right-side multitouch drag rotates camera cleanly while moving with the left thumb.
5. [ ] Touch buttons (`Use/Hide`, `Light`, `Reload`, `Sprint`, `Crouch`, `Satchel`, `Journal`, `Pause`) respond accurately with `>=44px` hit areas and no desktop key prompts shown.
6. [ ] Pressing Android Back button closes open documents/puzzles/modals first, pauses during gameplay, and exits only from the Main Menu.
7. [ ] App backgrounding (`Home` / `Overview`) suspends WebGL loop & audio cleanly and auto-saves + pauses gameplay without phantom `dt` jumps on resume.
8. [ ] Saves persist across full Android app force-close and relaunch via `@capacitor/preferences`.
9. [ ] Graphics Quality (`Low`, `Medium`, `High`) scales DPR, shadows, particles, textures, and Ghost AI sensor intervals smoothly.

### Windows EXE Checklist
1. [ ] Double-clicking Desktop/Start Menu shortcut or Portable `.exe` launches the windowed `1280x760` desktop app offline without browser chrome or DevTools.
2. [ ] `F11` and `Settings -> Display Mode` toggle seamlessly between Windowed and Borderless Fullscreen.
3. [ ] Mouse Pointer Lock, `WASD`, `Shift`, `Ctrl/C`, `E`, `F`, `R`, `I`, `J`, `Esc`, and optional XInput/Gamepad controls work smoothly without showing mobile touch overlays.
4. [ ] Saves persist across restarts inside `%APPDATA%\The Haunted Mansion\saves\`.
5. [ ] Clicking `Exit` on the Main Menu closes the Electron application cleanly.
6. [ ] All 10 missions, 7 evidence items, 5 puzzles, Ghost AI, paranormal events, and all 3 endings (`escape`, `true_ending`, `bad_ending`) complete cleanly.
