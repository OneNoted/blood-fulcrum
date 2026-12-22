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

Impacts from the continuous flight solver retain their fractions within the tick. A discrete collision sounds at the end of the tick when its normal approach exceeds 0.35 m/s. A two-point contact produces one event at the centre of pressure. A supported part with tangential motion above 0.03 m/s produces rolling or sliding sound. A stationary stack and a projectile between impacts are quiet.

A driven pin sounds at 48 Hz plus 24 Hz for each radian per second of measured angular speed, capped at 1200 Hz. Relative torque increases its level. A jet sounds only while it actually exerts force. For a button wired directly to a jet, the sensor and relay trip at the end of the first tick. The force begins at the start of the second.

The pickup is a mapping from simulated measurements to sound controls. The frequencies and levels are chosen for listening. They do not predict the sound pressure of a real machine.

## Use from Blood or WebAssembly

In Blood, call `listen(world, solver)` after `tick`. The resulting `Pickup` contains `count` valid `Cue` entries. Consume them before the next tick if every change matters.

`listen_tick(frame, count, body, localX, localY, targetX, targetY, impacts, 290, sounds, acoustic_words())` advances the machine once and writes both the [flight log](wasm.md#flight-records) and sound events. Pass body zero for hands-off playback. The other arguments specify a world-space grip target and a body-local grip point. The output buffers hold doubles. The first sound word is the count, followed by eight values per event in CSV order, omitting tick and absolute time.

Use `mise run test-pickup` to check rolling speed, motor acceleration, jet timing and the 400 impacts per second in the Echo channel. The check compares recorded and silent machine states at every tick.
