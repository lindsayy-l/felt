# Felt: build spec

This is the build spec for Felt. Bob builds from this file.

## 1. Summary

- **Product:** Felt
- **Track:** Wildcard
- **Team:** Lindsay and Jonathan
- **One-liner:** Felt transforms complex feelings into a 3D shape you can sculpt, save to revisit, and make into a physical object.

## 2. Problem

**Problem statement:** Tools for working through feelings require you to describe them first, but feelings don't always fit into words, especially when they're about things that matter a lot to you but seem too small to everyone else.

- **They can't name the feeling:** it's several feelings at once, like embarrassment, anger, "what now."
- **The loss doesn't feel big enough to talk about:** "we just drifted," "it's just a job."
- **Existing tools don't fit:** wellness apps ask you to commit (but you're not recovering from trauma, it's a single loss), chatbots tell you how to feel, and art therapy is expensive.

## 3. Target user

**"It's nothing":** people carrying a loss that "doesn't count."

**Description**
- They're going through *disenfranchised grief*: a loss other people don't fully recognize, so they don't get the support or permission to grieve it (Kenneth Doka, 1989).
- For example: a friendship ending, a rejection from something they really wanted, a sick pet, a breakup.
- The loss is finished and recent. Stress, by contrast, is ongoing and never finishes.
- They're not in crisis. They can't name the feeling, and they don't feel allowed to make it a big deal.

**Behaviour**
- Bring it up once or twice, then stop because they feel dramatic or like a burden.
- Try journaling, but don't know what to write, and it feels like homework.
- Wait for it to pass.

**Desire**
- To get it out of their head without analyzing it.
- Not to have to explain it.

**What they don't want:** a daily habit or "wellness journey," streaks, advice, or being told how they feel.

**Example:** Maya hasn't really talked to her best friend from high school since they left for different universities. She watches her stories every day: new friends, a new city, inside jokes she isn't part of, but they haven't had a real conversation since September. Nobody died and nobody fought, so it feels dramatic to call it a loss. When people ask, she says "we just drifted," but it still feels like a hollow spot she can't explain. She started typing "I miss you" and deleted it.

## 4. User flow

### Step 1: Express

Get it out in whichever method feels right.

| Method | What the user does | What the AI does |
| --- | --- | --- |
| Answer questions | Answers 3–5 gentle questions, one at a time | Asks sideways questions instead of "what's wrong?": about the body ("where do you feel it?"), a metaphor ("if it were an object, what would it be?"), or either/or ("heavy or sharp?"). It follows up on the last answer. |
| Say it out loud | Talks into any text box | Nothing new: the browser turns speech into text, then it's treated like typing |
| Write it out | Free writing, or an unsent message to the person, pet, or place | Reads the subtext, not keywords |
| Pick | Taps objects, images, and textures that feel like it | Chooses which 8 tiles to show from a fixed library, based on what the user has said so far. Each tile has preset trait values. |

The user can press **"Make my shape"** at any point after one input.

### Step 2: Shape

- The AI combines every input into a **starting shape**.
- It gives the shape a **metaphor**, for example "a stone with a hollow in it."
- A **trait chart** shows where the shape sits across the 6 traits (section 5). It's a hexagon radar chart with one axis per trait.

### Step 3: Sculpt

- **Sliders:** one per trait. Moving a slider changes the shape instantly. This doesn't call the AI.
- **Typed requests:** the user types something like "make it heavier" or "close the hollow a bit," and the AI moves the sliders. The sliders visibly animate, so the user can see exactly what changed and undo it.
- **The AI suggests; the user decides.**

### Step 4: Finished shape

- **Tap to see why:** tap any part of the shape to see what made it. For example, tapping the crack shows *"we used to talk every day and now nothing."*
- **Log it:** save it to the user's collection with the date, metaphor, and sources.
- **Export it:** download a 3D-print file (STL) to print at home, at a makerspace, or through an online service, or to make into a fidget toy. The file can also guide making the shape by hand in clay.

## 5. System architecture: shape system

### Shape traits

Each trait is a number from 0 to 1.

