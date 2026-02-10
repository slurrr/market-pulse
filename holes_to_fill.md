# Holes to Fill: Vision vs. Reality

This document identifies every item in `vision.md` that is currently **unanswered** or **insufficiently answered** by the current Market Pulse dashboard, along with recommended implementations to close these gaps.

---

## 1. Liquidity & Inventory
**Vision Goal:** "Where is risk currently sitting?" / "Is positioning crowded?"

| Missing Item | Why it's missing | What would help answer it |
| :--- | :--- | :--- |
| **Crowded Positioning (OI)** | No Open Interest data stream. | Subscribe to `btcusdt@openInterest` (Futures) to track OI changes relative to price. |
| **Stop Density / Depth** | No Order Book (L2) data. | Subscribe to `btcusdt@depth5` or `bookTicker` to see bid/ask walls and liquidity clusters nearby. |
| **Funding Skew** | No Funding Rate data. | Subscribe to `btcusdt@markPrice` (Futures) to get real-time Funding Rates. |
| **Inventory Rebalancing** | No way to track net position builds. | Calculate `Net OI Delta` alongside `Net Volume Delta` to see if new positions are opening or closing. |
| **Liquidity-Seeking** | No passive wall tracking. | Implement logic to detect if price is "banging" against a wall (Heavy Vol, No Price Chg) vs "Slipping" (Low Vol, Big Price Chg). |

## 2. Spot vs. Perps
**Vision Goal:** "Is the move structurally real?"

| Missing Item | Why it's missing | What would help answer it |
| :--- | :--- | :--- |
| **Basis Expansion** | Basis Logic exists but UI was removed. | Restore the **Basis Panel** (Spot Price - Perp Price) to visualize premium/discount expansion. |
| **Funding Skew** | No Funding Rate data. | Use Funding Rate as a proxy for perp crowding (High positive funding = Longs paying Shorts = Crowded Longs). |

## 3. Volatility State
**Vision Goal:** "Is the market primed to move?"

| Missing Item | Why it's missing | What would help answer it |
| :--- | :--- | :--- |
| **Implied vs Realized Vol** | No Options/Deribit data. | Connect to Deribit API or use a proxy (e.g. Bollinger Band Width on 1m candles) to measure vol expansion. |
| **ATR Regime** | No ATR calculation. | Implement standard ATR (Average True Range) on 1m/5m candles to quantitatively define "Expanded" vs "Compressed". |

## 4. Event & Reflexivity
**Vision Goal:** "Is price responding to something external?"

| Missing Item | Why it's missing | What would help answer it |
| :--- | :--- | :--- |
| **Known Events** | No Calendar/News integration. | Integrate a simple Economic Calendar API (CPI/FOMC) or hardcode major events. |
| **News Sentiment** | No Text/Twitter feed. | Add a "News Ticker" (e.g. TreeNews/CryptoPanic RSS) to correlate price spikes with headlines. |
| **Pre-event Positioning** | No OI/Funding data. | Combine Event Calendar with OI tracking to see if market is "hedging" or "gambling" before events. |

## 5. Relative Strength (Sector Level)
**Vision Goal:** "Where is attention naturally flowing?"

| Missing Item | Why it's missing | What would help answer it |
| :--- | :--- | :--- |
| **Sector Flow** | Only tracks individual Alts. | Create **Sector Indices** (e.g. "SOL Ecosystem", "AI Coins", "Memes") by aggregating volume/price of top 3 assets in each category. |
| **Rotation Logic** | No "Flow" visualization. | Visualize `BTC Dominance` change in real-time. |

---

## 6. Implementation Prerequisites
*To fill these holes, we need to upgrade the Engine:*

1.  **Futures WebSocket Upgrade**: Add `openInterest` and `markPrice` streams.
2.  **Orderbook Stream**: Add `depth5` or `bookTicker` (Careful with bandwidth/CPU).
3.  **External API**: Fetch Economic Calendar (once per day).
4.  **Math Module**: Add standard technicals (ATR, Bollinger Bands) for Volatility.
