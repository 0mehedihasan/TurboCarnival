# TurboCarnival Build Plan

## Product goal

Build an open-source event-games platform Rooya can use for its annual festive event and other organizations can rebrand. **Rooya Road Rally 2027 (RRR)** is the first theme. Brand, event content, teams, and prizes should become configuration rather than assumptions in the game code.

## Product principles

- **Hands-on play:** Fleet Frenzy is a driving game. The player moves through the scene, boards a car, performs cabin actions, and controls the vehicle. It has no quiz questions or answer cards.
- **Concise interface:** keep copy short and controls clear. Put interaction in the 3D scene and cockpit wherever practical.
- **Restrained motion:** use motion to explain state changes. Do not use poppers or confetti. Crash blasts are allowed as direct gameplay feedback; result screens stay calm.
- **Reusable by default:** make branding, event copy, game content, teams, and prizes configurable as the platform grows.
- **Local-first launch:** support a host running the event on one device without accounts, a paid backend, or a hosted database quota.
- **Fictional safety scenarios:** use Rooya’s supplied event labels as design vocabulary only. Do not include real driver identifiers, account emails, trip IDs, event IDs, timestamps, or labelling records.
- **Accessible controls:** support keyboard and touch, clear pressed states, readable contrast, and reduced motion.

## Current implementation

The app foundation and first game prototype are in place in `app/`.

- **Event lobby:** Rooya Road Rally landing page with a Fleet Frenzy entry and Pit Stop Prize Spin prototype.
- **Editable prize wheel:** hosts can add, rename, enable/disable, reorder, recolour and weight prize options, rename the wheel, choose whether winners are removed, reset to defaults, and import/export the configuration as JSON. Slice sizes follow the weights, draws use unbiased Web Crypto randomness, the wheel stops with the pointer on the winning slice, and a timestamped draw history with frequency counts is kept locally. Space also spins the wheel.
- **Fleet Dice:** a second event game with a locally saved team/name list shared across sessions. “Team roll” gives each name a coloured die, picks the highest roll, resolves leader ties with further rolls, and shows standings; “Just roll” rolls 1–6 plain dice and shows the total. Rolls use Web Crypto randomness and reduced motion skips the tumble.
- **Spot the Signal:** a 60-second tap game: find the one road sign that is different in a growing grid. Scores count for the player's team.
- **Fleet Frenzy setup:** enter a player name, choose a male or female low-poly avatar, walk to any of six parked vehicles (two cars, two microbuses, two trucks) with keyboard or touch controls, then get in when close (no car picker).
- **Cabin actions:** drag driver and passenger seatbelts to their buckles, switch headlights, clean and position the camera, put on a vest, and optionally mount the phone.
- **Driving:** full-screen third-person chase view with shadows and a recycled city street that follows a closed loop with two U-turns (`app/src/lib/route.ts`), hold-to-accelerate and hold-to-brake controls, steering, speed and speed-limit display, traffic, four traffic signals, four speed breakers, a stop sign, crash blasts, and simulated score events. Harsh acceleration/braking use KSA telematics thresholds (13 / 10 km/h change within 1 second).
- **Route and finish:** a minimap shows the route, hazards and progress to **Rooya Central**, a Vision Zero arch with a stop bay where the 1.4 km loop starts and ends. Stopping in the bay completes the run; overshooting or the 5-minute timer also ends it.
- **Roadside bystanders:** male and female pedestrians line the pavement; on a violation the nearest one runs toward the car and shouts a funny Bangla line.
- **Teams:** players pick a team before playing; the homepage standings add up each player's best score in each game. Host setup edits teams and clears scores.
- **Report and leaderboard:** event counts with a plain-language reason for each, a score that can go negative, and a top-10 leaderboard saved in the browser.
- **Direct risk actions:** phone use and smoking are player-triggered actions during the drive. They record simulated labels without a quiz or modal question.
- **Stack:** Next.js App Router, React, TypeScript, Three.js, Framer Motion, and Lucide icons. Styling is in the app’s CSS.

This is a lightweight, low-poly arcade prototype. Some labels in the report vocabulary are not yet triggered by a corresponding road or cabin scenario. The prototype does not yet save event settings, support teams or shared sessions, or use production-ready 3D assets.

