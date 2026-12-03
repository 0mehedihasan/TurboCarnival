# Fleet Frenzy — The Safe Run

## Game promise

**Fleet Frenzy is a short, third-person 3D fleet-driving game about getting the whole team to the celebration safely.** The player follows their car from a chase camera, controls the van's speed and steering, reads the road, and sees the consequences of their choices in a Rooya fleet-style safety report.

The challenge is safe, smooth driving—not maximum speed. The route and all people, vehicles, and records are fictional. This game does not use real driver monitoring or real event records.

## Current prototype

The app has a playable version of this journey: enter a name, select an avatar, walk to a car, microbus or truck and get in, interact with cabin items, drive a 1.4 km loop with two U-turns (chase camera) with traffic signals, speed breakers and a stop sign, follow the minimap to the Rooya Central (Vision Zero) stop bay, trigger simulated events (roadside bystanders shout a Bangla line when they see one), and review a run report and local leaderboard. The scene uses lightweight, low-poly geometry. Several violation labels are tracked at departure or in the report vocabulary but still need better matching in-world scenarios. The plan below describes the intended game; it is not a claim that every detail is finished.

## Story

It is the final afternoon of Rooya Festive 2027. A fleet driver has one last delivery to make before the team can join the celebration. The player chooses a male or female driver avatar, walks across the vehicle bay, selects a fleet car, and gets into the driver's seat. Before leaving, they manually fasten the driver's and passenger's belts, switch on headlights, clear and position the fleet camera, and check the uniform. A phone is in the cabin; the driver can mount it or leave it loose. The route crosses a busy city with changing speed limits, traffic, junctions, stop signs, roadwork, and a final entrance to the rally grounds.

Before departure, a teammate radios: “One last run. The celebration starts when we all get there. Bring the car back safe.” The player approaches the chosen vehicle, settles into the cockpit, completes the checks by hand, chooses whether to mount the phone, starts the engine, and sets off.

The road begins clear. The driver learns to build speed gently, coast, brake smoothly, and steer within lane markings. Traffic becomes denser near junctions. A bus slows ahead. A stop sign and a pedestrian crossing require the player to anticipate and stop in time. A temporary obstruction narrows the lane. A camera warning appears at a safe checkpoint. On the final stretch, the speed limit drops before the rally entrance. The player slows, parks, and rejoins the team.

A safe arrival leads to a composed results screen: a concise fleet report, one strength, one improvement, and an option to drive again.

## Player view

- **Driver and vehicle bay:** enter a name, choose a male or female avatar, then use keyboard or touch movement to walk to any of six parked vehicles (two cars, two microbuses, two trucks); the one you reach is the one you drive. The player must be near the vehicle to enter.
- **Cabin setup:** third-person view into the car. The driver physically drags the seatbelt across their body to the buckle; they can do the same for the passenger, toggle the headlight switch, wipe and reposition the fleet camera, and put on the safety vest. These are direct in-world actions with no quiz or checklist card.
- **Phone and smoking:** drag the phone onto its dashboard mount or leave it loose on the passenger seat. During the drive, touching the phone creates looking-at-phone and talking-on-phone events, plus holding-phone if it was left loose. Choosing the cigarette prop while driving records distracted driving: smoking; neither action uses a question popup.
- **Chase camera:** a third-person view from behind the car; the field of view widens with speed.
- **Road scene:** perspective lanes and markings, roadside environment, speed-limit signs, stop signs, traffic, crossings, and occasional road hazards.
- **Dashboard:** current speed, current speed limit, seatbelt/headlight/camera indicators, event score, and remaining route time.
- **Event feedback:** small HUD toasts, plus a nearby bystander who runs toward the car and shouts a Bangla line. Crashes show a short blast. Do not interrupt the drive with quiz cards, poppers, or confetti.
- **Minimap:** route, hazards (signals, speed breakers, stop sign), progress, and metres left to Rooya Central.

The avatar and vehicle choices are brief setup actions, not question screens. Keep instructions to short labels or a one-line hint; let the scene teach the rest through direct interaction.

## Controls

Speed is continuously controlled by the player. It is not set by an automatic forward-motion-only lane game.

### Touch controls

Place large, persistent controls in the lower corners of the play view so they are easy to reach:

- **Accelerator (press and hold):** builds speed gradually. Releasing it lets the vehicle coast and slow through drag.
- **Brake (press and hold):** reduces speed. A sudden, forceful speed drop can count as harsh braking.
- **Steering (left/right):** guide the van within its lane and around hazards. A steering slider or two large buttons can be selected after the first usability pass.

### Keyboard controls

- **W / Up Arrow:** accelerate while held.
- **S / Down Arrow:** brake while held.
- **A/D / Left/Right Arrow:** steer.
- **Shift + W:** floor it (fast enough to count as harsh acceleration).
- **Space:** emergency brake; use only when needed, with strong vehicle deceleration.

Controls need clear pressed states and must work with keyboard and touch without requiring motion, microphone, camera, or location permissions.

## Run structure

