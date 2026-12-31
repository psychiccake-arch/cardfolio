# How the camera knows a card
1. The app looks at the part of the live picture inside the frame. Frames are thrown away right after.
2. The card becomes 528 numbers: light and dark shapes compared with their surroundings, plus color. A learned step squeezes those to 128 that hold up under glare, tilt and bad light.
3. Those are compared with a list of 19,800 English cards (2.5 MB, stored in the app). The best match has to win several frames in a row.

It was trained on pretend camera views made from card pictures: tilted, blurry, shiny, dim, on messy tables.

**Measured on 500 cards held back from training, December 31, 2026 (pretend views, not real photos):**

| | Right Pokémon | Exact printing | Exact in top 6 |
|---|---|---|---|
| Normal conditions | 100% | 98.4% | 100% |
| Bad glare, blur and tilt | 99.6% | 97.8% | 99.6% |

Things that were not cards scored 0.66 at most. The app needs 0.70.

**Limits**
- The same picture on two printings looks the same to the camera. The app shows both, so check the number.
- It cannot tell a reverse holo or 1st Edition. Tap the version.
- About 1,650 cards have no picture in TCGdex, mostly trainer gallery cards, some promos and trainer kits. Find those by name.
- English cards only for now.
- Real cards in real hands have not been measured yet. Write down any that fail here.