## Roadmap

### 1. Finish the core driving loop — in progress

- Refine the avatar-to-car-to-cabin-to-road journey and make each action feel direct.
- Tune steering, acceleration, braking, speed-limit events, stop signs, traffic spacing, near misses, and collision feedback.
- Ensure controls and HUD stay usable on both desktop and touch screens.
- Keep the run concise and the report readable; avoid long instructional copy.
- Verify that every displayed safety label has a believable game trigger, or keep it out of the report until it does.

**Complete when:** a player can board the car, perform the key pre-drive actions, drive using their own speed and steering inputs, experience fair cause-and-effect safety events, and understand the final report.

### 2. Event configuration and local persistence — in progress

- Prize-pool configuration and local persistence are in place for Pit Stop Prize Spin. Team setup is in place too. Event name, colors, logo, and game availability remain to be done.
- Configure event name, colors, logo, game availability, teams, and prize pool.
- Save settings locally and support JSON export/import so a host can move an event between devices.
- Add a host preview and a participant-facing lobby.

**Complete when:** a host can prepare an event and restore it without an account or server.

### 3. Reusable event operations — planned

- Make the theme and game rules data-driven rather than Rooya-specific.
- Add clear host controls for starting, resetting, and presenting a game.
- Keep prize-draw rules explicit and separate random prize outcomes from Fleet Frenzy skill scores.

### 4. Accessibility, polish, and publishing — planned

- Review keyboard, touch, screen-reader announcements, reduced motion, contrast, responsive layouts, and offline behavior.
- Replace placeholder geometry with optimized, licensed or original assets as appropriate.
- Document self-hosting, themes, game extension points, and asset licensing.
- Validate a static hosting target against the app’s actual deployment needs.

### 5. Optional shared backend — only if needed

Do not make the first release depend on Supabase or another hosted free tier. If the event later needs participants on separate devices, add a backend adapter and select a self-hostable or hosted option based on real deployment needs. Define room access, host permissions, reconnect behavior, data retention, and server-side scoring before introducing shared state.

## Event concept

**Rooya Road Rally 2027** is the working theme. Fleet Frenzy follows a driver from the vehicle bay into the cabin, through manual safety actions, and onto a short city route. The goal is a safe arrival at the festive gathering. Use a dark navy and green palette with the supplied Rooya logo; keep all driving records fictional. Brand usage and the final event details still need confirmation from the event owner.

Other previously proposed games, such as Pit Stop Prize Spin, remain optional event modes. They should not delay completion of the Fleet Frenzy core loop.

## Decision log

- **2026-12-02:** Choose Next.js, React, and TypeScript for the app direction; keep the initial experience backend-free and local-first.
- **2026-12-02:** Use “Rooya Road Rally” as the working visual concept and “Rooya Festive 2027” as the event label; RRR is the short form.
- **2026-12-02:** Replace the earlier quiz/lane-dodging direction with a 3D action-driving game. Player control of speed and steering is central.
- **2026-12-02:** Use Three.js for a lightweight code-built 3D scene, taking broad inspiration from Baper Rasta’s browser-game approach without reusing its code or assets.
- **2026-12-02:** Define the player journey as avatar selection, vehicle selection, walking to and entering the car, manual cabin actions, then third-person (chase-camera) driving.
- **2026-12-02:** Treat supplied Rooya event labels as fictional gameplay vocabulary. Phone use and smoking are direct actions during play; there are no quiz prompts.
- **2026-12-02:** Keep visual feedback restrained: no poppers, confetti, or surprise result animation.
- **2026-12-02:** Build the event lobby, prize-spin prototype, and early Fleet Frenzy loop. Continue from the current implementation; do not restart from the original blank-app assumption.
- **2026-12-03:** Redesign Fleet Frenzy as a full-screen chase-camera game; drop the car picker (walk to any car); add corners, traffic signals, speed breakers and crash blasts; allow negative scores; add name entry and a local leaderboard; add Bangla bystander shouts; add a route minimap ending at Rooya Central (Vision Zero); switch harsh acceleration/braking to KSA 1-second speed-change thresholds. "Red Light Violation" and "Speed Breaker Taken Fast" are new labels outside Rooya's supplied list and need the event owner's confirmation.
