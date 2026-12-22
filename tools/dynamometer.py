from csv import DictReader
from math import pi, sqrt
from geometry import run
from trajectory import close
import json


def dynamometer(name, inertia, settings):
    commands = ["dyno", name, 1, *(item for phase in settings for item in phase)]
    result = json.loads(run(*commands, "--json").stdout)
    data = list(DictReader(run(*commands, "--csv").stdout.splitlines()))
    tick = 0
    start = 0.0
    for phase, (n, goal, cap) in enumerate(settings):
        phase_start = start
        spin, errors, work, saturated = [], [], [], 0
        for _ in range(n):
            sample = data[tick]
            tick += 1
            assert int(sample["tick"]) == tick and int(sample["phase"]) == phase+1
            needed = 120*inertia*(goal-start)
            torque = min(cap, max(-cap, needed))
            now = start+torque/(120*inertia)
            mean = (start+now)/2
            spin.append(mean)
            errors.append((goal-now)**2)
            work.append(torque*mean)
            saturated += cap>0 and abs(needed)>=cap-1e-7
            for key, expected in zip(("speed", "torque", "power"), (now, torque, work[-1])):
                close(float(sample[key]), expected, 3e-5)
            start = now
        report = result["phases"][phase]
        assert report["ticks"] == n and report["limited"] == saturated
        close(report["turns"], sum(spin)/(240*pi), 1e-6)
        close(report["peak_power"], max(map(abs, work)), 1e-6)
        close(report["rms_error"], sqrt(sum(errors)/n), 1e-6)
        close(report["supplied"]-report["absorbed"], inertia*(start**2-phase_start**2)/2, 1e-6)
    assert tick == len(data) == result["summary"]["ticks"]
    return tick


count = dynamometer("drive", 2.5, [(240, 4, 5), (24, 0, 0), (180, -1.6, 10), (120, 0, 7)])
inertia = pi*(2.5*0.75**4+1.5**4/4)/2
count += dynamometer("gears", inertia, [(65, 5, 20), (100, 0, 25)])
for args in (("press", 4, 10, 4, 1), ("drive", 0), ("drive", 1, 0, 0, 8),
             ("drive", 1, 30, 2, -2), ("drive", 1, 1, 0, 2, 14400, 1, 2), ("drive", 1, 20, 1)):
    assert run("dyno", *args).returncode == 2

print(f"Verified {count} torque samples, coasting, reversal, brake work and six input errors.")
