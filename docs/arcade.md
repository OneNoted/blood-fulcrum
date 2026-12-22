# Arcade machines

A game is a [machine](plans.md) with player-operated buttons, an ordered list of goals, a time and press budget, and a [recording](controls.md). A blank file ends with `play 1 0`. It contains no scores. The referee reconstructs a run from tick zero and awards points at the first successful result.

## Play in the workshop

Run `mise run workshop` and open `build/fulcrum.html`. Choose **Arcade** or press **Y**. Your machine stays on the bench, paused while you play.

Start with **Punch clock**. Hold Down to drive the crank. As the yellow slider crosses the glowing beam, release the button. The brake needs room to stop. The slider must stay in the yellow bay for 0.90 seconds. Try quarter speed to see what the brake does.

| Control | Action |
| --- | --- |
| Arrows, WASD, drawn buttons | Apply a control and start the clock |
| Start, Space | Coast from the start, pause or resume |
| R | Clear the current recording and return to the start |
| Comma, period | Back up or advance by one tick |
| Slider | Review any tick in the current recording |
| Take over here | Discard the remaining controls and continue by hand |
| Replay, Best run | Watch the current recording or your best solution |
| Save run, Blank game | Download one game file with or without the recording |

Green marks the current sensor. Gold marks a later one. Red guards end the run. Hold the controls together for diagonal motion. Changing playback speed gives you more time to react without changing the simulation or score. A new press during replay takes over immediately.

The game keeps the complete recording when you rewind. Save it before taking over if you want to compare two approaches. A replay of an unfinished run pauses at the final recorded tick. **Open .fga** accepts both finished and unfinished recordings. It starts at tick zero with **Watch** available.

The eight built-in games remember the best verified run for each table when the browser allows local storage. A run with more stars wins, then a higher score. Imported games have their own session and do not replace these records. **Games → Resume** returns to the last open table. Save a custom table before switching games.

## Make your own table

1. Open **Controls → Rail car** on the bench. Select **Circuit → Make game**.
2. Use a deadline of 720 ticks, a press limit of 10, a time target of 315 ticks and a press target of 2.
3. Choose **Trip** on Beam 03. Add a second goal with **Hold** on Zone 04 for 90 ticks.
4. Choose **Play in Arcade**. Try accelerating for half a second, coasting for half a second and braking for half a second.
5. Download **Blank game** for a friend and **Save run** for your solution. Each file includes the complete mechanism.

**To bench** opens the starting machine for editing. Undo restores the previous bench design. Make a fresh set of goals after changing a machine. You can also [wire your own buttons](workshop.md#drive-a-machine) to control any moving part.

## Play a recording

```sh
mise run run -- arcade games/tram.fga games/runs/tram.keys
mise run run -- arcade games/balance.fga games/runs/balance.keys --json
mise run run -- arcade games/swing.fga games/runs/swing.keys --csv
```

The optional .keys file replaces the recording embedded in the game. With no replacement the command plays the file as saved, including partial runs. CSV contains one row per tick. The first row is the initial state. The remaining rows show the active mask, press count, completed goals, next sensor, progress and target, blocked input, outcome, stars and score.

Open the speaker above the table to preview or save the complete recording, including future moves when you are watching from the start. Rendering leaves your position on the table unchanged. A goal plays a single note. A win sounds a major triad. An unsuccessful round ends with two close low notes. You can play every table with the sound off.

Use `mise run run -- score-wav games/tram.fga crossing.wav games/runs/tram.keys` to render the same [stereo track](acoustics.md#score-a-game) offline. Supply a fresh WAV filename and omit the keys file if your game already includes a run.

## The eight tables

| Game | Controls | To win |
| --- | --- | --- |
| [Last tram](../games/tram.fga) | Left and right jets | Cross the centre and hold the cart inside the right bay. Start braking before you arrive. |
| [Punch clock](../games/press.fga) | Hold down to drive, release to brake | Clear the first beam and let the ram settle at its left limit. |
| [Double shift](../games/twins.fga) | Left stops the upper car, right stops the lower one | Fire each brake once as its car enters the painted stop. |
| [Spring vault](../games/vault.fga) | Up and down jets | Dip below the lower gate, rise through the upper gate and settle in the middle. |
| [Bell tower](../games/swing.fga) | Left and right jets | Swing left, right and left through the inner gates. Avoid the outer pair. |
| [Air lock](../games/dock.fga) | Four jets | Lift through the slot, then slow the craft inside the dock. |
| [Skipjack](../games/hopper.fga) | Tap up for a kick | Bounce through three windows. The disc launches on its own. Tap when it returns to launch height. |
| [Tilting yard](../games/balance.fga) | Left and right tilt the rail | Send the wheel through both gates, then bring it back to the marked stop. Tilt back while it is still rolling right. |

The [reference runs](../games/runs) all earn three stars. Compare the tick of each press and release with your own recording.

## Write a game

This complete game fires a one-kilogram block through a gate with a single press.

```text
fulcrum 1 0
gravity 0 0
box 0 0 1 1 0 1 0 0
button 2
kick 1 1 1 0 0 0 2 0
beam 1 2 -1 2 1 -1
arcade 1 360 4 1 180
trip 2 1
play 1 121
keys 1 2
keys 4 0
```

Start with a machine with at least one button. After it write `arcade 1 DEADLINE BUDGET PAR_PRESSES PAR_TICKS`. Set a deadline from 1 to 14400 ticks and a budget of 1 to 1000 presses. Both targets must fit inside the limits. The third number counts individual presses. Holding a button costs nothing extra. Pressing two new buttons simultaneously costs two.

Add one to eight goals using `trip SENSOR COUNT` or `hold SENSOR TICKS`. Add `avoid SENSOR` lines for forbidden signals. Only the current goal advances, starting on the tick after its predecessor completed. Holds must be continuous. The same sensor cannot serve as both goal and guard.

Finish with a recording whose duration is at most the deadline. The whole game must fit in 65536 bytes. To distribute a new game without revealing your run, replace the entire recording with `play 1 0`.

## Check an entry

```sh
mise run run -- referee games/tram.fga my-run.fga --json
```

Every instruction before the recording must match the reference game, including number spellings. Spacing and blank lines may differ. If either file is invalid or the instructions differ, the referee reports an error. A valid entry can still lose or end before a verdict.

The referee rejects a press that would go over budget. It finishes that tick with the previous button levels and records loss code 7. A saturated solver also ends the run. Guard signals count before goals. A delivery on the final tick is valid.

A win earns a star plus one each for the press and time targets. The score starts at 1000, adds 500 times the unspent fraction of the press budget and 500 times the unused fraction of time. Round each bonus down separately.

`mise run test-arcade` measures goals from body poses and checks the score independently. It covers wins, losses, partial replays, restored batches, rejected edits and the native referee.
