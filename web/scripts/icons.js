const $ = id => document.getElementById(id)
const glyphs = {
    quiet:"M3 9h4l5-4v14l-5-4H3zM16 10l5 5m-5 0 5-5",
    sound:"M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14",
    arcade:"M3 9h18v6l-3 5-5-4h-2l-5 4-3-5zM6 12.5h4M8 10.5v4M15 13.5h.2M18 11h.2M8 5h8M12 5v4",
    button:"M3 15h18v5H3zM6 11V8c0-5 12-5 12 0v3H6zM9 11v4m6-4v4",
    job:"M9 5H5v16h14V5h-4M9 3h6v4H9zM8 12l2 2 5-4M8 17h8",
    star:"M12 2l3.1 6.4 7 .9-5.1 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5.1-5 7-.9z",
    lock:"M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3",
    wire:"M7 6h6a4 4 0 0 1 4 4v5M5 8a2 2 0 1 1 0-4 2 2 0 1 1 0 4M19 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0M5 12v6h6",
    beam:"M3 6h4v12H3zM17 6h4v12h-4zM8 12h2m4 0h2",
    zone:"M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5M9 10h6v4H9z",
    timer:"M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 6V3M9 2h6m-3 8v4l3 2",
    limit:"M3 18h18M6 15a7 7 0 1 1 12 0M12 12l4-4",
    select:"M4 3l16 9-7 1.5L9 21z",
    pan:"M8 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v6c0 4-2.5 6-7 6-3 0-5-1-7-4l-3-5c-1-2 1-3 3-1l2 2",
    disc:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0zm-9 0h.01M12 12l6-6",
    box:"M3 5h18v14H3zM6 16h.01",
    ground:"M2 9h20M3 12v4l4-4M7 16l4-4m0 4 4-4m0 4 4-4m0 4 2-2",
    pin:"M3 20h18M5 17l3-9a4 4 0 0 1 8 0l3 9zM14 9a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
    motor:"M14 2 6 14h6l-2 8 8-12h-6z",
    rod:"M8 18 18 8M7.5 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0m15-10a3 3 0 1 1-6 0 3 3 0 0 1 6 0M6 14 16 4",
    spring:"M2 12h3l2-7 3 14 3-14 3 14 2-7h4",
    cable:"M4 8c0 14 16 14 16 0M6 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0m16 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
    guide:"M2 5h20M2 19h20M7 8h10v8H7zM2 12h2m16 0h2",
    gear:"M10 2h4l.5 3 2 .8 2.5-1.6 2 3-2 2 .7 2 2.3.8-.5 3.5-2.8-.1-1 1.8.8 2.4-3 1.8-1.7-2-2 .2-1.8 2.2-3-1.6.7-2.6-1.1-1.7-2.8.3L2 12.5l2.8-1 .6-2-2-1.9 1.9-3.1L8 5.9l1.8-.7zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
    push:"M4 17l14-12M10 5h8v8M4 5 7 8M2 10l3 1M9 18l1 4m4-8 4 4",
    shelf:"M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v6H3zM14 15h7v6h-7z",
    play:"M7 4 20 12 7 20z",
    pause:"M6 5h3v14H6zM15 5h3v14h-3z",
    step:"M5 5 15 12 5 19zM19 5v14",
    previous:"M19 5 9 12l10 7zM5 5v14",
    reset:"M4 10a8 8 0 1 1 1 7M4 4v6h6",
    undo:"M4 11h11a5 5 0 0 1 0 10h-3M9 5l-6 6 6 6",
    redo:"M20 11H9a5 5 0 0 0 0 10h3M15 5l6 6-6 6",
    help:"M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0zM9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.01",
    plus:"M12 4v16M4 12h16",
    minus:"M4 12h16",
    down:"M6 9l6 6 6-6",
    right:"M9 6l6 6-6 6",
    close:"M5 5l14 14m0-14L5 19",
    settings:"M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m8 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
    inspect:"M3 4h18v16H3zM13 4v16M16 8h2m-2 4h2",
    download:"M12 3v12M7 10l5 5 5-5M4 15v5h16v-5",
    copy:"M8 8h12v13H8zM15 5V3H4v13h1",
    folder:"M3 5h7l3 3h8v12H3zM3 10h18",
    file:"M5 3h10l4 4v14H5zM14 3v5h5M9 12h6m-6 4h6",
    snap:"M4 5v9a8 8 0 0 0 16 0V5h-5v9a3 3 0 0 1-6 0V5zM4 10h5m6 0h5",
    layers:"M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5",
    fit:"M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6M8 9h8v6H8z",
    reverse:"M3 8h18l-5-5m5 13H3l5 5",
    trash:"M4 6h16M9 6V3h6v3m-9 0 1 15h10l1-15m-8 4v7m4-7v7",
    attach:"M10 14l4-4m-5 1 5-5a4 4 0 0 1 6 6l-4 4M8 8l-4 4a4 4 0 0 0 6 6l5-5",
    trace:"M2 15h5l4-10 4 14 3-6h4",
    check:"M4 13l5 5L20 6",
    edit:"M14 5l5 5M3 21l5-1L21 7l-4-4L4 16z",
}
function icon(name) {
    return `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="${["play","pause"].includes(name)?"currentColor":"none"}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[name]}"/></svg>`
}
function icons(root=document) {
    for(const node of root.querySelectorAll("[data-icon]")) {
        node.innerHTML=icon(node.dataset.icon)
        if(node.title) node.setAttribute("aria-label",node.title)
    }
}
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi))
const pair=(n)=>String(n).padStart(2,"0")
const fix=(value,digits=2)=>Number(value.toFixed(digits))
function number(value) {
    const v=Math.abs(value)
    return v>=100000?value.toExponential(2):fix(value,v>=100?1:3).toString()
}
function numberLabel(value) {
    if(Math.abs(value)<.005) return "0.00"
    if(Math.abs(value)>=10000) return value.toExponential(1)
    if(Math.abs(value)>=1000) return value.toFixed(0)
    return value.toFixed(Math.abs(value)>=100?1:2)
}
const join=(word,...args)=>[word,...args.map(n=>n.toFixed(7).replace(/\.?0+$/,"").replace(/^-0$/,"0"))].join(" ")
const bodyAt=id=>16+8*(id-1)
const partAt=id=>400+16*(id-1)
const linkAt=id=>1680+26*(id-1)
const sensorAt=id=>5248+24*(id-1)
const relayAt=id=>5824+16*(id-1)
const TAU=Math.PI*2
const DEG=180/Math.PI
