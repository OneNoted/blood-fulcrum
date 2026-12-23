# Engine

The engine is the Blood package `fulcrum` in [engine/](../engine). It is pure: it reads no files, prints nothing and asks for no capability.

## Add it to your program

```sh
blood pkg add https://github.com/OneNoted/blood-fulcrum --branch main --path engine --name fulcrum
```

```blood
let world = fulcrum.World {}
let wood = fulcrum.Surface.new(0.1, 0.6)
let plank = fulcrum.box(fulcrum.xy(0.0, -0.5), 10.0, 1.0, 0.0)
let floor = world.add(plank, 0.0, wood)?
let wheel = world.add(fulcrum.disc(fulcrum.xy(-3.0, 2.0), 0.4), 2.0, wood)?
world.bodies[wheel].v = fulcrum.xy(3.0, 0.0)

let solver = fulcrum.Solver.new()
solver.advance(mut world, 120)
```

After one second `world.bodies[wheel].at` is (−0.435295, 0.399586): the wheel has landed and rolls to the right.

Everything uses metres, seconds, kilograms and radians. The x axis points right, y points up and positive angles turn counterclockwise. Gravity is (0, −9.81) m/s² unless you set `world.gravity`. `World.weightless()` starts without any.

`world.add` takes a shape, a density in kg/m² and a surface, and returns the number of the new body. Density zero fixes the body in place. `world.attach(body, shape, density, surface)` joins another shape to a body, `world.shape(part)` gives a shape in its current pose and `world.pick(point)` finds the body under a point.

Links, parts, sensors and relays count from 0 in the library and from 1 in plan files and in the output of the program. Bodies count from 1 everywhere, because body 0 is the fixed `fulcrum.GROUND`.

Calls that can be refused fail with `fulcrum.Refusal`: `.Full` when the machine has no room, `.Setting` for a value out of range and `.Target` for a body or link that does not fit. A refused call leaves the world as it was.

## Joints and motors

Attachment points are world coordinates. Two bodies that are linked directly no longer collide with each other.

```blood
let hinge = world.pin(fulcrum.GROUND, bar, fulcrum.xy(0.0, 3.0))?
world.drive(hinge, fulcrum.Motor { speed: 2.0, torque: 40.0 })?
world.join(bar, bob, fulcrum.xy(2.0, 3.0), fulcrum.xy(2.0, 2.0),
    .Spring { rest: 0.8, stiffness: 60.0, damping: 2.0 })?
```

- `pin(a, b, point)` holds two points together and leaves the angle free.
- `drive(link, motor)` powers a pin. The speed is that of b relative to a. The torque is a limit in both directions. Speed zero brakes, torque zero coasts.
- `join(a, b, p, q, joint)` connects two points with `.Rod { length }`, `.Cable { length }` or `.Spring { rest, stiffness, damping }`. A cable goes slack and only pulls.
- `guide(a, b, point, along)` lets b slide along a direction without turning. The rail turns with a and has no end stops.
- `gear(a, b, ratio)` keeps angle a plus ratio times angle b constant. Use 2 for a small wheel that drives a large one at half speed the other way, or −2 for the same way. Each wheel needs its own bearing.

After a tick, `solver.load(world, link)` gives the force and torque on b and the two attachment points. `world.length_error(link)` is the distance a joint is off, or the stretch of a spring. `world.angle_error(link)` is the angle a slide or gear is off.

The solver uses the middle of the tick for damping. For very stiff springs it also looks one tick ahead, which keeps them stable and adds some damping.

## Compound bodies

All shapes of a body are fixed, or all have a density. `attach` finds the new centre of mass and moment of inertia, moves the offsets and link anchors with it and keeps every part where it is. Where shapes overlap, both count in full. A body never collides with itself.

## Contacts

Each tick moves every body, finds the parts whose bounds overlap and tests those pairs exactly. Two boxes use four separating axes and clip the facing edges to at most two contact points. A disc against a box uses the closest point.

