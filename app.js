"use strict";

const $ = (s) => document.querySelector(s);

const sug = $("#sug");

let tm;

const hide = () => {
    sug.hidden = true;
};

function showList(items, note) {
    sug.innerHTML =
        (note ? `<small>${note}</small>` : "") +
        items
            .map(
                (p, i) =>
                    `<button type="button" data-i="${i}">${p.name}<small style="padding:0">${[
                        p.admin1 || p.admin,
                        p.country
                    ].filter(Boolean).join(", ")}</small></button>`
            )
            .join("");

    sug.hidden = !sug.innerHTML;
    sug._items = items;
}
const ST = (k, d) => {
    try {
        const v = JSON.parse(localStorage.getItem(k));
        return v == null ? d : v;
    } catch {
        return d;
    }
};
const SV = (k, v) => {
    try {
        localStorage.setItem(k, JSON.stringify(v));
    } catch { }
};
const FC = "https://api.open-meteo.com/v1/forecast",
    GEO = "https://geocoding-api.open-meteo.com/v1/search",
    AQU = "https://air-quality-api.open-meteo.com/v1/air-quality";
const U = ST("aw_u", { t: "c", w: "kmh" });
let saved = ST("aw_s", []),
    recent = ST("aw_r", []),
    P = null,
    D = null,
    AQ = null,
    clockT = null;
const rm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const img = (id) =>
    `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1920&q=70`;
const BG = {
    clear: img("1507525428034-b723cf961d3e"),
    cloud: img("1534088568595-a066f410bcda"),
    rain: img("1428592953211-077101b2021b"),
    storm: img("1429552077091-836152271555"),
    snow: img("1478265409131-1f65c88f965c"),
    fog: img("1485236715568-ddc5ee6ca227"),
    night: img("1419242902214-272b3f66ee7a"),
};
const j = async (u) => {
    const r = await fetch(u);
    if (!r.ok) throw Error("HTTP " + r.status);
    return r.json();
};
const toast = (m) => {
    const t = $("#toast");
    t.textContent = m;
    t.classList.add("on");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove("on"), 3200);
};

/* ---------- helpers ---------- */
const wx = (c) =>
    c <= 1
        ? { k: "clear", l: c ? "Mainly clear" : "Clear sky" }
        : c <= 3
            ? { k: "cloud", l: c == 2 ? "Partly cloudy" : "Overcast" }
            : c <= 48
                ? { k: "fog", l: "Fog" }
                : c <= 57
                    ? { k: "rain", l: "Drizzle" }
                    : c <= 67
                        ? { k: "rain", l: "Rain" }
                        : c <= 77
                            ? { k: "snow", l: "Snow" }
                            : c <= 82
                                ? { k: "rain", l: "Rain showers" }
                                : c <= 86
                                    ? { k: "snow", l: "Snow showers" }
                                    : { k: "storm", l: "Thunderstorm" };
const T = (c) => Math.round(U.t === "f" ? c * 1.8 + 32 : c) + "°";
const W = (k) => {
    const v = U.w === "mph" ? k * 0.621371 : U.w === "ms" ? k / 3.6 : k;
    return (
        v.toFixed(U.w === "ms" ? 1 : 0) +
        " " +
        { kmh: "km/h", mph: "mph", ms: "m/s" }[U.w]
    );
};
const dir = (d) =>
    ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(d / 45) % 8];
const hm = (s) => s.slice(11, 16);
const sunP =
    '<circle cx="32" cy="32" r="11" fill="#FFD27A"/><g stroke="#FFD27A" stroke-width="3" stroke-linecap="round">' +
    [0, 45, 90, 135, 180, 225, 270, 315]
        .map(
            (a) =>
                `<line x1="32" y1="9" x2="32" y2="15" transform="rotate(${a} 32 32)"/>`,
        )
        .join("") +
    "</g>";
const cloudP =
    '<path d="M20 46a10 10 0 0 1 1-20 13 13 0 0 1 25 3 8.500 8.500 0 0 1-1 17z" fill="#F5F8FF"/>';
const moonP =
    '<path d="M38 8a20 20 0 1 0 14 32A16 16 0 0 1 38 8z" fill="#C4B8FF"/>';
