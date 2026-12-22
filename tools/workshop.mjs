import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { strict as assert } from "node:assert"

const read = path => readFileSync(path, "utf8")
const plans = Object.fromEntries(["feed","drawbridge","return","bell-crank","line-shaft","steelyard","shuttle","cutout","reader","indexer","bank","peg","carom","echo","cart","vector","clutch","carillon","polybeat","hammers"].map(name => [name,read("examples/"+name+".fcm")]))
const orders=Object.fromEntries(readdirSync("orders").filter(name=>name.endsWith(".fjo")).map(file=>[file.slice(0,-4),read("orders/"+file)]))
const games=Object.fromEntries(readdirSync("games").filter(file=>file.endsWith(".fga")).map(file=>[file.slice(0,-4),read("games/"+file)]))
const wasm = readFileSync("build/fulcrum.wasm")
assert.deepEqual(WebAssembly.Module.imports(new WebAssembly.Module(wasm)), [])
const scripts = ["icons", "driver", "model", "drawing", "overlay", "charts", "inspector", "wiring", "sensors", "controls", "files", "orders", "jobs", "author", "shots", "pads", "arcade", "cabinet", "audio", "shop"].map(file => read("web/"+file+".js"))
const bundle = [
    "(()=>{", '"use strict";',
    "const encoded="+JSON.stringify(wasm.toString("base64"))+";",
    "const examples="+JSON.stringify(plans)+";",
    "const orders="+JSON.stringify(orders)+";",
    "const games="+JSON.stringify(games)+";",
    ...scripts, "})()"
].join("\n")
assert(!bundle.includes("</script>"))
const html = read("web/index.html")
    .replace("@@CSS@@", () => read("web/shop.css")+read("web/jobs.css")+read("web/shots.css")+read("web/arcade.css")+read("web/audio.css"))
    .replace("@@GAME@@", () => bundle)
mkdirSync("build",{recursive:true})
writeFileSync("build/fulcrum.html", html)
console.log("Packed offline workshop in build/fulcrum.html ("+Buffer.byteLength(html)+" bytes)")
