# Work orders

Each work order is a design puzzle. The machine starts in a fixed state. Make it complete a sequence of tasks using only the allowed stock. The test runs hands off, one physics tick at a time.

## Play offline

Build the [workshop](workshop.md) and open **Jobs** or press O. All ten tickets are open from the start. The last build and best result for each ticket persist where local storage is available. The board shows stars across all orders. A higher star count wins, then a higher score. Use **Load best** to recover an earlier design.

![A work order in progress with two completed milestones on the recorder](reducer.png)

Select **Parcel stop** to start. The green zone is the current goal. Red guards end the test if activated. Click **Ground** in the stock list and drag a short upright bumper across the right edge of the green zone. Press Run. Watch the green strip at the top or click it to see the full job. The plot marks each completed stage. To review a result, dismiss its banner and scrub the recording. Run again to resume from that point.

The supplied parts stay locked. Select them to see their size, load or initial speed. Use the job panel for hints and the Circuit panel for wiring. You can pause, rewind or change the playback rate during a test. Live pushes and dragging are disabled while judging. To try the same machine with no constraints choose **Open as free build**.

**Plan** saves the entire entry as a .fjo file. To send a blank order choose **Clear build** first, save the file, then Undo. Opening a saved file restores the design at tick zero. The first run recreates the score. **Back to workshop** returns to the drawing you were working on before the first order.

## Start here

Open [Parcel stop](../orders/parcel.fjo). A 1 kg carriage starts at x = −3 m moving right at 3 m/s. S1 watches the receiving bay. It must remain occupied for one second. S2 is a guard beyond the bay. Hitting it ends the test immediately.

Try `mise run run -- judge orders/parcel.fjo`. The unmodified carriage reaches the guard after 248 ticks. Copy the file to `my-stop.fjo` and add a fixed bumper below `build`.

```text
box 2.4 0 .4 1 0 0 .15 .65
```

Run `mise run run -- judge my-stop.fjo`. This bumper costs two credits. The carriage enters S1 at tick 140 and the order completes on tick 259. Try changing bounce from .15 to .95. The box rebounds out of the bay before the required second elapses.

A second file can provide additional instructions. For instance `mise run run -- judge orders/switchback.fjo orders/answers/switchback.txt --json` returns the result of a powered reversal. Invalid input exits with status 2. An unsuccessful test is a valid result with zero stars.

