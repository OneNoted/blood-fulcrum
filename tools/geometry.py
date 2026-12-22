from cmath import rect
from itertools import product
from math import radians
from random import Random
import json
import subprocess


def run(*arguments):
    return subprocess.run(["transfusion", "run", "--", *map(str, arguments)],
                          text=True, capture_output=True, timeout=8)


def corners(s):
    _, x, y, w, h, angle = s
    return [complex(x, y) + complex(i*w/2, j*h/2)*rect(1, radians(angle))
            for i, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]


def edges(s):
    p = corners(s)
    return list(zip(p, p[1:] + p[:1]))


def distance(p, segment):
    a, b = segment
    t = ((p-a) / (b-a)).real
    return abs(p - (a + min(1, max(0, t))*(b-a)))


def boundary(s, p):
    if s[0] == "disc":
        return abs(abs(p-complex(*s[1:3]))-s[3])
    return min(distance(p, e) for e in edges(s))


def inside(p, polygon):
    return all(((p-a)/(b-a)).imag >= 0 for a, b in edges(polygon))


def crosses(line, other):
    a, b = line
    c, d = other
    u, v = (c-a)/(b-a), (d-a)/(b-a)
    if (u.imag > 0) == (v.imag > 0):
        return False
    return 0 <= u.real - u.imag*(v.real-u.real)/(v.imag-u.imag) <= 1


def intersect(a, b):
    if b[0] == "disc" and a[0] != "disc":
        return intersect(b, a)
    if a[0] == "disc":
        p = complex(*a[1:3])
        if b[0] == "disc":
            return abs(p-complex(*b[1:3])) <= a[3] + b[3]
        return inside(p, b) or boundary(b, p) <= a[3]
    return (any(inside(p, b) for p in corners(a)) or any(inside(p, a) for p in corners(b))
            or any(crosses(e, f) for e, f in product(edges(a), edges(b))))


def point(record):
    return complex(record["x"], record["y"])


def check(a, b):
    response = run("contact", *a, *b, "--json")
    assert response.returncode == 0, response.stderr
    hit = json.loads(response.stdout)
    assert bool(hit["count"]) == intersect(a, b), (a, b, hit)
    if not hit["count"]:
        return 0
    n = point(hit["normal"])
    assert abs(abs(n)-1) < 1e-8
    for site in hit["sites"][:hit["count"]]:
        mid = point(site["at"])
        shift = site["depth"] * n / 2
        assert site["depth"] >= 0
        assert boundary(a, mid+shift) < 1e-7, (a, b, hit)
        assert boundary(b, mid-shift) < 1e-7, (a, b, hit)
    return hit["count"]


def main():
    rng = Random(84302)

    def shape(index):
        x, y, w, h, angle = [rng.randrange(lo, hi) / 1000 for lo, hi in
                             [(-1900, 1900), (-1900, 1900), (32, 3250), (32, 3250), (-180000, 180000)]]
        if index % 3:
            return ("box", x, y, w, h, angle)
        return ("disc", x, y, w/2)

    counts = [0, 0, 0]
    for i in range(108):
        counts[check(shape(i), shape(i//3))] += 1
    assert min(counts) >= 3
    for invalid in ("-1", "0", "nan", "0.4.3", "100001", "1.00000000001"):
        assert run("mass", "disc", 0, 0, invalid, 10).returncode == 2
    print(f"Checked {sum(counts)} pairs against edge intersections and distances, {counts[1]+2*counts[2]} sites on both surfaces.")


if __name__ == "__main__":
    main()