function ic(k, day = true, code = 0) {
    let b = "";
    if (k === "clear") b = day ? sunP : moonP;
    else if (k === "cloud")
        b =
            (code === 2
                ? day
                    ? '<g transform="translate(-10 -12) scale(.85)">' + sunP + "</g>"
                    : '<g transform="translate(-6 -8) scale(.8)">' + moonP + "</g>"
                : "") + cloudP;
    else if (k === "fog")
        b =
            cloudP +
            '<g stroke="#9AAAC3" stroke-width="3" stroke-linecap="round"><line x1="14" y1="52" x2="50" y2="52"/><line x1="20" y1="58" x2="44" y2="58"/></g>';
    else if (k === "rain")
        b =
            cloudP +
            '<g stroke="#5CE1E6" stroke-width="3" stroke-linecap="round"><line x1="24" y1="50" x2="21" y2="58"/><line x1="33" y1="50" x2="30" y2="58"/><line x1="42" y1="50" x2="39" y2="58"/></g>';
    else if (k === "snow")
        b =
            cloudP +
            '<g fill="#C4B8FF"><circle cx="23" cy="54" r="2.500"/><circle cx="33" cy="58" r="2.500"/><circle cx="43" cy="54" r="2.500"/></g>';
    else
        b =
            '<path d="M20 44a10 10 0 0 1 1-20 13 13 0 0 1 25 3 8.500 8.500 0 0 1-1 17z" fill="#9AAAC3"/><polygon points="34,42 26,54 32,54 29,63 40,48 34,48" fill="#FFD27A"/>';
    return `<svg class="ic" viewBox="0 0 64 64" aria-hidden="true">${b}</svg>`;
}

/* ---------- background photo crossfade ---------- */
let bgOn = "A",
    bgCur = "";
function setBg(k) {
    if (k === bgCur) return;
    bgCur = k;
    const im = new Image();
    im.onload = () => {
        const nx = bgOn === "A" ? "B" : "A";
        $("#bg" + nx).style.backgroundImage = `url(${BG[k]})`;
        $("#bg" + nx).classList.add("on");
        $("#bg" + bgOn).classList.remove("on");
        bgOn = nx;
    };
    im.onerror = () => {
        bgCur = "";
    };
    im.src = BG[k];
}
setTimeout(
    () =>
        Object.values(BG).forEach((u) => {
            new Image().src = u;
        }),
    4000,
);

/* ---------- canvas weather effects ---------- */
const cv = $("#fx"),
    cx = cv.getContext("2d");
let mode = "none",
    ps = [];
function size() {
    cv.width = innerWidth;
    cv.height = innerHeight;
    fxInit(mode);
}
function fxInit(m) {
    mode = m;
    let n = 0;
    if (!rm)
        n =
            m === "rain" || m === "storm"
                ? innerWidth < 700
                    ? 90
                    : 180
                : m === "snow"
                    ? 110
                    : m === "stars"
                        ? 120
                        : 0;
    else if (m === "stars") n = 80;
    ps = Array.from({ length: n }, () => ({
        x: Math.random() * cv.width,
        y: Math.random() * cv.height,
        s: Math.random(),
        t: Math.random() * 6,
    }));
}
function frame() {
    cx.clearRect(0, 0, cv.width, cv.height);
    for (const p of ps) {
        if (mode === "rain" || mode === "storm") {
            cx.strokeStyle = "rgba(196,225,255,.38)";
            cx.lineWidth = 1;
            cx.beginPath();
            cx.moveTo(p.x, p.y);
            cx.lineTo(p.x - 3, p.y + 12 + p.s * 10);
            cx.stroke();
            p.y += 14 + p.s * 12;
            p.x -= 2;
            if (p.y > cv.height) {
                p.y = -20;
                p.x = Math.random() * cv.width + 40;
            }
        } else if (mode === "snow") {
            cx.fillStyle = "rgba(245,248,255,.8)";
            cx.beginPath();
            cx.arc(p.x, p.y, 1.2 + p.s * 2.4, 0, 7);
            cx.fill();
            p.t += 0.02;
            p.y += 0.7 + p.s * 1.3;
            p.x += Math.sin(p.t) * 0.5;
            if (p.y > cv.height) {
                p.y = -6;
                p.x = Math.random() * cv.width;
            }
        } else if (mode === "stars") {
            if (!rm) p.t += 0.02;
            cx.fillStyle = `rgba(245,248,255,${0.25 + 0.6 * Math.abs(Math.sin(p.t))})`;
            cx.beginPath();
            cx.arc(p.x, p.y * 0.7, 0.6 + p.s * 1.2, 0, 7);
            cx.fill();
        }
    }
    requestAnimationFrame(frame);
}
addEventListener("resize", size);
size();
frame();
setInterval(() => {
    if (document.body.dataset.w === "storm" && !rm && Math.random() > 0.45) {
        const f = $("#flash");
        f.classList.remove("go");
        void f.offsetWidth;
        f.classList.add("go");
    }
}, 5000);

