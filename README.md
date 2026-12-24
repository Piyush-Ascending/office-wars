# Office Wars

A comedy game set on one office floor. It runs in the browser, with nothing to install.

The game will be playable at https://piyush-ascending.github.io/office-wars/ once the repository is public.

## How it is published

Once GitHub Pages is switched on for this repository, it serves the `docs` folder. A change pushed to that folder goes live within a few minutes.

To put a new build in place:

```
python3 tools/publish.py path/to/game
```

To also keep the current version playable at `/v1/`:

```
python3 tools/publish.py path/to/game --keep-old v1
```

Progress is saved in the player's own browser. Kept versions have their own saves, separate from the latest version.
