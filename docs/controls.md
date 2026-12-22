# Player inputs

A button behaves like a switch wired into a machine. You set the desired level before each tick. The sensor samples the level at the end of that tick. A relay connected to it drives a jet, kicker or motor starting on the following tick. Repeatedly holding a key produces one rising edge. Release and press it again to fire another shot.

## Control a carriage

```sh
mise run run -- play @examples/cart.fcm examples/cart.keys
mise run run -- play @examples/cart.fcm examples/cart.keys --csv
```

The [carriage](../examples/cart.fcm) weighs 1 kg and starts at x = −2. Button 1 powers an 8 N jet to the left. Button 2 powers another to the right. The [recording](../examples/cart.keys) lasts two seconds.

```text
play 1 240
keys 1 2
keys 61 0
keys 121 1
keys 181 0
```

The first command holds the right button from tick 1 through tick 60. The jet accelerates the cart for half a second, bringing it to 4 m/s. The cart coasts at that speed for another half second. The left jet then cancels the velocity. The cart comes to rest four metres from its starting point.

## Recording format

Use one `play 1 TICKS` header for the whole recording, followed by any number of `keys TICK MASK` lines. Each mask is the complete set of held buttons. All buttons start released. Each line must change the mask. Skipped ticks retain the previous state. Tick numbers start at one, must increase strictly and cannot exceed the duration. Use 0 to 14400 ticks and at most 65536 bytes. A zero-length recording has no transitions.

| Button instruction | Value when held |
| --- | --- |
| button 1 | 1 |
| button 2 | 2 |
| button 3 | 4 |
| button 4 | 8 |

Add the values for simultaneous inputs. For example, 6 holds buttons 2 and 3. Every pressed key must be connected to the machine. One button can supply several relays. A release costs no additional press. Switching from 1 to 6 releases the first key and presses two others.

```sh
mise run run -- play @examples/vector.fcm examples/vector.keys --json
mise run run -- play @examples/clutch.fcm examples/clutch.keys --csv
mise run test-buttons
```

The thrust rig moves along both axes and stops in the target. The flywheel accelerates to 3 rad/s, brakes to a stop and turns again. The test compares every pose to integrated jet forces and the rotational inertia of the wheel.

## Library

Use `connected_keys(w)` to read the available mask, `set_keys(mut w, mask)` before stepping and `requested_keys(w)` to read the setting. Use `read_recording(w, source, mut tape)` to check a recording for the selected machine. A failed parse leaves the previous tape intact. Start at tick zero with `play_recording(mut w, mut solver, tape)`. The [WebAssembly interface](wasm.md#player-inputs) also supports rolling playback and changes between frames.
