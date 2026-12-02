# TurboCarnival web app

Next.js application for the Rooya Road Rally event-game prototype. Fleet Frenzy is a fictional, low-poly 3D driving game. The project currently runs locally and does not require an account or backend.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). To create a production build, run `npm run build`; to run the linter, run `npm run lint`.

## Stack

- Next.js App Router, React, and TypeScript
- Three.js for Fleet Frenzy’s 3D scene
- Framer Motion for selected interface transitions
- Lucide React icons
- CSS in `src/app/globals.css` (lobby) and `src/app/fleet.css` (Fleet Frenzy)

## Fleet Frenzy flow

1. Enter your name (required, remembered on this device) and choose a male or female driver avatar.
2. Walk to any of the parked cars using **W/A/S/D** or the on-screen movement pad and get in when close. There is no car picker; the car you walk to is the car you drive.
3. In the cabin, drag each seatbelt to its buckle. Switch on lights, clean and position the camera, put on the vest, and optionally mount the phone.
4. Start the engine. Drive with **W/Up** to accelerate, **S/Down** to brake, **A/D** or the arrow keys to steer, **Shift** with **W** to floor it, and **Space** for the emergency brake. Harsh acceleration is logged when speed rises 13+ km/h within 1 second, harsh braking when it drops 10+ km/h within 1 second (KSA thresholds); normal gas and brake stay under both. Touch players use the on-screen controls.
   The route curves and has two traffic signals, two speed breakers (warning sign 25 m before each) and a stop sign. Hitting traffic or the curb causes a blast and stops the car; a big crash ends the run. When you break a rule, a nearby bystander runs toward the car and shouts a funny Bangla line in a speech bubble.
5. Phone use and smoking are direct in-drive actions that record fictional safety events. They do not open quiz prompts.
6. Follow the route minimap to **Rooya Central**, the Vision Zero arch 560 m from the start, and stop in the lime bay (+100). Driving past it or running out of the 80-second timer also ends the run, with a different title.
7. Review the report: score (can go negative), every event with the reason it was logged, and the top-10 leaderboard with your run highlighted. The leaderboard is stored in this browser only (`localStorage`), so it is shared per device, not across devices.

The game uses fictional scenarios only. It does not access device cameras, microphones, location, or real driver records. It is an arcade prototype, not a vehicle simulator. Some listed safety categories still need complete gameplay scenarios.

## Project files

- `src/app/page.tsx` — event lobby and prize-spin prototype.
- `src/app/FleetDrive.tsx` — Fleet Frenzy setup, 3D scene, controls, simulated events, bystander shouts (`SHOUTS`), minimap, report, and leaderboard.
- `src/app/fleet.css` — Fleet Frenzy HUD, cards, minimap, speech bubbles, and report styling.
- `src/app/globals.css` — global and lobby styling.
- `src/app/PrizeSpin.tsx`, `src/app/DiceDraw.tsx` — Pit Stop Prize Spin and Fleet Dice.
- `public/brand/` — Rooya logo files used by the app.

See the repository’s [build plan](../BUILD_PLAN.md) and [Fleet Frenzy game plan](../FLEET_FRENZY_GAME_PLAN.md) for product scope and the target experience.
