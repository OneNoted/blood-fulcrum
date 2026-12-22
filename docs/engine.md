# Mechanics guide

## Coordinates

Fulcrum uses metres, seconds, kilograms and radians. The x axis points right, y points up and positive angles rotate counterclockwise. Angular velocity is in radians per second. Gravity defaults to (0, −9.81) m/s². Shapes describe uniform laminae.

## A world

```blood
let w = World {}
let c = Solver {}
let plank = box_shape(xy(0.0, -0.5), 10.0, 1.0, 0.0)
let floor = place(mut w, plank, 0.0, material(0.0, 0.75))
let wheel = place(mut w, disc(xy(-3.0, 2.0), 0.4), 2.0, material(0.45, 0.4))
w.bodies[wheel].v = xy(3.0, 0.0)
advance(mut w, mut c, 120)
```

`place` reserves the next body ID, starting at one. It returns zero on invalid sizes, negative density or exhausted storage. Keep IDs in range when calling the library. `w.parts` uses zero-based indexing up to `w.size`. `world_shape(w, part)` applies a body’s current pose to the local geometry. `pick(w, point)` returns the last placed body covering that point or zero.

A zero density gives zero inverse mass and inertia. Fixed bodies stay in the broad phase so moving bodies can strike them. They carry no kinetic energy. A disc has inertia mr²/2. A rectangle has inertia m(w²+h²)/12. Mass is area times density.

## Contacts

Each tick advances free motion under constant gravity, then computes axis-aligned bounds for all fixtures. Overlapping bounds trigger a narrow-phase test. Rectangle pairs use four separating axes. The least penetrating face supplies a reference edge. Clipping the opposing face to the span of that edge gives at most two sites. A disc and a rectangle use the closest point on the rectangle or, for containment, the nearest face.

The two normal forces on a contact patch are coupled. The solver tries the solution with both impulses active, then the cases where a corner lifts. Each normal impulse is nonnegative. At each site, the absolute tangential impulse is at most the normal impulse times the geometric mean of the grips. The higher restitution wins. To avoid a permanent low bounce, the world suppresses rebounds at closing speeds up to 0.35 m/s. The isolated `strike` command keeps restitution at any positive closing speed.

Repeated velocity passes transmit forces through groups of touching bodies. The usual limit is 26 passes, with early exit when changes in the velocity solve fall below 5 × 10⁻⁷. Gear trains use up to 60 passes and a 10⁻¹² tolerance to resolve torque near the end of a braking phase. Position correction acts separately on penetrations beyond 0.4 mm and leaves velocities alone. These approximations can leave a small amount of sag under heavy loads.

## Predict an impact

`sweep(a, da, b, db)` takes two shapes and two displacement vectors in metres. The interval is closed at both ends. Each shape translates by a fraction of its displacement while its orientation stays fixed. The resulting `Sweep` gives the first contact fraction from zero to one. Check `hit` before using the fraction. Initial touching counts as a hit at zero. `overlap` marks an initial penetration deeper than the contact tolerance.

The point is in world coordinates. For a face-to-face patch it is the midpoint between the two sites. The normal points from the first shape toward the second. When the shapes already overlap, the point lies between their surfaces. A disc crossing a box tests straight faces and round corner arcs. Two boxes use the common time interval of four projected spans.

`cast(w, id, motion)` tries every part of body `id` against the rest of the machine at rest, skipping the body itself and directly connected neighbours. The first pair in fixture order wins ties. On a hit, `moving` and `target` are one-based part numbers and `body` identifies the other body. No joints are solved and no poses are changed.

```sh
mise run run -- sweep disc -6 0 .5 12 2 disc 5.5 0 1 -8 2 --json
mise run run -- cast exchange 1 8 0
mise run test-sweeps
```

The two moving discs first touch at (0.5, 1) halfway through the interval. The second command moves the first body of the exchange experiment eight metres east, holding the other one still. Contact occurs at 37.5% of the path.

## Continuous flight

Set `w.flight = true` or add `flight 1` to a plan. The solver follows the swept path of any moving body consisting of one centred disc with no joints. It tests against every fixed part, including parts of a compound support, and other free discs. Mixed scenes are allowed. A disc hitting a moving paddle, a pinned wheel or a box on a slide still uses the normal discrete solver.

Gravity changes speed by half a step before flight and half a step after. Within the step, swept bounds cull distant pairs. The earliest approaching contact wins, with ties broken by part order. All free discs travel to that instant. The existing surface solver applies normal and friction impulses. It can transfer spin. New queries use the outgoing velocities and the fraction of time remaining. Resting contact at the start of a step with an approach speed up to 0.35 m/s goes directly to the ordinary contact solver. Beams count bent paths one segment at a time. A zone still samples only the end of the tick.

`c.air.records[0..c.air.count]` lists each impulse in order. `fraction` is measured from the beginning of the tick. Part numbers are one-based. These events are separate from `c.contacts`, which describes the end-of-tick solver. `w.impacts` accumulates all swept contacts. If a 33rd would be required in one tick, free discs stop at the last resolved position and retain their outgoing speed. This sets `c.air.stalled` and increments `w.saturations`. Widen the passage or use lower speeds when that occurs.

