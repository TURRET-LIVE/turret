type Fn = (scrollY: number) => boolean | void;
const fns = new Set<Fn>();
let raf = 0;

function run() {
  raf = 0;
  const y = window.scrollY;
  let again = false;
  fns.forEach((f) => { if (f(y)) again = true; });
  if (again) kick();
}

export function kick() {
  if (!raf) raf = requestAnimationFrame(run);
}

export function onFrame(fn: Fn): () => void {
  if (!fns.size) {
    addEventListener("scroll", kick, { passive: true });
    addEventListener("resize", kick);
  }
  fns.add(fn);
  kick();
  return () => {
    fns.delete(fn);
    if (!fns.size) {
      removeEventListener("scroll", kick);
      removeEventListener("resize", kick);
    }
  };
}
