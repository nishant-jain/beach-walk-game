# Beach walk

A relaxing walk along an endless beach at the edge of the sea. Phases 1 to 3 are done: the first playable, the living beach (crabs, gulls, sit and watch, wildlife sounds) and the extras (tide, gentle weather, three characters, soft music).

## Play it

**Quickest:** double-click `beach-walk.html`. It is the whole game in one file and needs no setup.

**While working on it** (needs Node.js 18 or newer):

```sh
npm install
npm run dev
```

Then open the `Local` address that Vite prints. To try it on your phone, connect the phone to the same Wi-Fi and open the `Network` address.

## Controls

| | Desktop | Phone |
|---|---|---|
| Walk | Arrow keys or WASD (left/right along the beach, up toward the sea) | Touch and hold where you want to go |
| Walk to a spot | Click | Tap |
| Sit and watch | Space, or click the walker (or just stand still for 4 seconds) | Tap the walker, or stand still |
| Change character (human, dog, crab) | C key or the character button | Character button |
| Sound: music and sounds, sounds only, off | M key or the sound button | Sound button |

Sound starts on the first tap or key press, because browsers block sound until then.

## Testing options

Add these to the address:

- `?speed=20` makes a day last 1 minute instead of 20.
- `?t=0.6` starts at sunset (0 = sunrise, 0.3 = afternoon, 0.6 = sunset, 0.8 = night).
- `?weather=drizzle` fixes the weather (`clear`, `cloudy`, `drizzle` or `fog`). Otherwise it drifts on its own.
- `?who=dog` starts as the dog (`human`, `dog` or `crab`).

Combine them with `&`, for example `?t=0.6&weather=fog`.

## Build

- `npm run build` makes `dist/` (for GitHub Pages later).
- `npm run build:single` makes `dist-single/index.html`, the one-file version.

## Code

- `src/main.ts`: game loop, camera, input, drawing order
- `src/world.ts`: shoreline, waves, tile colours, what is placed on each stretch of beach
- `src/sprites.ts`: the walker, palms, shells, rocks and other shapes
- `src/sky.ts`: day cycle colours, sun and moon
- `src/creatures.ts`: crabs and gulls
- `src/weather.ts`: clear, cloudy, drizzle and fog
- `src/audio.ts`: surf, wind, footsteps, gulls, crickets, rain and the music, all made in the browser
