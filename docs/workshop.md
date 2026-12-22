# At the bench

Run `mise run workshop` with Node.js 22 or newer and open `build/fulcrum.html` directly in a modern browser. This one file contains the engine, drawings, controls and example plans. There is no server or network dependency.

## First test

The geared feed is already set up. The orange pinion turns the larger wheel in the opposite direction. A gold rod connects the crank to a sliding carriage. A return spring stretches and compresses on the right. With reduced motion enabled, the example opens paused during its second revolution.

1. Click **Run** or press Space. The lower trace shows the carriage’s horizontal position. It travels 1.8 m from one end of the stroke to the other.
2. Select the motor at the centre of the pinion. The gauge shows shaft speed. Click **Reverse** and observe the sign of the reading. The program rebuilds the mechanism at tick zero after an edit.
3. Click the signal name under the drawing, select **Motor 01** and **Power**, then **Show trace**. The drive can absorb power when the spring helps turn the pinion.
4. Drag the orange cursor on the plot to an earlier instant. The next Run starts a new branch of the recording. CSV downloads time and value for each sample currently on the plot.
5. Click the machine name at the top to open the library. Every thumbnail is drawn from its plan.

The recorder keeps the last eight seconds at four-tick intervals, plus the current pose and ticks with swept impacts. The left arrow moves to the previous recorded pose. The right arrow moves forward in the recording or advances one physics tick at its end. Home always returns to the original design. An instantaneous push updates the sample at its tick.

## Aim a disc

Open **High speed → Bank shot** in the library and press **A**. The first shot passes through a narrow gate on the far right. Try reaching it with fewer contacts.

![A launch preview showing a five-contact path through a one-way beam](bank.png)

Click or drag on the board to point the orange velocity arrow. Every metre between the disc centre and the pointer sets 5 m/s, up to 100 m/s. Use the Launch table fields to fine-tune speed, angle and spin. On a small screen, tap the speed readout to see these controls.

The dotted path predicts up to two seconds of play. Small rings are 0.1 s apart. Numbered discs show the centre at each rebound, orange points mark the contacts and the translucent disc shows the preview endpoint. Nearby labels can be omitted. The preview uses a copy of the complete machine including gravity, spinning surfaces, sensors and relay outputs. It stops early at the 256-point limit or a saturated tick.

