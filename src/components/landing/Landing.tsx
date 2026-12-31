"use client";
import { useEffect, useState } from "react";
import { LiveProvider } from "@/components/Live";
import type { Mood } from "@/lib/mood";
import { Closing } from "./Closing";
import { Footer } from "./Footer";
import { GuardDemo } from "./GuardDemo";
import { Hero } from "./Hero";
import { Intro } from "./Intro";
import { LaunchDemo } from "./LaunchDemo";
import { Nav } from "./Nav";
import { Statement } from "./Statement";
import "./landing.css";

export function Landing({ intro, mood }: { intro: boolean; mood: Mood }) {
  const [covered, setCovered] = useState(intro);
  const [started, setStarted] = useState(false); // the hero entrance may run

  useEffect(() => {
    const before = history.scrollRestoration;
    history.scrollRestoration = "manual";
    if (!location.hash) window.scrollTo(0, 0);
    if (!intro) setStarted(true);
    return () => { history.scrollRestoration = before; };
  }, [intro]);

  return (
    <LiveProvider on={started}>
      {covered && <Intro mood={mood} onLift={() => setStarted(true)} onGone={() => setCovered(false)} />}
      <Nav on={started} />
      <main>
        <Hero on={started} initialMood={mood} />
        <Statement />
        <LaunchDemo />
        <GuardDemo />
        <Closing />
      </main>
      <Footer />
    </LiveProvider>
  );
}
