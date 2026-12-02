# TurboCarnival Reference Games Analysis

## Purpose and scope

This review examines the six projects in `ref_projects/` as product and interaction references for TurboCarnival. The descriptions below distinguish capabilities stated in project documentation or visible in source from ideas that TurboCarnival could adapt. Repository instructions (`AGENTS.md`) were treated as instructions for those reference repositories, not as product requirements.

## At a glance

| Reference | Game type | Main interaction | Persistence / platform |
|---|---|---|---|
| `Spin_The_Wheel_Game-main` | Configurable decision/prize wheel | Edit and enable entries, then spin | React web app; local app state |
| `what-should-i-eat-main` | Meal picker | Filter meal categories, spin, save favourites | Static web; browser localStorage |
| `whats-for-dinner-wheel-main` | Dinner picker | Choose proteins, edit dish pool, spin | Static web; browser localStorage |
| `whozzie-main` | Group name picker: wheel, dice, ladder | Enter names, choose game, reveal winner/order | Web; shared localStorage, English/Korean |
| `triple_seven_slots_game-main` | Slot machine plus timed prize wheel | Place bet and spin; claim wheel reward | Flutter Android/iOS/Web; locally stored balance |
| `spinwheelplus-embed-main` | Hosted wheel and mystery-box embed documentation | Play hosted wheel or reveal box on another site | iframe/loader integration; hosted product |

---

## 1. Configurable spin wheel — `Spin_The_Wheel_Game-main`

### What it does
A general-purpose wheel for choices, prizes, numbers, names, or other entries. It pairs a canvas-rendered wheel with an entry editor and a result history panel.

### Features
- Add, edit, delete, duplicate, enable, and disable entries; shuffle or alphabetize them.
- Set a custom title and description; example entry sets are provided.
- Wheel segments adapt to active entries; the README describes support for 100+ entries.
- Spin animation uses easing and a pointer to communicate the result.
- Results are timestamped and can be sorted by time or frequency; common results are summarized.
- Responsive layout and animated interface. README also describes image support, though it labels parts of that feature as future enhancement; treat image behavior as incomplete unless confirmed in code.

### Interaction flow
1. The host edits the wheel title/description and adds or replaces entries.
2. They can reorder the list and toggle entries out of the draw without deleting them.
3. The participant presses the spin control (or interacts with the wheel); the wheel animates and decelerates.
4. A result is displayed and added to the result history/statistics.

### Interaction character
This is the strongest reference for an **event operator/configuration experience**: the host has meaningful control over the choice pool while the player gets a simple, high-feedback reveal. Keep “disable for now” separate from delete, and make the active-entry count and result history visible.

---

## 2. What Should I Eat? — `what-should-i-eat-main`

### What it does
A meal suggestion wheel focused on halal-friendly food, with dishes grouped by meal categories.

### Features
- 62 built-in dishes across breakfast, lunch, dinner, snacks, desserts, drinks, and quick bites.
- Category filters determine which dishes can be dealt onto the wheel; up to 12 are shown at once.
- Favourites can be saved, revisited, and used as the only selection pool.
- Result card provides the selected dish details; the result is designed to agree with the pointer’s slice.
- Optional synthesized sound and confetti; both can be configured.
- Light/dark themes, keyboard Space-to-spin, reduced-motion support, and a small “CAT” keyboard easter egg.
- Preferences are saved in localStorage.

### Interaction flow
1. The user selects one or more meal categories.
2. The app deals a manageable subset onto the wheel.
3. The user spins with the button or Space key.
4. The result card shows the dish, description, category, and tags; the user can favourite it.
5. The user may switch to a favourites-only pool for repeat choices.

### Interaction character
This makes a generic randomizer feel **useful and personal** through themed content, filters, item detail, and favourites. It also demonstrates accessibility options that preserve the core outcome when animation is reduced.

---

## 3. What’s For Dinner? — `whats-for-dinner-wheel-main`

### What it does
A lightweight dinner decision wheel based on ingredients/proteins available at home.

### Features
- Seven built-in protein choices, each mapped to a dish collection.
- Select proteins to populate the wheel with matching meal ideas.
- Inline editing to add/remove individual dishes; users can add custom proteins with starter dishes.
- Recent spin history with timestamps.
- Responsive layout and a playful food-themed visual background.
- All custom data and history remain in browser localStorage; no account/server is required.