The `--csv` option records the judge’s progress at every tick from the initial state through the first result. Each row gives the number of completed goals, the current sensor, progress and requirement, a blocking ID, [outcome code](wasm.md#work-orders), stars and points. A new stage starts with zero progress on the row where its predecessor finished.

## The job board

| Order | Task | Stock to try |
| --- | --- | --- |
| [Parcel stop](../orders/parcel.fjo) | Stop a carriage inside the bay | A fixed bumper |
| [Spillway](../orders/spillway.fjo) | Deliver a ball to a shelf across open space | An inclined ramp |
| [Catch](../orders/catch.fjo) | Swing a bob through two gates without dropping it | A rod, spring or cable |
| [Buffer](../orders/buffer.fjo) | Settle on the far side of the rail without overshoot | A preloaded spring |
| [Switchback](../orders/switchback.fjo) | Reverse after the first gate | A beam-triggered impulse |
| [Cadence](../orders/cadence.fjo) | Make three press strokes below a bearing load limit | A torque-limited drive |
| [Reducer](../orders/reducer.fjo) | Power a second shaft without overloading the ram | One gear coupling |
| [Index](../orders/index.fjo) | Brake a moving crank at a precise point | A two-bank motor relay |
| [Hoist](../orders/hoist.fjo) | Start a lift and park it at the upper landing | Two actuators and a timer |
| [Dispatch](../orders/dispatch.fjo) | Park two different masses at their respective stops | Independent kickers |

Each order has a [worked build](../orders/answers) with all three stars. Alternative solutions can score more points by finishing faster or spending less.

## Check a shared entry

```sh
mise run run -- verify orders/parcel.fjo submission.fjo --json
```

This compares the supplied machine and contract through the build marker, then simulates the submitted construction. Both files must be valid. The comparison ignores spacing, blank lines and line endings. Number spellings, instruction order and other tokens must match. A changed order can be played as a custom puzzle. It earns no stars on a built-in ticket.

## Write a new order

To use the visual editor, start with a free-build machine. Place at least one sensor from **Circuit**, then choose **Jobs → New order**. Set the budget, time limit and targets, add goals in order and pick any forbidden inputs under **Fail if active**. The stock list shows prices. Open the order on the bench, save a blank copy and test it before sharing. The editor checks the terms. Solvability is up to the designer.

Start with any valid [machine plan](plans.md) including one or more sensors, then add a contract and a `build` line. The contract, supplied machine and optional construction all fit in one plain-text .fjo file. Here is a complete example.

```text
fulcrum 1 0
gravity 0 0
box 0 0 1 1 0 1 0 0
timer 1 240 1
beam 1 2 -1 2 1 -1
order 1 180 6 4 121
allow kick jet
trip 2 1
build
kick 1 1 1 0 0 0 2 0
```

Remove the final line to pass this problem to another player. With the line present, S1 fires at tick one. The kicker delivers 2 N·s before tick two. At 2 m/s the box covers two metres in 120 ticks and trips S2 at tick 121.

- `order 1 DEADLINE BUDGET PAR_COST PAR_TICKS` sets limits and star targets. Allow 1–14400 ticks and 1–1000 credits. Both targets must fit within the limits. A zero cost target is valid.
- `allow ITEM ...` opens one or more stock bins. Repeat this line if convenient. Each item must be in the table below.
- `trip SENSOR COUNT` counts new trips. Simultaneous beam crossings count individually. Earlier trips never carry over from another stage.
- `hold SENSOR TICKS` requires a continuous high signal for that many ticks. An interruption resets this stage’s progress.
- `avoid SENSOR` fails the order whenever the sensor goes high, including on the last tick of a successful run. A guard cannot double as a goal.
- `build` ends the contract. Append any permitted [plan instructions](plans.md) below this line. All referenced goal and guard sensors must already exist before the contract.

Supply one to eight goals in order. Only the current goal advances. The next begins on the following tick. Completing the last stage on the deadline counts. One star is for finishing, one for meeting the cost target and one for meeting the time target. Score starts at 1000 and adds up to 500 points each for the unspent fraction of the budget and unused fraction of the time. Each bonus rounds down independently.

## Stock and construction

| Credits | Item names |
| --- | --- |
| 1 | zone, beam, timer, limit |
| 2 | ground, pin, guide |
| 3 | disc, box, gear, spring, cable, rod, relay |
| 4 | drive, jet, kick |

Use `box` with density zero for ground. Moving boxes and discs need positive density. New shapes can span at most eight metres per dimension. Ground discs, compound additions, duplication, gravity and launch velocity edits are unavailable. A drive can power a new pin or one that started without motor torque. It costs four credits while enabled, in addition to the pin. A motor relay switches between its two settings for three credits.

Supplied components are locked. Player-built components can be moved, resized, tuned or removed. Each line must stay within budget. Removing a part returns its price and the cost of any connections removed with it. Connections can reach supplied bodies. Set a new rod to its initial distance and a cable to at least that distance. The tolerance is 1 mm. A new colliding shape cannot start more than 1 mm inside another shape. Linked neighbours and pairs of fixed parts do not collide.

Limit spring stiffness to 250 N/m, damping to 50 N·s/m and initial stretch or compression to 4 m. Motor limits are 12 rad/s and 100 N·m. Kicks and jets allow a 3 m mounting offset and vector magnitude up to 12 N·s and 50 N respectively. Overloaded simulations with omitted contacts cannot score.

## Library

`read_order(bytes, mut world, mut order)` commits the machine and terms together on success. `add_solution(bytes, mut world, mut order)` applies further construction atomically at tick zero. `judge(mut world, order)` leaves the machine on the tick of the first outcome. For interactive stepping call `start_trial(world, order)` once, then `trial_step(mut world, mut solver, order, mut trial)` once per tick. The step advances the mechanism and scores the result. The JSON result includes completed stages, partial progress, eight split times with unused entries zero, a blocking sensor or part where applicable, stars and points.

`mise run test-orders` compares the judge with a separate observer that computes crossings, overlap, load thresholds and scores directly from poses and reactions. It also checks return times for a range of impulses against the constant-speed solution.

`mise run test-order-frame` compares the native CSV with stepped and restored WebAssembly trials. `mise run test-jobs` completes all ten puzzles through the workshop controls, imports solved files, checks a saved entry natively and constructs a new two-stage order.
