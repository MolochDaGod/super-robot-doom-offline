# Field Manual / Bestiary from every pause screen, back the way you came
status: built · your test

## your words
- is there a field manual access to treat it like a beastiary sorta thing? (#227574)
- that i can access for all the pause screens yea? (#227695)
- make sure it doesn't go back to main menu and locks to the place where you are accessing it from ... you can only exit back the way you came, yea? (#227717)
- awp it kicked me out of the field manual and didn't send me back where i came from, mid run, it sent me to main menu instead. (#228726)

## done so far
- FIELD MANUAL row on both pause lists
- B in the manual returns to the frozen pause list, 800 ms guard so the same press can't fall through
- front-menu.js, player-gun-core.js, arcade-body.js, ui.js patched

## what's left
- your retest mid-run: pause > FIELD MANUAL > B
- idea waiting on you: grey out enemies you haven't met yet

## direct me
write your note on this item in chat, naming it, and i'll take it from here.
