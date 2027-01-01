# How the camera knows a card
1. The app looks at the part of the live picture inside the frame. Frames are thrown away right after.
2. The card becomes 528 numbers: light and dark shapes compared with their surroundings, plus color. A learned step squeezes those to 128 that hold up under glare, tilt and bad light.
3. Those are compared with a list of 20,846 English, 17,271 Japanese and 2,146 Chinese cards (stored in the app). The best match has to win several frames in a row.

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

**Whole pages.** When the app knows which card should be in a pocket, it only asks "is it this one?". On 160 rough views the right card scored above 0.5 in 98 of 100 and a wrong one stayed below 0.47. A weaker match only counts after checking it against every card. Other pockets get the full search, a few per look. `grid.js` finds the page by fitting a tilted grid to the card edges, and every card found corrects it (`pagereader.js`). On eight views of one real photo it read all 8 readable pockets in seven views and 6 in the other, with one weak wrong look in total, which is not enough to count. `compare.js` makes the list of differences.

**Other languages.** Against the US list alone, 240 Japanese cards found the right Pokémon 97% of the time and 240 Chinese cards 98.8%. None of the accepted ones were wrong. These were recent cards, because older ones have no pictures to test with.

**Which language.** The same picture is sold in English, Japanese and Chinese. `tongue.js` takes the known pictures, finds where they differ (the text) and checks which one the real card looks like there. Right in all 900 pretend views (`tools/eval_tongue.py`) and on all real cards tried that exist in more than one list: 4 Japanese, 2 English. If the text fits none of them it says so: Chinese, or another language if the Chinese card is known. The scanner lists for all languages are always on. With the older Japanese cards added, 159 of 160 US cards still found the right card, though 6 first matched its Japanese twin, which the text check then settles. Of 120 Japanese cards, 97% found the right name.

**Limits**
- When only one language of a picture is known, the scanner can tell that the text is different, but not which language it is. It says Japanese then. One tap changes it.
- Stamps (Toys R Us, GameStop), championship deck borders and signatures are not seen. Choose the special print.
- Simplified Chinese cards are in no list with pictures. They show as the US card, marked Chinese when the text check can tell.
- Some Japanese sets are in no free source, such as Shiny Star V and Eevee Heroes. Those cards scan if a US card shares the artwork, or once taught.
- A card in a crinkled, shiny wrapper can be unreadable until the light is off it.
- Only the front card of a pocket with doubles can be seen.
- The same picture on two printings looks the same to the camera. Check the number.
- It cannot tell a reverse holo or 1st Edition. Tap the version.
- About 590 cards have no picture in any source. Find them by name, then teach the scanner.
