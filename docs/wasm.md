# WebAssembly interface

`mise run wasm` builds an import-free `build/fulcrum.wasm`. The engine is deterministic at 120 Hz. A host owns the storage for each machine, so it can copy a snapshot, alternate between several experiments or undo a change by restoring previous bytes.

```js
const e = new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports
const count = e.machine_words()
const p = e.blood_alloc(count * 8, 8)
const state = new Float64Array(e.memory.buffer, p, count)
if (e.machine(14, p, count)) throw Error("Cannot build press")
if (e.run_ticks(p, count, 130)) throw Error("Cannot run press")
console.log(state[1], state[32])
```

Always pass the address and the number of elements, not the byte count, for a slice. Recreate typed views if allocating more buffers grows the memory. Use disjoint slices.

## Calls

- `machine(id, p, count)` resets a buffer to a preset. Choose 0 for an empty workshop. IDs 1–16 are throw, exchange, bounce, ramp, tower, rack, pendulum, cable, spring, chain, bridge, drive, gears, press, eccentric and turnstile.
- `run_ticks(p, count, n)` advances by up to 14400 ticks. Splitting a run into several calls produces the same state. A zero count of ticks validates the simulation inputs without writing.
- `machine_pick(p, count, x, y)` returns the one-based body ID at a world point or zero for an empty spot or invalid state.

Status calls return 0 for success, 1 for a short buffer, 2 for an invalid argument and 3 for inconsistent state. A failed operation leaves the buffer intact. Treat a frame as local simulation memory. Counts, owners, endpoints, flags, axis lengths, signs and numeric ranges are checked. Calculated fields such as energy are outputs. Use the complete machine when copying state.

## Using a pointer

`bench_probe(p, count, x, y, radius, out, 18)` takes world coordinates. Size the radius in metres to cover a few pixels. The output is 18 doubles.

| Indices | Meaning |
| --- | --- |
| 0–3 | Front fixture and body, then the fixture and body behind it. IDs start at 1. Zero means no hit. |
| 4–5 | Closest link ID in range and gap in metres, or zero and the supplied radius |
| 6–8 | Snapped x and y, then a point source. Zero means the raw pointer. Values 1–80 are fixture IDs and 81–128 are link IDs plus 80. |
| 9–12 | Position of the pointer in the front body’s local frame, then world velocity at that point |
| 13–16 | Left, bottom, right and top extents of the assembly including the joint anchors |
| 17 | Snap distance in metres or the supplied radius |

For a grip, capture the front body ID and local point once on pointer down. While dragging, call `drag_ticks(p, count, ticks, body, localX, localY, targetX, targetY)` in place of `run_ticks`. Supply the moving target in world coordinates. The grip is a damped two-axis spring with natural angular frequency 22 rad/s and stiffness proportional to the body’s mass. Its implicit solution accounts for rotation at the grabbed point. The force limit equals mass times 90 m/s². Moving back to `run_ticks` releases the grip.

`bench_kick(p, count, body, x, y, jx, jy)` delivers an instantaneous impulse in N·s at a world point. This changes momentum without advancing the clock. The contact and joint load outputs reset until the next tick. Both grip and kick reject fixed supports. Use `mise run test-hand` to compare against an independent inertia, point response and suspension calculation.

## Drawing gears

`bench_wheel(p, count, fixture, out, 1158)` checks for a pair of solid tangent pitch circles on a positive gear relation. The fixture ID starts at one. The output begins with tooth count, vertex count, pitch radius, tooth angle, circular pitch and fixture ID. Read the next two doubles per vertex as body-local x and y. A zero vertex count means draw a smooth rim. The cut is a visual approximation with six points per tooth, 16–96 teeth per wheel. It has no effect on collision geometry. Offset wheels, incompatible ratios and non-tangent drives retain smooth rims.

## Scope

