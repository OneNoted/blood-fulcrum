# Listening to a machine

The pickup observes one completed simulation tick. It reads actual contact impulses, shaft speed and relay changes. Use it as a trace when you want to hear where something changes without plotting every body.

```sh
mise run run -- listen drive 360
mise run run -- listen @examples/echo.fcm 2
mise run run -- listen @examples/cart.fcm 252 examples/cart.keys
```

The optional [button recording](controls.md) starts at tick one. Controls release at the end of the tape if the run continues. The CSV gives tick, absolute time in seconds, event kind, source ID, secondary ID, fraction of the tick, pitch in hertz, normalized level, horizontal position in metres and the measured value that drives the sound.

| Kind | Source | Secondary | Measured value |
| --- | --- | --- | --- |
| 1 · Impact | Part A | Part B | Sum of normal impulses in N·s |
| 2 · Rolling or sliding | Part A | Part B | Tangential travel or slip speed in m/s |
| 3 · Motor | Pin | 0 | Absolute shaft rate in rad/s |
| 4 · Jet | Relay | Body | Force in N |
| 5 · Sensor | Sensor | Sensor type | Reading on a trip |
| 6 · Relay | Relay | Actuator type | 1 for a rising edge, 0 for a falling edge |
| 7 · Score | Note | 0 | 0, reserved for scored trials |

Impacts from the continuous flight solver retain their fractions within the tick. A discrete collision sounds at the end of the tick when its normal approach exceeds 0.35 m/s. A two-point contact produces one event at the centre of pressure. A supported part with tangential motion above 0.03 m/s produces rolling or sliding sound. A stationary stack and a projectile between impacts are quiet.

A driven pin sounds at 48 Hz plus 24 Hz for each radian per second of measured angular speed, capped at 1200 Hz. Relative torque increases its level. A jet sounds only while it actually exerts force. For a button wired directly to a jet, the sensor and relay trip at the end of the first tick. The force begins at the start of the second.

The pickup is a mapping from simulated measurements to sound controls. The frequencies and levels are chosen for listening. They do not predict the sound pressure of a real machine.

## Export a stereo track

```sh
mise run run -- wav drive 360 spindle.wav
mise run run -- wav @examples/cart.fcm 252 tram.wav examples/cart.keys
mise run run -- wav bounce 400 rebound.wav
```

Choose a fresh .wav path and a length between 1 and 3600 ticks. Each tick produces 200 stereo frames at 24000 Hz. The result is a standard 16-bit PCM file. Export a little more time than you need to let the final note ring out.

The mixer keeps 24 voices. Motors, rolling contacts and jets retain their phase and respond to changing levels. A released source fades. Other cues start a new voice at the nearest sample, including events on the boundary between two ticks. A full mixer gives priority to the loudest requests and reports how many it dropped or displaced.

A strike rings at a pitch that falls with the square root of the reduced mass. Its initial level follows the impulse scaled by inverse root mass. Two decaying modes and a short noise component produce the attack. Each motor has a fundamental and upper partials. Filtered noise gives the jets and wheels a rougher texture. Left and right gain depend on the source’s horizontal position, with equal power on the centre line before output limiting.

## Play an instrument

Open [Sound in the workshop](workshop.md#record-a-machine) to play with the pickups. The same three plans run from the command line.

```sh
mise run run -- wav @examples/carillon.fcm 480 bells.wav
mise run run -- listen @examples/polybeat.fcm 240
mise run run -- wav @examples/hammers.fcm 600 chords.wav examples/hammers.keys
```

In [Polybeat](../examples/polybeat.fcm) each disc travels 5.2 metres between contacts. The speeds are 10.4, 7.8 and 5.2 metres per second. Divide the distance by each speed to find the period. After two seconds all three strike together, with the middle disc on the opposite side. The two outer lanes return to their starting ends.

[Carillon](../examples/carillon.fcm) uses five fixed beams spaced 1.35 metres apart. The disc travels 3.6 metres per second. Each beam is 45 ticks from its neighbour. In [Four hammers](../examples/hammers.fcm) a key press fires a kicker. The hammer then crosses the beam under gravity. The [example recording](../examples/hammers.keys) includes pairs of simultaneous strikes.

## Score a game

```sh
mise run run -- score-wav games/tram.fga crossing.wav games/runs/tram.keys
mise run run -- score-wav my-run.fga my-run.wav
```

Choose a fresh filename. Supply a [game](arcade.md) containing a run or give a separate recording as the last argument. The score starts at the first tick and ends at the earlier of the last recorded input and the result. It includes up to 48 extra blocks of decay within the two-minute file limit. Input files remain unchanged.

Scored trials add a 392 Hz note on an intermediate goal, a C major chord on a win or a low minor second on a loss. These start exactly at the closing boundary of the relevant tick. The judge reports each change once. A repeated call after a terminal result returns an empty pickup.

## Use from Blood or WebAssembly

In Blood, call `listen(world, solver)` after `tick`. The resulting `Pickup` contains `count` valid `Cue` entries. Consume them before the next tick if every change matters.

`listen_tick(frame, count, body, localX, localY, targetX, targetY, impacts, 290, sounds, acoustic_words())` advances the machine once and writes both the [flight log](wasm.md#flight-records) and sound events. Pass body zero for hands-off playback. The other arguments specify a world-space grip target and a body-local grip point. The output buffers hold doubles. The first sound word is the count, followed by eight values per event in CSV order, omitting tick and absolute time.

In Blood, keep one `Mixer` and call `render_audio(mut mixer, pickup, mut samples)` per tick. The output is 400 interleaved floating-point samples starting with left. Pass an empty `Pickup` to let a sound decay without advancing a machine.

In WebAssembly, start with a zeroed array of `mixer_words()` doubles. Pass it to `mix_audio(mixer, 340, sounds, 2369, samples, 400)`. Save the mixer state alongside the world to resume a recording without a seam. The first four words hold the format version, block count, dropped voices and active voices. The remaining fields hold oscillator, envelope and noise states. Failed calls leave the mixer and samples untouched.

For WAV output, write the 44 bytes from `audio_header(ticks, output, 44)` followed by each 800-byte block from `audio_pcm(samples, 400, output, 800)`. The sample rate is available from `audio_rate()`.

For a scored simulation use `listen_trial(world, solver, trial)` immediately after stepping the trial in Blood. In a WebAssembly host use [listen_order or listen_game](wasm.md#audio) to step and read once.

## Check the signal

Use `mise run test-pickup` to check rolling speed, motor acceleration, jet timing and the 400 impacts per second in the Echo channel. The check compares recorded and silent machine states at every tick.

Run `mise run test-mixer` to compare five native WAV files with WebAssembly PCM. It measures the two strongest frequencies of a steady drive, checks the first swept impact to the sample and verifies stereo motion, silence, decay and restart.

Run `mise run test-score-audio` for the eight games and ten work orders. The test compares scored and silent simulation states at every tick of a win and a loss for each machine, matches the notes to the splits and compares complete game soundtracks with the native renderer. The [browser checks](workshop.md#checks) exercise the live monitor and real downloaded files.
