from geometry import run
from csv import DictReader
from math import isclose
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
