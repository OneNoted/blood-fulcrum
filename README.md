# Fulcrum

A two-dimensional rigid body engine and mechanics workshop written in Blood. Roll a wheel down a ramp, knock apart a rack of balls or measure the impulse on a tilted beam. Run repeatable experiments at 120 Hz and export the flight of each part.

## Open the interactive workshop

![A geared feed driving a spring-loaded carriage beside the live motor gauge and motion recorder](docs/bench.png)

After the [initial setup](#build), use `mise run workshop` with Node.js 22 or newer. Open `build/fulcrum.html` directly in a browser. The page works offline as a single file.

Click the machine name for the library or **+** to draw a new assembly. Drag a running part to pull it, change a drive in the inspector or scrub back through the live trace. **Plan** opens portable text designs. See [the bench guide](docs/workshop.md) for construction, controls, measurements and file exchange.

Choose **High speed → Bank shot** in the library and press **A**. Aim a disc, [preview its rebounds](docs/workshop.md#aim-a-disc) and inspect the impact times after launch.

Press **Y** for the [arcade](docs/arcade.md). Steer a four-jet craft through a narrow hatch, brake a crank press or balance a roller on a tilting beam. Rewind a few ticks to change a move or send a replay to a friend.

Press **O** for the [job board](docs/orders.md). Build a bumper, swing a pendulum or automate a hoist. You can turn any instrumented machine into a new puzzle and share it as a single file.

Press **D** to draw a sensor and wire it to a motor, jet or kicker. Open **Automation** in the library for working examples. The [wiring guide](docs/workshop.md#wire-a-machine) walks through a reversible carriage and a spring-loaded cutout.

## Build

Install [mise](https://mise.jdx.dev/) and review [mise.toml](mise.toml). The first install builds the pinned [Transfusion](https://github.com/AfkaraLP/transfusion) interpreter.

```sh
mise trust
mise install
mise run test
mise run run -- --help
```

For an embedded simulation, use `mise run wasm` and the [WebAssembly interface](docs/wasm.md). The module has no imports. `mise run differential` compares native and WebAssembly trajectories with Node.js 22 or newer.

## Listen to the mechanism

Choose **Sound → Four hammers** in the machine library. Open the speaker beside the clock and enable **Live sound**. Tap 1 through 4 to send each hammer up through a beam. Try two together, then drag the timeline back and change the rhythm. The [sound controls](docs/workshop.md#record-a-machine) let you preview and save a stereo WAV even with live sound off.

Render three seconds of a motor winding up with `mise run run -- wav drive 360 spindle.wav`. The [acoustic pickup](docs/acoustics.md) measures shaft speed, contact impulses, sliding and rolling, powered jets and circuit changes. Use `mise run run -- listen @examples/echo.fcm 2` to examine the timing of individual strikes.

Save a complete arcade performance with `mise run run -- score-wav games/tram.fga crossing.wav games/runs/tram.keys`. Pick a new filename for each export.

## Run a machine plan

```sh
mise run run -- run examples/drawbridge.fcm 120
mise run run -- run examples/bell-crank.fcm 240
mise run run -- run examples/steelyard.fcm 60 --json
mise run run -- dyno @examples/line-shaft.fcm 1 60 4 40
```

Machine plans are small text files. Try moving either end weight on the [balanced lever](examples/steelyard.fcm) and compare the angle after one second. Read the [plan format](docs/plans.md) to assemble and share a new mechanism, including joints and motors. Append [revisions](docs/plans.md#revisions) to change dimensions, duplicate assemblies or move bearings. Use `mise run test-plans` and `mise run test-revisions` to compare with the WebAssembly engine and independent mass and motion calculations.

Opt into [continuous flight](docs/plans.md#fast-discs) to catch a fast disc against a fixed part or another free disc. Try `mise run run -- impacts @examples/echo.fcm 1` to see all three rebounds in one tick.

Try `mise run run -- play @examples/cart.fcm examples/cart.keys`. The two [button controls](docs/controls.md) accelerate the carriage to 4 m/s, let it coast and bring it to rest in the receiving zone. Use `--csv` to see the motion at every tick.

## Play an arcade machine

![Eight machines on the arcade shelf, including the pendulum, shuttle and four-jet docking table](docs/arcade.png)

Choose **Arcade → Punch clock**. Hold Down to run the crank, then release as the slider crosses the first gate. Tap **R** to retry. Once you get a feel for the brake, try **Last tram**. You have to supply the braking force yourself.

Use **Circuit → Add button** and **Wire output** to fit controls to a machine. Choose **Make game** to set goals, limits and a three-star target. **Blank game** saves the challenge. **Save run** includes your attempt.

Eight [arcade games](docs/arcade.md) pair timed goals with live buttons. Run a recorded solution with `mise run run -- arcade games/tram.fga games/runs/tram.keys`. Verify a complete entry with `mise run run -- referee games/tram.fga my-run.fga`. Each game includes its own mechanism and rules.

## Take a work order

![A player-built reduction gear passes the second of three gates in the offline job board](docs/reducer.png)

Ten [design puzzles](docs/orders.md) start with a supplied machine and a limited tray of parts. Get a rolling wheel across a gap, swing a pendulum between gates or stop a press before it trips a guard.

```sh
mise run run -- judge orders/parcel.fjo
mise run run -- judge orders/parcel.fjo orders/answers/parcel.txt --json
mise run test-orders
```

Append your own construction instructions below `build` or keep them in a separate text file. The judge reports each goal time, the final cost and up to three stars. To check someone else’s complete solution against the supplied machine and goals, run `mise run run -- verify orders/parcel.fjo submission.fjo`.

## Run an experiment

```sh
mise run run -- demo ramp 120
mise run run -- demo exchange 60 --json
mise run run -- demo bounce 400 --csv > bounce.csv
```

| Experiment | Observation |
| --- | --- |
| throw | A spinning disc in free fall with no floor |
| exchange | Two masses in a 1:2 ratio exchange momentum without losing energy |
| bounce | A sliding disc rebounds from a frictionless surface |
| ramp | A wheel rolls down a 20° incline under gravity |
| tower | Four boxes transmit their weight to the table |
| rack | A cue ball breaks a triangular group on a smooth table |
| pendulum | A bob swings from a two-metre rod |
| cable | A loose cable catches a falling wheel |
| spring | A damped one-kilogram mass oscillates in zero gravity |
| chain | Five hinged links hang from a cable |
| bridge | A rolling load strikes seven suspended planks |
| drive | A limited motor brings a flywheel up to speed |
| gears | A smaller wheel drives a two-to-one reduction pair |
| press | A rotating crank sends a ram down a horizontal guide |
| eccentric | An unbalanced rotor carries a heavy rim weight |
| turnstile | A four-arm paddle strikes a column of falling balls |

Give a count from 0 to 14400 ticks. The default table and JSON describe the end of the run. CSV includes initial positions and one row per body per tick, with angles in radians. JSON lists the bodies in ID order starting at one. Use `mise run test-world` to compare all six traces against physical predictions.

Try `mise run run -- demo bridge 175` to see the load on each pin. The JSON snapshot includes world attachment positions, residual error in metres and the force on the second body in newtons. Run `mise run test-links` to compare the period, oscillator trace and gaps in the moving suspension with independent calculations.

Try `mise run run -- demo press 130` to inspect a slider near the end of its return stroke. Use `mise run test-drives` to measure the crank path, motor acceleration, gear ratio and compound moment of inertia.

Use `mise run run -- cast exchange 1 8 0` to measure how far the first disc can travel with the second held still. The [sweep command](docs/engine.md#predict-an-impact) accepts two independent paths and finds first contact even when they end well apart.

See the [engine guide](docs/engine.md) for units, collision semantics, public operations and limits.

## Count crossings and detect loads

```sh
mise run run -- run examples/reader.fcm 120 --json
mise run run -- scope @examples/reader.fcm trips 1 150 3
```

The [reader](examples/reader.fcm) counts three lanes with finite optical beams and an occupancy zone. Its first beam trips at 0.4, 0.75 and 1 second. A load switch can also watch any link and a timer produces periodic pulses. See [instruments](docs/plans.md#instruments) for thresholds, polarity and timing. Run `mise run test-instruments` for independent event and motion checks.

### Wire a closed loop

```sh
mise run run -- run examples/shuttle.fcm 361
mise run run -- events @examples/shuttle.fcm 361
mise run run -- scope @examples/indexer.fcm spin 2 360 4
mise run run -- scope @examples/cutout.fcm output 1 480 6
```

The [shuttle](examples/shuttle.fcm) reverses when it crosses either beam. The [indexer](examples/indexer.fcm) follows a timer. The [cutout](examples/cutout.fcm) uses a load switch and a reset latch. [Relay circuits](docs/plans.md#relay-circuits) can switch motors, fire kickers and apply sustained forces without a host program. `mise run test-relays` compares their motion and timing with independent predictions.

## Trace a signal

```sh
mise run run -- scope @examples/feed.fcm x 4 720 4 > slide.csv
mise run run -- scope drive power 1 240 8
mise run run -- scope pendulum energy 0 360 12
```

Pick a machine, measurement, subject ID, run length and optional sampling stride. Length and stride count physics ticks. The CSV includes tick zero and the exact final tick even if the last interval is short. Use ID 0 to measure the whole machine, or supply the number of a body or link. See [measurements and units](docs/wasm.md#scope). For motor work over a whole cycle use the dynamometer below.

The [geared feed](examples/feed.fcm) drives a slider against a spring. The smaller disc turns twice for each stroke out and back. Use `mise run test-scope` to compare the carriage trace with the crank and rod geometry.

## Put a drive on the dynamometer

```sh
mise run run -- dyno drive 1 240 4 5 120 0 10
mise run run -- dyno gears 1 65 5 20 52 0 25 --json
mise run run -- dyno press 1 360 3 90 --csv > press.csv
```

Pick a machine and its pin number. Enter one or more phases as triples of tick count, target speed in rad/s and maximum torque in N·m. The schedule can span two minutes. A zero speed applies the brake. A zero torque lets the shaft coast.

The first run sends 20 J to a flywheel and brakes it to rest. The second stops a geared pair exactly at the end of the second phase. The press trace gives the power at each tick as the connecting rod moves through both dead centres. Run `mise run test-dyno` to compare with a separate torque and inertia calculation.

## Measure a contact

```sh
mise run run -- contact box 0 0 5 1 0 disc 1 1 .75
mise run run -- contact box -1.5 0 4 1 0 box .5 .83 2 1 -6 --json
mise run run -- mass disc 0 0 .4 12.5 --json
```

Use metres with x right and y up. A disc takes its centre and radius. A box takes its centre, full width, full height and counterclockwise angle in degrees. The library uses radians. The last number for `mass` is density in kg/m². The moment of inertia uses the perpendicular axis through the shape’s centre.

In the first example the wheel sinks 0.25 m into a level beam. The contact is halfway between their surfaces at (1, 0.375). To separate them, move the wheel upward by the depth. The second example produces two contacts at different depths on a tilted face. The third gives a mass of about 6.28 kg and a moment of 0.503 kg·m².

## Use the library

Construct a `disc(centre, radius)` or `box_shape(centre, width, height, angle)`. Supply strictly positive dimensions and an `xy(x, y)` centre. `bounds` and `overlaps` give a conservative rejection test. Use `covers` to pick a point and `collide(a, b)` to get the contact normal and up to two sites. A zero count means separated. Touching includes gaps up to 10⁻¹⁰ m from roundoff.

The normal points in the direction that moves the second shape away from the first. Ties use a deterministic choice. Only the first `count` entries in `sites` are meaningful. For each point, add half the depth along the normal to reach the surface of A. Subtract the same amount to reach B. The query operates at a single instant.

Run `mise run test-geometry` with Python 3 to compare contacts against independent edge crossings, distances and surface witnesses.

## Resolve a strike

A body is a shape followed by density, horizontal speed, vertical speed and spin in radians per second. Density zero means a fixed support. After both bodies, supply the coefficient of restitution (0–1) and friction (zero or more).

```sh
mise run run -- strike box 0 -1 10 2 0 0 0 0 0 disc 0 1 1 1 10 -4 0 0 .25
mise run run -- strike disc -1 0 1 2 4 0 0 disc 1 0 1 2 -2 0 0 1 0 --json
```

The first wheel lands on a level slab. Friction costs it 1 m/s and starts it spinning at −2 rad/s. The second strike swaps the velocities of two equal discs. The normal impulse pushes B along the normal. A positive tangential impulse pushes B 90° counterclockwise from it.

Use `solid(shape, density)` to create a body. Set `v` and `spin` or call `impulse(mut body, world_point, impulse_vector)`. Call `strike(mut a, mut b, collide(left, right), material(bounce, grip))` at contact. This updates velocities only. The two normal impulses on a face are solved together. Each friction impulse stays inside its own Coulomb bound.

Run `mise run test-impacts` for closed-form momentum, energy, off-centre beam and sliding wheel checks.
