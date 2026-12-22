from geometry import run
from math import isclose, pi
from random import Random
import json


def check(a, b):
    assert isclose(a, b, rel_tol=2e-8, abs_tol=2e-8), (a, b)


def collide(left, right, bounce, grip):
    reply = run("strike", *left, *right, bounce, grip, "--json")
    assert not reply.returncode, reply.stderr
    value = json.loads(reply.stdout)
    assert value["after"] <= value["before"] + 1e-8
    for point in value["impulse"]["rows"]:
        assert point["push"] >= 0
        assert abs(point["slide"]) <= point["push"] * grip + 1e-9
    return value


def head_on(rng):
    r, s = [rng.randrange(10, 160)/100 for _ in range(2)]
    a, b = [rng.randint(1, 10) for _ in range(2)]
    u, v = rng.randint(1, 12), -rng.randint(1, 10)
    e = rng.randrange(101)/100
    entry = collide(("disc", -r, 1, r, a, u, 1, 4), ("disc", s, 1, s, b, v, -2, -3), e, 0)
    m, n = pi*r*r*a, pi*s*s*b
    p, q = entry["a"]["v"]["x"], entry["b"]["v"]["x"]
    check(m*p+n*q, m*u+n*v)
    check(q-p, e*(u-v))
    check(entry["before"]-entry["after"], m*n/(2*(m+n))*(1-e*e)*(u-v)**2)
    check(entry["a"]["spin"], 4)
    check(entry["b"]["spin"], -3)


def glancing(rng):
    x = rng.randrange(-135, 136)/100
    v = rng.randrange(10, 200)/10
    e = rng.randrange(101)/100
    beam = ("box", 0, -0.5, 3, 1, 0, 3, 0, 0, 0)
    disc = ("disc", x, 0.4, 0.4, 6, 0, -v, 0)
    entry = collide(beam, disc, e, 0)
    m, n, inertia = 9, pi*0.16*6, 7.5
    impulse = v*(1+e)/(1/m+1/n+x*x/inertia)
    check(entry["a"]["spin"], -x*impulse/inertia)
    check(entry["a"]["v"]["y"], -impulse/m)
    check(entry["b"]["v"]["y"], -v+impulse/n)
    check(inertia*entry["a"]["spin"]+x*n*entry["b"]["v"]["y"], -v*x*n)


def skid(rng):
    vx = rng.randint(-7, 7)
    vy = -rng.randint(1, 7)
    radius = rng.randint(2, 10)/10
    spin = rng.randint(-6, 6)
    grip = rng.randrange(101)/100
    floor = ("box", 0, -1, 16, 2, 0, 0, 0, 0, 0)
    wheel = ("disc", 0, radius, radius, 1, vx, vy, spin)
    body = collide(floor, wheel, 0, grip)["b"]
    slip = vx+spin*radius
    change = min(-vy*grip, max(vy*grip, -slip/3))
    check(body["v"]["x"], vx+change)
    check(body["v"]["y"], 0)
    check(body["spin"], spin+2*change/radius)


rng = Random(7373)
for experiment in head_on, glancing, skid:
    for _ in range(24):
        experiment(rng)
print("72 impacts agree with momentum, restitution, beam response and wheel slip predictions.")