### Interaction flow
1. The user selects the proteins they have available.
2. The matching dish pool populates the wheel.
3. They can adjust the dish list before spinning.
4. They spin and receive a dinner choice; recent choices remain available as history.

### Interaction character
This is a good model for **context-aware filtering**: let the user narrow outcomes based on real constraints, but retain control to edit the generated choices. It is simpler and more private than a hosted account-based tool.

---

## 4. Whozzie — `whozzie-main`

### What it does
A group random-name picker with three different game mechanics, all using a shared name list: wheel, 3D dice, and ladder (Amidakuji).

### Shared features
- Type names, paste newline/comma-separated names, or paste spreadsheet rows.
- Up to 100 names; duplicates are skipped with feedback. Undo restores a recently removed name.
- Names persist in localStorage, shared across the three games and synced across open tabs.
- Consistent color marker follows each participant across chips, wheel, dice, and ladder.
- English and Korean interfaces; light notebook and dark chalkboard themes.
- Mobile-first controls, reduced-motion behavior, screen-reader result announcements, and result dialog.
- The README describes use of Web Crypto randomness for actual picks.

### Wheel mode
Every name gets an equal segment (up to 100). Winner is selected first, then the animation is aimed at that person’s slice. To select multiple people, remove each winner from the list and spin again.

**Interaction:** enter names → spin → see the pointer land on the winner → remove/undo as needed → repeat.

### Dice mode
Two modes:
- **Everyone rolls:** 2–12 named players each get a colored die. Highest roll wins; only tied leaders reroll until one remains. Final standings include all players, and tied placements share a rank.
- **Just roll:** 1–6 unlabelled dice produce a total for board-game use.

Dice are animated as physical objects that bounce and settle. If WebGL is unavailable or reduced motion is requested, the game can show the result directly.

**Interaction:** choose mode/player count → roll → watch the dice settle → handle any leader tie with another round → inspect standings.

### Ladder mode
Players are placed across 2–12 columns. Outcomes can be winner/order or custom labels such as prizes and chores. The result labels are shuffled and covered. Selecting a name traces its path down, following every rung; “Reveal all” runs the remaining paths in sequence. Results can be reused in later rounds.

**Interaction:** enter names/outcomes → start a round → select a player or reveal all → watch paths cross rungs → uncover the assigned result.

### Interaction character
Whozzie shows how **one shared participant setup can feed multiple distinct game loops**. Each mode supports a different group ritual: quick winner selection, a competitive tie-resolving contest, or suspenseful sequential reveal. Mobile sticky actions and undo are particularly practical for live events.

---

## 5. Triple Seven Slots Game — `triple_seven_slots_game-main`

### What it does
A Flutter arcade-style slots game with a locally stored balance and a prize wheel available on an eight-hour cadence.

### Features
- Slot machine built around a slot-machine package.
- Player sets a bet, triggers a spin, and receives prize/balance feedback.
- Balance is stored locally on the device.
- Separate fortune wheel can be spun every eight hours, with a countdown/availability state between spins.
- Prize dialogs and Lottie animations for coins, confetti, and winnings.
- Project README reports Android, iOS, and web support.

### Interaction flow
1. The player enters the slots screen from the main menu.
2. They choose a bet and press the play/spin control.
3. Reels animate; the game evaluates the combination and shows a win/prize outcome with animation.
4. Player balance updates locally.
5. On the spin-wheel screen, the player can spin when available; after use, a timer controls the next opportunity.

### Interaction character
This reference adds **resource management and return cadence** to chance mechanics: the bet makes each spin consequential, while local balance and a cooldown give the player a reason to return. For a real event/prize platform, balances and odds should be transparent and rules explicit; the reference is an arcade game rather than a production prize/commerce system.

---

## 6. SpinWheelPlus Embed — `spinwheelplus-embed-main`

### What it documents
This is a documentation/sample project for embedding a separately hosted product. It covers both a customizable hosted spin wheel and a mystery box (grid reveal randomizer); it is not itself the editor or running game.

### Wheel interaction and embed features
- Creators configure entries, appearance, sounds, weights, and background on the hosted site, then publish and optionally allow embedding.
- A wheel can appear inline at a fixed size or in a collapsible edge sidebar (left/right/top/bottom).
- Embed options include sound, logo badge, frame background, title, chrome, popup, dimensions, and sidebar collapsed state.
- After a wheel spin, the host webpage can receive the result through a named callback or `postMessage`.

