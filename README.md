# Felt

**Felt transforms complex feelings into a 3D shape you can sculpt, save to revisit, and make into a physical object.**

Built for the IBM AI Builders Challenge, **Wildcard** track, by Lindsay and Jonathan.

> Felt is a reflection tool, not therapy. If you're in crisis, call or text 988 (Canada and US) any time.

## Design

The visual design follows the **Sage & Peach** brand — a dusky night palette with one warm light. The brand kit lives at [`docs/brand-kit.html`](docs/brand-kit.html); the design tokens at [`docs/felt-tokens.css`](docs/felt-tokens.css) (copied into [`src/shared/felt-tokens.css`](src/shared/felt-tokens.css) for the app).

**Two colours, two jobs:**
- **Sage** (#7E9483) is the calm, everyday interface: slider fills, the trait map, focus rings.
- **Peach** (#F2B48C) only ever means "this came from your words": the one primary button per screen, slider knobs, and the tapped region of the shape.

**Two typefaces:** Cormorant Garamond (display) for the logo, metaphors, screen titles, and quotes. Alegreya Sans (interface) for everything else.

The app is a six-screen single-page flow: Welcome → Choose → Express → Shape → Sculpt → Keep. Each screen fades in and out (300 ms). A thin progress bar (sage = done, peach = current) tracks the journey without counting steps.

## The problem

Tools for working through feelings require you to describe them first, but feelings don't always fit into words, especially when they're about things that matter a lot to you but seem too small to everyone else.

Psychologists call this *disenfranchised grief*: a loss other people don't fully recognize, so you don't get the support or permission to grieve it (Doka, 1989). A friendship that faded. A rejection from something you really wanted. A sick pet. Nobody died, so it feels dramatic to make it a big deal.

- **You can't name the feeling.** It's several at once: embarrassment, anger, "what now."
- **It doesn't feel big enough to talk about.** "We just drifted." "It's just a job."
- **Existing tools don't fit.** Wellness apps want a daily commitment for a single loss. Chatbots tell you how you feel. Art therapy is expensive.

**Who it's for:** Maya hasn't really talked to her best friend from high school since they left for different universities. They haven't had a real conversation since September. Nobody died and nobody fought, so she says "we just drifted," but it still feels like a hollow spot she can't explain. She started typing "I miss you" and deleted it.

## The solution

Felt borrows the core idea of art therapy: when you can't or don't want to describe something, make something that represents it instead. It takes about five minutes.

1. **Express.** Get it out however feels easiest: answer a few gentle questions, talk, write freely (or write an unsent message), or tap images and textures that feel like it. Mix them as you like.
2. **Shape.** AI turns everything you shared into a starting 3D shape, gives it a short metaphor ("a stone with a hollow in it"), and shows a chart of its six traits.
3. **Sculpt.** Reshape it with sliders, or type a request like "close the hollow a bit" and watch the sliders move. The AI suggests; you decide.
4. **Keep it.** Tap any part of the shape to see the words that made it: tapping the crack shows *"we used to talk every day and now nothing."* Save it to your collection, or download an STL file to 3D print it at palm size.

### How feelings become shape

Every shape starts as a sphere and is changed by six traits, each scored from 0 to 1:

| Trait | Looks like | Carries |
| --- | --- | --- |
| Spikes | Points out of the surface | Tension, anger, anxiety |
| Weight | Bigger and heavier, sitting low | Heaviness, burden, sadness |
| Hollow | A dent you could press a thumb into | Absence, loss, something unsaid |
| Crack | A groove running through it | A break, a "before and after" |
| Lean | Lopsided, uneven | Mixed feelings, off-balance |
| Roughness | A gritty surface | Rawness, irritation |

Each shape also gets its own random seed, so two similar feelings still make different shapes. Every shape is a closed (watertight) mesh, so it can always be 3D printed.

## AI approach and architecture

The app uses an LLM for three separate jobs. Each one returns strict JSON, which the app checks. If a reply doesn't match, the app retries once and then falls back to a safe default, so the app never breaks because of a bad AI reply.

| Job | When | What it does |
| --- | --- | --- |
| **Listener** | Express | Asks one gentle, sideways question at a time (about the body, a metaphor, or an either/or) instead of "what's wrong?", and picks which 8 image tiles to show. Never gives advice or names the user's feelings. Flags any sign of crisis. |
| **Translator** | Shape | Reads the subtext of everything the user shared and scores the six traits. Every trait must cite an exact quote from the user's own input. This is what powers "tap to see why." |
| **Editor** | Sculpt | Turns a typed request ("make it heavier") into slider changes the user can see and undo. |

**Design choices**
- **The AI suggests; the user decides.** Research on emotion-to-shape tools (PhEmotion) found people valued their shapes more when they controlled them and didn't want to be told how to feel.
- **Quotes are checked.** If the Translator cites a quote that isn't actually in the user's input, the app shows the full input instead, so the "why" is always real.
- **The shape math is not AI.** The 3D geometry is built by deterministic code from the trait values, so the same input always gives the same shape and the mesh never tears.

```
Browser (Vite + three.js)                      Node server                 LLM
 Express screens  ── /api/listen ───────────▶  server/index.js  ──────▶  watsonx Granite
 Studio (3D view)  ── /api/translate ────────▶  prompts/*.txt             (or backup provider)
 Sliders / chat    ── /api/edit ─────────────▶  server/llm.js
 Collection: saved in the browser only (localStorage)
```

**Tech stack:** Vite with plain JavaScript, three.js for the 3D shape and STL export, the browser's Web Speech API for voice, an SVG radar chart, and a small Node server that holds the API key. The LLM is IBM watsonx Granite, with a backup provider selected by one environment variable.

## Challenge theme: Wildcard

Felt doesn't fit a productivity or enterprise track. It's an AI product for something people rarely have tools for: the small losses they carry quietly. It combines LLMs, 3D geometry, and 3D printing to turn something abstract and invisible into something you can see, revisit, and hold.

## How we used IBM Bob

IBM Bob was our primary development tool. We wrote this spec ([SPEC.md](SPEC.md)) first, then had Bob build the app from it.

<!-- TODO: fill in after the build. Keep it specific: which prompt, what Bob produced, what we fixed. -->
- **Setup:** Bob scaffolded the repo, the server, the data schema, and test fixtures from SPEC.md.
- **Shape engine:** TODO
- **AI layer:** TODO
- **Studio and STL export:** TODO
- **Debugging:** TODO
- **What worked well / what we changed:** TODO

## Run it locally

You need [Node.js](https://nodejs.org) 18 or later.

```bash
git clone https://github.com/lindsayy-l/felt.git
cd felt
npm install
cp .env.example .env   # then add your LLM API key to .env
npm run dev
```

Then open the local address Vite prints (usually http://localhost:5173).

## Privacy and safety

- **No accounts and no database.** Your collection is saved only in your own browser.
- **What you write is sent to the LLM provider** to make the shape. Our server doesn't log or store it.
- **Crisis check.** If anything you write suggests you might be in crisis, Felt pauses and shows how to reach 988 (Canada and US). You can choose to keep going.
- **Felt is a reflection tool, not therapy.** It never names your feelings for you or gives advice.

## Team

- **Lindsay**: TODO (role)
- **Jonathan**: TODO (role)
