# How the camera knows a card
1. The app looks at the part of the live picture inside the frame. Frames are thrown away right after.
2. The card becomes 528 numbers: light and dark shapes compared with their surroundings, plus color. A learned step squeezes those to 128 that hold up under glare, tilt and bad light.
3. Those are compared with a list of 20,675 English cards (2.5 MB, stored in the app). The best match has to win several frames in a row.

It was trained on pretend camera views made from card pictures: tilted, blurry, shiny, dim, in sleeves, too far away, on messy tables.

**Measured on 500 cards held back from training, December 31, 2026 (pretend views):**

| | Right Pokémon before | Right Pokémon now | Exact printing now |
|---|---|---|---|
| Normal | 100% | 99.6% | 96.8% |
| Bad glare, blur and tilt | 99.6% | 98.8% | 94.8% |
| Very rough: sleeve, foil, colored light, shaky, far away | 64% | 91% | 87% |

The new numbers use two looks, as the live scanner does. The old ones used one.

The first real photo went from 0.54 on a wrong card to 0.81 on the right one.

**When it accepts a card:** 0.70, or 0.55 if it is 0.20 ahead of every other Pokémon for five looks. Below that it offers a choice.

**Whole pages.** When the app knows which card should be in a pocket, it only asks "is it this one?". On 160 rough views the right card scored above 0.5 in 98 of 100 and a wrong one stayed below 0.47. Other pockets get the full search, a few per look. The first cards found show where the page is (`place.js`). `compare.js` makes the list of differences.

**Other languages.** Against the US list alone, 240 Japanese cards found the right Pokémon 97% of the time and 240 Chinese cards 98.8%. None of the accepted ones were wrong. These were recent cards, because older ones have no pictures to test with.

**Limits**
- Japanese cards from before Sword & Shield have no pictures. They only scan if a US card shares the artwork, or once taught.
- Only the front card of a pocket with doubles can be seen.
- The same picture on two printings looks the same to the camera. Check the number.
- It cannot tell a reverse holo or 1st Edition. Tap the version.
- 781 cards have no picture in any source. Find them by name, then teach the scanner.
- English cards only for now.
