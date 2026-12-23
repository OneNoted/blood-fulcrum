import { strict as assert } from "node:assert"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { filesIn, native, nativeJson, read as readFile } from "../program.mjs"
import { inGame } from "./browser.mjs"
import { gestures } from "./gestures.mjs"

const arrows = [["ArrowLeft", 37], ["ArrowRight", 39], ["ArrowUp", 38], ["ArrowDown", 40]]
const sizes = [[1440, 900], [1200, 700], [860, 650], [768, 1024], [640, 640], [393, 852], [360, 740], [320, 568]]

await inGame(async app => {
    const { command, evaluate, key, folder } = app
    const {
        read, pulse, ticks, view, press, put, draw, current, plan, apply, startDownloads, download, downloadBytes, saveShot,
    } = gestures(app)
    const advance = count => ticks(count * 1000 / 120)
    const seconds = count => count * 1000 / 120
    const close = async dialog => {
        await evaluate(`void(window.closing=new Promise(done=>document.querySelector("${dialog}").addEventListener("close",done,{once:true})))`)
        await press(`${dialog} [data-close]`)
        await evaluate("window.closing.then(()=>true)")
        await pulse()
    }

    async function benchDraws() {
        await press("#new")
        await draw("disc", 0, 1, .5, 1)
        assert.match(await plan(), /^disc 0 1 /m)
        const drawn = await plan()
        await press("#undo")
        assert.doesNotMatch(await plan(), /^disc/m)
        await press("#redo")
        assert.equal(await plan(), drawn)
    }

    async function machinesRun() {
        for (const name of filesIn("examples", ".fcm")) {
            await apply(readFile(`examples/${name}.fcm`), name)
            await press("#play")
            await ticks(seconds(60))
            await press("#play")
            assert.equal(await current(), 60, name)
        }
    }

    async function ordersDeliver() {
        for (const name of filesIn("orders", ".fjo")) {
            const [order, answer] = [`orders/${name}.fjo`, `orders/answers/${name}.txt`]
            const verdict = nativeJson("judge", order, answer)
            await apply(readFile(order) + readFile(answer), name)
            await press("#play")
            await ticks(seconds(verdict.tick + 12))
            assert.equal(await read("#outcome strong"), "Delivered", name)
            assert.equal(await evaluate("document.querySelectorAll('#outcome .won').length"), verdict.stars, name)
            assert.equal(await current(), verdict.tick, name)
        }
    }

    async function gamesWin() {
        await key("y")
        await pulse()
        for (const name of filesIn("games", ".fga")) {
            const [game, tape] = [`games/${name}.fga`, `games/runs/${name}.keys`]
            const verdict = nativeJson("arcade", game, tape)
            const [[, duration], ...changes] = readFile(tape).trim().split("\n").map(row => row.split(" ").slice(1).map(Number))
            await press(`[data-game=${name}]`)
            const title = (await read("#arcadeTitle")).toLowerCase().replaceAll(" ", "-")
            await press("#gamePlay")
            let [time, held] = [0, 0]
            for (const [at, mask] of [...changes, [duration + 13, 0]]) {
                await advance(at - 1 - time)
                time = at - 1
                await hold(mask, held)
                held = mask
            }
            assert.equal(await read("#gameStatus"), "Personal best", name)
            assert.equal(await read("#gameBest"), `${verdict.score} pts`, name)
            await press("#saveRun")
            await download(`${title}-run.fga`)
            assert.deepEqual(nativeJson("referee", game, join(folder, `${title}-run.fga`)), verdict, name)
            await press("#toShelf")
        }
        assert.equal(await read("#arcadeTotal"), "24 / 24")
        await saveShot("arcade")
        await close("#arcade")
    }

    async function hold(mask, before) {
        for (let i = 0; i < 4; i++) {
            if (!((mask ^ before) & 1 << i)) continue
            const [name, code] = arrows[i]
            await command("Input.dispatchKeyEvent", { type: mask & 1 << i ? "rawKeyDown" : "keyUp", key: name, windowsVirtualKeyCode: code })
        }
    }

    async function soundMatches() {
        const reference = join(folder, "reference.wav")
        native("wav", "drive", 360, reference)
        await apply("fulcrum 1 12\n", "Spindle")
        await press("#speaker")
        await press("#monitor")
        await close("#soundDesk")
        await press("#play")
        await ticks(3000)
        await press("#play")
        await press("#speaker")
        await press("#saveAudio")
        const saved = await downloadBytes("spindle.wav", 44 + 800 * 360)
        assert.equal(saved.compare(readFileSync(reference)), 0, "the page and the program render different sound")
        await close("#soundDesk")
    }

    async function layoutsFit() {
        for (const [width, height] of sizes) {
            await view(width, height)
            assert(await evaluate("document.body.scrollWidth<=innerWidth"), `${width} by ${height} scrolls sideways`)
            assert(await evaluate("document.querySelector('#bench').getBoundingClientRect().height>130"), `${width} by ${height}`)
        }
        await view(...sizes[0])
    }

    await pulse()
    await startDownloads()
    await saveShot("workshop")
    await benchDraws()
    await machinesRun()
    await ordersDeliver()
    await gamesWin()
    await soundMatches()
    await layoutsFit()
    console.log("The page draws, runs 20 machines, delivers 10 orders, wins 8 games and renders the same sound as the program")
}, { manualClock: true })
