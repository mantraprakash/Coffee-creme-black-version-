# Kerala Harvest & Roastery — Painterly Layer Assets Guide

This interactive story supports drop-in hand-painted or AI-generated **WebP / PNG** artwork per parallax layer.  
Until you drop real artwork into `public/assets/kerala/`, the page automatically renders rich **temporary watercolour Canvas 2D / procedural painterly layers** so every animation, physics simulation, and scroll trigger works out of the box at 60 FPS.

---

## Where to Place Assets
Create the folder:
```text
public/assets/kerala/
```
All files are **lazy-loaded** when the user enters the Kerala Story view. Use compressed `.webp` (recommended) with transparent backgrounds (`alpha`) for all foreground/midground layers.

---

## Layer Inventory & Art Prompts

| # | Filename | Dimensions | Transparency | Role in Scene | Recommended Ghibli-Inspired Art Prompt |
|---|----------|------------|--------------|---------------|----------------------------------------|
| 1 | `sky-dawn.webp` | `1920 × 1080` | Opaque | Soft watercolour golden-hour sky & drifting cloud backdrop | *"Studio Ghibli style hand-painted watercolour sky at golden hour sunrise, soft warm cream, peach and pale sage clouds, nostalgic atmospheric light, no text, wide landscape"* |
| 2 | `hills-far.webp` | `2400 × 900` | Transparent PNG/WebP | Distant misty Western Ghats ridges (slowest parallax) | *"Hand-painted Studio Ghibli background layer, distant misty blue-green Western Ghats mountain silhouettes in Kerala, soft atmospheric haze, transparent sky above, watercolour gouache"* |
| 3 | `hills-mid.webp` | `2400 × 900` | Transparent PNG/WebP | Lush terraced coffee plantations & silver oak shade trees | *"Studio Ghibli painterly landscape layer, lush terraced coffee farm hillsides of Wayanad Kerala, silver oak trees, dappled morning sunlight, transparent sky, rich gouache texture"* |
| 4 | `coffee-rows.webp` | `2400 × 900` | Transparent PNG/WebP | Mid-foreground coffee bushes along hillside path | *"Hand-painted anime background layer, shaded rows of coffee shrubs with glossy dark green leaves, warm earthy soil path, Ghibli gouache style, transparent background"* |
| 5 | `branch-foreground.webp` | `1400 × 900` | Transparent PNG/WebP | Hero foreground coffee branch frame (leaves & stems) | *"Close-up hand-painted coffee tree branch with rich dark green glossy leaves and wooden stems, Studio Ghibli gouache detail, transparent background, no cherries"* |
| 6 | `picking-hand.webp` | `640 × 640` | Transparent PNG/WebP | Gentle hand reaching in to pluck ripe cherries | *"Gentle hand-painted open palm and fingers reaching gracefully to pick fruit, warm sunlit skin tone, soft Studio Ghibli watercolour linework, transparent background"* |
| 7 | `wooden-basket.webp` | `720 × 520` | Transparent PNG/WebP | Woven bamboo/wood Kerala harvest basket with handles | *"Hand-painted rustic woven wooden harvest basket with visible wood grain, curved rim and side handles, warm earthy brown gouache, Studio Ghibli style, transparent background"* |
| 8 | `roastery-interior.webp` | `1920 × 1080` | Opaque | Cosy rustic roastery (wooden beams, lamps, burlap sacks) | *"Cosy rustic coffee roastery interior in Studio Ghibli painterly style, dark timber ceiling beams, warm glowing hanging amber lamps, burlap coffee sacks stacked in corner, warm nostalgic lighting"* |
| 9 | `copper-roaster.webp` | `1200 × 900` | Transparent PNG/WebP | Vintage copper drum roaster body, hopper & cooling tray | *"Hand-painted vintage burnished copper coffee roasting drum machine with brass hopper on top and round cooling tray below, Studio Ghibli mechanical detail, transparent background"* |

---

## Export Tips for 60 FPS
- Target **WebP quality 82–88** (`< 350 KB` per layer).
- Keep foreground `branch-foreground.webp`, `picking-hand.webp`, and `wooden-basket.webp` cleanly masked with alpha transparency so code-driven **leaf sway**, **branch snap**, and **physics cherries** layer behind/inside them seamlessly.
