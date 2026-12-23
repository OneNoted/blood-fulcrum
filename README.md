# Fulcrum

[![CI](https://github.com/OneNoted/blood-fulcrum/actions/workflows/ci.yml/badge.svg)](https://github.com/OneNoted/blood-fulcrum/actions/workflows/ci.yml)

Fulcrum is a 2D rigid-body physics engine with a drawing board in the browser: build machines from gears, springs and motors, run them and pull on them while they move.

[Try it live](https://onenoted.github.io/blood-fulcrum/) · [Guides](docs/README.md) · [Releases](https://github.com/OneNoted/blood-fulcrum/releases)

[![The workshop with a geared machine on graph paper, a dial for the motor and a graph of the sliding block](site/assets/workshop.webp)](https://onenoted.github.io/blood-fulcrum/workshop/)

## What you can do with it

- **Build a machine** in the [workshop](https://onenoted.github.io/blood-fulcrum/workshop/). Draw discs and boxes, join them with rods, springs, cables, slides and gears, and press Space. Drag a moving part to pull on it, or drag the graph to go back in time. [Guide](docs/workshop.md)
- **Solve ten puzzles.** Each has a goal, a budget and a tray of parts. Press O in the workshop, or [start with the first](https://onenoted.github.io/blood-fulcrum/workshop/#order=parcel). [Guide](docs/orders.md)
- **Play eight games** with real momentum in the [arcade](https://onenoted.github.io/blood-fulcrum/arcade/), and make your own from any machine. [Guide](docs/arcade.md)
- **Measure things** on the command line: positions, forces, energy, motor work, impacts and even sound, as tables, JSON, CSV or WAV. [Guide](docs/command-line.md)
- **Use the engine** in [a Blood program](docs/engine.md) or, as WebAssembly without imports, [in JavaScript](docs/wasm.md).

## Install

You need nothing for the browser version. The workshop is one file that also works offline: open it, save the page, done.

For the command line, take the archive for your system from the [latest release](https://github.com/OneNoted/blood-fulcrum/releases/latest): `fulcrum-linux-x86_64.tar.gz`, `fulcrum-linux-arm64.tar.gz` or `fulcrum-macos-arm64.tar.gz`.

Or build it with [Blood](https://blood-lang.org), which needs Clang 16 or newer:

```sh
curl -fsSLO https://github.com/anomalyco/blood/raw/HEAD/tools/install/install.sh && sh install.sh
export PATH="$HOME/.blood/bin:$PATH"
git clone https://github.com/OneNoted/blood-fulcrum
cd blood-fulcrum
blood build
```

## A first session

A machine is a small text file. This one is a beam on a pin with a heavy disc on the short arm and a light one on the long arm. Save it as `lever.fcm`.

```text
fulcrum 1 0
box 0 2.4 6.4 .18 0 1 0 .4
pin 0 1 0 2.4
adddisc 1 -1.5 2.4 .25 6 0 .5
adddisc 1 2.7 2.4 .25 3 0 .5
```

The light disc sits at 2.7 m. It would balance at 3 m. Half a second later the beam has begun to tip to the left:

```console
$ ./fulcrum run lever.fcm 60
Tick 60   0.5 s    0 contacting pairs
1    (-0.060525, 2.398801) m    0.019816 rad    (9.5e-5, -0.004797) m/s    spin 0.079261 rad/s
Link 1   pin 0 to 1   0.0 m   28.608839 N
Kinetic 0.03435 J    potential 68.69402 J    spring 0.0 J
```

Write `2,4` for `2.4` in the last line and you are shown where:

```console
$ ./fulcrum run lever.fcm 60
error: lever.fcm:5:15: invalid decimal number
  adddisc 1 2.7 2,4 .25 3 0 .5
                ^
```

The puzzles and games run here too. This is the first puzzle with a solution that wins all three stars:

```console
$ ./fulcrum judge orders/parcel.fjo orders/answers/parcel.txt
Delivered    259/390 ticks    2/4 credits
  1   hold S1 × 120   done at tick 259
3/3 stars    1417 points    targets 2 credits and 290 ticks
```

There are [twenty machines](examples), [ten puzzles](orders) and [eight games](games) to run, and [every instruction](docs/plans.md) is explained.

## How it works

The engine runs at 120 ticks per second. Each tick moves the bodies, finds the parts that touch and passes impulses through contacts and joints until the speeds agree. Fast discs can be followed from impact to impact within a tick.

| Folder | What is in it |
| --- | --- |
| [engine/](engine) | The physics, sensors and relays, plan reader, puzzles, games and sound |
| [cli/](cli) | The command line |
| [wasm/](wasm) | The engine as a WebAssembly library with 42 calls |
| [web/](web) | The workshop, and the Blood program that packs it into one file |
| [site/](site) | The landing page |

If you read Blood, start with [world.blood](engine/physics/world.blood) and [solver.blood](engine/physics/solver.blood). The engine declares no capabilities, so the compiler guarantees that it does no input or output. Joints, sensors and relays are enums that carry their own settings, and a mistake in a plan is a typed failure with a line and a column. A test with an allocation budget of zero covers the solver's inner loop. The native program and the WebAssembly give the same numbers to the last bit, which is what makes a saved game checkable: `mise run oracle` compares them.

[mise](https://mise.jdx.dev) runs the other tasks: `mise run test`, `mise run workshop` for the offline page and `mise run site` for the website.

## Limits

- Shapes are discs and boxes, or bodies joined from them. A machine holds 48 bodies, 80 parts and 48 joints.
- Outside continuous flight, contacts are found once per tick. A thin box can pass through another at high speed.
- Gear teeth are drawn, not simulated. A joint keeps the ratio.
- Blood is pre-alpha, so the language and this library will change.

## More

The [guides](docs/README.md) cover everything above in detail, and the [changelog](CHANGELOG.md) says what changed.

If you like this, try [Rivet](https://github.com/OneNoted/blood-rivet), which models solid parts and assemblies, [Farad](https://github.com/OneNoted/blood-farad), which does for circuits what this does for machines, or [Apogee](https://github.com/OneNoted/blood-apogee), a flight game. All of them belong to a [collection of programs in Blood](https://github.com/OneNoted/blood-transfusions-boogaloo).
