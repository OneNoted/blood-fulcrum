from cmath import rect
from csv import DictReader
from math import cos, exp, pi, sin, sqrt
from geometry import run
import json


def trace(name, count):
    response = run("demo", name, count, "--csv")
    assert response.returncode == 0, response.stderr
    frames = [[] for _ in range(count+1)]
    for row in DictReader(response.stdout.splitlines()):
        p = complex(float(row["x"]), float(row["y"]))
        v = complex(float(row["vx"]), float(row["vy"]))
        frames[int(row["tick"])].append((p, v, float(row["angle"])))
    return frames


g = 9.81
pendulum = trace("pendulum", 600)
crossings = []
previous = pendulum[0][0][0].real
for i, ((p, v, _),) in enumerate(pendulum):
    assert abs(abs(p-4j)-2) < 1e-8
    if previous*p.real < 0:
        crossings.append((i-1 + previous/(previous-p.real))/120)
    previous = p.real

period = 2*pi*sqrt(2/g)*(1+(pi/30)**2/16)
assert len(crossings) == 4
for a, b in zip(crossings, crossings[2:]):
    assert abs(b-a-period) < 0.012, (b-a, period)

spring = trace("spring", 360)
d = sqrt(16-0.4**2)
errors = []
for i, ((p, v, _),) in enumerate(spring):
    t = i/120
    x = 1+exp(-0.4*t)*(cos(d*t)+0.4/d*sin(d*t))
    errors.append(abs(p-(x+2j)))
assert max(errors) < 0.019, max(errors)
assert abs(spring[-1][0][0].real-1) < 0.3

cable = trace("cable", 260)
for i, ((p, v, _),) in enumerate(cable):
    assert abs(p-(-1+5j)) <= 3.500001
    if i < 80:
        assert abs(p-(1+4.5j-0.5j*g*(i/120)**2)) < 1e-7
assert cable[-1][0][0].real < -1

chain = trace("chain", 110)
gap = 0
for frame in chain:
    last = -1+6j
    for i, (p, v, a) in enumerate(frame):
        left = p-rect(0.46, a)
        error = abs(left-last)
        gap = max(gap, error if i else error-1)
        last = p+rect(0.46, a)
assert gap < 0.009, gap

bridge = trace("bridge", 196)
error = 0
for frame in bridge:
    last = complex(-3.9, 2.6)
    for p, v, a in frame[:-1]:
        error = max(error, abs(p-rect(0.57, a)-last))
        last = p+rect(0.57, a)
    assert frame[-1][0].imag > 1.8
assert error < 0.018, error
assert bridge[-1][-1][0].real > 0
support = json.loads(run("demo", "bridge", 175, "--json").stdout)
assert support["contacts"] and len(support["links"]) == 8
assert support["links"][0]["force"]["x"] < 0 < support["links"][-1]["force"]["x"]
print(f"Pendulum period {crossings[2]-crossings[0]:.4f} s against {period:.4f} s, peak oscillator error {max(errors):.4f} m.")
print(f"Slack catch, chain and loaded bridge checked. Largest joint gaps {gap:.4f} and {error:.4f} m.")
