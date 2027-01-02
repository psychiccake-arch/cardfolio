# Decisions
**Web app, like Kobinnia.** One version for every phone and tablet, no store fees. The repo is public so GitHub Pages can host it. Card collections and connection codes are never in it.

**Everyone has their own Drive.** Each family member connects their own Google account and has a private collection. Same script idea as Kobinnia, with the same trade-offs: Google asks for access to all of Drive even though the script only uses the Cardfolio folder, and anyone with the connection code can open that collection.

**Pockets never shift.** This is the fix for the Holodex problem. A card has a fixed pocket, and taking it out leaves a gap instead of moving everything after it.

**Organizing is a view.** Sorting a binder A to Z does not touch the saved pockets, so it can always be switched off. This replaced the old Sort, which moved the cards for good.

**Doubles share a pocket.** Same card and same version go together. A reverse holo gets its own pocket, except in set binders, where each card has only one place. Each copy is still its own record.

**Cards that leave are marked as out, not deleted.** That way a forgotten trade can be traced and put back. Delete exists too, for mistakes and testing. It asks first, can be undone for ten seconds, and cleans the history.

**Matching happens on the phone.** No picture is sent anywhere, it is free, and it works offline. See [[Recognition]].

**The card says its own language.** Asked for by the family: nobody should have to set it. Choosing a language by hand is still possible, for cards the text check can't settle.

**A binder without a name still gets a number.** Lists, moves and history need something to call it, so it is saved as "Binder 1" with `auto: 1`, and its cover label is off.

**The PSA number is a guess.** Asked for instead of a condition name. It comes from corner and edge wear on the back plus what the person says about the front. It never says 10 by itself, and always shows a range and what it cannot see.

**The condition check looks at the back.** Every Pokémon back has the same dark blue border, so white nicks on corners and edges stand out. Scratches do not show well on video, so the app asks about them. It is optional and only an estimate: the cutoffs are my judgment and have not been compared with graded cards.

**Card pictures are not in the repo.** They belong to their owners. The app shows them from TCGdex and keeps the ones it has seen on the device.

**Comparing a binder never changes it by itself.** The camera can be wrong, so it makes a list and the person agrees to it. A card it could not read counts as there. Pages that were not shown are left alone. A card that is loose, missing or in another binder is offered as the same card, so nothing is counted twice.

**What the scanner learns about a hand-added card is saved on the card.** It is a few hundred numbers, not a picture. That way it syncs to the owner's other devices and is in backups, without a change to the Drive script.

**Foreign cards never show a US price,** because it would be wrong. Japanese cards have their own.

**Prices are fetched once a day by GitHub, not by each phone.** TCGCSV passes on TCGplayer prices, and asks not to be called from apps. The job (`tools/prices.py`) puts one file on the `prices` branch, always as a single commit. That also gives prices offline. If far fewer cards than usual get a price, the job stops and the old file stays.

**An asking price is named as one.** Without recent sales there is only what sellers ask, which is often too high.

**No automatic prices for graded cards.** No free source has them. The price says "ungraded", and the owner can set a value.

**Offline mode is a switch.** Phones work offline by themselves, but a weak signal is worse than none: everything waits.

**The PSA grade is only believed when the word and the number on the label agree,** or when two looks in a row say the same. The text reader (Tesseract, Apache license) is in `app/ocr` and only downloads when a label is first seen.

**A Pokédex holds no cards, it points at them.** A card is one record in one place, so the Pokédex place is a mark on the card (`dx`). Value and count stay right, and a traded card opens its place again by itself.

**Pokédex pictures come from PokeAPI through wsrv.nl,** a free service that shrinks them from about 140 KB to 12. The app falls back to the full picture. They are not in the repo.

**The weekly change is about the cards you have now.** Adding or trading a card is not a gain or a loss. Own values and asking prices are left out.
