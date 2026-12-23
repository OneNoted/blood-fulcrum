# Changelog

## 0.10.0

- Fulcrum builds with [Blood](https://blood-lang.org) itself. Programs for Linux and macOS are attached to each release.
- The workshop and the arcade are [on the web](https://onenoted.github.io/blood-fulcrum/), with a page in front of them that has a running machine to pull on. A link can open a plan, a work order or a game.
- The engine is a package of its own, without input or output, that other Blood programs can use. Its machine parts are types: `Joint`, `Watch`, `Action` and `Instruction`, in place of numbered kinds.
- A mistake in a plan, order, game or recording is shown with its line and a mark under the word.
- `demo NAME` is now `run NAME`, and plans are named without `@`. `run`, `judge`, `arcade` and the others explain themselves with `--help`.
- JSON output changed. A verdict is flat with a list of goals, forces are in `links[].load`, and joints, sensors, relays and outcomes have names instead of numbers. Shapes that do not touch give `null`.
- In CSV, sounds and outcomes are named too, and `aim` leaves the contact columns empty where there is no contact.
- Without a command the program ends with status 2 and a usage error.
- A tick in WebAssembly takes about a tenth of the time it took before.
- Native and WebAssembly runs give the same numbers to the last bit.

## Earlier versions

- 0.9.0: machine sound, a stereo mixer and WAV export.
- 0.8.0: the arcade with eight games, button inputs, recordings and a referee.
- 0.7.0: continuous flight for fast discs, aiming and impact logs.
- 0.6.0: ten work orders, a judge and an editor for new orders.
- 0.5.0: beams, zones, timers, load switches and relay circuits.
- 0.4.0: the drawing bench in the browser, with a recorder and live pulls.
- 0.3.0: machine plans as text files, and the WebAssembly library.
- 0.2.0: joints, springs, gears, motors and the dynamometer.
- 0.1.0: discs, boxes, contacts with friction and the first six experiments.
