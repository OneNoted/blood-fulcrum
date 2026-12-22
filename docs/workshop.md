# At the bench

Run `mise run workshop` with Node.js 22 or newer and open `build/fulcrum.html` directly in a modern browser. This one file contains the engine, drawings, controls and example plans. There is no server or network dependency.

## First test

The geared feed is already set up. The orange pinion turns the larger wheel in the opposite direction. A gold rod connects the crank to a sliding carriage. A return spring stretches and compresses on the right. With reduced motion enabled, the example opens paused during its second revolution.

1. Click **Run** or press Space. The lower trace shows the carriage’s horizontal position. It travels 1.8 m from one end of the stroke to the other.
2. Select the motor at the centre of the pinion. The gauge shows shaft speed. Click **Reverse** and observe the sign of the reading. The program rebuilds the mechanism at tick zero after an edit.
3. Click the signal name under the drawing, select **Motor 01** and **Power**, then **Show trace**. The drive can absorb power when the spring helps turn the pinion.
4. Drag the orange cursor on the plot to an earlier instant. The next Run starts a new branch of the recording. CSV downloads time and value for each sample currently on the plot.
5. Click the machine name at the top to open the library. Every thumbnail is drawn from its plan.

The recorder keeps the last eight seconds at four-tick intervals, plus the current pose. The left arrow moves to the previous recorded pose. The right arrow moves forward in the recording or advances one physics tick at its end. Home always returns to the original design. An instantaneous push updates the sample at its tick.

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

## Save, share and restore

Open **Plan** to rename a design, edit its [instructions](plans.md), import a file, copy the text or download a `.fcm` file. Apply replaces the current design only after a successful parse. Undo and redo retain up to 100 design changes in this window. A local draft survives a reload if the browser provides storage for local files. Save a separate file before closing the page or changing devices. Neither a plan nor the draft contains the motion recording.

You can also run the exported design with `mise run run -- run my-machine.fcm 120`. For a trace at every tick use `mise run run -- scope @my-machine.fcm energy 0 600`. This includes transient peaks the interactive recorder may miss.

## Keyboard

| Keys | Action |
| --- | --- |
| Space, Home, End | Run or pause, rewind to design, go to latest recorded pose |
| Left, Right | Previous or next recorded pose, single step at end |
| V, H, J | Select, pan, push |
| B, C, G | Box, disc, ground |
| P, M, R, S, L, I, K | Pin, motor, rod, spring, cable, slide, gear |
| F, −, + | Fit the current machine, zoom out, zoom in |
| N, Ctrl+S or ⌘S | New machine, open plan editor |
| Ctrl+Z, Ctrl+Shift+Z | Undo and redo, also available with ⌘ |
| Delete, Escape, ? | Remove the selected body or link, return to Select, open help |

Tab moves between controls. Arrow keys nudge numeric fields. Shift multiplies a nudge by ten. You can build a design with the keyboard alone using the plan editor and inspect it through the parts list. For precise drawing, use a mouse or touch. Pinch or use the wheel to zoom. Alt-drag or the middle mouse button pans.

## Checks

`mise run test-workshop` uses a fresh, isolated headless Chromium profile. Set `CHROMIUM` to the executable if it is not called `chromium`. The test opens the file with network requests blocked, constructs mechanisms, compares a downloaded motor trace with the native engine, exercises the full library and checks multiple viewports. Add `-- --shots` to save local screenshots in `build/screens`.
