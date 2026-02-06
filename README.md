# June’s Bunny — Candy Celestial Runner

A mobile-first, browser-playable 2D side-scrolling auto-runner platform game built with **HTML Canvas + vanilla JavaScript**.

**Style:** “Candy Land meets Celestial Night Sky” — all art is generated in-code (no external images).

## Files
- `index.html`
- `style.css`
- `main.js`

## How to run
Because modern browsers often restrict `file://` access for some APIs, run via a tiny local server:

### Option A: Python
```bash
cd junes-bunny-runner
python3 -m http.server 8000
```
Open: `http://localhost:8000`

### Option B: Node
```bash
npx serve .
```

## How to play
- **Single control only: Jump**
- **Mobile:** tap anywhere to jump
- **Desktop:** Space to jump
- **Variable jump height:** tap = short jump, hold (up to 200ms) = higher jump
- **Coyote time:** you can still jump for ~80ms after leaving a platform

## Game rules
- You auto-run to the right; speed increases each level.
- Platforms are **single elevated marshmallow segments** (not stacked).
- Falling off is normal:
  - If you fall into the void, **blue sour slime** shoots you upward and returns you to the **start line**.
  - No lives. No death. Just a bouncy reset.
  - Star counter resets to 0 for that level.

### Stars + Star Power
- Collect **golden stars**.
- Get **3 stars** to activate **Star Power** for **6 seconds**:
  - Bunny glows and sparkles
  - You can defeat enemies by bouncing on them (Level 3)
  - HUD shows a timer

### Levels
1. **Training:** gentle gaps, mostly flat, no enemies  
2. **Timing:** bigger gaps, vertical variation, timed blue geyser obstacles  
3. **Enemies:** giant slime tube enemies that shoot green blobs  

## Debug
- Press **D** to toggle hitbox debug view.

## Mobile notes (iOS Safari / Android Chrome)
- The page disables scrolling/zoom gestures and uses pointer events for taps.
- Canvas is full-screen and scales for device pixel ratio.