/* ---------- loading ---------- */
async function load(p) {
    P = p;
    document.body.classList.add("loading");
    try {
        const f = `${FC}?latitude=${p.lat}&longitude=${p.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m&hourly=temperature_2m,weather_code,precipitation_probability,visibility,uv_index,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max&timezone=auto&forecast_days=7`;
        const [d, a] = await Promise.all([
            j(f),
            j(
                `${AQU}?latitude=${p.lat}&longitude=${p.lon}&current=us_aqi,pm2_5,pm10`,
            ).catch(() => null),
        ]);
        D = d;
        AQ = a;
        render();
    } catch (e) {
        toast(
            navigator.onLine
                ? "Could not load weather (" + e.message + "). Try Refresh."
                : "You are offline. Reconnect and press Refresh.",
        );
    } finally {
        document.body.classList.remove("loading");
    }
    renderSaved();
}
function render() {
    const c = D.current,
        h = D.hourly,
        d = D.daily,
        w = wx(c.weather_code),
        night = !c.is_day;
    const hi = Math.max(0, h.time.indexOf(c.time.slice(0, 13) + ":00"));
    document.body.dataset.w = w.k;
    document.body.dataset.n = night ? 1 : 0;
    setBg(night && (w.k === "clear" || w.k === "cloud") ? "night" : w.k);
    fxInit(
        w.k === "rain" || w.k === "storm" || w.k === "snow"
            ? w.k
            : night && w.k !== "fog"
                ? "stars"
                : "none",
    );
    $("#city").textContent = P.name;
    $("#country").textContent = [P.admin, P.country].filter(Boolean).join(", ");
    $("#temp").textContent = T(c.temperature_2m);
    $("#cond").textContent = w.l;
    $("#ico").innerHTML = ic(w.k, !night, c.weather_code);
    $("#feels").textContent =
        `Feels like ${T(c.apparent_temperature)}  ·  High ${T(d.temperature_2m_max[0])}  ·  Low ${T(d.temperature_2m_min[0])}`;
    const pop = d.precipitation_probability_max[0] || 0;
    $("#sum").textContent =
        `${w.l} in ${P.name} right now at ${T(c.temperature_2m)}. Today reaches ${T(d.temperature_2m_max[0])} and drops to ${T(d.temperature_2m_min[0])}; ${pop >= 40 ? "rain is likely (" + pop + "%)" : pop >= 15 ? "a small chance of rain (" + pop + "%)" : "rain is unlikely"}. Wind is ${W(c.wind_speed_10m)} from the ${dir(c.wind_direction_10m)}.`;
    $("#save").textContent = saved.some((s) => same(s, P))
        ? "Saved ✓"
        : "Save city";
    tick();
    clearInterval(clockT);
    clockT = setInterval(tick, 20000);

    $("#hours").innerHTML = Array.from({ length: 25 }, (_, k) => {
        const i = hi + k;
        if (i >= h.time.length) return "";
        const x = wx(h.weather_code[i]);
        return `<div class="hr${k ? "" : " now"}"><small>${k ? h.time[i].slice(11, 13) + ":00" : "Now"}</small>${ic(x.k, !!h.is_day[i], h.weather_code[i])}<div class="t">${T(h.temperature_2m[i])}</div><small class="p">${h.precipitation_probability[i] ?? 0}%</small></div>`;
    }).join("");
    $("#hours").scrollLeft = 0;

    const uv = h.uv_index[hi] ?? d.uv_index_max[0] ?? 0,
        vis = (h.visibility[hi] ?? 0) / 1000,
        pr = c.pressure_msl,
        hu = c.relative_humidity_2m;
    const sr = d.sunrise[0],
        ss = d.sunset[0],
        f = Math.min(
            1,
            Math.max(
                0,
                (Date.parse(c.time) - Date.parse(sr)) /
                (Date.parse(ss) - Date.parse(sr)),
            ),
        );
    const sx = 100 - 90 * Math.cos(Math.PI * f),
        sy = 84 - 80 * Math.sin(Math.PI * f);
    const uvl =
        uv < 3
            ? "Low"
            : uv < 6
                ? "Moderate"
                : uv < 8
                    ? "High"
                    : uv < 11
                        ? "Very high"
                        : "Extreme";
    $("#hl").innerHTML = `
  <div class="glass bc"><h3>Humidity</h3><svg viewBox="0 0 100 100" width="110"><circle cx="50" cy="50" r="40" fill="none" stroke="rgba(154,170,195,.25)" stroke-width="9"/><circle cx="50" cy="50" r="40" fill="none" stroke="url(#lg)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${hu * 2.513} 251.3" transform="rotate(-90 50 50)"/><text x="50" y="57" text-anchor="middle" fill="currentColor" font-size="22" font-weight="200">${hu}%</text></svg><small>${hu > 70 ? "Humid" : hu < 30 ? "Dry" : "Comfortable"}</small></div>
  <div class="glass bc"><h3>Wind</h3><svg viewBox="0 0 100 100" width="110"><circle cx="50" cy="50" r="44" fill="none" stroke="rgba(154,170,195,.3)"/><text x="50" y="14" text-anchor="middle" font-size="9" fill="#9AAAC3">N</text><text x="50" y="94" text-anchor="middle" font-size="9" fill="#9AAAC3">S</text><text x="90" y="53" text-anchor="middle" font-size="9" fill="#9AAAC3">E</text><text x="10" y="53" text-anchor="middle" font-size="9" fill="#9AAAC3">W</text><g transform="rotate(${c.wind_direction_10m + 180} 50 50)"><polygon points="50,18 58,56 50,50 42,56" fill="#5CE1E6"/></g></svg><div class="v">${W(c.wind_speed_10m)}</div><small>From the ${dir(c.wind_direction_10m)} (${Math.round(c.wind_direction_10m)}°)</small></div>
  <div class="glass bc"><h3>UV index</h3><div class="v">${Math.round(uv * 10) / 10}</div><small>${uvl}</small><div class="meter"><i style="left:${Math.min(uv / 11, 1) * 100}%"></i></div></div>
  <div class="glass bc w3"><h3>Sun path</h3><svg viewBox="0 0 200 96" width="100%" style="max-width:260px"><path d="M10 84A90 90 0 0 1 190 84" fill="none" stroke="rgba(154,170,195,.4)" stroke-dasharray="3 5"/><line x1="4" y1="84" x2="196" y2="84" stroke="rgba(154,170,195,.4)"/><circle cx="${sx}" cy="${sy}" r="7" fill="${night ? "#C4B8FF" : "#FFD27A"}"/></svg><div class="sunrow"><span>Sunrise<br><b class="v" style="font-size:22px">${hm(sr)}</b></span><span style="text-align:right">Sunset<br><b class="v" style="font-size:22px">${hm(ss)}</b></span></div></div>
  <div class="glass bc"><h3>Visibility</h3><div class="v">${vis >= 10 ? Math.round(vis) : vis.toFixed(1)} km</div><small>${vis >= 10 ? "Clear view" : vis >= 4 ? "Moderate" : "Poor"}</small></div>
  <div class="glass bc"><h3>Pressure</h3><div class="v">${Math.round(pr)} hPa</div><small>${pr < 1005 ? "Low" : pr > 1022 ? "High" : "Normal"}</small><div class="meter"><i style="left:${Math.min(1, Math.max(0, (pr - 960) / 90)) * 100}%"></i></div></div>`;

    const gmin = Math.min(...d.temperature_2m_min),
        gmax = Math.max(...d.temperature_2m_max);
    $("#week").innerHTML = d.time
        .map((t, i) => {
            const x = wx(d.weather_code[i]),
                l = ((d.temperature_2m_min[i] - gmin) / (gmax - gmin || 1)) * 100,
                wd = Math.max(
                    6,
                    ((d.temperature_2m_max[i] - d.temperature_2m_min[i]) /
                        (gmax - gmin || 1)) *
                    100,
                );
            return `<div class="dy"><b>${i ? new Date(t + "T12:00").toLocaleDateString([], { weekday: "short" }) : "Today"}</b>${ic(x.k, true, d.weather_code[i])}<span class="c">${x.l}</span><span class="p">${d.precipitation_probability_max[i] ?? 0}%</span><span class="lo">${T(d.temperature_2m_min[i])}</span><div class="rng"><i style="left:${l}%;width:${wd}%"></i></div><span>${T(d.temperature_2m_max[i])}</span></div>`;
        })
        .join("");

    const q = AQ && AQ.current,
        a = q && q.us_aqi;
    const cat =
        a == null
            ? ["Unavailable"]
            : a <= 50
                ? ["Good"]
                : a <= 100
                    ? ["Moderate"]
                    : a <= 150
                        ? ["Unhealthy for sensitive groups"]
                        : a <= 200
                            ? ["Unhealthy"]
                            : a <= 300
                                ? ["Very unhealthy"]
                                : ["Hazardous"];
    $("#aq").innerHTML =
        a == null
            ? '<h3>Air quality</h3><p class="empty" style="margin-top:10px">Air quality data is not available for this location.</p>'
            : `<h3>Air quality (US AQI)</h3><div class="n">${Math.round(a)}</div><div>${cat[0]}</div><div class="bar2"><i style="left:${Math.min(a / 300, 1) * 100}%"></i></div><div class="pm"><span>PM2.5<b>${q.pm2_5 ?? "–"}</b>µg/m³</span><span>PM10<b>${q.pm10 ?? "–"}</b>µg/m³</span></div>`;

    const m = $("main");
    m.classList.remove("in");
    void m.offsetWidth;
    m.classList.add("in");
    mapTo();
}
function tick() {
    if (!D) return;
    $("#clock").textContent =
        new Date().toLocaleString([], {
            timeZone: D.timezone,
            weekday: "long",
            hour: "2-digit",
            minute: "2-digit",
        }) + " local time";
}
const same = (a, b) =>
    Math.abs(a.lat - b.lat) < 0.05 && Math.abs(a.lon - b.lon) < 0.05;