Press Space or click **Launch** to save the settings in the plan and run. Escape cancels the preview. Launching enables [continuous flight](engine.md#continuous-flight). The Environment panel can also switch flight on and off. Flight follows free discs against fixed surfaces and each other. Choose an unlinked, moving disc with no extra shapes.

Click the impact count on the drawing. The log shows up to 32 recent collisions in reverse time order. Click a row to pause on its tick. A ring shows the contact point. The CSV button here saves every impact in the last eight seconds up to the playhead. The separate CSV under the graph saves just the selected signal. Rewinding and running again replaces the later history.

Try **Peg board** to land a disc in the centre pocket, **Carom** to strike a triangular cluster or **Echo** for a passage with multiple impacts per tick. Run `mise run test-shots` for trajectory, replay, download and touch checks.

## Build a rotor

Press **+** for an empty drawing. Pick Disc, drag from the centre to set the radius and release. Choose Box, enable **Join** above the bottom edge of the drawing, then drag a bar across one side of the wheel. Both shapes now form a single unbalanced body. Choose Motor and click the desired pivot. Press Run.

- A pin on one shape joins it to the fixed frame. Where two bodies overlap, a pin joins the two bodies instead. A motor placed on an existing pin drives that pin.
- Draw rods, springs and cables from one attachment to the other. An empty endpoint belongs to the frame. Use the Inspector to shorten a spring after placing it.
- Draw a slide from a moving body along its travel axis. Draw a gear coupling from one wheel to another. Bearings must be added separately.
- A shaft ratio relates angular speeds, even across a gap. Tangent pitch circles with compatible radii and a simple positive ratio show meshing teeth. The engine enforces the ratio through a joint. The teeth have no collision surfaces.
- Drag a part with Select at tick zero to reposition it. White handles resize a shape about its centre. Drag the orange handle to rotate its entire body. Snap follows nearby anchor points and the grid. Hold Shift to invert it.
- Select an item in **Parts** for access to hidden or overlapping shapes. Edit fields and press **Apply changes** or Enter. **Environment** changes gravity. The inspector button opens this panel on narrow screens.

## Test under load

After the clock starts, Select grips the point under the pointer with a damped spring. Pull off-centre to turn an object. Release to let it move under its own momentum. Push applies an impulse with magnitude 2 N·s per metre dragged. These gestures affect only the test. The plan retains the initial poses and velocities.

The **View** menu toggles the grid, instrument labels, contact markers, motion trails, velocity arrows and joint reactions. Contact markers show the last tick. Purple arrows show the force on the second body. The arrows are capped for readability. Read calibrated values from the inspector or trace. Thin objects at high speed can pass through each other between ticks.

## Wire a machine

![The cutout brakes the crank and records the load at the spring](circuit.png)

From the machine library choose **Automation**, then **Shuttle**. The box travels right at 3 m/s. Press **D** for the Circuit panel, then Run. After one second the centre crosses the right beam. Sensor S1 trips and relay R1 goes high. At the start of the next tick its kicker delivers −6 N·s. The box weighs 1 kg, so its horizontal speed changes by −6 m/s. Two seconds later it crosses S2 and the other kicker sends it back.

Try reducing the impulse. Select **Kicker 01**, click **Edit wiring** and change World X to −3. Press **Connect** and run it again. The carriage stops at the beam. A kicker fires once on a rising edge. Undo to restore the earlier design.

- **Beam** counts centre crossings. Drag from the round emitter toward the square receiver. Choose a direction or count both. **Zone** detects contact with a rectangle. Drag between opposite corners. Both watch all moving bodies by default. Change Watch to follow a particular body.
- **Timer** starts a pulse at a specified tick. Set its period and pulse width in ticks. **Load** monitors a joint. Set an upper threshold to trip and a lower one to reset.
- **Wire output** connects a sensor to a moving body or pin. Motors switch between two speed and torque settings. Jets push as long as a signal is high. Kickers strike once per rising edge. See [the logic table](plans.md#relay-circuits) to combine sensors or count, delay and extend pulses.
- Pick a beam or zone by its boundary. The **Circuit** list also selects hidden inputs and outputs. A selected relay draws a dotted wire from its physical sensor to the actuator. Removing a sensor or actuator removes the attached relays.

For a load-dependent circuit open **Cutout**. Watch the spring reading reach 38 N. The relay switches from drive to brake. Every two seconds a timer opens the latch for six ticks. If the switch stays high, the brake engages again.

**Event CSV** exports all transitions up to the cursor in the last eight seconds of recorded history. Returning to an old pose and running replaces the events after that pose. The inspector shows the ten latest entries, newest first. The graph and graph CSV include exact transitions for active, trips, output, rises and beam or timer readings. Other signals use the normal four-tick samples. For longer recordings, start a native run with `mise run run -- events @examples/shuttle.fcm 1800`.

## Play and share a work order

Press **O** or choose **Jobs**. The [job board](orders.md) offers ten design puzzles. Each ticket includes its own permitted stock, goals, hints and guard sensors. Use the goal strip to open the job panel on smaller screens. Make a new order from any free-build machine with sensors.

## Drive a machine

Open **Controls → Rail car** in the machine library. Hold **2** or the right button at the bottom of the drawing to accelerate. The car keeps rolling when you let go. Hold **1** to brake. It takes as long to brake as to speed up, since the two jets exert the same force. The drawn buttons correspond to keys 1 through 4 in left, right, up, down order.

Choose **Circuit → Add button** in any free build. The inspector lets you change its direction. Each direction can be connected once and can feed multiple relays. Select a button in Circuit, then **Wire output**. A kicker fires on the first rising edge. A jet keeps firing while held. A motor switch can alternate between a powered drive and a brake.

**Make game** uses the starting machine. Choose the [rules and targets](arcade.md#make-your-own-table), then test in Arcade. At the bench the arrow keys still step through the recorded motion. Inside Arcade they control the game.

## Record a machine

![The two bursts of a rail car's jets and the beam it crosses while coasting](sound.png)

Open the speaker by the clock. Sound starts off. **Live sound** plays the mechanism as it moves. Set the volume low, close the panel and start a run. At half speed you hear each impact an octave lower. **Preview** always plays at normal speed and **Save WAV** keeps the original levels.

Drag the pale line across the waveform to set the preview start. You can also focus the waveform with Tab and adjust it one tick at a time with the arrow keys. The right-hand readout measures time from the start of this clip. Moving the line leaves the simulation and the exported WAV unchanged.

Try the three machines in **Sound**.

- In **Carillon** a single disc passes through five beams, strikes a wall and plays the notes in reverse. Move one beam to change the rhythm.
- In **Polybeat** all three discs travel 5.2 metres between strikes. Every two seconds you hear four high strikes, three middle ones and two low ones. Change a disc's density to tune its pitch without changing the speed.
- In **Four hammers** tap 1 through 4 to play. The kicker lifts the hammer. The beam sounds when its centre passes the line. Let the hammer settle before striking it again. Hold several keys for a chord.

The workshop keeps up to eight seconds of simulated sound. Scrub back to trim the end. Continue from there to replace the rest, including any pulls, pushes or button changes. Resetting the design starts a new recording. Save the WAV before leaving the machine. Audio stays available for export if the browser blocks live playback.

In work orders a guard, a timeout and a successful delivery each end the run. The download includes another 0.4 seconds for the result to ring out. In [Arcade](arcade.md#play-a-recording) the speaker renders the entire recorded attempt.

## Save, share and restore

Open **Plan** to rename a design, edit its [instructions](plans.md), import a file, copy the text or download a `.fcm` file. Apply replaces the current design only after a successful parse. Undo and redo retain up to 100 design changes in this window. A local draft survives a reload if the browser provides storage for local files. Save a separate file before closing the page or changing devices. Neither a plan nor the draft contains the motion recording.

You can also run the exported design with `mise run run -- run my-machine.fcm 120`. For a trace at every tick use `mise run run -- scope @my-machine.fcm energy 0 600`. This includes transient peaks the interactive recorder may miss.

## Keyboard

| Keys | Action |
| --- | --- |
| Space, Home, End | Run or pause, rewind to design, go to latest recorded pose |
| Left, Right | Previous or next recorded pose, single step at end |
| V, H, J, D | Select, pan, push, circuit |
| B, C, G | Box, disc, ground |
| P, M, R, S, L, I, K | Pin, motor, rod, spring, cable, slide, gear |
| F, −, + | Fit the current machine, zoom out, zoom in |
| A | Aim a free disc in the workshop |
| Y | Open the arcade |
| 1, 2, 3, 4 | Left, right, up and down circuit buttons |
| O, N, Ctrl+S or ⌘S | Work orders, new machine, open plan editor |
| Ctrl+Z, Ctrl+Shift+Z | Undo and redo, also available with ⌘ |
| Delete, Escape, ? | Remove the selected component, return to Select, open help |

Tab moves between controls. Arrow keys nudge numeric fields. Shift multiplies a nudge by ten. You can build a design with the keyboard alone using the plan editor and inspect it through the parts list. For precise drawing, use a mouse or touch. Pinch or use the wheel to zoom. Alt-drag or the middle mouse button pans.

## Checks

`mise run test-workshop` uses a fresh, isolated headless Chromium profile. Set `CHROMIUM` to the executable if it is not called `chromium`. The test opens the file with network requests blocked, constructs mechanisms, compares a downloaded motor trace with the native engine, exercises the full library and checks multiple viewports. Add `-- --shots` to save local screenshots in `build/screens`.

`mise run test-circuit` builds an automatic reversal from a blank drawing, compares downloaded events to a native run, exercises mobile relay editing and checks the event window before and after a rewind.

`mise run test-cabinet` plays all eight games with keyboard and pointer input, tries the four jets with simultaneous touches, checks replay files in the native referee and builds a new game from an empty bench.

`mise run test-audio` compares downloaded stereo samples with the command line after a rewind, a change of controls and two arcade replays. It also checks a timed guard, live playback speed, mute, preview seeking and the phone layout. With Web Audio disabled it compares a silent free fall with a disc pulled into a wall by hand.