### Mystery box interaction and embed features
- Creator defines prizes and box appearance/session opening settings.
- Participant opens/reveals boxes in a prize grid and sees animated outcomes.
- Can be embedded inline or in a sidebar. The docs recommend a taller viewport than a wheel.
- In embed v1, mystery-box results remain inside the iframe; there is no parent-page result callback.

### Interaction flow
1. Creator builds and publishes a wheel/box on the hosted service.
2. Creator copies a loader snippet or uses an iframe URL on their own site.
3. Participant plays inside the embedded widget.
4. For wheel embeds, the host page may react to each completed result; mystery-box play remains contained in the iframe.

### Interaction character
This is a reference for **distribution and integration**, not game mechanics alone. It shows how an event game can be reused on partner websites, with inline and sidebar placements. Result callbacks are useful when TurboCarnival needs to update a host page or trigger follow-up content.

---

## Cross-project patterns worth considering for TurboCarnival

1. **One reusable participant list / outcome pool:** Whozzie and the configurable wheel make setup reusable across multiple game types.
2. **Host controls and player actions should be distinct:** hosts configure entries, rules, duration, eligibility, and visuals; participants get a clear action and reveal.
3. **Give context before randomization:** category, inventory, team, or event filters make random outcomes relevant instead of arbitrary.
4. **Build suspense with an explainable reveal:** wheel deceleration, physical dice, ladder path tracing, slot reels, and box opening all animate toward an outcome users can understand.
5. **Offer a post-result loop:** remove a winner and rerun, show standings/history, favourite an outcome, or reveal the remaining board.
6. **Persist carefully:** browser-local preferences fit casual tools; event configuration, published links, cross-device access, audit/history, and prize eligibility require server-side storage and clear ownership.
7. **Accessibility is part of interaction design:** keyboard access, reduced motion, mobile reachable controls, and screen-reader announcements preserve usability during live participation.
8. **Make randomness and rules legible:** communicate the active pool, weights if any, tie handling, cooldown, and whether winners are removed or can repeat.
9. **Design reusable delivery modes:** full page, inline embed, and collapsible sidebar can serve different event contexts.
10. **Distinguish demo game economies from real prizes:** local balances/cooldowns are game mechanics, not a substitute for verified prize rules, secure records, or operational controls.

## How these references apply to Fleet Frenzy

Fleet Frenzy uses the references for lightweight browser delivery, clear cause-and-effect feedback, mobile controls, and a concise end-of-run result. Its core interaction is different from the wheel and quiz-style randomizers: players choose a driver and vehicle, walk up to the car, perform cabin actions themselves, and control the drive.

- Keep the player in the scene: drag the seatbelt to its buckle, clean and position the camera, choose where the phone goes, then use the accelerator, brake, and steering controls while driving.
- Make safety events follow player actions and visible road conditions. Explain them through a small dashboard signal or the final report, not a quiz prompt.
- Keep setup and report copy short. Use animation only to communicate movement or state; do not use poppers, confetti, or surprise result animations.
- Treat the spin-wheel and mystery-box projects as references for optional prize interactions and host configuration. Their reveal effects are not the visual direction for Fleet Frenzy.
- Keep the first version local-first. The reference projects show browser storage can serve a single-device experience, while cross-device events and verified prize operations need a deliberate backend and ownership model.

The Rooya event-label list is used only as fictional game vocabulary. No examples in this analysis require or authorize use of real driver, account, trip, or event records.

## Summary

The references span two useful product layers: **gameplay mechanics** (wheel, food picker, dice, ladder, slots, mystery-box reveal) and **delivery/configuration patterns** (editable pools, persistence, mobile/accessibility, embed integration). For TurboCarnival, reuse practical event setup, persistence, mobile, and accessibility patterns. Keep Fleet Frenzy’s own loop focused on physical 3D interaction and player-controlled driving; use calm, understandable feedback instead of surprise reveals.

## Source projects

- `ref_projects/Spin_The_Wheel_Game-main`
- `ref_projects/what-should-i-eat-main`
- `ref_projects/whats-for-dinner-wheel-main`
- `ref_projects/whozzie-main`
- `ref_projects/triple_seven_slots_game-main`
- `ref_projects/spinwheelplus-embed-main`
