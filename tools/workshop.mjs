import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { strict as assert } from "node:assert"

const read = path => readFileSync(path, "utf8")
const plans = Object.fromEntries(["feed","drawbridge","return","bell-crank","line-shaft","steelyard","shuttle","cutout","reader","indexer"].map(name => [name,read("examples/"+name+".fcm")]))
const wasm = readFileSync("build/fulcrum.wasm")
assert.deepEqual(WebAssembly.Module.imports(new WebAssembly.Module(wasm)), [])
const scripts = ["icons", "driver", "model", "drawing", "overlay", "charts", "inspector", "wiring", "sensors", "controls", "files", "shop"].map(file => read("web/"+file+".js"))
const bundle = [
    "(()=>{", '"use strict";',
    "const encoded="+JSON.stringify(wasm.toString("base64"))+";",
    "const examples="+JSON.stringify(plans)+";",
    ...scripts, "})()"
].join("\n")
assert(!bundle.includes("</script>"))
const html = read("web/index.html")
    .replace("@@CSS@@", () => read("web/shop.css"))
    .replace("@@GAME@@", () => bundle)
mkdirSync("build",{recursive:true})
writeFileSync("build/fulcrum.html", html)
console.log("Packed offline workshop in build/fulcrum.html ("+Buffer.byteLength(html)+" bytes)")
