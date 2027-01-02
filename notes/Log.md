# Log
## January 2, 2027, several Pokédexes
- Each Pokédex can take its cards from chosen binders, for example one for illustrated cards and one for regular ones. Without a choice it takes all cards.
- Cards from other binders are hidden, not forgotten: choosing the binder again brings them back.

## January 2, 2027, up or down this week
- Totals and single cards show how much the prices changed in the last 7 days: first screen, inside cover, Pokédex and card.
- The daily job keeps one price list for each of the last 7 days (`tools/week.py`, folder `days` on the `prices` branch). It starts from December 31, so the first full week is January 7.
- TCGCSV used to have an archive of old prices. It is closed and its owner asks for no workarounds, so we keep our own.

## January 2, 2027, Pokédex
- New kind of binder: a place for all 1,025 Pokémon, like Holodex has. "Add card" marks a Pokémon you already own, one tap adds them all, and there are regions, search and progress.
- The card stays in its own binder. See [[Decisions]].
- New cover pattern: Ball.

## December 31, 2026, Ancient Mew
- It was listed without a picture, so the camera could not know it and it had no price. It now has both, updated daily, and the first Japanese print has its own price under Special print.
- Its foil comes in two kinds, dark and rainbow, which look like different cards to the scanner. A US card can now have more than one look (`promos.json`, `lang: en`).
- It is printed in made-up letters everywhere, so no language is read or offered for it.
- Known weak spot, older than this change: with four browsers at once, the `slab` test sometimes misreads a digit on the PSA label or takes too long (1 of 10 runs before, 3 of 10 after, same failures). Run alone it passes.

## December 31, 2026, older Japanese cards, daily prices, offline mode
- A Japanese Southern Islands Mew showed as the English card. The Japanese list had no pictures before Sword & Shield. Scrydex has them from 1996 on, so about 13,000 Japanese cards gained one (`tools/fetch_ja_more.py`).
- When only one language of a picture is known, the text is now checked too. One tap in the scanner switches between English, Japanese and Chinese, and saved cards have a Language choice.
- Daily prices: a GitHub job makes one file a day with prices for US and Japanese cards. The CoroCoro Shining Mew has one now. Works without internet, also for cards nobody owns.
- Special prints (World Championship decks, Toys R Us, GameStop, prize packs, Shadowless) can be chosen as a version, with their own price. The Mew Star from a championship deck is worth about $450, the normal one about $3,000.
- Offline mode, for card shows: downloads what is missing, then uses no internet until it is turned off.
- Many names in the Japanese list were garbled (Oddish was "strange"). They now come from the same US picture or from the price list.
- Found while building: US and Japanese sets share short ids such as xy10, which mixed up names. Fixed, and the build now lists names that disagree with the picture.
- Added from real cards, as numbers only: two Bandai Carddass Mew Prisms, red and green.

## December 31, 2026, delete cards
- Cards can be deleted: on the card, from the Take out window, or many at once with Cards, Choose, All. Until now they could only be taken out, which is wrong for test cards.

## December 31, 2026, real binder pages, languages on their own, promos
- The first real photo of a full page read nothing right, and one card wrong: pages had only been tested as drawings held nearly flat. The page finder was rebuilt to handle tilt (`grid.js`, `pagereader.js`; `place.js` is gone). The same photo now reads 8 of 9 pockets with none wrong. The ninth is under glare.
- Japanese and Chinese cards showed up as English, because the pictures are the same. The scanners now read the printed text and choose the language themselves. See [[Recognition]].
- Pictures for 171 more promos and energies (MEP, SVP and others), such as the First Partner Chikorita and MEP 080 Fennekin. Without a picture the camera could not know them either.
- A binder name is optional. Without one the cover has no label and lists call it "Binder 1". Pictures can be pasted onto a cover and made to fill it.
- Found while testing: a weak match could claim an expected card was there when another one was. It now has to beat every other card first.

## December 31, 2026, Japanese and Chinese cards, PSA cases
- Card language in the scanner, the page scanner and the search. 13,361 Japanese and 7,436 Traditional Chinese cards are listed, 4,006 and 2,146 of them with pictures. Otherwise the US card with the same picture is shown, and named as such.
- The CoroCoro Shining Mew (May 2001) is in no free list, so it was added from a photo of the real card, as numbers only.
- PSA cases: the label is found, read on the device, and the grade and certificate number are saved with the card. Tested on a real slab.
- Found while testing: a taller panel made the camera view smaller, which broke matching for cards taught at another size. Condition and language now share a row.

## December 31, 2026, hand-added cards can be scanned
- Cards no database has can be taught to the scanner, from the card itself or right after adding it. Tested with real photos of a graded Topps card and a Bandai Carddass Onix: found in 40 of 40 normal views and about 32 of 40 rough ones, never mistaken for another card.

## December 31, 2026, whole binder pages
- New: hold the camera over a whole page and every pocket is read at once. An empty binder gets filled, a filled one gets compared with the real one. See [[Features]] and [[Recognition]].
- The first version only worked when the page sat exactly on the grid. It now finds the page from the cards it knows and follows it.
- Checked TCGdex and the Pokemon TCG data for Topps and Bandai Carddass cards: neither has them. They can be added by hand with a photo.
- Only tested on drawn pages so far. Real photos of a full page and of one with empty pockets are wanted.

## December 31, 2026, scanner rebuilt after trying real cards
- A real photo (Metagross, 30th Classic Collection, in a sleeve with glare) failed for two reasons: no database picture for that set, and practice views that were kinder than real life.
- Added pictures for 875 more cards from a second source, including 27 of the 30 Classic Collection cards. 781 still have none, mostly trainer kits, MEP promos and some McDonald's cards.
- Retrained on sleeves, foil, colored light, motion blur and cards held too far away. See [[Recognition]].
- When unsure, the scanner now shows "Is it one of these?". Cards it does not know can be taught.
- The condition check now gives an estimated PSA number.

## December 31, 2026, binder totals, doubles and organizing
- Total value on the shelf and at the top of each binder.
- Doubles share one pocket. Binders that already had doubles in separate pockets offer once to put them together.
- Organize: A to Z, set and number, value or age, with a way back to your own order.

## December 31, 2026, condition check
- Added an optional condition check: show the back of the card, answer one question about the surface, get a suggested condition. Also a condition for a whole stack in the scanner, and professional grades.
- Tested on a drawn back and one real card back picture with pretend wear. Still to do: try it on real worn cards and adjust the cutoffs in `app/grade.js`.

## December 31, 2026, first try with real cards
- Scanning stopped after three cards. Found two causes: Undo left the scanner ignoring that card, and nothing restarted the camera when the phone interrupted it. Both fixed, and the scanner now also recovers if matching gets stuck.
- The message after adding a card covered the Add button, with Undo right on top of it. Messages in the scanner now show at the top.
- Added **Add one more** for second copies.
- Real cards are harder than pretend ones, so the scanner now accepts a weaker match when it is far ahead of every other Pokémon.

## December 31, 2026
- Started Cardfolio, to replace Holodex. The problem to fix: a forgotten trade put the whole collection out of order.
- Decided: each person uses their own Google Drive, public repo with GitHub Pages, the name Cardfolio.
- Built the live scanner, binders with page turning, the cover studio, trades, binder check, history with undo, prices, sync, backup and offline use.
- Made fingerprints of 19,800 cards and measured them. See [[Recognition]].
- Tested in Chrome with a pretend camera and a pretend Google Drive. Still to do: try it on real phones with real cards, and connect a real Google account.