Impulses then pass through contacts and joints up to 26 times, or 60 times to a tighter tolerance with gears, until the speeds stop changing. A contact only pushes. Its friction stays below the normal impulse times the geometric mean of the two grips, and the higher of the two bounces counts. A body that arrives slower than 0.35 m/s does not bounce, so that stacks come to rest. Remaining overlap beyond 0.4 mm is corrected without changing the speeds. A heavy load can still sag a little.

`solver.pairs` holds the contacts of the last tick with their impulses. `solver.detect(world)` finds the contacts of the current pose without a tick. `world.totals()` sums momentum, angular momentum, kinetic, potential and spring energy.

Two shapes can be tested on their own. `a.collide(b)` returns the normal from a to b and one or two sites. `fulcrum.strike(mut a, mut b, contact, surface)` changes the velocities of two bodies as one collision would.

## Predict an impact

`a.sweep(da, b, db)` moves two shapes along straight lines without turning them and returns the first moment of contact as a fraction from 0 to 1, or `.None`. `overlap` is true if they already overlap at the start. For two faces the point is the middle of the contact.

`world.cast(body, by)` does this for one body against a machine at rest. It returns the two parts that meet and the body that was hit, and ignores bodies that are linked to it.

```sh
./fulcrum sweep disc -6 0 .5 12 2 disc 5.5 0 1 -8 2 --json
./fulcrum cast exchange 1 8 0
```

The two discs first touch at (0.5, 1), halfway along. In the second command the first body of the exchange demo moves eight metres to the right and meets the other one after 37.5% of the way.

## Continuous flight

A disc that travels further than its own size in one tick would jump over a thin wall. Set `world.flight = .Some(fulcrum.FlightLog {})`, or write `flight 1` in a plan, and the solver follows every free disc from impact to impact within the tick.

This covers a moving body that is a single disc with no joints, against fixed parts and other free discs. A disc that hits a paddle, a pinned wheel or a sliding box still uses the normal contacts at the end of the tick.

`solver.impacts` lists the impacts of the last tick in order, with the fraction of the tick, both parts, the point, the normal and the impulses. A tick can hold 32 of them. If a disc needs more it stops at its last position, `solver.stalled` is true and the count in `world.flight` goes up. Use a wider passage or a lower speed.

`world.forecast(body, velocity, spin, ticks)` plays up to 240 ticks in a copy of the machine and returns the path with its impacts. `world.flies(body)` tells whether a body qualifies.

```sh
./fulcrum aim examples/bank.fcm 1 -14.67 16.8 0 120
```

The rows with a part number are impacts, five in the first second.

## Measure shaft work

```blood
let meter = fulcrum.Meter {}
for _ in 0..240 {
    let before = world.rate(link)
    solver.tick(mut world)
    meter.observe(solver.shaft(world, link, before))
}
let reading = meter.reading()
```

Power is the torque times the mean of the speeds before and after the tick. The reading adds up supplied and absorbed work separately and has the turns, the peak power, the ticks at the torque limit and the root mean square of the error in speed.

## Read files

`fulcrum.read_plan(text)` returns a world, `fulcrum.read_order(text)` and `fulcrum.read_game(text)` return a puzzle or a game. They fail with a `fulcrum.Fault` that has the line, the column and the problem. See [work orders](orders.md#use-it-from-blood), [recordings](controls.md#use-it-from-blood) and [sound](acoustics.md#use-it-from-blood).

## Limits

A machine holds 48 bodies, 80 parts, 48 links, 24 sensors and 24 relays. The solver keeps 144 contact pairs and counts the rest in `solver.omitted`. Every pair of parts is compared in every tick, which is fine at this size and would not scale to thousands.

Outside continuous flight, contacts are found at the end of each tick. A fast or thin box can pass through another. Keep the movement per tick small compared with the narrowest part. There is no floor and no edge of the world unless you add one.