`bench_sample(p, count, metric, id, out, 2)` writes simulation time in seconds and a calibrated reading into two doubles. Pass a frame produced by the engine. A bad request leaves the output untouched. The same metrics are available by name with the command-line `scope`.

| Number | Metric | Subject | Reading |
| --- | --- | --- | --- |
| 1–4 | kinetic, potential, elastic, energy | 0 | Kinetic, gravitational, spring or total mechanical energy in J |
| 5 | contacts | 0 | Contact pairs this tick |
| 6–7 | x, y | Body | Centre position in m |
| 8–9 | vx, vy | Body | Centre velocity in m/s |
| 10 | speed | Body | Magnitude of the centre velocity in m/s |
| 11–12 | angle, spin | Body | Angle in rad or angular velocity in rad/s |
| 13 | motion | Body | Translation and rotation energy in J |
| 14–15 | load, torque | Link | Reaction force magnitude in N or signed torque on the second body in N·m |
| 16–17 | length, error | Link | Anchor separation or linear constraint error in m |
| 18 | rate | Link | Spin of B minus spin of A in rad/s |
| 19 | power | Pin | Instantaneous torque times relative spin in W |

Load and torque are the impulse over the preceding tick divided by its duration. At tick zero no impulse has been applied. The power reading uses the speed at the end of the tick. The dynamometer integrates using the mean speed over each tick. For the meaning of error on each joint see [mechanics](engine.md).

## Machine plans

Pass a [plan](plans.md) to `blueprint(bytes, byteCount, p, count, diagnostics, 3)`. Supply three writable unsigned 32-bit integers for the diagnostic. Success returns 0, zeros the diagnostic and installs the entire machine. A short frame or diagnostic returns 1 without writing. An invalid plan returns 2, leaves the original machine intact and fills the diagnostic with the one-based line, one-based byte column and reason.

| Reason | Meaning |
| --- | --- |
| 1 | Missing, repeated or unsupported header |
| 2 | Unknown instruction |
| 3 | Incorrect argument count |
| 4 | Invalid decimal number |
| 5 | Value outside its allowed range |
| 6 | Invalid body, fixture or joint |
| 7 | Machine at capacity |
| 8 | More than 65536 bytes |

Run `mise run test-plans` to compare assembled machines and diagnostics with the native file reader.

## Sensor extension

