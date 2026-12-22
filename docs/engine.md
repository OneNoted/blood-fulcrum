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

Repeated velocity passes transmit forces through groups of touching bodies. The pass limit is 26. The solver stops early when changes fall below 5 × 10⁻⁷ m/s. Position correction acts separately on penetrations beyond 0.4 mm and leaves velocities alone. These approximations can leave a small amount of sag under heavy loads.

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

## Limits

There is room for 48 bodies, 80 fixtures, 48 links and 144 simultaneous contact pairs. The first pairs in fixture order are solved. The remainder count appears in `c.omitted`. Detecting a contact is discrete. A fast object can tunnel through thin geometry between samples. Keep displacements small compared with the narrowest part. There is no implicit floor or world boundary.
