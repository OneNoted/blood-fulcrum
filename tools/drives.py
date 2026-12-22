from cmath import rect
from math import sqrt, pi, sin, cos
from trajectory import trace, close
from geometry import run
import json


for i, (rotor,) in enumerate(trace("drive", 300)):
    close(rotor[5], min(4, i/60))
    close(rotor[0], 0)
    close(rotor[1], 3)

small = pi*0.75**4*2.5/2
large = pi*1.5**4/2
reflected = small + large/4
for i, (a, b) in enumerate(trace("gears", 155)):
    close(a[5], min(5, 20/reflected * i/120), 1e-6)
    close(a[2], -2*b[2])
    close(a[5], -2*b[5])

worst = 0
travel = []
for rotor, rod, ram in trace("press", 267):
    theta = rotor[2]
    reach = sqrt(3.2**2-(0.8*sin(theta))**2)
    target = -2 + 0.8*cos(theta) + reach
    worst = max(worst, abs(target-ram[0]))
    close(ram[1], 3)
    close(ram[2], 0)
    close(ram[5], 0)
    wrist = complex(rod[0], rod[1]) + rect(1.6, rod[2])
    assert abs(wrist - complex(ram[0], ram[1])) < 0.002
    travel.append(ram[0])
assert worst < 0.002, worst
assert max(travel)-min(travel) > 1.599

hub = pi*0.62**2*3
bar = 1.5*0.3*2
wheel = pi*0.42**2*5
mass = hub+bar+wheel
offset = (bar*0.6 + wheel*1.35)/mass
inertia = hub*0.62**2/2 + bar*((1.5**2+0.3**2)/12+0.6**2) + wheel*(0.42**2/2+1.35**2)
radius = 0
for (a,) in trace("eccentric", 198):
    centre = complex(a[0], a[1])
    shaft = centre-rect(offset,a[2])
    radius = max(radius, abs(shaft-complex(-0.2,3.3)))
    assert abs(a[5]) <= 4.0001
assert radius < 0.0001
data = json.loads(run("demo", "eccentric", 198, "--json").stdout)
close(data["totals"]["kinetic"], inertia*4**2/2, 0.001)
close(1/data["bodies"][0]["inv_mass"], mass)
assert abs(data["links"][0]["torque"]) <= 68

balls = trace("turnstile", 185)
assert any(frame[2][0] > 3 for frame in balls)
for frame in balls:
    close(frame[1][0], 0, 0.001)
    close(frame[1][1], 2.1, 0.001)
print(f"Verified capped acceleration, reflected inertia and revolutions. Peak crank error {worst:.6f} m over 268 poses.")
print(f"Compound moment {inertia:.6f} kg m², peak pivot drift {radius:.8f} m, turnstile contacts passed.")
