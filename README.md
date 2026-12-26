# Office Wars

A comedy game set on one office floor. It runs in the browser, with nothing to install.

Play it at https://piyush-ascending.github.io/office-wars/

The games page, with a card for every game, is at https://piyush-ascending.github.io/office-wars/games/. To add a game, edit `docs/games/index.html`: the comment above the cards says how.

The playground, a separate test page for the new look, is at https://piyush-ascending.github.io/office-wars/playground/

Gurgaon Heist, a driving game in a big low-poly city, is at https://piyush-ascending.github.io/office-wars/gurgaon-heist/. It is one file, `docs/gurgaon-heist/index.html`: to update it, replace that file with the new build and keep `CREDITS.md` beside it up to date.

## How it is published

GitHub Pages serves the `docs` folder. A change pushed to that folder goes live within a few minutes.

To put a new build in place:

```
python3 tools/publish.py path/to/game
```

To also keep the current version playable at `/v1/`:

```
python3 tools/publish.py path/to/game --keep-old v1
```

## How many people play

Visits are counted by GoatCounter, without cookies: https://ascending.goatcounter.com. `docs/counter/counter.js` says what is counted, and `docs/counter/count.js` is GoatCounter's own script (ISC license). After replacing the `index.html` of Gurgaon Heist or the playground with a new build, put the counter back in:

```
python3 tools/add_counter.py
```

`tools/publish.py` does this by itself.

## Saves

Progress is saved in the player's own browser. Kept versions have their own saves, separate from the latest version.