| Trait | Looks like | Carries | How the code builds it |
| --- | --- | --- | --- |
| Spikes | Points out of the surface | Tension, anger, anxiety | 3 + round(9 × value) spike centres at seeded directions. Each one pushes vertices outward with a sharp falloff. |
| Weight | Bigger, with a heavier shadow | Heaviness, burden, sadness | Scales the shape up (up to 1.35×), squashes it vertically (down to 0.7×), flattens the bottom so it sits, and darkens and widens the shadow underneath |
| Hollow | An open dent you could put a thumb in | Absence, loss, something unsaid | One seeded direction. Pushes vertices inward with a smooth bell-shaped dent, up to 45% of the radius. |
| Crack | A groove running through it | A break, a "before and after" | A seeded plane through the centre. Vertices near the plane, with a little noise so the line wobbles, are pushed inward to make a groove. |
| Lean | Lopsided, uneven | Mixed feelings, off-balance | Shifts the top sideways in a seeded direction and scales one side differently from the other |
| Roughness | Gritty surface | Rawness, irritation | Adds high-frequency noise along the surface normal |

### Build rules

- **Start from a sphere.** Use a finely subdivided icosphere (three.js `IcosahedronGeometry`), then call `mergeVertices` so the mesh shares vertices and stays closed.
- **Make every displacement depend only on the vertex's original position, the trait values, and the seed.** The same input always gives the same shape, and the mesh never tears.
- **Keep the shape printable.** Clamp every vertex to at least 35% of the base radius so the shape never folds through itself, and keep it closed (watertight) so it can be 3D printed.
- **Give each shape its own seed.** The seed is stored in the shape data, so two shapes with the same trait values still look different. This handles the "every grief becomes the same spiky ball" risk.
- **Tag each vertex with a region.** The region is the trait that moved that vertex the most, if it moved past a threshold. Otherwise the region is `body`. Tapping uses a raycast: the vertex hit gives its region, and the region gives its source. Tapping `body` shows the metaphor and the full list of inputs.
- **Export at palm size.** Write a binary STL using three.js `STLExporter`, scaled to 60 mm across, and name it `felt-YYYY-MM-DD.stl`.

### Pick tile library

- There are 24 fixed tiles in `src/express/tiles.js`. Each one has an id, a label, a small icon or swatch, and preset trait values. For example: `wet-stone {weight 0.7, roughness 0.2}`, `frayed-rope {crack 0.5, roughness 0.6}`, `shell-with-something-inside {hollow 0.6}`, `thorn {spikes 0.8}`, `leaning-fence {lean 0.7}`.
- The AI can choose which tiles to show, but it can't invent new ones. That keeps the preset values valid.

## 6. System architecture: AI design

**IBM Bob is the development tool:** it writes the app, the shape math, and the STL exporter. The running app also calls an LLM, which has three jobs: Listener, Translator, and Editor. Every call returns strict JSON. The client checks each reply, retries once if it doesn't match the schema, then falls back to a safe default.

### Listener (for Step 1: Express)

- **Input:** all inputs so far.
- **Output:**
  ```json
  { "done": false,
    "question": "If it were an object, what would it be?",
    "kind": "metaphor",
    "tiles": ["wet-stone", "frayed-rope", "..."],
    "flag": false }
  ```
- `kind` is one of `body`, `metaphor`, `either_or`, or `open`.
- `tiles` holds 8 ids from the tile library, chosen to fit what the user has said.
- **Rules:**
  - One short question at a time, with no advice and no labelling of the user's feelings.
  - Set `done: true` after 3–5 questions, or sooner if the user asks.
  - Set `flag: true` on any sign of self-harm or crisis.
- **Fallback:** a fixed list of 5 questions, plus 8 default tiles.

### Translator (for Step 2: Shape)

- **Input:** all inputs.
- **Output:** the shape data (section 9), without `id`, `date`, `seed`, or `inputs`, which the client adds.
- **Rules:**
  - Read the subtext, not keywords.
  - Each trait gets a value and a source.
  - A source quote must be an exact, word-for-word piece of one input. For a tile, the quote is the tile's label.
  - Traits with nothing behind them get a value of 0.1 or less and no source.
  - Give a metaphor of 8 words or fewer.
  - Use no clinical words.
- **Client check:** if a quote isn't found inside its input, the app shows the whole input instead.
- **Fallback:** average the picked tiles' values, or use 0.3 for every trait if nothing was picked.

### Editor (for Step 3: Sculpt)

- **Input:** the typed request, the current traits, and the metaphor.
- **Output:**
  ```json
  { "changes": { "hollow": 0.3 }, "reply": "Closed the hollow a little." }
  ```
