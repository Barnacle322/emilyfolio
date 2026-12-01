// Project cards: dithered in ink + cream by default, the dots dissolve into full colour on hover.
// On touch screens (no hover) a card turns to colour while it sits in the middle of the screen.

const BAYER = (() => {
    let m = [[0, 2], [3, 1]];
    while (m.length < 8) {
        const n = m.length, o = [];
        for (let y = 0; y < n * 2; y++) {
            o.push([]);
            for (let x = 0; x < n * 2; x++) {
                o[y].push(m[y % n][x % n] * 4 + [[0, 2], [3, 1]][Math.floor(y / n)][Math.floor(x / n)]);
            }
        }
        m = o;
    }
    return m.map((r) => r.map((v) => (v + 0.5) / 64));
})();

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const canHover = matchMedia("(hover: hover)").matches;
const C = 3; // dot size in device pixels

export function initCardDither(card) {
    const cv = card.querySelector(".card-dither");
    const img = card.querySelector("img");
    if (!cv || !img) return;
    const ctx = cv.getContext("2d");
    let dither, colour, tiles, mask, mc, W = 0, H = 0;
    let p = 0, target = 0, raf = 0;

    function build() {
        const dpr = Math.min(devicePixelRatio, 2);
        W = cv.width = Math.round(cv.clientWidth * dpr);
        H = cv.height = Math.round(cv.clientHeight * dpr);
        if (!W || !H) return false;
        // cover-fit colour image
        colour = document.createElement("canvas");
        colour.width = W; colour.height = H;
        const cc = colour.getContext("2d");
        const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
        cc.drawImage(img, (W - img.naturalWidth * s) / 2, (H - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
        // dithered copy at dot resolution
        const w = Math.ceil(W / C), h = Math.ceil(H / C);
        const small = document.createElement("canvas");
        small.width = w; small.height = h;
        const sc = small.getContext("2d");
        sc.drawImage(colour, 0, 0, w, h);
        const d = sc.getImageData(0, 0, w, h), px = d.data;
        let lo = 255, hi = 0;
        for (let i = 0; i < px.length; i += 4) {
            const l = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
            lo = Math.min(lo, l); hi = Math.max(hi, l);
        }
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            const l = (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2] - lo) / Math.max(hi - lo, 1);
            const on = Math.pow(l, 1.1) > BAYER[y % 8][x % 8];
            px[i] = on ? 241 : 14; px[i + 1] = on ? 236 : 14; px[i + 2] = on ? 226 : 14; px[i + 3] = 255;
        }
        sc.putImageData(d, 0, 0);
        dither = document.createElement("canvas");
        dither.width = W; dither.height = H;
        const dc = dither.getContext("2d");
        dc.imageSmoothingEnabled = false;
        dc.drawImage(small, 0, 0, w * C, h * C);
        // 65 mask tiles: level k shows the dots whose Bayer value is under k/64
        tiles = Array.from({ length: 65 }, (_, k) => {
            const t = document.createElement("canvas");
            t.width = t.height = 8 * C;
            const tc = t.getContext("2d");
            for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (BAYER[y][x] < k / 64) tc.fillRect(x * C, y * C, C, C);
            return ctx.createPattern(t, "repeat");
        });
        mask = document.createElement("canvas");
        mask.width = W; mask.height = H;
        mc = mask.getContext("2d");
        return true;
    }

    function render() {
        if (!dither) return;
        const k = Math.round(p * 64);
        ctx.drawImage(dither, 0, 0);
        if (k > 0) {
            mc.globalCompositeOperation = "source-over";
            mc.clearRect(0, 0, W, H);
            mc.fillStyle = tiles[k];
            mc.fillRect(0, 0, W, H);
            mc.globalCompositeOperation = "source-in";
            mc.drawImage(colour, 0, 0);
            ctx.drawImage(mask, 0, 0);
        }
    }
    function tick() {
        p += (target - p) * (reduceMotion ? 1 : 0.14);
        if (Math.abs(target - p) < 0.01) p = target;
        render();
        raf = p !== target ? requestAnimationFrame(tick) : 0;
    }
    const go = (v) => {
        target = v;
        if (!raf) raf = requestAnimationFrame(tick);
    };

    function start() {
        if (!build()) return;
        render();
        cv.classList.add("ready");
        if (canHover) {
            card.addEventListener("pointerenter", () => go(1));
            card.addEventListener("pointerleave", () => go(0));
        } else {
            new IntersectionObserver(([e]) => go(e.isIntersecting ? 1 : 0), { rootMargin: "-35% 0px -35% 0px" }).observe(card);
        }
        card.addEventListener("focus", () => go(1));
        card.addEventListener("blur", () => go(0));
        let last = cv.clientWidth;
        new ResizeObserver(() => {
            if (Math.abs(cv.clientWidth - last) < 2) return;
            last = cv.clientWidth;
            if (build()) render();
        }).observe(cv);
    }

    // images are lazy, so build each card once its image has loaded
    if (img.complete && img.naturalWidth) start();
    else img.addEventListener("load", start, { once: true });
}