1. **Select and board:** enter a name, choose a driver avatar, and walk to any parked vehicle with WASD/arrow keys or the on-screen pad. Enter only when close.
2. **Manual pre-drive check:** fasten driver and passenger seatbelts; switch on headlights; clear and position the road-facing/driver-facing camera; check the uniform; choose to mount the phone or leave it loose. Skipped checks can register their matching violations when the driver departs.
3. **Settle in:** pull away, observe the first speed-limit sign, practice smooth acceleration, coasting, braking, and lane keeping.
4. **City traffic:** manage following distance, brake for a slowing vehicle, obey a stop sign, and give room to crossings.
5. **Focus and visibility:** ignore fictional phone/smoking distractions while moving; attend to a camera visibility warning at a safe checkpoint.
6. **Changing conditions:** slow before a bend, navigate roadworks, keep lane position, and avoid abrupt actions near traffic.
7. **Finish approach:** stop in the lime bay under the Rooya Central Vision Zero arch at the end of the 1.4 km loop to complete the run (+100). Overshooting ends the run without the bonus.
8. **Fleet report:** show safety outcomes with a reason per event, the score (can be negative), and the local leaderboard; offer replay.

Target run time is **up to 5 minutes** (a careful lap takes about 3) for the first playable version, adjustable after feel and usability feedback.

## Violation categories from the supplied Rooya label list

### Road-facing events

- Speed Limit Violation
- Stop Sign Violation
- Tailgating
- Rollover Detection
- Lane Drift Found
- Collision
- Headlights Off
- Camera Lens Covered
- Wrong Camera Position
- Camera Partially Obstructed
- Forward Collision Alert
- Near Miss

### Driver-facing events

- Distracted Driving: Smoking
- Cellphone Distracted Driving: Holding Phone, Looking at Phone, Talking on Phone
- Camera Lens Covered
- Driver Seatbelt Violation
- Passenger Seatbelt Violation
- Uniform non-compliance
- Wrong Camera Position
- Camera Partially Obstructed
- Driver Fatigue

These labels are treated as game-design references. No actual driver IDs, event IDs, trip IDs, timestamps, or footage are included. Driver-facing conditions are fictional, simulated events; the game never activates a device camera or assesses a real person.

## Rules and score

- **Smooth driving earns points:** obey posted limits, accelerate gradually, brake with adequate distance, hold lane, maintain following distance, stop at stop signs, complete pre-drive checks, and react early to hazards.
- **Unsafe driving loses points:** speeding, harsh acceleration, harsh braking, lane drift, tailgating, stop-sign violations, near misses, and collisions.
- **Collision:** a crash shows a blast and stops the car; end the run early only for a major collision; smaller mistakes reduce score and let the player continue.
- **Safety events:** use thresholds based on simulated speed and timing, not random quiz answers. Speeding is measured against the current posted limit; tailgating uses the player's distance to the vehicle ahead. Harsh acceleration and braking use telematics thresholds on the speed change within any 1-second window, counting only the driver's own pedal input: KSA 13 km/h up / 10 km/h down (UK equivalents 8 mph / 6 mph). Normal gas (10 km/h/s) and brake (8 km/h/s) stay under them; Shift + W and Space cross them. Red lights and speed breakers taken above 20 km/h are also scored.
- **Results:** list event counts and score, then show one positive behavior and one improvement in plain language.

## First 3D implementation scope

Build a modest, code-generated Three.js scene, taking inspiration from Baper Rasta's browser-first approach:

- low-poly male/female driver avatars and selectable fleet cars in a roadside vehicle bay;
- walk controls and a proximity-gated enter-vehicle interaction;
- cabin setup actions for seatbelts, headlights, camera visibility/position, uniform, and optional phone mounting;
- third-person chase camera behind the car;
- road surface, lane markings, roadside blocks/trees, signs, and low-poly traffic;
- deterministic route/event sequence for consistent scoring;
- direct accelerator, brake, and steering input mapped to vehicle speed, position, and scene motion;
- HUD speedometer and current speed limit;
- fictional violation tracking and summary screen;
- responsive touch controls and desktop keyboard controls.

Keep geometry and materials lightweight for mobile browser performance. This first version is a compact arcade simulation, not a real vehicle simulator or a copy of Baper Rasta's code or assets. Expand visual fidelity only after speed-control feel and event feedback are working.

### Motion and result rules

- Use restrained animation for movement, steering feedback, scene transitions, and clear state changes.
- Do not use confetti or poppers. Crash blasts are gameplay feedback; show the result in a calm, readable report.
- Keep event messages short and non-blocking so the player can stay focused on the road.

## Acceptance checklist

- The player can accelerate, coast, brake, and steer continuously.
- Speed and speed-limit changes are visible in the cockpit HUD and affect scoring.
- Smooth and harsh acceleration/braking produce different outcomes.
- At least traffic, a speed-limit sign, a stop sign, and a collision-risk event appear in a run.
- Touch and keyboard controls work; controls stay reachable and understandable.
- The 3D scene is responsive on phone and desktop layouts.
- The end report includes event counts, score, safe-driving feedback, and replay.
- No real driver, trip, or event data is present; no device sensors or permissions are requested.