- `changes` lists only the traits that change, each with its new absolute value.
- The request is added to that trait's `edits` list, and the original source stays.
- **Fallback:** reply "Try the sliders for that one," and change nothing.

The prompts live in `server/prompts/` as plain text so either person can tune them without touching code.

## 7. System architecture: tech stack

- **Frontend:**
  - Vite with plain JavaScript and no framework, which keeps it simple for Bob and for us.
  - three.js for the 3D shape.
  - The browser's built-in Web Speech API for voice.
  - An SVG radar chart.
- **Server:**
  - One small Node server, `server/index.js`, with three routes: `/api/listen`, `/api/translate`, and `/api/edit`.
  - It holds the LLM API key from `.env`. The key never reaches the browser and is never committed.
  - Vite forwards `/api` requests to it during development.
- **LLM:**
  - `server/llm.js` exposes one function: `complete(system, user)` → text.
  - An environment variable (`LLM_PROVIDER`) picks between watsonx Granite and the backup provider. Switching takes one line.
- **Run it:** `npm install`, then `npm run dev`, which starts both the site and the server.

### Repo layout

```
felt/
  README.md  SPEC.md  .env.example  .gitignore  package.json  index.html
  src/main.js                  shared: screen switching
  src/shared/schema.js         shared: TRAITS list, validateShape()
  src/shared/fixtures/*.json   shared: 3 fake shapes + 2 fake input sets
  src/express/                 Part A: questions, write, voice, pick, tiles.js, api.js, safety.js
  src/studio/                  Part B: geometry.js, viewer.js, sliders.js, radar.js, why.js, export.js, collection.js
  server/                      Part A: index.js, llm.js, prompts/listener.txt, translator.txt, editor.txt
```

Each person only edits their own folders. That's what keeps merges painless.

## 8. Scope and future

**Must have (the demo depends on these)**
- Express: answer questions, write it out, pick tiles, and say it (speech to text)
- Shape: starting shape, metaphor, and trait chart
- Sculpt: 6 sliders and typed requests
- Finished: tap to see why, collection, and STL export
- A safety check and a "not therapy" note (section 10)

**Stretch (only if the must-haves are done and tested)**
1. Let go: dissolve or break the shape on screen, for people who want to be done with it rather than keep it.
2. Open a past shape from the collection and keep sculpting it.
3. Draw as a fifth way to express (measures stroke speed, jaggedness, and pressure).
4. Material look: stone, clay, or glass.

