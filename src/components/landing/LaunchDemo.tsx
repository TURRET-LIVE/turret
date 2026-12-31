"use client";
import { useEffect, useRef, useState } from "react";
import { Icon, Logo } from "@/components/Icon";
import { T, useLang } from "@/components/Lang";
import { Lines, Reveal } from "@/components/Reveal";
import { clamp, fitCanvas, reducedMotion, shortHex, vars, whileVisible } from "@/lib/dom";

type Phase = "idle" | "sign" | "live";
type Trade = { id: number; buy: boolean; amt: string; who: string; age: number };
type Engine = { launch: () => void; reset: () => void; takeOver: () => void };

const START = 3000, TAX = 0.03, SAMPLE = { name: "Watchtower", tick: "WATCH" };
const money = (v: number) => `$${Math.round(v).toLocaleString("en-US")}`;
const two = (v: number) => v.toFixed(2), four = (v: number) => v.toFixed(4);

/** Launch, shown with a form you can type in. It fills itself in once, unless the visitor touches it first. */
export function LaunchDemo() {
  const { t } = useLang();
  const [name, setName] = useState(""), [tick, setTick] = useState(""), [img, setImg] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle"), [press, setPress] = useState(false), [trades, setTrades] = useState<Trade[]>([]);
  const win = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), first = useRef<HTMLInputElement>(null);
  const mcEl = useRef<HTMLElement>(null), volEl = useRef<HTMLSpanElement>(null), earnEl = useRef<HTMLSpanElement>(null);
  const engine = useRef<Engine>(null);

  useEffect(() => {
    const calm = reducedMotion();
    let alive = true, run = 0, timer: ReturnType<typeof setTimeout> | undefined;
    let ph: Phase = "idle", visible = false, touched = false, played = false;
    let pts = [START], mc = START, vol = 0, earn = 0, n = 0, tw = 1, list: Trade[] = [];
    const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
    const to = (p: Phase) => { ph = p; setPhase(p); };

    const draw = () => {
      const [c, w, h] = fitCanvas(cv.current!), len = pts.length, top = 18, bottom = 14;
      const lo = Math.min(...pts, START) * 0.985, hi = Math.max(...pts, START * 1.1) * 1.02;
      const X = (i: number) => (i / Math.max(len - 1, 16)) * (w - 14), Y = (v: number) => h - bottom - ((v - lo) / (hi - lo)) * (h - top - bottom);
      c.strokeStyle = "rgba(18,23,27,.16)"; c.lineWidth = 1; c.setLineDash([3, 5]);
      c.beginPath(); c.moveTo(0, Y(START)); c.lineTo(w, Y(START)); c.stroke(); c.setLineDash([]);
      if (len < 2) return;
      const lx = X(len - 2) + (X(len - 1) - X(len - 2)) * tw, ly = Y(pts[len - 2]) + (Y(pts[len - 1]) - Y(pts[len - 2])) * tw;
      c.beginPath(); c.moveTo(X(0), Y(pts[0]));
      for (let i = 1; i < len - 1; i++) c.lineTo(X(i), Y(pts[i]));
      c.lineTo(lx, ly);
      c.strokeStyle = "#ad5730"; c.lineWidth = 2; c.lineJoin = "round"; c.lineCap = "round"; c.stroke();
      c.lineTo(lx, h); c.lineTo(X(0), h); c.closePath();
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "rgba(173,87,48,.2)"); g.addColorStop(1, "rgba(173,87,48,0)");
      c.fillStyle = g; c.fill();
      c.beginPath(); c.arc(lx, ly, 7, 0, 7); c.fillStyle = "rgba(173,87,48,.18)"; c.fill();
      c.beginPath(); c.arc(lx, ly, 3.5, 0, 7); c.fillStyle = "#ad5730"; c.fill();
    };

    // one tween per trade moves the chart tip and the three numbers together; a new trade takes over from the old one
    let raf = 0;
    const show = (m: number, v: number, e: number) => {
      mcEl.current!.textContent = money(m); volEl.current!.textContent = two(v); earnEl.current!.textContent = four(e);
    };
    const tween = (m0: number, v0: number, e0: number) => {
      cancelAnimationFrame(raf);
      const t0 = performance.now(), id = run;
      const step = (now: number) => {
        const k = calm ? 1 : clamp((now - t0) / 450, 0, 1);
        tw = 1 - Math.pow(1 - k, 3);
        if (id !== run && ph === "idle") return;
        show(m0 + (mc - m0) * tw, v0 + (vol - v0) * tw, e0 + (earn - e0) * tw);
        draw();
        if (k < 1) raf = requestAnimationFrame(step);
      };
      if (calm) step(t0); else raf = requestAnimationFrame(step);
    };

    const trade = () => {
      const buy = n < 3 || Math.random() < 0.72, amt = Number((0.05 + Math.random() * Math.random() * 0.7).toFixed(2));
      const m0 = mc, v0 = vol, e0 = earn;
      mc = Math.max(START * 0.8, mc * (1 + (buy ? 1 : -0.8) * amt * 0.13 * (0.6 + Math.random() * 0.7)));
      vol += amt; earn += amt * TAX; n++;
      pts.push(mc); if (pts.length > 44) pts.shift();
      list = [{ id: n, buy, amt: two(amt), who: shortHex(), age: 0 }, ...list.slice(0, 3).map((r, i) => ({ ...r, age: (i + 1) * 2 + ((Math.random() * 2) | 0) }))];
      setTrades(list);
      tween(m0, v0, e0);
    };
    const loop = () => {
      clearTimeout(timer);
      if (ph !== "live" || !visible) return;
      trade();
      timer = setTimeout(loop, n < 9 ? 520 + Math.random() * 520 : 1900 + Math.random() * 1700);
    };

    const launch = async () => {
      if (ph !== "idle") return;
      setName((v) => (v.trim() ? v : SAMPLE.name)); setTick((v) => (v.trim() ? v : SAMPLE.tick)); setImg(true);
      to("sign");
      await wait(calm ? 300 : 1250);
      if (!alive) return;
      to("live");
      if (calm) for (let i = 0; i < 12; i++) trade();
      else loop();
    };
    const autoplay = async () => {
      const id = ++run, ok = () => alive && id === run && ph === "idle";
      const type = async (set: typeof setName, s: string) => { for (const ch of s) { if (!ok()) return; set((v) => v + ch); await wait(55 + Math.random() * 70); } };
      if (calm) return launch();
      await wait(700); if (!ok()) return; setImg(true);
      await wait(520); await type(setName, SAMPLE.name);
      await wait(260); await type(setTick, SAMPLE.tick);
      await wait(520); if (!ok()) return;
      setPress(true); await wait(150); setPress(false);
      if (ok()) launch();
    };

    const takeOver = () => { touched = true; run++; };
    engine.current = {
      takeOver,
      launch: () => { takeOver(); launch(); },
      reset: () => {
        clearTimeout(timer); cancelAnimationFrame(raf); takeOver();
        pts = [START]; mc = START; vol = 0; earn = 0; n = 0; tw = 1; list = [];
        to("idle"); setName(""); setTick(""); setImg(false); setTrades([]); show(START, 0, 0); draw();
        first.current?.focus({ preventScroll: true });
      },
    };
    const ro = new ResizeObserver(draw);
    ro.observe(cv.current!);
    const off = whileVisible(win.current!, 0.4, (on) => {
      visible = on;
      if (on && !played && !touched) { played = true; autoplay(); }
      if (on) loop(); else clearTimeout(timer);
    });
    return () => { alive = false; run++; clearTimeout(timer); cancelAnimationFrame(raf); ro.disconnect(); off(); };
  }, []);

  const mine = () => engine.current?.takeOver();

  return (
    <section className="launch" id="launch">
      <Reveal className="launch__txt">
        <div className="kick fo t">{t("k1")}</div>
        <Lines className="h2" k="l_h" />
        <p className="lead fr t" style={vars({ "--d": "160ms" })}>{t("l_p")}</p>
        <ul className="facts fr" style={vars({ "--d": "240ms" })}>
          {(["f1", "f2", "f3"] as const).map((k) => <li key={k}><Icon n="check" /><T k={k} /></li>)}
        </ul>
        <p className="try fo t" style={vars({ "--d": "400ms" })}>{t("try")}</p>
      </Reveal>

      <Reveal className="winwrap fr" style={vars({ "--rise": "26px" })}>
        <div className="win" ref={win}>
          <div className="win__bar">
            <div className="win__l">
              <img src="/assets/mark.svg" alt="" />
              <div className="win__tabs"><T k="n1" className="on t" /><T k="n2" /><T k="n3" /></div>
            </div>
            <div className="win__r">
              <span className="pill"><Logo n="xlayer" />X Layer</span>
              <span className="pill"><Logo n="okxWallet" />0x7c1e…9aF4</span>
            </div>
          </div>
          <div className="win__body">
            <form className="form" autoComplete="off" onSubmit={(e) => { e.preventDefault(); engine.current?.launch(); }}>
              <div className="form__row">
                <div className="fld">
                  <span className="lbl t">{t("fi")}</span>
                  <button type="button" className={`drop${img ? " has" : ""}`} aria-label={t("fi")} aria-pressed={img} onClick={() => { mine(); setImg(!img); }}>
                    <Icon n="image" /><img src="/assets/coin-watch.webp" alt="" />
                  </button>
                </div>
                <div className="fld fld--name"><label htmlFor="fName" className="t">{t("fn")}</label>
                  <input id="fName" ref={first} maxLength={22} placeholder={SAMPLE.name} spellCheck={false} value={name} onFocus={(e) => { mine(); e.target.select(); }} onChange={(e) => setName(e.target.value)} />
                </div>
              </div>
              <div className="fld fld--tick"><label htmlFor="fTick" className="t">{t("ft")}</label>
                <input id="fTick" maxLength={8} placeholder={SAMPLE.tick} spellCheck={false} value={tick} onFocus={(e) => { mine(); e.target.select(); }} onChange={(e) => setTick(e.target.value)} />
              </div>
              <div className="fld">
                <span className="lbl t">{t("fs")}</span>
                <div className="sets">
                  <span className="set"><Logo n="okb" />OKB</span>
                  <span className="set">$3K</span>
                  <span className="set"><T k="tax" /> 3%</span>
                  <span className="set t">{t("as")}</span>
                </div>
              </div>
              <button className={`go${press ? " press" : ""}`} type="submit" data-s={phase} aria-label={t(phase === "idle" ? "b1" : phase === "sign" ? "b2" : "b3")}>
                <span aria-hidden="true"><T k="b1" /></span>
                <span aria-hidden="true"><i className="spin" /><Logo n="okxWallet" /><T k="b2" /></span>
                <span aria-hidden="true"><Icon n="check" /><T k="b3" /></span>
              </button>
              <button className={`again t${phase === "live" ? " show" : ""}`} type="button" tabIndex={phase === "live" ? 0 : -1} onClick={() => engine.current?.reset()}>{t("again")}</button>
            </form>

            <div className="pv">
              <div className="pv__head">
                <div className={`pv__img${img ? " has" : ""}`}><Icon n="image" /><img src="/assets/coin-watch.webp" alt="" /></div>
                <div className="pv__id">
                  <div className="pv__name">{name.trim() || t("yc")}</div>
                  <div className="pv__tick"><span>${tick.trim().toUpperCase() || "TICKER"}</span><Logo n="uniswap" /><span>v4</span></div>
                </div>
                <span className={`status${phase === "live" ? " live" : ""}`}><i /><T k={phase === "live" ? "st1" : "st0"} /></span>
              </div>
              <div className="nums">
                <div><span className="lbl t">{t("mc")}</span><b ref={mcEl}>$3,000</b></div>
                <div><span className="lbl t">{t("vol")}</span><b><Logo n="okb" /><span ref={volEl}>0.00</span></b></div>
                <div className="earn"><span className="lbl t">{t("earn")}</span><b><Logo n="okb" /><span ref={earnEl}>0.0000</span></b></div>
              </div>
              <div className="chart"><canvas ref={cv} aria-hidden="true" /></div>
              <div className="trades" aria-hidden="true">
                {trades.map((r) => (
                  <div className="trade new" key={r.id}>
                    <span className={`side${r.buy ? "" : " s"}`}>{t(r.buy ? "buy" : "sell")}</span>
                    <span className="amt"><Logo n="okb" />{r.amt} OKB</span>
                    <span className="who">{r.who}</span>
                    <span className="age">{r.age ? `${r.age}s` : t("now")}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <span className="ex t">{t("ex")}</span>
        </div>
      </Reveal>
    </section>
  );
}