/* ---------- search ---------- */
const q = $("#q");
const norm = (r) => ({
    name: r.name,
    admin: r.admin1,
    country: r.country,
    lat: r.latitude ?? r.lat,
    lon: r.longitude ?? r.lon,
});
q.addEventListener("focus", () => {
    if (!q.value && recent.length) showList(recent, "Recent searches");
});
q.addEventListener("input", () => {
    clearTimeout(tm);
    const v = q.value.trim();
    if (v.length < 2) {
        return recent.length && !v ? showList(recent, "Recent searches") : hide();
    }
    tm = setTimeout(async () => {
        try {
            const r = await j(
                `${GEO}?name=${encodeURIComponent(v)}&count=6&language=en`,
            );
            r.results
                ? showList(r.results.map(norm))
                : ((sug.innerHTML = `<small>No city found for “${v}”</small>`),
                    (sug.hidden = false));
        } catch { }
    }, 280);
});
sug.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) pick(sug._items[b.dataset.i]);
});
document.addEventListener("click", (e) => {
    if (!e.target.closest(".search")) hide();
});
function pick(p) {
    hide();
    q.value = "";
    recent = [p, ...recent.filter((r) => !same(r, p))].slice(0, 5);
    SV("aw_r", recent);
    $("header").classList.remove("open");
    load(p);
}
$("#sf").addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = q.value.trim();
    if (!v) return;
    try {
        const r = await j(
            `${GEO}?name=${encodeURIComponent(v)}&count=1&language=en`,
        );
        r.results
            ? pick(norm(r.results[0]))
            : toast(`No city found for “${v}”. Check the spelling.`);
    } catch {
        toast("Search failed. Check your connection.");
    }
});

