# Features: proposals, scores, status

Every round adds one or two proposals, builds the one with the highest score and writes the result into the table.

- **Impact** (1 to 5): how the game feels and how close it comes to the trailer.
- **Cost** (1 to 5): draw calls, milliseconds per frame, effort, risk.
- **Score** = impact × 2 − cost.
- **Budget**: 60 frames a second at 1080p on an Apple M1 (16.7 ms). Measured on 2026-12-24 with the new hero: 48 to 60, lowest while the boss throws one curtain of ink after another (48) and on the broken ledge (50). A new effect should stay under 5 draw calls and 0.5 ms.

"The trailer" is the [gameplay trailer](https://www.youtube.com/watch?v=X-ExsgwHKQ8). "The PV" is the [first combat PV](https://www.youtube.com/watch?v=c3yhmKDMYcw).

## Open

| Code | Feature | Why | Impact | Cost | Score | Status |
| --- | --- | --- | --- | --- | --- | --- |
| TURNED | The formation changes sides: for six seconds after its eye breaks, the diagram stays and turns blue; foes inside it are slowed, and spells cast from inside cost one charge less | The fight now ends where the formation does, and this gives the ground it covered a second use; diagram, eye and label are there already | 3 | 1 | 5 | Proposed |
| TELL | Heavenly soldiers announce their blows as a formation, and the boss gets one more phase | Fights are easier to read, and the boss lasts longer | 4 | 3 | 5 | Proposed |
| WALL | New area: a ruined city wall in a storm of yellow sand, then under a clear sky | First half of the PV, and the trailer at 29 s from afar | 4 | 4 | 4 | Proposed |
| PILLAR | A pillar of light from the sky: golden dust warns for 0.75 s, then the pillar and a disc of light | PV 65 s and 75 s; a spell for the talisman envoys | 3 | 2 | 4 | Proposed |
| STORM | Tribulation clouds change the weather, and lightning arcs from one thing to another | For now a tribulation is only lightning striking down | 3 | 2 | 4 | Proposed |
| PACK | Smaller models: compress the shapes in the `.glb` files with meshopt, unpacked in a worker | The meadow still needs about 5 MB before the menu opens, nearly all of it shapes; three.js already ships the decoder | 3 | 2 | 4 | Proposed |
| REMNANT | Leftover swords: when a sword formation dissolves, a dozen swords stay in the ground nearby, and the finisher of a weapon combo flings them at the nearest foe | Ties the formation to the hand-to-hand fight, so the rhythm holds after the big spell; reuses the 300 swords already there | 3 | 2 | 4 | Proposed |
| FINISH | A finishing cut: while an elite's stance is broken, one press ends the exchange with a single long cut, the camera close and the world dark for half a second | Clashes and parries now break stances, but a broken captain is only hit like any other foe | 3 | 2 | 4 | Proposed |
| FEINT | An elite that has been met twice holds his third blow back for a moment | Answers players who learn the rhythm of a clash by heart; needs its own sign on the blade so that it stays fair | 2 | 1 | 3 | Proposed |
| EMBER | A great blade that lands leaves a large pattern inlaid in gold, and the grass around it catches fire and burns off | Trailer 128 to 130 s; the pattern can use the same projection as the formation, the fire needs its own mask in the grass | 3 | 2 | 4 | Proposed |
| SHEATH | The Thunder-scarred Scabbard: breaking a foe's stance brings lightning down | PV 50 s shows an item card, 雷痕剑鞘, with exactly this rule; the lightning then strikes at 62 s, 72 s and 86 s | 2 | 1 | 3 | Proposed |
| ECHO | Afterimages along a weapon combo, not only in a dash | `Ghosts` exists already; it only needs more places that call it | 2 | 1 | 3 | Proposed |
| ROAD | Between two areas the hero walks a road of ink that draws itself, instead of a black frame | Gives the wait for a late area something to look at; the trailer itself cuts straight from place to place | 2 | 2 | 2 | Proposed |
| MARSH | New area: a jade reed marsh at night, in mist | Trailer 72 to 76 s; where the sword formation takes place in the film | 3 | 4 | 2 | Proposed |
| TREE | A tree for combining talismans and chains, where players work out their own recipes | Chains have nine fixed recipes today | 3 | 4 | 2 | Proposed |
| REPLAY | Watch a fight again, slowed down to study the frames | Helps with comparing against the trailer more than it helps players | 2 | 4 | 0 | Proposed |

## What the trailer shows and the game lacks

| Seconds | Scene | Notes |
| --- | --- | --- |
| 53 to 57 | A blue meadow at night | Night light; what spirit sense uses can serve again |
| 68.6 to 72.3 | Misty shallows, a pale rock ledge | With a huge pale blue slash |
| 72.3 to 75.9 | A jade reed marsh | The sword formation is in (SWORDS), the marsh is not: MARSH |
| 128 to 130 | A large pattern inlaid in gold on the ground, grass catching fire round the impact | The ring of braided threads round the great blade is in (FRACT); the pattern and the burning grass are not |
| 174.5 to 178.6 | A bamboo grove, the way into a hidden valley | The point marked "空间波动" shows only to spirit sense |
| 219 to 224 | A pavilion before a huge planet | |

## What the PV shows and the game lacks

The first combat PV (`c3yhmKDMYcw`) shows the game in development: a caption in the picture says that the camera was raised to show off the scenery and that the HUD is an old one. So the PV is used only for effects and places. Framing, character scale and HUD still follow the main trailer.

| Seconds | Scene | Notes |
| --- | --- | --- |
| 5 to 16 | A flight along the ruined wall in a sandstorm | WALL |
| 17 to 29 | A duel on top of the wall under a yellow sky | WALL |
| 30 to 49 | The same wall, clear sky, low sun | WALL |
| 50 to 51 | An item card on black, with a rule and a story | The game lists what a ring holds but has no card of its own for an item; SHEATH |
| 52 to 86 | Cracked rock at the end of the wall, glowing blue roots, slanting sun | |
| 62, 72, 86 | A timed parry breaks the foe's stance and thin lightning strikes it | SHEATH |
| 65, 75 | A pillar of light comes down on the hero | PILLAR |

The second trailer (`_aq-Wb1Dlec`) has not been compared, because there is no video file yet. Save the video locally, then run `pnpm refs:ingest <video.mp4> --id _aq-Wb1Dlec`.

## Done

| Date | Code | Result |
| --- | --- | --- |
| 2026-12-24 | SENSE | V, the middle mouse button or the Sense button. The spirit leaves the body as a streak of light, the world turns dark blue, and six kinds of herb and one spirit vein appear in the meadow, the valley and on the ledge, with name plates in the trailer's proportions. 19 numbers match the trailer: dark after 0.25 s, back in the body in 0.32 s, flying 0.70 frame widths a second (trailer about 0.6). Adds about 4 draw calls; switching the parts off one by one (night colours, ring of light, spirit trail, herbs) changes a frame by less than 0.1 ms. |
| 2026-12-24 | STEAL | With foes about, time slows to 35%, the spirit can stay out for 3.5 s and then rests for 6 s. A foe it touches gets a red rim, and F takes one spell charge and a little qi; that foe takes 25% more damage for 6 s. Once per foe. |
| 2026-12-24 | FRACT | A soldier's wide cut leaves a glowing gold mark that cools to ink and fades only after 3 seconds. A slam cracks the ground, the great blade ploughs it into a ring of burning threads, the sword writes three strokes of ink. A captain's sweep leaves a groove of fire that erupts six times along its length 1.5 seconds later; it cannot be parried, only stepped out of or dashed through. Parrying the sweep, breaking the captain's stance while the blade still cuts, or felling him first puts the groove out. Water keeps no marks. 18 numbers match the three videos. All marks share 1 draw call; switching them on and off showed no extra cost, but the machine was busy at the time, so that is only certain to about 1 ms. |
| 2026-12-24 | STRUCK | A hit turns the edge of the picture red and lets it fade, closes a bright pearl round the hero for 0.42 s and makes his blade glow red for 0.55 s. A blow that empties the life bar draws five red threads taut from him to the sky, the last of them gone after 1.1 s. One misreading put right: in the film the red threads belong only to the blow that empties the bar, not to every heavy blow. 18 numbers match the film. Each adds 1 draw call while it shows; switching them on and off changes a frame by less than 0.2 ms. |
| 2026-12-24 | THREAD | A life hanging by a thread. Three timed parries spin a thread, which hangs at the left end of the life bar; dashing through a blow counts as half a parry. With a whole thread, a fatal blow only leaves an empty bar and 8 seconds: a quarter of the damage dealt comes back as life, a parry gives 8%, a kill 15%. Win back 25% of your life, or have no foe left, and you live on. The rule is this game's own, built on what the film shows. The first version gave one free thread per realm; in trials with the bot a player who never parried still won 7 runs out of 12, so now it has to be spun. 2 numbers match the film (the pulse of the red edge while the bar is empty). |
| 2026-12-24 | LANCE | A spearman 3.3 to 7 m away may thrust from there: a white star warns for 0.57 s, a shaft of light runs 7.2 m, a white and a gold ring fly back towards him, and then he stands open for 1.3 s. Stepping aside, dashing through and parrying all work. One misreading put right: this is a foe's blow, not the hero's. 7 numbers match the film. A fairly skilled bot met 31 thrusts in 8 runs, was hit by 5 and still won all 8. Adds 1 draw call and no measurable time. |
| 2026-12-24 | SWORDS | A chain of all four elements calls 300 swords out of the ground round the foes; gold light runs through them, then all of them fly inwards. The last node picks the form: Blade pours them in over ten quick beats, Thunder sends lightning from sword to sword, Flame spins the ring into a wheel of fire, Talisman freezes the soldiers where they stand and lands three heavy blows. Soldiers cannot leave the ring; captains and the boss can, but the swords follow them for 14 m. The hero leads the swords with raised hands while he stands still, and is always free to walk away, cut or dash. 10 numbers match the trailer: all swords up after 0.7 s, off after 1.3 s, first hit after 1.73 s, the storm lasting 1.08 s (film 1.1), a ring 2.8 to 5.7 m wide (film 6), the camera closing in 1.29 times and then drawing back 1.78 times (film 1.3 and 1.84). The swords add only 1 draw call and 0.1 to 0.4 ms. While the camera is drawn back in the meadow, a frame costs about 30% more for 1.5 s; the grass is drawn thinner meanwhile, or it would be 40%. Also fixed, a defect from before: the floor of the cloud court broke off at its south rim and showed grey emptiness to anyone standing near it. |
| 2026-12-24 | CLASH | Two blades meet (拼刀). The PV names it on its title card, so its impact went from 3 to 4 and it came first. When the hero's cut and a foe's blade land within 0.07 s of each other, time stands still for 0.17 s under a flat streak of light, nobody is hurt, and the hero's cut goes through 0.04 s later. A soldier reels for 0.9 s; an elite rocks back for 0.45 s, and three clashes in a row break his stance; the boss loses that beat of his chain and some of his stance. The great blade does it half again as hard. A captain's sweep that is met leaves no groove. 5 numbers match the film: the hold, the wait before the cut, the width of the light at both ends of the hold and the reach of the hairs of light. Checked with a player who only strikes and never parries: 14% of the blades that come at him are met and he takes 12% less harm, so striking blindly is still a bad idea. No draw call of its own: the light is drawn with the threads. |
| 2026-12-24 | LOAD | The menu waits only for the meadow: 10.1 of the 27.9 MB of models and pictures (unpacked). On a simulated line of 20 Mbit/s, with nothing cached, it is up after about 4 s instead of 8 s (three starts of each in turn, on a busy machine). The valley, the summit, the mound, the ledge and the cloud court follow in the order a run reaches them, two on their way at a time, each with the foes first met there; all of them stood 5 to 7 s after the menu. Fetching is the easy half: planting 110,000 tufts of grass, compiling shaders and handing shapes to the graphics card would each stop a fight, so `src/game/lands.ts` cuts them into pieces of about 2 ms a frame while somebody fights, and larger ones while nobody is in danger. On the way an older hitch came to light: the 4096 × 2560 picture of the well went over in one piece and held everything up for 93 ms; big pictures now go in strips. Somebody faster than the line waits in the dark, unharmed, with a line that says why; a file that will not come is asked for until it does; the graphics level is not lowered while the building goes on. No extra draw calls. Tests: `scripts/verify/lands.mjs` |
| 2026-12-24 | FORM | [Trailer 52.9 to 55.5 s] The host lays a formation with its captain in the valley (four blows) and with the banners in the meadow (six), one grade higher in every later cycle, eight at most. A closer look at the frame showed a diagram on the ground, not a cloud: broken and whole bars, ladders, hooks and wandering lines. It is one 512 × 512 picture drawn at the start and laid over grass, stone and plants inside the shader each of them already has, so the ground costs no draw call; the eye costs one, and only while a formation stands. Foes inside lose 70% of a blow. The eye cannot be aimed at or struck until the spirit has come within 2.4 m of it; then every blow counts as one, it slips away at half, and the last one stuns and opens whoever stands under the diagram. Shown and hidden in turn in the same picture (1080p, M1, a busy machine), a formation seen by the spirit takes 0.4 to 0.75 ms a frame, a little over the budget; without one a frame costs what it did before. Label measured from the frame: a bar of six stars 10.5% of the frame wide, with grade, name and rule in their places. Parity 178 of 178 within tolerance, six of them new. The bot, taught to look for the eye once and strike it when it is near, finished three runs out of three and broke three of the six formations. Tests: `scripts/verify/ward.mjs`; scenes `ward` and `wardfall` |
