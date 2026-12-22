# Machine plans

A `.fcm` file is a recipe for a machine at tick zero. Each line adds a part, sets up a constraint or changes a setting. Save it as plain UTF-8 text with ASCII commands. The native CLI and WebAssembly module use the same reader. Input is limited to 65536 bytes. Blank lines, spaces, tabs, LF and CRLF are accepted. Use decimal numbers with up to nine fractional digits, up to 32 bytes and magnitude at most 100000.

The first nonblank line is `fulcrum 1 BASE`. The version is 1. Set BASE to 0 for an empty workshop or use a [preset number](wasm.md#calls). For example this plan pivots a beam around its left end and drives it at half a turn per second.

```text
fulcrum 1 0
box 0 2 3 .3 0 1 0 .4
pin 0 1 -1.5 2
drive 1 3.141592654 45
```

## Parts

The first body is 1. Fixed parts count as bodies. Body 0 is an invisible fixed anchor. In an assembly every new body takes the next ID, and every new joint takes the next link ID. Numbers for bodies and links are separate. A preset’s IDs are already in use.

```text
gravity GX GY
disc X Y RADIUS DENSITY BOUNCE GRIP
box X Y WIDTH HEIGHT DEGREES DENSITY BOUNCE GRIP
adddisc BODY X Y RADIUS DENSITY BOUNCE GRIP
addbox BODY X Y WIDTH HEIGHT DEGREES DENSITY BOUNCE GRIP
velocity BODY VX VY SPIN
```

Positions are centres in world metres. Positive y points up. Use degrees counterclockwise for box orientation and rad/s for spin. Speeds, gravity and coordinates are limited to ±100 per component. Width and height must each be 0.04–50 m. Radius must be 0.02–25 m.

Density in kg/m² can be zero to fix a shape or 0.1–50 to let it move. Bounce is 0–1 and grip is 0–5. Higher grip means more friction. The `add` forms use the same world coordinates and join the new shape to the named body. All shapes on a body must share its fixed or moving status. Velocities apply to moving centres of mass.

## Connections

```text
pin A B X Y
rod A B AX AY BX BY LENGTH
cable A B AX AY BX BY LENGTH
spring A B AX AY BX BY REST STIFFNESS DAMPING
guide A B X Y DX DY
gear A B RATIO
drive PIN SPEED TORQUE
```

A and B refer to existing, distinct bodies. At least one must move. Anchors are world points. For a pin supply the shared pivot. For a guide supply a point followed by a nonzero direction. For a rod or cable use a positive length up to 200 m. A spring can also have zero rest length. Use positive stiffness in N/m and nonnegative damping in N·s/m.

Both ends of a gear coupling must rotate. Use a ratio with magnitude from 0.01 to 100. Positive ratios reverse direction and negative ratios preserve it. Bearings are separate. The `drive` command adjusts an existing pin. Supply a target relative speed in rad/s and a nonnegative torque cap in N·m. Zero torque disengages the motor.

## Revisions

Edits are further instructions in the same file. Removing the last line undoes the last operation. IDs in these commands count from one. The fixture ID counts every shape in the order it was added, including shapes added to existing bodies.

```text
pose BODY X Y DEGREES
duplicate BODY X Y
density BODY DENSITY
reshape PART WIDTH HEIGHT DENSITY BOUNCE GRIP
erase BODY
trim PART
pivot PIN X Y
tension LINK LENGTH STIFFNESS DAMPING
ratio LINK RATIO
unlink LINK
```

- `pose` moves the selected centre and rotates the assembly to the requested angle. Pins and guide points travel with it. Their other ends are adjusted to meet them. Guides and gear pairs adopt the new phase. Springs, cables and rods keep their lengths, so moving one end can apply a load.
- `duplicate` copies all shapes, angle and initial velocities at the new centre. It does not duplicate links. The new body and its fixtures take the next free IDs.
- `density` changes the entire body. Zero fixes it in place and clears motion. The change is rejected if it would make both ends of a link fixed or freeze a gear.
- `reshape` replaces a single fixture’s full dimensions and material. Use the same diameter twice for a disc. Density changes preserve the fixed or moving state of the other shapes, so use `density` to fix a compound.
- `trim` cuts off a fixture and `erase` removes a complete body. Removing the last fixture also erases the body. Removing a body deletes its links. `unlink` removes only one link. Remaining IDs close the gaps in order.
- `pivot` moves the centre of a pin, keeping any motor settings. `ratio` updates a gear pair without altering either wheel angle. `tension` sets the length and coefficients of a spring. For a rod or cable use zero for both coefficients.

When the centre of mass changes, the original world locations of the other fixtures and all joint anchors stay fixed. Velocities at points on the body stay continuous. For example, a body spinning at 2 rad/s whose centre moves 0.5 m to the right gains 1 m/s of upward centre velocity.

## Fast discs

`flight 1` turns on [continuous flight](engine.md#continuous-flight) for unlinked, single-disc bodies. Use `flight 0` for standard stepping. A plan starts in standard mode. A work order can specify flight in its supplied machine. A submitted build cannot change that setting.

The [echo bench](../examples/echo.fcm) runs a 6 cm disc at 96 m/s in a narrow channel. There is 24 cm of travel between contacts. The first bounce takes 1.25 ms, followed by one every 2.5 ms. The two directional beams each count 200 trips per second.

```sh
mise run run -- impacts @examples/echo.fcm 1
mise run run -- run examples/echo.fcm 120 --json
```

The impact log includes time in seconds, fraction of the tick, both one-based part numbers, contact point, normal, normal and tangential impulses in N·s, and a flag for ticks that reached the event limit.

## Instruments

Sensors sample the completed tick without applying any forces. They begin off at tick zero. Up to 24 instruments share a list of IDs starting at 1. The first example counts moving bodies entering a rectangle two metres wide and one metre tall. The second catches their centres crossing a vertical beam from left to right.

```text
zone 0 0 3 2 1
beam 0 4 1 4 5 -1
limit 1 80 50
timer 30 120 12
```

- `zone BODY X Y WIDTH HEIGHT` tests actual fixture overlap with a fixed rectangle at the given centre. The reading is the number of bodies inside. A compound counts once. An empty-to-occupied change counts one trip.
- `beam BODY AX AY BX BY DIRECTION` counts centres that crossed the finite segment since the previous tick, including crossings between samples. A body arriving on the beam counts on arrival. Use 0 for either direction, 1 for crossing from right to left when looking from A to B and −1 for the reverse. Simultaneous crossings count separately.
- `limit LINK HIGH LOW` watches the magnitude of the link reaction in newtons. A reading at or above HIGH trips the switch. It stays high until the force is at or below LOW. Supply a lower reset threshold to avoid chatter.
- `timer FIRST PERIOD WIDTH` produces pulses starting on tick FIRST, repeating every PERIOD ticks and lasting WIDTH ticks. All three are positive integers. The width must be less than the period.
- `button KEY` samples one of four [player inputs](controls.md). Choose a unique key from 1 to 4. Use `editbutton SENSOR KEY` to move it to a new key. The relays stay connected.\n- BODY 0 watches all moving bodies. A positive BODY watches that body alone. A zone width and height must each be between 0.02 and 200 m. A beam must be at least 0.02 m long. Zone overlap is sampled and can miss a very fast passage. Use a beam if the crossing itself matters.

To change an instrument in place prefix the instruction with `edit` and insert its ID. For example `edittimer 4 60 120 30` changes the fourth sensor. `discard 3` removes the third and closes the gap. Deleting a watched link or body also removes the affected sensor.

Try `mise run run -- scope @examples/reader.fcm trips 1 150 3` to trace objects crossing the first beam of a [two-gate counter](../examples/reader.fcm). The three lane speeds give crossing ticks 48, 90 and 120. Use `reading` for the live input, `active` for a zero or one, `held` for total seconds high, or `peak` for the largest input. The JSON snapshot includes the last trip, last falling edge and uninterrupted high duration in ticks.

## Relay circuits

A relay turns a sensor measurement into a motor setting or an applied force. The program runs entirely inside the physics engine. Each tick starts with the previous relay outputs, updates the mechanism, samples the sensors and computes the outputs for the next tick. All outputs start low.

```text
relay SENSOR PIN MODE ARG LOW_SPEED LOW_LIMIT HIGH_SPEED HIGH_LIMIT
jet SENSOR BODY MODE ARG LOCAL_X LOCAL_Y FORCE_X FORCE_Y
kick SENSOR BODY MODE ARG LOCAL_X LOCAL_Y IMPULSE_X IMPULSE_Y
```

- `relay` switches a pin between two drive settings in rad/s and N·m. Zero torque allows free rotation. Use zero speed and positive torque to brake. Only one relay can drive a pin. Manual drive settings remain in the design for use after disconnection.
- `jet` applies a force in newtons during each tick the output is high. `kick` delivers a single impulse in N·s on each rising edge. Specify the point of application in body-local metres relative to the centre of mass. The point rotates with the body. The force or impulse direction uses world axes. Use `0 0` as the mounting point to avoid adding spin.
- There are 24 relay slots. Use `editrelay`, `editjet` or `editkick` with the relay ID before the usual arguments to replace its settings. `unwire ID` removes a relay. Removing either input or the actuator also removes the wire.

| Mode | ARG | Output |
| --- | --- | --- |
| 1 Follow | 0 | High while the sensor is active |
| 2 Toggle | 0 | High after an odd number of trips |
| 3 Pulse | Duration in ticks | High for the given duration after each trip. A new trip restarts the pulse. |
| 4 Latch | Reset sensor ID | Set by the first sensor, held until the second is active. Reset wins. |
| 5 Both | Second sensor ID | High when both are active |
| 6 Either | Second sensor ID | High when one or both are active |
| 7 Count | Trip threshold | High from the threshold trip onward |
| 8 Delay | Duration in ticks | High once the sensor has been continuously active for the given duration |
| 9 Invert | 0 | High while the sensor is off |

Durations and trip thresholds are whole numbers from 1 to 100000. The sensor and relay lists have independent IDs. For example `kick 2 1 1 0 0 0 6 0` applies 6 N·s to body 1 on the tick after sensor 2 goes high. `scope` takes the relay ID for `output` (the next control state), `rises` and `applied` (actual kicks or ticks driven high). A kicker ignores additional trips until the output first goes low.

## Examples

- [Shuttle](../examples/shuttle.fcm) uses two beam-triggered kickers to reverse a one-kilogram carriage.
- [Indexer](../examples/indexer.fcm) alternates a drive and a brake for a quarter-second pulse each second.
- [Cutout](../examples/cutout.fcm) brakes a loaded crank when its spring force reaches a limit. A clock releases the latch.
- [Geared feed](../examples/feed.fcm) couples two discs to a connecting rod, a guided slide and a return spring.
- [Bell crank](../examples/bell-crank.fcm) uses two copies of a compound lever, adjusted end weights and an opposing gear pair.
- [Steelyard](../examples/steelyard.fcm) balances unequal weights. Double the smaller density and observe the tilt.
- [Line shaft](../examples/line-shaft.fcm) combines reversing and non-reversing gear ratios.
- [Spring return](../examples/return.fcm) adds a return spring and reverses the drive on the crank press.
- [Drawbridge](../examples/drawbridge.fcm) uses a hinged deck, counterweight, supporting spring, safety cable and rolling load.

Run `mise run run -- run examples/drawbridge.fcm 120` to inspect the deck at one second. Use `--csv` for a trajectory or `--json` for a complete report. A damaged file gives the line and one-based byte column of the bad field or instruction. A plan describes the initial setup. Export a separate trace to keep the simulated motion.