/* ---------- actions ---------- */
function locate(quiet) {
    if (!navigator.geolocation) {
        quiet || toast("Geolocation is not supported here.");
        return fallback();
    }
    navigator.geolocation.getCurrentPosition(
        async (pos) => {
            const lat = +pos.coords.latitude.toFixed(3),
                lon = +pos.coords.longitude.toFixed(3);
            let name = "Your location",
                country = "";
            try {
                const r = await j(
                    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&lat=${lat}&lon=${lon}`,
                );
                const a = r.address || {};
                name = a.city || a.town || a.village || a.county || r.name || name;
                country = a.country || "";
            } catch { }
            load({ name, country, lat, lon });
        },
        () => {
            quiet || toast("Location blocked. Allow access or search for a city.");
            fallback();
        },
        { timeout: 8000 },
    );
}
function fallback() {
    if (!P)
        load(
            saved[0] || {
                name: "London",
                country: "United Kingdom",
                lat: 51.5072,
                lon: -0.1276,
            },
        );
}
$("#loc").onclick = () => locate(false);
$("#refresh").onclick = () => {
    P && load(P);
    toast("Refreshing…");
};
$("#save").onclick = () => {
    if (!P) return;
    const i = saved.findIndex((s) => same(s, P));
    if (i >= 0) {
        saved.splice(i, 1);
        toast("Removed from saved cities");
    } else {
        saved.push(P);
        toast("City saved");
    }
    SV("aw_s", saved);
    $("#save").textContent = i >= 0 ? "Save city" : "Saved ✓";
    renderSaved();
};
const link = () =>
    `${location.origin}${location.pathname}?lat=${P.lat}&lon=${P.lon}&name=${encodeURIComponent(P.name)}&c=${encodeURIComponent(P.country || "")}`;
async function copy(t) {
    try {
        await navigator.clipboard.writeText(t);
    } catch {
        const a = document.createElement("textarea");
        a.value = t;
        document.body.append(a);
        a.select();
        document.execCommand("copy");
        a.remove();
    }
    toast("Link copied");
}
$("#copy").onclick = () => P && copy(link());
$("#share").onclick = () => {
    if (!P || !D) return;
    const text = `${P.name}: ${T(D.current.temperature_2m)}, ${wx(D.current.weather_code).l}`;
    navigator.share
        ? navigator
            .share({ title: "My Weather App", text, url: link() })
            .catch(() => { })
        : copy(text + " - " + link());
};
$("#theme").onclick = () => {
    const r = document.documentElement,
        n = r.dataset.theme === "dark" ? "light" : "dark";
    r.dataset.theme = n;
    SV("aw_th", n);
};
$("#menu").onclick = () => {
    const h = $("header"),
        o = h.classList.toggle("open");
    $("#menu").setAttribute("aria-expanded", o);
};
function units() {
    document
        .querySelectorAll("#ut button")
        .forEach((b) => b.classList.toggle("on", b.dataset.v === U.t));
    document
        .querySelectorAll("#uw button")
        .forEach((b) => b.classList.toggle("on", b.dataset.v === U.w));
}
$("#ut").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    U.t = b.dataset.v;
    SV("aw_u", U);
    units();
    D && render();
    renderSaved();
};
$("#uw").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    U.w = b.dataset.v;
    SV("aw_u", U);
    units();
    D && render();
    renderSaved();
};

/* ---------- saved cities & comparison ---------- */
async function renderSaved() {
    const el = $("#saved");
    if (!saved.length) {
        el.innerHTML =
            '<p class="empty">No saved cities yet. Use “Save city” to add this one and compare temperatures side by side.</p>';
        return;
    }
    const rs = await Promise.all(
        saved.map((s) =>
            j(
                `${FC}?latitude=${s.lat}&longitude=${s.lon}&current=temperature_2m,weather_code,is_day,wind_speed_10m,relative_humidity_2m&timezone=auto`,
            ).catch(() => null),
        ),
    );
    el.innerHTML = saved
        .map((s, i) => {
            const r = rs[i];
            if (!r)
                return `<div class="glass cc" data-i="${i}"><b>${s.name}</b><small>Data unavailable</small><button class="rm">Remove</button></div>`;
            const c = r.current,
                x = wx(c.weather_code),
                df = D
                    ? (c.temperature_2m - D.current.temperature_2m) *
                    (U.t === "f" ? 1.8 : 1)
                    : 0,
                cur = P && same(s, P);
            return `<div class="glass cc${cur ? " cur" : ""}" data-i="${i}">${ic(x.k, !!c.is_day, c.weather_code)}<b>${s.name}</b><small>${s.country || ""}</small><div class="t">${T(c.temperature_2m)}</div><small>${x.l} · ${W(c.wind_speed_10m)} · ${c.relative_humidity_2m}%</small>${D && !cur ? `<small class="d">${df >= 0 ? "+" : "−"}${Math.abs(Math.round(df))}° vs ${P.name}</small>` : ""}<button class="rm">Remove</button></div>`;
        })
        .join("");
}
$("#saved").addEventListener("click", (e) => {
    const c = e.target.closest(".cc");
    if (!c) return;
    const i = +c.dataset.i;
    if (e.target.closest(".rm")) {
        e.stopPropagation();
        saved.splice(i, 1);
        SV("aw_s", saved);
        renderSaved();
        D &&
            ($("#save").textContent = saved.some((s) => same(s, P))
                ? "Saved ✓"
                : "Save city");
        return;
    }
    load(saved[i]);
    scrollTo({ top: 0, behavior: "smooth" });
});

/* ---------- map and rain radar ---------- */
let map,
    mk,
    frames = [],
    ri = 0,
    rt = null,
    rOn = true,
    rHost = "";
function mapTo() {
    if (!window.L) {
        $("#rlabel").textContent = "Map library failed to load";
        return;
    }
    if (!map) {
        map = L.map("map").setView([P.lat, P.lon], 7);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 18,
            className: "osm",
            attribution:
                '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        }).addTo(map);
        mk = L.circleMarker([P.lat, P.lon], {
            radius: 9,
            color: "#5CE1E6",
            fillColor: "#7868FF",
            fillOpacity: 1,
            weight: 3,
        }).addTo(map);
        loadRadar();
    }
    mk.setLatLng([P.lat, P.lon]).bindTooltip(P.name);
    map.setView([P.lat, P.lon], map.getZoom() || 7);
    setTimeout(() => map.invalidateSize(), 200);
}
async function loadRadar() {
    try {
        const r = await j("https://api.rainviewer.com/public/weather-maps.json");
        rHost = r.host;
        frames = [...r.radar.past, ...(r.radar.nowcast || [])].map((f, i) => ({
            f,
            fut: i >= r.radar.past.length,
            l: null,
        }));
        ri = Math.max(0, r.radar.past.length - 1);
        showF(ri);
        play();
    } catch {
        $("#rlabel").textContent = "Radar is currently unavailable";
    }
}
function showF(i) {
    frames.forEach((x) => x.l && x.l.setOpacity(0));
    const x = frames[i];
    if (!x || !rOn) return;
    if (!x.l)
        x.l = L.tileLayer(`${rHost}${x.f.path}/256/{z}/{x}/{y}/2/1_1.png`, {
            opacity: 0,
            maxNativeZoom: 7,
            maxZoom: 18,
            zIndex: 5,
            attribution:
                'Radar &copy; <a href="https://www.rainviewer.com">RainViewer</a>',
        }).addTo(map);
    x.l.setOpacity(0.7);
    $("#rlabel").textContent =
        "Radar " +
        new Date(x.f.time * 1000).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
        }) +
        (x.fut ? " (forecast)" : "");
}
function play() {
    clearInterval(rt);
    if (rm) return;
    rt = setInterval(() => {
        ri = (ri + 1) % frames.length;
        showF(ri);
    }, 800);
    $("#rplay").textContent = "Pause";
}
$("#rplay").onclick = () => {
    if (rt) {
        clearInterval(rt);
        rt = null;
        $("#rplay").textContent = "Play";
    } else play();
};
$("#ron").onclick = () => {
    rOn = !rOn;
    $("#ron").textContent = rOn ? "Radar on" : "Radar off";
    rOn ? showF(ri) : frames.forEach((x) => x.l && x.l.setOpacity(0));
};
$("#rback").onclick = () => P && map && map.setView([P.lat, P.lon], 7);

/* ---------- start ---------- */
document.documentElement.dataset.theme = ST("aw_th", "dark");
units();
{
    const u = new URLSearchParams(location.search),
        la = parseFloat(u.get("lat")),
        lo = parseFloat(u.get("lon"));
    if (isFinite(la) && isFinite(lo))
        load({
            name: u.get("name") || "Shared location",
            country: u.get("c") || "",
            lat: la,
            lon: lo,
        });
    else locate(true);
}
