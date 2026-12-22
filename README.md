# Fulcrum

A two-dimensional mechanics workshop written in Blood. Start at the bench with a pair of solid parts. Check whether they touch, measure their contact patch or calculate the inertia about each centre.

## Build

Install [mise](https://mise.jdx.dev/) and review [mise.toml](mise.toml). The first install builds the pinned [Transfusion](https://github.com/AfkaraLP/transfusion) interpreter.

```sh
mise trust
mise install
mise run test
mise run run -- --help
```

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
