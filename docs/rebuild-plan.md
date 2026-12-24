# Rebuilding the hero

Written on 2026-12-24 and measured on commit `2c9c98a`. The plan was approved the same day. So were **option A**, the hero's remaining gates and 440 Tripo credits, all in advance; pushing to `main` still waited for the words "Push it". Stages 0 to 9 of the hero are done; [Results](#results) holds the measurements.

The hero is rebuilt with [AAA Studio](https://github.com/nguyenbinhanltv/aaa-studio), the way the wanderer of the sister game Hồn Kiếm is being made. The rules of the game stay as they are; only what the player sees changes.

## Decided

| Question | Decision |
| --- | --- |
| Who comes first | The hero. The boss, the captain, the old man and the soldiers come later. The beast needs a plan of its own, because the studio only takes human figures |
| What makes the meshes | Tripo, through the studio's Character workshop. Hồn Kiếm compared Tripo, Meshy and Blender scripts and chose Tripo |
| Where | A separate studio project named "Against Heaven", so that it does not hold up the Hồn Kiếm project |
| How the figure is split | Inner layer by Tripo: head, the hair close to the scalp and the bun, body, short inner robe, trousers, boots, hands. Outer layer by Blender scripts: coat, four skirt panels, fur collar, shoulder guard, braided cord, long ponytail |
| Weapons | Kept as they are in `weapons.glb` |
| Facial expressions | Left out unless a close-up of the face needs them |
| Getting it into the game | The first plan was to try it behind `?look=new`. Since the gates were approved in advance, that step was dropped: the new hero is the default at once, the old mesh is gone, and Git history still has it |

## Questions while planning

Settled together with option A: all three as proposed.

| Question | Proposal | Needed before |
| --- | --- | --- |
| How heavy may the new hero file be? | Aim for 2.5 MB, 4 MB at most. The old hero was only 0.5 MB of the 17.3 MB first download, so 4 MB would make the first visit about 20% heavier, while `roadmap.md` wants it lighter | Stage 6 |
| What is the limit in Tripo credits? | 440 for the hero, by the published prices. Check the balance in Tripo Studio first, because the tools cannot read it | Stage 3 |
| Is the inner layer worth paying credits for? | Yes, but decide after seeing the drawings from the game's camera. In all six reference scenes the player sees only his back: coat, fur collar and hair cover most of the inner layer, and no scene shows the face. The outer layer, which is free, decides how he looks | Gate 2 |

## Rules for every stage

- Stop at every gate, send comparison pictures and wait for an answer.
- Before every Tripo or Meshy run, state the input, the number of runs and the credits, then wait for a yes. Use the tripo and meshy MCP servers, not their websites. Small texture faults are first repaired locally for free (redraw one picture and bake it onto the faulty spot) instead of running Tripo again.
- Do every step in the Character workshop itself, where it can be seen in the interface, not only in a temporary folder.
- Never send trailer frames from `refs/` to any service, Codex included. The source pictures are renders of this game's own model plus a description in words.
- Faults of the studio are fixed on a branch with a pull request, which the repo owner merges.
- Mute the game when opening it.
- Commit on a separate branch and do not push to `main`: a push to `main` is a release.
- The repo is public: no paths on a machine, studio project ids or private information in here.

## The contract of the old hero

Counted from `hero.glb`, `manifest.json` and the source code. Triangles, size, hash and the durations of all 38 clips in the file agree with the manifest.

| Item | Old hero |
| --- | --- |
| File | 1,055,760 bytes; 526,561 bytes after gzip. Mesh 664 KB, clips 145 KB, the JSON part 162 KB |
| Mesh | 29,122 triangles, 20,400 vertices, 1 mesh, 4 materials |
| Materials (triangles) | `cloth` 23,932, `metal` 3,508, `skin` 1,458, `glow` 224 |
| Surface | No UVs, no textures. All colour and occlusion sits in the vertex colours |
| Bones | 57: the root, 19 body bones, 27 chain bones, 2 sleeve bones, 8 sockets. The clips drive 20 of them: the 19 body bones and the root, which stands still |
| Height | 1.945 m to the top of the bun in the rest pose, 1.87 m standing in the game |
| Widest | 0.90 m, from the tip of the shoulder guard's horn to the edge of the left sleeve. The hem is 0.88 × 0.85 m at a height of 0.4 m |
| Rest pose | Arms hanging. The studio's figures stand in a T, so clips carried over have to make up for the difference |

**Cloth chains**, driven by the game; names and number of links must stay: `cape_a`, `cape_b`, `cape_c` with 4 links, hung from the chest; `skirt_f`, `skirt_k`, `skirt_l`, `skirt_r` with 3 links, hung from the hips; `hair` with 3 links, hung from the head. `sleeve_L` and `sleeve_R` are in the file, but no code drives them.

**Sockets**, positions in the rest pose in metres (x to the figure's left, y up, z forward):

| Socket | Parent bone | Position | What uses it |
| --- | --- | --- | --- |
| `weapon_R` | `hand_R` | −0.345 · 0.870 · 0.035 | All three weapons |
| `talisman_L` | `hand_L` | 0.350 · 0.820 · 0.060 | Where spells leave the hand, the hero's and the foes' |
| `aura_core` | `chest` | 0 · 1.360 · 0.130 | Where loot flies to, and the light of a breakthrough |
| `aura_crown` | `head` | 0 · 2.020 · −0.020 | The flash when a spell is woven |
| `weapon_L` | `hand_L` | 0.345 · 0.870 · 0.035 | Not used yet |
| `back` | `chest` | 0 · 1.400 · −0.190 | Not used yet |
| `cape_L`, `cape_R` | `chest` | ±0.170 · 1.470 · −0.120 | Not used yet |

The two weapon sockets are turned (0; 0.7071; 0.7071; 0). The others are not rotated.

### Clips

Durations and hit times are in seconds at speed 1. Damage depends on them, so new clips have to match every number.

**The hero's own, 18 clips:**

| Clip | Length | Hit | Speed | | Clip | Length | Hit | Speed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `idle` | 2.000 | | 1 | | `h_atk1` | 0.867 | 0.333 | 1.25 |
| `dash` | 0.367 | | 1.35 | | `h_atk2` | 0.933 | 0.300 | 1.2 |
| `atk4` | 0.733 | 0.200 | 1.25 | | `h_atk3` | 1.333 | 0.567 | 1.3 |
| `parry` | 0.467 | 0.067 | 1.1 | | `p_idle` | 1.867 | | 1 |
| `cast` | 0.567 | 0.200 | 1.25 | | `p_run` | 0.600 | | 1 |
| `take` | 0.933 | 0.400 | 1 | | `p_atk1` | 0.567 | 0.167 | 1.3 |
| `meditate` | 2.000 | | 1 | | `p_atk2` | 0.567 | 0.167 | 1.35 |
| `h_idle` | 2.133 | | 1 | | `p_atk3` | 0.733 | 0.267 | 1.3 |
| `h_run` | 0.600 | | 1 | | `p_atk4` | 0.933 | 0.300 | 1.25 |

**Shared by the hero and others, 7 clips:**

| Clip | Length | Hit | Hero | Shared with |
| --- | --- | --- | --- | --- |
| `run` | 0.600 | | 1.12 | Soldiers, captain, old man, boss |
| `hit` | 0.333 | | 1.2 | Soldiers, captain, old man, boss |
| `death` | 0.867 | | 1 | Soldiers, captain, old man, boss |
| `atk1` | 0.467 | 0.133 | 1.3 | Boss |
| `atk2` | 0.500 | 0.133 | 1.3 | Boss |
| `atk3` | 0.667 | 0.233 | 1.35 | Boss |
| `chain_cast` | 0.867 | 0.267 | 1.25 | Boss |

**In `hero.glb` but not used by the hero, 13 clips:**

| Clip | Length | Hit | Used by |
| --- | --- | --- | --- |
| `walk` | 1.200 | | Soldiers, captain, old man, boss |
| `e_idle` | 1.867 | | Soldiers, captain, old man |
| `e_thrust` | 1.333 | 0.700 | Soldiers, captain, old man |
| `e_sweep` | 1.533 | 0.800 | Soldiers, captain, old man |
| `e_cast` | 1.533 | 0.933 | Soldiers, captain, old man, boss |
| `b_slam` | 1.600 | 0.800 | Boss |
| `b_charge` | 1.467 | 0.800 | Boss |
| `b_rise` | 2.400 | 1.800 | Boss |
| `b_reveal` | 3.667 | 1.333 | Boss |
| `o_idle` | 2.400 | | Old man |
| `o_bow` | 1.467 | | Old man |
| `o_draw` | 1.000 | | Old man |
| `o_salute` | 1.333 | | Nobody |

So the new hero needs 25 clips on the new skeleton, while **20 clips** (7 + 13) have to stay on the old skeleton for the other four figures.

After this count `main` gained spirit sense with the clip `sense`, the hero's own: 2.400 seconds, looping, the body afloat with both legs hanging. So the hero needs **26 clips**. Count again right before stage 7.

## Baseline for later comparison

Measured on an Apple M1 with 16 GB at high graphics. The machine was busy with other work, so the frame rates are lower than they really are.

**While playing**, `pnpm verify --only perf`, two runs in a row, 7 seconds per scene:

| Scene | Size | Frames per second, runs 1 and 2 | 95% of frames under (ms) | Draw calls, at most | Million triangles |
| --- | --- | --- | --- | --- | --- |
| Combat | 1280 × 720 | 56 and 55 | 33.3 and 33.3 | 244 | 1.42 |
| Combat | 1920 × 1080 | 47 and 46 | 33.4 and 33.4 | 244 | 1.44 |
| Valley | 1920 × 1080 | 29 and 43 | 66.6 and 50.0 | 193 | 0.60 |
| Broken ledge | 1920 × 1080 | 32 and 46 | 50.1 and 33.4 | 92 | 0.27 |
| Cloud court | 1920 × 1080 | 45 and 54 | 33.4 and 33.3 | 62 | 0.29 |
| Tribulation | 1920 × 1080 | 48 and 26 | 33.4 and 66.7 | 116 | 0.64 |
| The boss's wave | 1920 × 1080 | 53 and 24 | 33.4 and 66.7 | 61 | 0.42 |
| The boss's spikes | 1920 × 1080 | 56 and 38 | 33.3 and 50.0 | 65 | 0.28 |
| Breakthrough | 1920 × 1080 | 48 and 54 | 33.4 and 33.3 | 151 | 1.01 |

The test passes above 40. Each run had a few scenes below that, but different ones, and every scene passed in at least one run, so the busy machine is the likelier cause, not the game. The game also lowered its own resolution to 0.75 to 0.85 in most scenes. These numbers therefore only give a range and cannot serve as a floor. The real floor is taken in stage 7, by measuring the old and the new hero in turns on an idle machine.

**Scene by scene**, 1600 × 900, frozen at one moment:

| Scene | Draw calls | Triangles | The hero and his weapon alone | Hero's height in the frame |
| --- | --- | --- | --- | --- |
| stance | 175 | 1,113,710 | 18 calls, 59,944 | 22% |
| combo | 157 | 1,057,971 | 18 calls, 59,944 | 22% |
| dash | 167 | 1,239,566 | 18 calls, 59,944; afterimages add 5 calls, 119,660 | 21% |
| greatblade | 179 | 1,177,474 | 22 calls, 94,324 | 23% |
| spear | 181 | 1,168,263 | 22 calls, 63,760 | 22% |
| menu | 193 | 1,385,069 | 18 calls, 59,944 | 46% |

- **The hero is drawn twice per frame**, once for the picture and once for the shadow. The "about five times" in an old note in `costume.py` is no longer true.
- **The hero makes up 4 to 8% of the triangles** in these six scenes. Without him a frame is at most about 2 ms faster, which is no more than the error of measurement.
- **The afterimages of a dash cost the most triangles.** Each one draws the whole `cloth` part again, 23,932 triangles. If the new `cloth` were twice as heavy, so would every afterimage be.
- **First download:** 33 files, 28.4 MB, 17.3 MB after gzip.

## Budget of the new hero

| Item | Old hero | Limit |
| --- | --- | --- |
| Triangles, outer layer included | 29,122 | 35,000 |
| Of those `cloth`, because the afterimages copy it | 23,932 | 24,000 |
| Draw calls with the sword | 18 | 22 |
| Textures | none | 2K at most; one shared set for the whole figure: colour, normals, roughness and metalness |
| File | 1.06 MB | Aim for 2.5 MB, 4 MB at most, for the owner to decide |
| Speed | table above | Not slower than the old hero when both are measured in turns in one run |
| Loading | one hero | Still one: only the hero in use is loaded |

A set of three 2K pictures takes about 67 MB of graphics memory uncompressed. The game also runs on phones, so the low graphics level needs a 1K version, about 17 MB.

**Tripo credits**, by the published prices noted in the wanderer's session, not yet checked against what was really charged. The price of import and export is not known.

| Stage | Work | Credits |
| --- | --- | --- |
| 3 | Two meshes: head, body | 2 × 100 = 200 |
| 4 | Splitting both meshes into parts; UVs and textures for four groups | 2 × 40 + 4 × 20 + 4 × 20 = 240 |
| | **Total** | **440** |
| | Making one mesh again, if it has to be | 100 more |

The other stages run locally and cost no credits. In the workshop's settings the picture source has to stay on "custom"; "tripo" spends credits.

## Stages and gates

| Stage | Work | Gate: what the owner approves | Credits |
| --- | --- | --- | --- |
| 0 | Survey, baseline, plan | This plan | 0 |
| 1 | Two designs, with pictures from the game's camera | 1. A or B | 0 |
| 2 | Turnaround, table of measures, 8 pictures for the workshop | 2. The drawings | 0 |
| 3 | Meshes of head and body. Runs only on the words "Run Tripo" | 3. The shapes | 200 |
| 4 | Parts, UVs, textures, proportions. Runs only on the words "Run the textures" | 4. Colours, proportions | 240 |
| 5 | Skeleton, tried at once with the game's clips | 5. How he holds himself in motion | 0 |
| 6 | Outer layer | 6. The figure fully dressed | 0 |
| 7 | A version to play | 7. Go on, change or stop | 0 |
| 8 | Better motion, with names, durations and hit times kept | 8. Films of the moves | 0 |
| 9 | The new hero becomes the default, the old mesh goes, everything is tested | 9. "Push it" | 0 |
| 10 | Boss, captain, old man, soldiers, one after another | As above | about 440 each |

- **Option A** stays close to the old hero: an ochre coat with a rust-brown hem and indigo trim, a silver fur collar, a guard on the right shoulder with a crescent horn, a red and gold braided cord, a dark demon-coloured right arm with violet rings, indigo trousers, a high bun and a ponytail down to the waist. **Option B** keeps the palette and the silhouette from above and designs the clothes anew.
- The glow colours stay, so that players still recognise everybody: hero `#7a4dff`, boss `#ff2a1a`, captain `#ffc65a`, soldiers `#7df5d8`, old man `#dfe6ff`.
- **Before stage 7**, unfinished work on `main` has to be committed, and this branch then takes in the latest `main`.
- The approved credits are a ceiling: on reaching it, stop and ask.

## Drawings

Drawn with Codex on 2026-12-24. The prompts are in [concepts/prompts](concepts/prompts): `common.txt` is for every figure of the game, `hero-common.txt` for both options of the hero, and the `-fix` files are rounds of corrections. The only source pictures are renders of `hero.glb`.

| Picture | Shows |
| --- | --- |
| [hero-today](concepts/hero-today.jpg) | The old hero from six angles in neutral light |
| [hero-a](concepts/hero-a.jpg), [hero-b](concepts/hero-b.jpg) | The two options: three-quarter front and back |
| [hero-compare](concepts/hero-compare.jpg) | The old hero, A and B side by side |
| [hero-game-camera](concepts/hero-game-camera.jpg) | All three at the angle and size of the game. A and B are drawings composited locally into a game scene, with only roughly matching light |

One visual language for every figure: heaven's side is order (closed rings, straight lines, both sides alike), and whoever defies heaven is broken order (open rings, uneven sides, torn hems, cracks like a lightning strike). No writing, no dragons, no yin and yang.

| | A: close to the old hero | B: a man risen from the grave |
| --- | --- | --- |
| Shoulders | V-shaped silver fur collar, a guard in three layers, a crescent horn and a long needle | Thick wrappings of bone-white burial cloth, a broken piece of halo with violet cracks |
| Back | Ochre coat in one piece, red and gold braided cord | Coat split down the middle with indigo lining, red and gold cord with three knots |
| Right arm | Wide sleeve, bare from the elbow | Bare from the shoulder |
| Legs | Skirt of four panels down to the calves, trousers, boots | Short flaps to mid-thigh, trousers, white leg wrappings |
| Originality | The old costume was modelled on the figure in the *Huang Tian* trailer, so A is still close to that figure | A new costume that keeps only the palette and the silhouette |
| In favour | Players see the same hero at once | This game's own; less long cloth over the legs makes `take` and `meditate` easier; wrappings are easier to script than fur |
| Hard parts | Two long layers of cloth on top of each other, just where the wanderer failed most; fur costs triangles | The split runs right through the chain `cape_b`, so its weights have to be divided again to part the two tails; the bare arm shows everything, so Tripo's mesh and texture have to be good |

## Working sheets of option A

| Picture | Shows |
| --- | --- |
| [hero-a-turnaround](concepts/hero-a-turnaround.jpg) | Three sides, fully dressed, at one scale |
| [hero-a-details](concepts/hero-a-details.jpg) | Six pieces of the outer layer, drawn separately |
| [hero-a-workshop](concepts/hero-a-workshop.jpg) | The eight pictures for the workshop: inner layer only |

**The outer layer as settled**, built in Blender: a long coat open at the front with two wide sleeves, four torn skirt panels, a fur collar, a guard in three layers on the right shoulder with horn and needle, a braided cord with a tassel, three violet rings and a long ponytail. In the drawing the ponytail ends at the point of the collar's V, because the braided cord starts there.

**Measures**, read from the pictures and scaled to the old hero's height (metres):

| Where | Drawing | Old skeleton |
| --- | --- | --- |
| Top of the bun | 1.92 | 1.945 |
| Top of the head | 1.845 | 1.85 |
| Chin | 1.605 | 1.60 |
| Shoulder joint | 1.46 | 1.46 |
| Belt | 1.16 | 1.085 |
| Hem of the inner robe | 0.86 | |
| Knee | 0.54 | 0.52 |
| Top of the boots | 0.38 | |
| Arm span, fingertip to fingertip | 1.81 | |
| Shoulder to wrist | 0.53 | 0.54 |

Proportion: 7.7 heads to the top of the head. The joints are at most a few centimetres away from the old skeleton, so the old clips run on the same bone names and axes.

## What to run again, in order

Doing one step again means doing every step after it again, or the later corrections are lost. The wanderer once lost his neck and his gear that way.

| Step | Where | Result |
| --- | --- | --- |
| 1. Meshes, textures, proportions | Character workshop, project "Against Heaven" | The inner layer with arms out, painted |
| 2. Joints, skin weights, neck, where the head sits | Workshop: skeleton, bones, weights, springs, finish | The workshop's file |
| 3. Taking in the inner layer, exactly as finished in the workshop | `intake.py` | `hero/inner.npz`, `hero/atlas.webp` |
| 4. Outer layer, cloth chains, sockets | `hero.py`, `bind.py` | |
| 5. Moves | `hero_moves.py`, with durations and hit times from `rig.py` | |
| 6. Packing | `pnpm assets:build --only hero` | `hero.glb`, `hero.webp`, `manifest.json` |

Step 3 is only needed when the inner layer changes. Both files in `hero/` are in Git, so anybody can rebuild from step 4 on without the workshop or credits.

## Results

Measured on 2026-12-24, the old and the new version in turns in one browser, 1600 × 900. The machine was busy with other work, so compare only the two columns with each other.

| Item | Old hero | New hero | Limit |
| --- | --- | --- | --- |
| Triangles | 29,122 | 29,490 | 35,000 |
| Draw calls with the sword | 18 | 18 | 22 |
| Model and colour picture | 1.06 MB | 1.74 MB | aim for 2.5 MB |
| First download, after gzip | 16.6 MB | 17.3 MB | |
| One frame, median: standing | 20.2 ms | 20.6 ms | not slower |
| sword | 15.7 ms | 15.8 ms | |
| great blade | 18.3 ms | 18.7 ms | |
| spear | 29.6 ms | 30.2 ms | |
| menu | 19.4 ms | 19.7 ms | |
| low graphics, standing | 9.5 ms | 9.3 ms | |

The dash scene was measured twice with opposite results (31.8 and 36.1 ms; 45.2 and 41.5 ms), so it allows no conclusion.

Tripo credits spent: 440, exactly the ceiling.

## What would break in the code if only the file changed

| Where | Why | What to do |
| --- | --- | --- |
| `assets.ts` | Puts the clips of the hero and the beast into one table by name, shared by every human figure | Move the 20 old clips into a file of their own for the other four figures and give the hero his own table |
| `clipSource` in the manifest | The build script writes it, no code reads it | Read it when choosing the clip table, or drop it |
| `patchCharacter` in `surface.ts` | Always uses vertex colours; the gloss of the hair is derived from them too | Add a branch for textured models and give the hair a mask of its own |
| Material names `cloth`, `skin`, `metal`, `glow` | Shaders and afterimages go by these names | Keep exactly these four |
| `Ghosts` in `humanoid.ts` | Copies only meshes that use `cloth` | The outer layer is `cloth`; the clothes of the inner layer count towards the budget of 24,000 |
| `Humanoid` | Pushes the cloth by chain name and the bones' +Y axis, the legs by `thigh_`, `shin_` | Set the new bones' axes exactly as before and check with real clips |
| The workshop's MToon materials | The game's shaders patch `MeshStandardMaterial` | Convert on intake |
| Meshopt compression | The studio's decimated file uses it, and `GLTFLoader` here has no decoder yet | Add the decoder, or drop the compression on intake |
| `build-assets.mjs` | Makes `hero.glb` from a script, so it would overwrite an imported model | Add a kind of job for imported models that records source and hash |

## Risks

| Risk | How it is kept in check |
| --- | --- |
| The long coat lies over the trousers and cloth sinks into the legs. This is what failed most often on the wanderer, and it only shows in real moves | Two separate layers; try the game's clips in stage 5, before the coat is made |
| Sitting is the weakest pose, and this game has `take` (kneeling) and `meditate` (sitting) | Look closely at both clips in stages 5, 6 and 8 |
| Tripo's head and body each bring a roughly cut piece of neck, which tears when the head turns | Join the neck in stage 5; test turning, nodding and tilting |
| A drawing puts skin and cloth in the wrong place, and the texture follows | Check the borders at neck, chest and wrists before sending anything to Tripo; bake small faults again locally |
| Dark outlines on the hands get printed as streaks | Draw thin outlines and check every picture |
| The hand does not fit the shaft, above all with the great blade and the spear, which take both hands | Keep the position and direction of `socket_weapon_R` exactly; note where the left hand goes in stage 6 |
| Small patterns turn into noise, because the hero is only about 22% of the frame high | Three large areas that read easily; approve from the game's camera |
| Cutting down to 35,000 triangles shreds the hems | Build the outer layer within budget from the start and do not count on decimation |
| Textures weigh on a phone's memory | A 1K version for the low graphics level |
| Codex refuses to draw a weapon or some other part | Paint it by script; do not reword the prompt to get round the refusal |
| Two projects share one Tripo account and reach its limit of parallel runs | Wait; do not send the same thing again as a new request |
| `main` changes meanwhile, with new clips or edits in the same places | Stages 1 to 6 do not touch the game's code; count the contract again before stage 7 |
