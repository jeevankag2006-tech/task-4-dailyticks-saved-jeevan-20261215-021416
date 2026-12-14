# Daily Ticks Saved

**Workora App Development · Task 4 — Save Data on the Phone**  
**Developer:** Jeevan V · **Version:** 1.0.0

![Expo](https://img.shields.io/badge/Expo-SDK_58-000020?logo=expo)
![React Native](https://img.shields.io/badge/React_Native-0.88.2-20232A?logo=react)
![Checks](https://img.shields.io/badge/Original_checker-22%2F22_passed-brightgreen)

**Screen recording:** Pending real Android recording and publication.

## Overview

An offline habit tracker with versioned on-device storage, first-launch welcome and a confirmation-protected data reset.

## Key features

- Save and restore habits and completion dates using AsyncStorage.
- Show a loading state during hydration and welcome card on first launch.
- Validate saved JSON and recover from damaged data.
- Offer sample habits, rename and daily tick controls.
- Settings shows a saved-data summary and a destructive-action confirmation.

## Architecture

React Context → versioned JSON → AsyncStorage; hydrate before saving.

## Technology

React Native, Expo SDK 58, JavaScript and React hooks. Native dependencies are aligned with the Expo SDK by the setup script. React Navigation native stack. AsyncStorage for local persistence. 

## Getting started

Prerequisites: Node.js 22.13 or newer (compatible LTS recommended), npm, a compatible Expo Go app or Android emulator. Git and GitHub CLI are required for publication. From the project folder:

```bash
bash scripts/setup.sh
npm test
npm start
```

Scan the Expo QR code in Expo Go while the phone and computer share a network, or launch an Android emulator and press `a` in the Expo terminal. No API keys are required for these apps.

## Project structure

```text
App.js                 Application entry and UI/navigation
index.js               Expo registration
app.json               App configuration
package.json           Dependencies and scripts
src/                   Screens, components and pure logic
check.mjs              Original Workora automated checker
scripts/               Setup, recording and publishing tools
docs/check-results.txt Original checker results
.github/workflows/     Automated checks on GitHub
```

## Quality assurance

**22/22 checks passed** using the unmodified Workora checker on Node.js 22.16.0. See [test output](docs/check-results.txt). These checks verify required source patterns and pure logic; they do not replace native runtime testing. Dependency installation and actual Android testing were not performed in the packaging environment.

### Manual acceptance test

Start with examples, add a habit, tick it, close and reopen the app, confirm persistence, then open Settings and cancel or confirm deletion of test data.

## Record and publish

With the app running on an unlocked Android phone or emulator connected to ADB, run `bash scripts/record-demo.sh` from another Terminal tab. Follow the prompt to demonstrate the app; review the MP4. Run `bash scripts/publish.sh` to create or update the public repository with the demo and README link. Workora may require a separate publicly viewable recording link even when GitHub hosts the video.

## Credits

Built by Jeevan V using the supplied Workora App Development Task 4 starter kit. Original checker preserved. The project is an educational internship deliverable.