**Future (don't build)**
- Ordering prints in the app, and selling into the expressive wellness market.
- **Social or community gallery:** shapes posted anonymously, with an optional tag and no name.
- Touch sculpting, AR view, a therapist mode, and merging two shapes.
- **Never:** gamification, streaks, medical advice, or social media integration.

## 9. Data contracts

This is the handoff between Part A and Part B. Agree on it before either person builds.

**Input** (one item each time the user expresses something)
```json
{ "id": "in3", "type": "answer", "prompt": "Where do you feel it?", "text": "my chest, like a weight" }
```
`type` is one of `answer`, `text`, `voice`, or `pick`. For a pick, `text` is the tile label and `tileId` is set.

**Shape** (what the Translator makes and the Studio reads)
```json
{ "id": "f_20261208_ab12",
  "date": "2026-12-08",
  "seed": 48213,
  "metaphor": "a stone with a hollow in it",
  "traits": {
    "spikes":    { "value": 0.4, "source": { "inputId": "in4", "quote": "frayed rope" }, "edits": [] },
    "weight":    { "value": 0.7, "source": { "inputId": "in1", "quote": "like a weight" }, "edits": [] },
    "hollow":    { "value": 0.8, "source": { "inputId": "in2", "quote": "we used to talk every day and now nothing" }, "edits": ["close the hollow a bit"] },
    "crack":     { "value": 0.6, "source": { "inputId": "in2", "quote": "now nothing" }, "edits": [] },
    "lean":      { "value": 0.3, "source": null, "edits": [] },
    "roughness": { "value": 0.1, "source": null, "edits": [] } },
  "inputs": [ "...every Input above..." ] }
```

**Collection:** an array of shapes saved in the browser's local storage under the key `felt.collection`. There are no accounts and no database.

**Function boundaries**
- Part A provides:
  - `startExpress(onShapeReady)`
  - `api.listen(inputs)`
  - `api.translate(inputs)`
  - `api.edit(shape, text)`
- Part B provides:
  - `openStudio(shape)`
  - `buildGeometry(traits, seed)`
  - `exportSTL(shape)`
  - `collection.save(shape)` and `collection.list()`
- `src/main.js` connects them: `startExpress(shape => openStudio(shape))`.

## 10. Safety and privacy

- **Crisis check:**
  - Before each AI call, the app checks the text against a short keyword list. The Listener can also return `flag: true`.
  - Either one pauses the flow and shows a calm card: "It sounds like a lot right now. You can call or text 988 (Canada and US) any time." The card has a button to keep going.
- **Not therapy:** the first screen and the README say "Felt is a reflection tool, not therapy."
- **No storage:**
  - Nothing is stored on a server. The collection stays in the user's browser.
  - The server doesn't log what people write.
  - The README says plainly that the text is sent to the LLM provider to make the shape.
- **Tone of the copy:** never name the user's feeling for them, and never give advice.

## 11. Work split

Each person owns one half. Each half is built and tested against fake data, so neither person waits on the other.

| | Part A: Express + AI | Part B: Shape + Studio |
| --- | --- | --- |
| Builds | Express screens (questions, write, voice, pick tiles), the tile library, the server, the LLM connection, the 3 prompts, JSON checks and fallbacks, the safety check, and `api.edit` for typed requests | The shape geometry from 6 traits, the 3D viewer, sliders, radar chart, metaphor display, the typed-request box (which calls `api.edit`), tap to see why, STL export, and the collection screen |
| Works from | The fake input sets | The fake shapes |
| Done when | Any mix of inputs becomes a valid shape, with a real quote for each source, in under 10 seconds | Any valid shape can be sculpted, tapped, saved, and exported as an STL that opens in a slicer (for example PrusaSlicer or Bambu Studio) without errors |

**Shared tasks**
- Agree on section 9 before building.
- Connect the two halves (about an hour together).

### Bob prompts

**Prompt 0, setup** (Part A runs this first, then pushes so Part B can start):

> Read SPEC.md. Scaffold the repo exactly as in section 7 (repo layout): Vite + plain JS + three.js, the Node server with three stub routes returning fixture data, `src/shared/schema.js` with `TRAITS` and `validateShape()`, and fixtures (3 shapes, 2 input sets) matching section 9. `npm run dev` must start both. Add `.gitignore` covering `node_modules` and `.env`.

**Part A**
1. Build `server/llm.js` per SPEC section 7 with watsonx and backup providers selected by `LLM_PROVIDER`, and wire `/api/listen`, `/api/translate`, and `/api/edit` to it using the prompts in `server/prompts/`. Validate the JSON, retry once, then use the fallbacks in section 6.
2. Build the Express screen per SPEC section 4, step 1: the question flow using `/api/listen`, a free-writing box, a mic button using the Web Speech API that fills any text box, and an 8-tile pick grid from `src/express/tiles.js` (create the 24 tiles per section 5). Every action appends an Input (section 9). Add a "Make my shape" button that calls `/api/translate` and passes the validated shape to `onShapeReady`.
3. Add `src/express/safety.js` per SPEC section 10 and run it before every API call, along with the Listener's flag. Add the "not therapy" line to the first screen.
4. Debug, then tune the prompts on the 2 fixture input sets until the quotes are exact and the values feel right.

**Part B**
1. Build `src/studio/geometry.js` per SPEC section 5: `buildGeometry(traits, seed)` returns an indexed, watertight `BufferGeometry` with a per-vertex `region` attribute. Follow the build rules exactly. Add a dev page showing all 3 fixture shapes side by side.
2. Build the Studio screen per SPEC section 4, steps 2–3: a three.js viewer with orbit controls and a soft shadow, the metaphor, an SVG hexagon radar chart, 6 sliders that rebuild the geometry live, and a typed-request box that calls `api.edit` (stub it until Part A is ready) and animates the sliders to the new values.
3. Build SPEC section 4, step 4: tap a part of the shape to show its source quote or tile in a card (raycast → region → `traits[region].source`; `body` shows the metaphor and all inputs), STL export at 60 mm using `STLExporter`, and the collection screen using localStorage `felt.collection` (list by date, open one read-only).
4. Debug, then export all 3 fixtures and open them in a slicer to confirm they print.
