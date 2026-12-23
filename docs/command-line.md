# Command line

`./fulcrum --help` lists the commands and `./fulcrum COMMAND --help` explains one. Commands that take a MACHINE accept a [plan file](plans.md) or the name of a demo. Lengths of runs count ticks, 120 to the second, from 0 to 14400.

A mistake in a file or an argument is shown at its place and ends with status 2, and so does the name of a plan that is not there. Status 1 means that a file could not be read or written. A lost puzzle or game is a valid result with status 0. Its JSON has the `outcome` in one word and, in `by`, the number of the sensor, part or link that ended the test.

## Run a machine

```sh
./fulcrum run ramp 120
./fulcrum run exchange 60 --json
./fulcrum run bounce 400 --csv > bounce.csv
./fulcrum run examples/steelyard.fcm 60
```

The table and the JSON describe the end of the run. The CSV starts with the initial positions and has one row for each body and tick, with angles in radians. In the JSON every joint, sensor and relay has its kind next to its state.

| Demo | What to watch |
| --- | --- |
| throw | A spinning disc in free fall with no floor |
| exchange | Two masses in a 1:2 ratio exchange momentum without losing energy |
| bounce | A sliding disc rebounds from a frictionless surface |
| ramp | A wheel rolls down a 20° incline |
| tower | Four boxes pass their weight to the table |
| rack | A cue ball breaks a triangular group on a smooth table |
| pendulum | A bob swings from a two-metre rod |
| cable | A loose cable catches a falling wheel |
| spring | A damped one-kilogram mass oscillates in zero gravity |
| chain | Five hinged links hang from a cable |
| bridge | A rolling load strikes seven suspended planks |
| drive | A limited motor brings a flywheel up to speed |
| gears | A small wheel drives a two-to-one reduction |
| press | A rotating crank sends a ram along a horizontal guide |
| eccentric | An unbalanced rotor carries a heavy rim weight |
| turnstile | A four-arm paddle strikes a column of falling balls |

`./fulcrum run bridge 175` shows the load on each pin at the moment the load rolls across. `./fulcrum run press 130` stops the ram near the end of its return stroke.

`play` runs a machine while a [recording](controls.md) presses its buttons.

```sh
./fulcrum play examples/cart.fcm examples/cart.keys
```

## Record a signal

```sh
./fulcrum scope examples/feed.fcm x 4 720 4 > slide.csv
./fulcrum scope drive power 1 240 8
./fulcrum scope pendulum energy 0 360 12
```

Give a machine, a signal, the number of the body, link, sensor or relay, the length of the run and, if you like, the number of ticks between samples. Use number 0 for the whole machine. The last column of the CSV has the name of the signal. Tick zero and the last tick are always included. The [table of signals](wasm.md#scope) has the units.

```sh
./fulcrum run examples/reader.fcm 120 --json
./fulcrum events examples/shuttle.fcm 361
./fulcrum scope examples/cutout.fcm output 1 480 6
```

`events` lists every sensor and relay that switches. The [reader](../examples/reader.fcm) counts three lanes, the [shuttle](../examples/shuttle.fcm) reverses at two beams and the [cutout](../examples/cutout.fcm) brakes when a spring pulls too hard. [Sensors and relays](plans.md#instruments) explains the parts.

## Measure a motor

```sh
./fulcrum dyno drive 1 240 4 5 120 0 10
./fulcrum dyno gears 1 65 5 20 52 0 25 --json
./fulcrum dyno press 1 360 3 90 --csv > press.csv
```

After the machine and the number of the pin come one or more phases of TICKS, SPEED in rad/s and TORQUE in N·m. A speed of zero brakes. A torque of zero lets the shaft coast.

The first run gives a flywheel 20 J and takes them back. The second stops a geared pair exactly at the end of its second phase. The third records the power at each tick while the rod passes both dead centres.

## Score puzzles and games

```sh
./fulcrum judge orders/parcel.fjo orders/answers/parcel.txt
./fulcrum verify orders/parcel.fjo submission.fjo --json
./fulcrum arcade games/tram.fga games/runs/tram.keys
./fulcrum referee games/tram.fga my-run.fga
```

`judge` and `arcade` score a file as it is. `verify` and `referee` first check that somebody else's entry left the machine and the rules alone. See [work orders](orders.md) and the [arcade](arcade.md).

## Render sound

```sh
./fulcrum listen examples/echo.fcm 2
./fulcrum wav drive 360 spindle.wav
./fulcrum score-wav games/tram.fga crossing.wav games/runs/tram.keys
```

`listen` prints what the machine sounds like as CSV, `wav` renders it and `score-wav` renders a whole game. Neither replaces a file that exists. [Machine sound](acoustics.md) has the details.

## Follow a fast disc

```sh
./fulcrum impacts examples/echo.fcm 1
./fulcrum aim examples/bank.fcm 1 -14.67 16.8 0 120
```

`impacts` lists every impact within a tick for discs in [continuous flight](engine.md#continuous-flight). `aim` takes a body, a velocity, a spin and a number of ticks, and predicts the path without changing the machine. Its last two columns are 1 when the path ends early: `full` after 256 points, `stalled` when the disc meets more than 32 impacts within one tick.

## Measure shapes and collisions

```sh
./fulcrum mass disc 0 0 .4 12.5
./fulcrum contact box 0 0 5 1 0 disc 1 1 .75
./fulcrum sweep disc -6 0 .5 12 2 disc 5.5 0 1 -8 2
./fulcrum cast exchange 1 8 0
./fulcrum strike disc -1 0 1 2 4 0 0 disc 1 0 1 2 -2 0 0 1 0
```

A disc is its centre and radius. A box is its centre, full width, full height and counterclockwise angle in degrees. For `strike`, each shape is followed by its density, velocity and spin, and the last two numbers are the bounce and the grip.

- `mass` gives area, mass and moment of inertia about the centre. The disc above has 6.283185 kg and 0.502655 kg·m².
- `contact` finds where two shapes touch, how deep, and in which direction to part them. The wheel above sinks 0.25 m into the beam.
- `sweep` finds when two moving shapes first touch, as a fraction of their paths.
- `cast` does the same for one body of a machine while everything else stands still.
- `strike` shows where two bodies touch, collides them once and gives the impulses. The two equal discs above swap their velocities.
