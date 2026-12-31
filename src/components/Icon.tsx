const line = { fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round" } as const;

const ICONS = {
  arrow: [16, <path key="a" d="M2.5 8h10M8.5 3.5 13 8l-4.5 4.5" strokeWidth="1.6" {...line} />],
  check: [18, <path key="a" d="m3.5 9.5 3.6 3.6 7.4-8" strokeWidth="1.8" {...line} />],
  day: [16, <g key="a"><circle cx="8" cy="8" r="3" fill="currentColor" /><path d="M8 1.2v1.9M8 12.9v1.9M1.2 8h1.9M12.9 8h1.9M3.2 3.2l1.3 1.3M11.5 11.5l1.3 1.3M12.8 3.2l-1.3 1.3M4.5 11.5l-1.3 1.3" strokeWidth="1.4" {...line} /></g>],
  dusk: [16, <g key="a"><path d="M3.6 10.5a4.4 4.4 0 0 1 8.8 0Z" fill="currentColor" /><path d="M1.2 12.8h13.6M8 2.2v1.9M2.9 5.4l1.3 1.3M13.1 5.4l-1.3 1.3" strokeWidth="1.4" {...line} /></g>],
  night: [16, <path key="a" d="M13.4 9.7A5.8 5.8 0 0 1 6.3 2.6a5.8 5.8 0 1 0 7.1 7.1Z" fill="currentColor" />],
  image: [24, <g key="a"><rect x="3.5" y="4.5" width="17" height="15" rx="3" strokeWidth="1.5" {...line} /><circle cx="9" cy="10" r="1.6" fill="currentColor" /><path d="m5 17 4.5-4 3 2.6 2.5-2.1 4 3.5" strokeWidth="1.5" {...line} /></g>],
  grip: [12, <path key="a" d="M6 1.2 3.4 4h5.2Zm0 9.6L3.4 8h5.2Z" fill="currentColor" />],
  menu: [18, <path key="a" d="M2.5 6h13M2.5 12h13" strokeWidth="1.6" {...line} />],
} as const;

export function Icon({ n }: { n: keyof typeof ICONS }) {
  const [box, art] = ICONS[n];
  return <svg viewBox={`0 0 ${box} ${box}`} aria-hidden="true">{art}</svg>;
}

const LOGOS = {
  xlayer: "xlayer.png", uniswap: "uniswap.svg", okb: "okb.svg", usdc: "usdc.svg", okxWallet: "okx-wallet.svg", rabby: "rabby.svg",
  metamask: "metamask.svg", walletconnect: "walletconnect.svg", oklink: "oklink.png", geckoterminal: "geckoterminal.png",
} as const;

export function Logo({ n, className }: { n: keyof typeof LOGOS; className?: string }) {
  return <img src={`/assets/logos/${LOGOS[n]}`} alt="" className={className} />;
}
