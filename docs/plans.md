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

## Examples

- [Steelyard](../examples/steelyard.fcm) balances unequal weights. Double the smaller density and observe the tilt.
- [Line shaft](../examples/line-shaft.fcm) combines reversing and non-reversing gear ratios.
- [Spring return](../examples/return.fcm) adds a return spring and reverses the drive on the crank press.
- [Drawbridge](../examples/drawbridge.fcm) uses a hinged deck, counterweight, supporting spring, safety cable and rolling load.

Run `mise run run -- run examples/drawbridge.fcm 120` to inspect the deck at one second. Use `--csv` for a trajectory or `--json` for a complete report. A damaged file gives the line and one-based byte column of the bad field or instruction. A plan describes the initial setup. Export a separate trace to keep the simulated motion.
