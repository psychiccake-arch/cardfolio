# Log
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
