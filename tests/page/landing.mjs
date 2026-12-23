import { strict as assert } from "node:assert"
import { once } from "node:events"
import { existsSync, readFileSync, statSync } from "node:fs"
import { createServer } from "node:http"
import { extname, join } from "node:path"
import { filesIn } from "../program.mjs"
import { inGame } from "./browser.mjs"

const types = {
    ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".wasm": "application/wasm",
    ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2",
}
const site = createServer((request, response) => {
    const asked = join("build/site", new URL(request.url, "http://site").pathname.replace("/blood-fulcrum/", "/"))
    const path = existsSync(asked) && statSync(asked).isDirectory() ? join(asked, "index.html") : asked
    response.writeHead(existsSync(path) ? 200 : 404, { "content-type": types[extname(path)] ?? "text/plain" })
    response.end(existsSync(path) ? readFileSync(path) : "")
}).listen(0, "127.0.0.1")
await once(site, "listening")
const address = `http://127.0.0.1:${site.address().port}/blood-fulcrum/`

await inGame(async ({ command, evaluate, click, size }) => {
    const read = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).textContent.trim()`)
    const picture = id => evaluate(`document.getElementById("${id}").toDataURL()`)
    const run = async seconds => { for (let i = 0; i < seconds * 10; i++) await evaluate("pulse(100)") }
    const show = async id => {
        await evaluate(`document.getElementById("${id}").scrollIntoView({ behavior: "instant", block: "center" })`)
        await new Promise(resolve => setTimeout(resolve, 150))
        await run(.1)
    }
    const type = async text => {
        await evaluate(`source.value = ${JSON.stringify(text)}; source.dispatchEvent(new Event("input"))`)
        await run(.1)
    }

    async function machinesRun() {
        for (const name of ["feed", "turnstile", "bridge", "chain", "crank"]) {
            await click(`[data-machine=${name}]`)
            await show("hero")
            const before = await picture("hero")
            await run(.5)
            assert.notEqual(await picture("hero"), before, `${name} stands still`)
        }
        await click("#pause")
        const before = await picture("hero")
        await run(.5)
        assert.equal(await picture("hero"), before, "a paused machine moves")
        assert.match(await evaluate("take.href"), /workshop\/#name=Bell\+crank&plan=fulcrum/)
    }

    async function puzzleIsJudged() {
        for (const [stop, verdict] of [[1, /ran into the red line/], [2, /^Delivered after .* 3 of 3 stars/], [3, /No delivery/]]) {
            await click(`#stops button:nth-child(${stop})`)
            await show("parcel")
            await run(3.5)
            assert.match(await read("#verdict"), verdict)
        }
    }

    async function planIsRead() {
        await show("lever")
        assert.equal(await read("#tilt"), "The beam is level.")
        await click("#edits button")
        await run(1)
        assert.match(await read("#tilt"), /^The beam has turned/)
        await type("fulcrum 1 0\ndisc 0 0 x 1 0 0")
        assert.match(await read("#signature"), /^Line 2, column 10/)
        await type("fulcrum 1 0\n")
        assert.equal(await read("#tilt"), "There is nothing on the sheet yet.")
        await type("x".repeat(100000))
        assert.match(await read("#signature"), /65,536 bytes/)
    }

    async function linksLead() {
        const links = await evaluate("[...document.querySelectorAll('a[href],img[src]')].map(node => node.href || node.src)")
        const own = links.filter(link => link.startsWith(address))
        for (const link of own) assert.equal((await fetch(link)).status, 200, link)
        for (const [kind, names] of [["order", filesIn("orders", ".fjo")], ["game", filesIn("games", ".fga")]]) {
            const linked = own.filter(link => link.includes(`#${kind}=`)).map(link => link.split("=")[1])
            assert.deepEqual(linked.sort(), names, `a link to every ${kind}`)
        }
    }

    async function layoutsFit() {
        for (const [width, height] of [[1920, 1080], [1280, 800], [768, 1024], [390, 844], [320, 568]]) {
            await size(width, height)
            assert(await evaluate("document.documentElement.scrollWidth<=innerWidth"), `${width} by ${height} scrolls sideways`)
        }
    }

    await evaluate("pulse()")
    assert.equal(await read("#pause"), "Run")
    await machinesRun()
    await puzzleIsJudged()
    await planIsRead()
    await linksLead()
    await layoutsFit()
    console.log("The landing page runs 5 machines, judges the first puzzle, reads a plan and links to every order and game")
}, { manualClock: true, address })
site.close()
