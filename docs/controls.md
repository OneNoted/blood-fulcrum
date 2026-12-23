# Player inputs

A button behaves like a switch wired into a machine. You set the desired level before each tick. The sensor samples the level at the end of that tick. A relay connected to it drives a jet, kicker or motor starting on the following tick. Repeatedly holding a key produces one rising edge. Release and press it again to fire another shot.

## Control a carriage

```sh
./fulcrum play examples/cart.fcm examples/cart.keys
./fulcrum play examples/cart.fcm examples/cart.keys --csv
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
./fulcrum play examples/vector.fcm examples/vector.keys --json
./fulcrum play examples/clutch.fcm examples/clutch.keys --csv
```

The thrust rig moves along both axes and stops in the target. The flywheel accelerates to 3 rad/s, brakes to a stop and turns again. The test compares every pose to integrated jet forces and the rotational inertia of the wheel.

## Use it from Blood

```blood
let world = fulcrum.read_plan(plan)?
let tape = fulcrum.read_tape(recording, world)?
let solver = fulcrum.Solver.new()
for keys in tape.keys {
    world.hold(keys)?
    solver.tick(mut world)
}
```

`read_tape` checks a recording against the buttons of the machine and returns one set of keys for each tick. `world.wired_keys()` are the buttons that exist and `world.held_keys()` those that are down. `hold` refuses a button that is not there. The [WebAssembly interface](wasm.md#player-inputs) has the same calls for pages.
