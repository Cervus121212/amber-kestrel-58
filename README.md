# amber-kestrel-58

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/Cervus121212/amber-kestrel-58/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/Cervus121212/amber-kestrel-58/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**SOLSTICE MAIL — Fjord Post at Golden Hour.** One cream-and-teal twin-float
seaplane, one snow-rimmed fjord at last light, four postal contracts.
Chase, cockpit and wing cameras; a lit four-gauge instrument panel with an
attitude ball; altitude, airspeed, heading and vertical speed always on the
HUD, plus a compass tape with a target bug and a live fjord chart.

## The four contracts

1. **Fjord Gates** (key `1`): fourteen gold gates down the valley, under the
   red span bridge and past the falls. Centred passes pay more; the clock
   pays a bonus at the end, and Shift boost is finite.
2. **Splashdown** (key `2`): set the floats on the buoy-lane rings. Zone,
   centreline, sink rate and speed all counted — a greaser pays 1,500.
   Taxi, unstick and fly away afterwards.
3. **Village Mail** (key `3`): release the mail sack with `X` and watch the
   parachute drift honestly with the wind onto the village rings, windsock
   flying. Bullseye pays 1,200.
4. **Postcard Run** (key `4`): photograph five landmarks with `X` — span
   bridge, bridal falls, village church, solstice light, summit cross.
   Closer, lower and dead-centre frames pay more.

Best score per contract is kept between visits.

## Flying the Solstice-9

- **W/S** throttle · **arrow keys / A,D** stick · **drag the mouse** for a
  virtual stick · **Q/E** rudder · **Shift** boost (watch the charge).
- **G** floats up/down · **F** flaps (up / take-off / land) · **L** wing
  leveller · **X** drop sack / take photograph.
- **C** chase → cockpit → wing camera · **P** pause · **R** restart ·
  **M** mute · **Esc** menu · **1–4** switch contract.
- Real consequences: stall break with warning, flap and float drag, fuel
  burn, hull damage from hard arrivals, gusts off the peaks, belly-flops
  if you land with the floats up, and a windsock that tells the truth.

## The fjord

Everything is generated in code — no images, no fonts, no network: a
vertex-coloured heightfield fjord with snow peaks and pine slopes, a red
span bridge with sagging cables, a striped lighthouse with a rotating
beam, a bridal waterfall with mist, a harbour village with lit windows and
a green-spired church, drifting boats, bird flocks, golden-hour clouds,
aurora ribbons creeping in for solstice dusk, and a sun-glitter channel.
Sound is synthesized WebAudio: engine, wind, gate chimes, camera shutter,
splash, fanfare. Three.js is vendored under `game/vendor/` as minified
builds.

Screenshot staging: `?shot=cover|cockpit|splash|mail` builds a rich state
through the real engine for the four shots in `screenshots/`.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
node main.ts         # hand the game in: copies game/ + screenshots/ to /output
                     # (MAKEFUN_OUTPUT_DIR stands in for /output locally)
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
