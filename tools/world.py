from geometry import run
from csv import DictReader
from math import cos, sin, radians, pi, isclose
import json


def close(a, b, tol=1e-8):
    assert isclose(a, b, abs_tol=tol, rel_tol=tol), (a, b)


def trace(name, count):
    response = run("demo", name, count, "--csv")
    assert response.returncode == 0, response.stderr
    rows = list(DictReader(response.stdout.splitlines()))
    number = max(int(row["id"]) for row in rows)
    assert len(rows) == number * (count+1)
    frames = [[] for _ in range(count+1)]
    for row in rows:
        t = int(row["tick"])
        assert len(frames[t]) + 1 == int(row["id"])
        frames[t].append([float(row[k]) for k in ("x", "y", "angle", "vx", "vy", "spin")])
    final = json.loads(run("demo", name, count, "--json").stdout)
    assert final["tick"] == count and final["omitted"] == 0
    for b, r in zip(final["bodies"], frames[-1], strict=True):
        values = [b["at"]["x"], b["at"]["y"], b["angle"], b["v"]["x"], b["v"]["y"], b["spin"]]
        for x, y in zip(values, r):
            close(x, y)
    return frames


g = 9.81
for i, (body,) in enumerate(trace("throw", 204)):
    t = i/120
    for measured, expected in zip(body, [-4+4*t, 3+6*t-g*t*t/2, -2*t, 4, 6-g*t, -2]):
        close(measured, expected)

for i, (a, b) in enumerate(trace("exchange", 154)):
    t = i/120
    close(a[0], -2+4*t if i<=60 else 2-4*t)
    close(b[0], 2-2*t if i<=60 else 2*t)
    close(a[3]+2*b[3], 0)
    close(a[3]**2+2*b[3]**2, 24)
    assert b[0]-a[0] >= 1-1e-8

bounced = 0
last = 0
for i, (floor, ball) in enumerate(trace("bounce", 400)):
    close(ball[0], -4+i/60)
    if ball[4] > 0 >= last:
        if bounced == 0:
            assert i-1 < (6/g)**0.5 * 120 <= i
        close(ball[4], -0.7*(last-g/120))
        bounced += 1
    last = ball[4]
assert bounced >= 3

slope = radians(20)
a = 2*g*sin(slope)/3
for i, (ramp, wheel) in enumerate(trace("ramp", 234)):
    t = i/120
    x, y, angle, vx, vy, spin = wheel
    travel = x*cos(slope) - (y-3)*sin(slope) + 5
    height = x*sin(slope) + (y-3)*cos(slope)
    speed = vx*cos(slope) - vy*sin(slope)
    close(height, 0.66, 0.001)
    close(travel, a*t*t/2, 0.012)
    close(speed, a*t, 0.002)
    close(-0.5*spin, speed, 0.002)

for frame in trace("tower", 105):
    for i, block in enumerate(frame[1:]):
        close(block[1], i+0.5, 0.001)
        close(block[2], 0)
        assert abs(block[4]) < 0.002

for i, balls in enumerate(trace("rack", 162)):
    mass = pi*0.35**2
    close(sum(b[3]*mass for b in balls), 8*mass)
    close(sum(b[4]*mass for b in balls), 0)
    close(sum(b[0] for b in balls), -4 + 0.62*8 + i/15)
    assert sum(b[3]**2+b[4]**2 for b in balls) <= 64.000001

for args in (("bad", 10), ("tower", 15000), ("throw", -5), ("rack", 5, "--slow")):
    assert run("demo", *args).returncode == 2

print(f"Verified six trajectories against projectile motion, elastic exchange, {bounced} rebounds, rolling, load support and centre of mass.")
