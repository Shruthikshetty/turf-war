# 2D HUD Power-Up Icons

Section 2 of the asset spec: four optional badges that map to `assets/images/`.

| File | Power-up | Visual |
| --- | --- | --- |
| `powerup-speed` | Speed Boost | lightning bolt, cyan -> yellow |
| `powerup-shield` | Shield / Safe Trail | shield with energy cross, blue -> white |
| `powerup-freeze` | Freeze Rivals | six-arm snowflake + shards, ice blue |
| `powerup-double` | Double Capture | gold crown over purple burst, `2X` |

## Why `.svg` sources

The spec asks for `.png` at `128x128` / `256x256` with a transparent background. The vector
sources live next to the PNGs so the icons stay editable and diff-able in git; the PNGs are
generated from them.

## Exporting to PNG

```bash
# librsvg
for f in powerup-speed powerup-shield powerup-freeze powerup-double; do
  rsvg-convert -w 256 -h 256 -o "assets/images/$f.png" "assets/images/$f.svg"
done

# ...or Inkscape
inkscape --export-type=png --export-width=256 \
  --export-filename=assets/images/powerup-speed.png assets/images/powerup-speed.svg

# ...or sharp (Node)
npx --yes sharp-cli -i assets/images/powerup-speed.svg -o assets/images/powerup-speed.png resize 256 256
```

Export at `256x256` and let the engine downscale; the icon fills ~80% of the canvas so all four
read at the same optical size.

## Integration notes

- `src/components/HudOverlay/HudOverlay.tsx` has no power-up UI yet, and `GameSnapshot`
  (`src/types/game.ts`) carries no power-up fields - so no code changes are part of this PR.
- Use `expo-image` (already a dependency) to render the PNGs; put all four into one atlas so the
  HUD does one texture load.
- Wrap each icon in a circular pill matching the existing HUD containers, with the accent stroke:
  speed `#7DF9FF`, shield `#4DA6FF`, freeze `#8FE9FF`, double `#FFC93C`.
- The in-match HUD is dark-on-dark; add a ~1.5px `#0A0E27` outer stroke behind the icon if a badge
  reads weak over turf colours.
- `powerup-double` embeds `2X` as SVG `<text>`; convert it to outlines before export if you need
  identical output across machines.