`mise run test-flight` compares the solver to straight lines across reflected copies of a table, two-body momentum equations and a narrow channel with known impact times.

## Forecast a launch

`forecast(w, id, velocity, spin, steps)` runs the entire machine in a copy with flight on. Pick a body for which `free_disc(w, id)` is true. Read `samples[0..count]` of the resulting `Trajectory` when `valid` is true. Impact rows carry a nonzero part number. Check `full` and `stalled` before using the endpoint. The [preview format](wasm.md#trajectory-preview) lists bounds and units.

```sh
mise run run -- aim @examples/bank.fcm 1 -14.67 16.8 0 120
```

This CSV uses seconds. The rows with a nonzero part number show five contacts before the end of the first second.

## Diagnostics

After `tick(mut w, mut c)` the solver holds the contacts from the last velocity solve, prior to positional correction. `c.tested` counts narrow-phase calls. `c.contacts[0..c.count]` identifies the two bodies and fixtures, impulses and pre-correction depths. A normal pointing from A towards B means that a positive impulse moves B along that normal. Call `detect(w, mut c)` to query the current pose without stepping. This replaces the last contact list.

`totals(w)` sums linear momentum, angular momentum about the origin, kinetic energy and gravitational potential with zero at the origin. A fixed support can absorb momentum. Friction and inelastic impacts can dissipate energy.

## Joints and springs

Pass attachment points in world coordinates. Fulcrum converts them to local offsets on the bodies. Use body zero as an immovable world anchor. Each constructor returns the one-based link ID or zero for an invalid pair, invalid parameters or exhausted storage. Connected bodies skip direct collision tests with each other.

- `pin(mut w, a, b, point)` keeps two attachment points together and leaves the relative angle free.
- `cord(mut w, a, b, p, q, length, false)` keeps the offsets a fixed distance apart. With `true` the cable can go slack and can only carry tension.
- `spring(mut w, a, b, p, q, rest, stiffness, damping)` applies a restoring force in N/m and axial damping in N·s/m. The lengths and stiffness must be positive, except that a spring may have zero rest length. Damping may be zero.

The solver interleaves contact and joint impulses. Pin corrections invert a two-by-two matrix including both lever arms. Springs use the centre of the velocity interval for damping. If the squared product of natural frequency and timestep exceeds one, the extension estimate also includes the next step’s velocity. This keeps a stiff spring bounded at the cost of additional damping. The `elastic` field of `totals(w)` contains the sum of spring energies.

Call `load_at(w, c, id - 1)` after a step. The force on B is the accumulated impulse divided by the fixed timestep. For a pin the error is the distance between the anchor points. For a rod or a spring it is extension, signed for compression. A cable reports positive stretch only.

## Compound bodies

Use `attach(mut w, id, shape, density, surface)` to add another world-space shape to an existing body. All shapes must be fixed or all must have positive density. The function returns false on failure and keeps the machine intact. New parts can have their own surface material. A solid owns every one of its shapes and never collides with itself.

For a moving body, attach recalculates mass and inertia about the new common centre by the parallel axis theorem. It moves the local shape offsets and link anchors so they stay in place. The outer shape's velocity field is preserved. Joining parts is an assembly operation. Overlapping material contributes once for each shape.

## Powered motion

Turn a pin into a motor with `drive(mut w, link_id, speed, torque)`. Speed is the target angular velocity of B relative to A in rad/s. The accumulated angular impulse per step cannot exceed the torque limit times the timestep in either direction. A zero speed applies a brake. A zero torque leaves the pin free.

`gear(mut w, a, b, ratio)` keeps angle A plus the ratio times angle B constant. Use 2 for a small input driving an output at half speed in the opposite direction, or −2 to turn the same way. Each wheel needs its own bearing. The gear transfers torque without imposing a centre distance.

`guide(mut w, a, b, point, axis)` lets the point on B translate along the specified world direction. The rail turns with A, the initial relative angle is fixed and there are no end stops. Use zero for A to make a stationary guide.

`load_at` reports the axial torque on B in N·m in addition to the linear force. A slide’s error is the signed lateral deviation. A gear has zero translational error. The `angle_error` field measures the remaining phase or angle error in radians.

## Shaft work

Create a `Meter {}` and take `rate_at(w, index)` before each tick. After advancing one tick, pass the saved speed to `shaft(w, c, index, previous)`. Supply the returned sample to `observe(mut meter, sample)`. Use the zero-based index of a pin. Read the result with `readings(meter)`.

Shaft speed is relative. Power multiplies the reaction torque by the average of the two endpoint speeds. Its positive and negative contributions integrate separately as supplied and absorbed mechanical work. Turns integrate that same mean speed. Discrete pose updates can differ from this estimate on short runs. Peak power is the largest absolute rate of work. Tracking error is the root mean square of the difference between end-of-tick and target speeds. A disabled motor never counts as torque limited.

## Limits

There is room for 48 bodies, 80 fixtures, 48 links and 144 simultaneous contact pairs. The first pairs in fixture order are solved. The remainder count appears in `c.omitted`. Contact detection is discrete outside [continuous flight](#continuous-flight). A fast object can tunnel through thin geometry between samples. Keep displacements small compared with the narrowest part. There is no implicit floor or world boundary.
