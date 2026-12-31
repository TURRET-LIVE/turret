<p align="center">
  <a href="https://turret.live"><img src="docs/images/banner.jpg" alt="TURRET. Launch your coin on X Layer." width="100%" /></a>
</p>

<p align="center">
  <a href="https://turret.live"><b>turret.live</b></a> ·
  <a href="https://turret.live/app/launch">Launch a coin</a> ·
  <a href="https://turret.live/app">See the coins</a> ·
  <a href="https://turret.live/app/docs">How it works</a> ·
  <a href="https://x.com/turretobelisk">X</a>
</p>

<p align="center">
  <a href="https://github.com/TURRET-LIVE/turret/actions/workflows/build.yml"><img src="https://github.com/TURRET-LIVE/turret/actions/workflows/build.yml/badge.svg" alt="Build" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-A87A36" alt="MIT license" /></a>
</p>

A picture, a name, a ticker and one signature. That is a TURRET launch: the coin exists, it trades on Uniswap v4 against OKB
or USDC, and the tax you chose comes back to you on every trade.

This repository is the website and app at [turret.live](https://turret.live).

![The coin list with example coins on a local test network](docs/images/app.jpg)

<p align="center"><sub>Example coins on a local test network.</sub></p>

## What one signature does

1. Creates the coin: 1,000,000,000 of them, and no way to make more.
2. Opens a Uniswap v4 pool and puts the whole supply in it.
3. Locks that liquidity. There is no function to take it out, for anyone.
4. Makes your first buy, if you asked for one, before anybody else can trade.

If any of these fails, none of them happened. TURRET charges nothing for a launch; you pay the network's gas.

## You decide

| | |
| --- | --- |
| **Trade tax** | 1%, 3% or 5% of every buy and sell |
| **Who gets it** | All of it to you, or part of it to holders, to buying the coin back and burning it, or both |
| **Pair** | OKB or USDC. The tax is paid in this asset, never in your coin |
| **Starting market cap** | 35 or 59 OKB, or 3,000 or 5,000 USDC |
| **Sniper limit** | On or off. On means that for 2 minutes one transaction can buy at most 1% of the supply |
| **Your first buy** | Up to 1 or 1.8 OKB, or 85 or 153 USDC, depending on the starting market cap. No tax on it |

These choices are written into the contracts at launch and stay that way. Only the links and the description can be edited
later, with a free signature from the creator's wallet.

## TURRET's part

TURRET can take a share of the tax. **Right now it is 0%.** The contract limits what can ever change:

- never more than 20% of the tax;
- a higher share is public for 48 hours before it starts;
- it counts for new launches only. A coin keeps the share it was launched with.

The [live rules](https://turret.live/app/terms) page reads these numbers straight from the contract.

## Around the coin

- **Coins** lists everything launched here, with trades as they come in.
- **Coin page** has the chart, the trade box, holders, where the tax went, and a check of the contract.
- **Launch Kit** makes a share picture and ready-to-post texts once your coin is live.
- **Holder pay** shows coins that share their tax, and lets you claim your part.
- **My coins** is for creators: claim the tax, edit links, buy a Boost.
- **Ranks**, **Activity**, **Watchlist** with price alerts, **Portfolio** and **Stats** cover the rest.

The app speaks English and 中文. **TURRET Guard**, automatic take-profit, stop-loss and buy-the-dip orders, has its page here but
is **not open yet**.

## On X Layer

Mainnet, chain 196.

| Contract | Address |
| --- | --- |
| Launcher | [`0x3DDd47DE84730b418328e9A852c3a777226D38eC`](https://www.oklink.com/xlayer/address/0x3DDd47DE84730b418328e9A852c3a777226D38eC) |
| Hook (tax and payouts) | [`0xeEcAb927F012daB5Be28558c24aC00451F6720cC`](https://www.oklink.com/xlayer/address/0xeEcAb927F012daB5Be28558c24aC00451F6720cC) |
| Boost | [`0x9cFfF04Dfb2154A98Ed680419c2595559Ac58649`](https://www.oklink.com/xlayer/address/0x9cFfF04Dfb2154A98Ed680419c2595559Ac58649) |

## The code

Next.js 16, React 19 and [viem](https://viem.sh), written without a UI kit.

| Look in | For |
| --- | --- |
| [`src/components/landing`](src/components/landing) | The front page, section by section |
| [`src/components/app/pages`](src/components/app/pages) | One file per app page |
| [`src/components/app`](src/components/app) | The frame, trade box, chart and wallet connection |
| [`src/lib/app`](src/lib/app) | Reading the chain, building swaps, formatting |
| [`src/app/api`](src/app/api) | The doors to the data services and the network |
| [`deployments`](deployments) | Contract addresses the app uses |

A few things you may wonder about:

- **Wallets.** The browser prepares a transaction, your wallet signs it. The site has no keys and never holds funds.
- **Colour.** A coin's card takes its colour from the coin's own picture ([`tone.ts`](src/lib/app/tone.ts)).
- **Text.** English is written where it is used, as `t("…")`. The Chinese lives in [`zh.ts`](src/lib/app/zh.ts), and
  `npm run strings` lists what still needs translating.

## Run it

You need Node.js 22.

```bash
git clone https://github.com/TURRET-LIVE/turret.git
cd turret
npm ci
cp .env.example .env.local
npm run dev                 # http://localhost:5700
```

The front page works right away. The app pages open too, but without coins: lists, charts and pictures come from two
data services that are not part of this repository. Their addresses go in `.env.local`.

## Good to know

Anybody can launch a coin on TURRET and call it anything. A name, a logo or a place on the list says nothing about who made it.
Check the contract address, and only use money you can lose. Coins can go to zero, and none of this is financial advice.

If you find a security problem, please tell us privately: [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). Tower photographs by [Vadym Alyekseyenko](https://unsplash.com/photos/a-tall-tower-with-a-window-ucTUx9Sm0Ks) on
Unsplash. Logos in `public/assets/logos` belong to their owners and are not covered by this license.
