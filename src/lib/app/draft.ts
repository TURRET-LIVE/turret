"use client";
// The coin a visitor is trying on at the front page. It lives in memory and walks along to the Launch form.
// A ready-made picture is only for trying: `file` stays empty, so the form still asks for the creator's own.
import { useSyncExternalStore } from "react";

export type Draft = { name: string; tax: number; usdc: boolean; file: File | null; pic: string | null };
const EMPTY: Draft = { name: "", tax: 3, usdc: false, file: null, pic: null };
let draft = EMPTY;
const subs = new Set<() => void>();

export const readDraft = () => draft;
export function setDraft(next: Partial<Draft>) {
  if ("pic" in next && draft.file && draft.pic?.startsWith("blob:")) URL.revokeObjectURL(draft.pic);
  draft = { ...draft, ...next };
  subs.forEach((f) => f());
}
export const useDraft = () => useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), readDraft, () => EMPTY);