Allocate `automation_words()` doubles (6208) when importing plans that may include [instruments](plans.md#instruments). Plans with no sensors and flight off still accept the original `machine_words()` capacity and use format 1. Instrumented plans and those with continuous flight enabled use format 2 and return 1 for a short buffer without changing the machine or diagnostic. Frame layout through offset 5231 is identical for both formats apart from the format number.

Offset 5232 holds sensor count. Up to 24 records of 24 doubles start at 5248. In order they contain kind (1 zone, 2 beam, 3 load limit, 4 timer, 5 button), target, two x/y pairs, beam direction, high flag, reading, trip count, last trip tick, last falling tick, cumulative ticks high, consecutive ticks high, last detected body, peak reading and reserved space. For a zone the pairs are centre and full size. For a beam they are the two endpoints. A limit stores its upper and lower threshold in the first pair. A timer stores first tick, period and width in the first three slots after target.

Scope metrics 20–24 take the sensor ID and read `reading`, `active`, `trips`, `held` (seconds) or `peak`. A single beam pulse lasts one tick. Use the cumulative trip count with a slower sample rate.

### Relay state

Offset 5233 holds the relay count. Up to 24 records of 16 doubles start at 5824. Each contains the output type (1 motor, 2 jet, 3 kicker), sensor ID, actuator ID, mode, argument, four settings, high flag, last transition tick, rising edge count, application count and reserved space. See [the circuit table](plans.md#relay-circuits) for each setting. Metrics 25, 26 and 27 are `output`, `rises` and `applied` with a relay ID. A high flag describes what happens at the start of the next tick. The link reaction and applied count describe the tick just completed.

### Event stream and picking

Call `bench_events(p, count, out, capacity)` **after each tick** to record trips and falling edges. Allocate 337 doubles. The first is a count up to 48. Each subsequent row holds seven values in this order.

| Field | Meaning |
| --- | --- |
| tick | The tick that just finished |
| source | 1 for sensor or 2 for relay |
| id | The one-based input or output slot |
| high | 1 for high, 0 for low |
| reading | Sensor reading or relay output |
| total | Accumulated trips or relay rises |
| body | Last detected body, jet or kicker target, or zero |

Rows are in sensor order, then relay order. A beam groups simultaneous crossings into one row with a reading equal to the crossing count. Repeated calls on the same frame return the same entries. Tick zero has none. Batching advances past intermediate frames. The native `events` command streams the entire run, inserts time in seconds after tick and spells out the source.

Use `bench_sensor(p, count, x, y, radius)` to pick the nearest beam or zone boundary in metres. The most recently added sensor wins a tie. Invalid frames, out-of-range arguments and misses return zero. The machine bounds reported by `bench_probe` include the full sensor geometry.

## Work orders

Use an `automation_words()` frame and a separate `order_words()` card of 128 doubles for a scored [work order](orders.md). The card travels with the frame. Copy both at the same tick when saving a pose. Restore both before continuing.

- `load_order(bytes, length, frame, count, card, 128, diagnostic, 3)` reads a whole document, including the construction after the build marker. It starts at tick zero. Errors leave the frame and card unchanged. Diagnostics match `blueprint`, with additional codes 9 for incomplete terms, 10 for invalid goals or guards, 11 for locked or unavailable stock, 12 for cost over budget and 13 for a part outside workshop limits.
- `advance_order(frame, count, card, 128, ticks)` runs at most 14400 ticks per call, stopping on the first result. Advancing a finished trial is a no-op. A mismatched clock or a malformed goal returns 3. Use this call in place of `run_ticks`.
- `replay_order(bytes, length, card, 128, diagnostic, 3)` judges a fresh copy from the document and writes the final card. To compare scores, replay the document and check that the supplied portion matches the original puzzle. A frame belongs to the host and may have been modified.

| Offset | Fields |
| --- | --- |
| 0–8 | Format 1, deadline, budget, cost target, tick target, spent, stage count, contract byte offset, first construction byte offset |
| 9–13 | Supplied body, shape, link, sensor and relay counts |
| 16–39 | Eight triples of sensor ID, hold flag, required amount |
| 40–63 | Guard flags for sensors 1–24 |
| 64–105 | Prices by instruction number, zero for unavailable stock |
| 112–118 | Outcome, tick, completed goals, progress, blocking ID, stars, points |
| 120–127 | Tick of completion for each goal, zero if pending |

Use `order_matches(original, originalLength, submitted, submittedLength)` to check two complete entries. A return value of 1 means both are valid and the supplied instructions match through the build marker, ignoring whitespace. Zero means invalid or different. Use `replay_order` on the submitted bytes to obtain a score. The native `verify` command performs both operations.

For an editor, `item_code(bytes, length)` looks up a stock keyword and `item_cost(code)` gives its standard credit price. Both return zero for unknown or unavailable instruction types. Look up the card price at 64 + code to determine whether that item is offered on this ticket.

Stock numbers are disc 3, box 4, pin through drive 8–14 in the order pin, rod, cable, spring, guide, gear, drive, inputs 25–28 in order zone, beam, limit, timer, controllers 34–36 in order relay, jet, kick, and ground 41. The outcome codes are 0 running, 1 delivered, 2 guard tripped, 3 deadline, 4 simulation limit, 5 initial overlap and 6 strained link. The blocking ID identifies the guard, shape or link respectively.

Run `mise run test-order-frame` to compare each tick with the native judge and replay every job across multiple batch sizes and saved poses.

## Layout

A basic machine uses 5232 doubles. Use `automation_words()` for machines with sensors or flight enabled. Record offsets, row sizes and fields are in doubles. Read only the active rows. Fixture and link tables are zero-based. Body IDs start at one. ID zero identifies the fixed world anchor.

| Base | Row size | Records | Fields in order |
| --- | --- | --- | --- |
| 0 | 16 | Header | Format 1, elapsed ticks, body count, part count, link count, gravity x and y, contact pair count, omitted pairs, kinetic energy, gravitational potential, elastic energy, linear momentum x and y, angular momentum, contact site count |
| 16 | 8 | Bodies | Centre x and y, angle, velocity x and y, spin, inverse mass, inverse inertia |
| 400 | 16 | Parts | Body ID, disc flag, half width and half height, local position x and y, local axis x and y, density, bounce, grip, world position x and y, world axis x and y, reserved |
| 1680 | 26 | Links | Kind, body A and B, local anchors A and B with two components each, rest length, stiffness, damping, target speed, torque cap, ratio, phase, local axis x and y, world points A and B, force on B x and y, torque on B, position error, angle error, relative spin |
| 2928 | 8 | Contact sites | Fixture indices A and B, unit normal x and y, position x and y, normal impulse and signed tangent impulse |

A link kind is 1 for pin, 2 for rod, 3 for cable, 4 for spring, 5 for guide and 6 for gears. The part axis is the direction of local positive x. Rotating it by a quarter turn gives local y. The disc radius fills both half extents. Read [the mechanics guide](engine.md) for signs, units, constraint behaviour and limits.

Use `mise run differential` with Node.js 22 or newer to compare body states, constraint diagnostics and split runs against the native CLI.

## Player inputs

Button sensors use offset 2 of their sensor row for the key number. Offset 6 is the requested level. Offset 7 holds the value observed on the previous tick.

`press_buttons(frame, count, mask)` sets the [button levels](controls.md) for subsequent simulation calls. It does not advance time. Use 0 to release all buttons. Invalid flags and disconnected keys return 2 and preserve the previous setting. Changes take effect at the end of the next simulation tick.

`decode_recording(frame, count, bytes, length, output, 14403, diagnostic, 3)` validates a complete text recording against the connected buttons. The output and diagnostic are arrays of 32-bit unsigned integers. Outputs 0–2 are the duration, change count and individual press count. One complete mask per tick follows. On invalid input only the diagnostic changes. It contains line, column and error code. Codes 15 and 16 describe a bad recording header and a bad transition respectively.

## Arcade games

`load_game(bytes, length, frame, 6208, card, 128, inputs, 14403, why, 3)` reads a [game with an optional run](arcade.md). The machine starts at tick zero. The input array and diagnostic use the same format as `decode_recording`. The scorecard follows the [work order layout](#work-orders) with version 2 at offset 0. Costs are individual presses. Offsets 7 and 8 mark the start of the arcade terms and play header in bytes. Positions 14 and 15 hold the connected and held masks. Stock slots are unused.

`advance_game(frame, 6208, card, 128, mask, ticks)` holds a complete mask for the requested interval, stopping on the first result. It checks the number of presses and held levels against the restored buttons. For a live run use the player’s mask each tick. For replay use each input row, combining identical masks if desired. Save card and frame together to rewind. Code 7 in the outcome field means that a proposed set of new presses would have exceeded the budget. The blocked field gives the size of that rejected press.

`referee(reference, referenceLength, submission, submissionLength, card, 128, why, 3)` compares both sets of terms and replays the submitted controls from scratch. The return value describes input validity. Check the outcome at card index 112 for victory or loss and index 113 for the actual tick reached. A valid recording can stop before a result. In that case the outcome is zero.

### Record and rewind

`record_game(bytes, length, masks, ticks, output, capacity, why, 3)` replaces the recording in a valid game. Pass one unsigned 32-bit mask per tick, without the three-word input header. The output preserves every byte before the play directive, followed by a new duration and only the changed masks. It contains no terminator. On success `why[0]` gives the byte count. A short buffer returns 1 and reports the required capacity without writing any output. A result larger than 65536 bytes returns 2 with diagnostic code 8.

`seek_game(bytes, length, masks, ticks, frame, 6208, card, 128, why, 3)` starts at the initial machine and applies a prefix of those masks up to the first result. Use `advance_game` to take over with new controls. A zero-length prefix rewinds completely. Use separate memory for the submitted text, masks, frame, card, diagnostic and output.

Both functions validate the complete supplied prefix before writing. A mask using disconnected buttons reports code 16 and the one-based input tick in `why[1]`. A prefix beyond the deadline reports code 17.

## Audio

Use `listen_tick` for one workshop step with an optional grip, `listen_order(frame, 6208, card, 128, sounds, 2369)` for a work order or `listen_game(frame, 6208, card, 128, mask, sounds, 2369)` for one arcade tick. Each call advances simulation. Use only one stepping function per tick. The two judged calls update the same card fields as their silent counterparts and write zero events if a trial has already ended.

The [pickup and mixer interface](acoustics.md#use-from-blood-or-webassembly) describes the sound buffer, mixer state and output format. For a scored recording, feed empty blocks after the result so the final notes play. To replay a recording without disturbing the live state, use separate frame, card and mixer buffers.

## Flight records

Use `flight_tick(frame, count, output, 290)` on a [flight-enabled machine](engine.md#continuous-flight) to advance one tick and save every swept impact. Output 0 gives the record count, output 1 indicates saturation. Starting at 2, each record takes nine doubles. They hold time as a fraction of the current tick, part numbers A and B starting at 1, point X and Y, normal X and Y, normal and tangential impulses. The normal points from A towards B.

The extended frame itself stores the flight flag at 5234, cumulative impact and saturation counts at 5235 and 5236 and this tick’s record count at 5237. Its final impact, if any, is at 5238 through 5246. Offset 5247 is the saturation flag for this tick. Batching with `run_ticks` keeps the totals and the final tick’s measurements. No extra storage is required on frames without flight.

To pull a body during flight, call `flight_pull(frame, count, body, localX, localY, targetX, targetY, output, 290)`. It advances one tick with the same grip as `drag_ticks` and produces the full impact record. Body zero releases the grip.

## Trajectory preview

`can_aim(frame, count, body)` returns 1 for an eligible body, 0 otherwise. `aim_path(frame, count, body, vx, vy, spin, steps, result, 1796)` forecasts between 1 and 240 ticks from the supplied pose. It overrides that disc’s velocity and enables continuous flight in a copy. Each component and spin must be between −100 and 100.

The first four doubles give point count, impact count, truncation flag and saturation flag. Up to 256 rows of seven doubles follow. Each row gives elapsed time in ticks, centre X and Y, struck part number, contact X and Y and normal impulse. A part number of zero indicates a pose sample. The first pose, every other tick and the endpoint are included, with impacts inserted in order. A truncated track ends at its last complete record.

## Sweep queries

`sweep_shapes(input, 16, result, 10)` takes two consecutive rows of eight doubles. Each contains the disc flag, centre X and Y, width or radius, height, angle in radians, and travel X and Y. Set the disc flag to 1 for a circle or 0 for a box. Height and angle are ignored on circles. Values must be finite and at most 100000 in magnitude. Used dimensions must be at least 0.0001 m.

`cast_body(frame, length, id, dx, dy, result, 10)` sweeps one body through a loaded machine without advancing the clock. Both calls return ordinary status codes. The ten output doubles are hit flag, fraction, initial overlap flag, contact X and Y, normal X and Y, moving part, struck part and struck body. The last three fields are one-based for a body cast, zero on a miss or on a shape query. Read the [sweep conventions](engine.md#predict-an-impact) before handling initial overlaps.
