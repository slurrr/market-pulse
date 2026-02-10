# Dashboard Notes & Logic Documentation

This document serves as the "Instruction Manual" for the Market Pulse Dashboard. It explains what each component does, why it is useful, and the specific logic determining its outputs.


---

## Vision Coverage Matrix
*How the current dashboard answers the core questions from `vision.md`.*

| Vision Question | Dashboard Component | Status |
| :--- | :--- | :--- |
| **1. Structure & Regime** (Acceptance, Trend?) | **Context Column**: TPO (Price Acceptance), Session Trend, Volatility State, HTF Trends (1h/4h/1d). | ✅ Covered |
| **2. Liquidity & Inventory** (Who holds risk?) | **Field Column**: Liquidation Monitor (Rekt Positions), Inventory Imbalance (CVD vs Price). | ⚠️ Partial (No OI/Stop Density) |
| **3. Spot vs Perps** (Real demand vs Leverage?) | **Engine Column**: Spot vs Perp CVD Difference, Smart Tape (Tags [S] vs [P]). | ✅ Covered |
| **4. Order Flow Quality** (Efficiency?) | **Engine Column**: Aggression Efficiency (Effort vs Result). | ✅ Covered |
| **5. Volatility State** (Primed to move?) | **Context Column**: Volatility Pulse (Visual), Compression State (10m Range). | ✅ Covered |
| **6. Momentum & Exhaustion** (Healthy or Decaying?) | **Engine Column**: Momentum Health (Velocity vs Acceleration). | ✅ Covered |
| **7. Relative Strength** (Rotation?) | **Field Column**: Dynamic Altcoin Discovery, Rel Strength Panels (ETH/SOL/BNB vs BTC). | ✅ Covered |
| **8. Event & Reflexivity** (External modifiers?) | **Context Column**: Event Stream (Anomalies/Failures). | ⚠️ Indirect (No News/Calendar) |
| **9. Failure Modes** (Where is market wrong?) | **Context Column**: Event Stream (Logs Absorption/Sweeps/Failures). | ✅ Covered |

---


## 1. Altcoin Attention (Dynamic Discovery)
**Answers Vision Q7: Relative Strength & Rotation**
- **Added**: A dynamic "Top 10" list that auto-scans the entire market to find the most interesting assets, replacing static watchlists.
- **Why**: Markets rotate too fast for manual tracking. This acts as an automated scout, surfacing assets with momentum, volume, or divergence so you never miss a move.
- **How It Works**:
    - *Logic*: Scans all USDT pairs with >$1M volume. Scores them based on 5m price change and activity (TPS). Re-ranks every 5s.
    - *Auto-Promotion*: Every 60s, it checks for untracked "movers" (>5% change) and hot-swaps them into the list if they are waking up.
    - *Outputs*:
        - `MOMENTUM`: >1.5% move in last 5m.
        - `VOLUME SPIKE`: High trade frequency (>100 TPS).
        - `DIVERGING`: Moving differently than BTC (Correlation breakdown).
        - `LEADER`: Outperforming BTC (Alpha).
        - `LAGGARD`: Underperforming BTC (Weakness).

## 2. Session Context
**Answers Vision Q1: Structure & Regime**
- **Added**: A panel showing Session Age, Trades Seen, and Session Trend.
- **Why**: Provides temporal grounding. Knowing if a trend is 5 minutes old vs 5 hours old changes the probability of continuation vs reversal.
- **How It Works**:
    - *Logic*: Tracks metrics since the dashboard was loaded (session start).
    - *Outputs*:
        - **Session Trend**:
            - `UP X%`: Price > Start Price.
            - `DOWN X%`: Price < Start Price.
            - `FLAT`: Change < 0.1%.

## 3. Momentum Health
**Answers Vision Q6: Momentum & Exhaustion**
- **Added**: A gauge comparing Velocity (Speed) vs Acceleration (Rate of change of speed).
- **Why**: Velocity alone is lagging. Acceleration detects exhaustion before price reverses.
- **How It Works**:
    - *Logic*: Compares average velocity of the last 5s vs the 5s before that.
    - *Outputs*:
        - `ACCELERATING`: Speed increasing (Healthy Impulse).
        - `CRUISING`: Constant speed (Sustainable Trend).
        - `EXHAUSTING`: Speed decreasing despite movement (Reversal Warning).

## 4. Aggression Efficiency
**Answers Vision Q4: Order Flow Quality**
- **Added**: A ratio of Effort (CVD/Delta) to Result (Price Change).
- **Why**: Detects hidden walls/absorption. If buying is heavy (High Delta) but price isn't moving, someone is absorbing (Passive Sellers).
- **How It Works**:
    - *Logic*: Rolling 60s window. Calculates `PriceChange / (Delta / 1M)`.
    - *Outputs*:
        - `HIGH`: Small effort moves price a lot (Thin liquidity).
        - `NORMAL`: Healthy translation.
        - `LOW`: High effort, small move (Resistance).
        - `ABSORBED`: Huge effort, zero/negative move (Hidden Wall).
        - `LOW VOL`: Insufficient flow to measure efficiency (<25k delta).

## 5. Market Tension
**Answers Vision Q9: Failure Modes** (and Q1/Q6 confluence)
- **Added**: A "Conflict Monitor" that checks for disagreements between varying signals.
- **Why**: High probability setups occur when all signals align (Flow). Disagreements (Conflict) indicate chop or impending volatility.
- **How It Works**:
    - *Logic*: Checks agreement between:
        1. Velocity vs 15m Trend.
        2. CVD Direction vs Price Direction.
        3. Spot vs Perp Dominance (Leadership).
        4. Momentum State (Exhaustion vs Speed).
    - *Outputs*:
        - `ALIGNED`: Signals agree (Trend reliable).
        - `CONFLICT`: Signals actively disagree (e.g., Price UP, CVD DOWN).
        - `MIXED`: Some noise, no strong signal.

## 6. Multi-Timeframe Confluence (HTF)
**Answers Vision Q1: Structure & Regime**
- **Added**: A summary of 1H, 4H, and 1D structure alignment.
- **Why**: "The Trend is your Friend." Aligning LTF entries with HTF structure (Confluence) drastically increases win rate.
- **How It Works**:
    - *Logic*: Checks if close > open for 1H/4H/1D candles.
    - *Outputs*:
        - `FULL BULL` / `FULL BEAR`: All timeframes aligned (Strongest Signal).
        - `BULL CORRECTION`: HTF Up, but Session Down (Dip buy opportunity).
        - `BEAR RALLY`: HTF Down, but Session Up (Short squeeze/Short entry).
        - `MIXED STRUCTURE`: Timeframes conflict (Chop zone).

## 7. Daily Range Context
**Answers Vision Q1 (Structure) & Q5 (Volatility State)**
- **Added**: Visual bar showing current price position relative to today's High/Low.
- **Why**: "Mid-range" is the kill zone. Trading at the edges (Breakout vs Rejection) offers better R:R.
- **How It Works**:
    - *Logic*: `(Price - Low) / (High - Low)`.
    - *Outputs*:
        - **Red Zone (<10%)**: Near lows (Breakdown hazard or Bounce play).
        - **Green Zone (>90%)**: Near highs (Breakout hazard or Rejection play).
        - **Blue Zone**: Mid-range.

## 8. Inventory Imbalance (CVD)
**Answers Vision Q2: Liquidity & Inventory**
- **Added**: Visual comparison of Cumulative Volume Delta (Net Buying/Selling) vs Price.
- **Why**: Divergence is the #1 reversal signal.
- **How It Works**:
    - *Logic*: Compares cumulative buy/sell market orders against price action.
    - *Outputs*:
        - `ABSORPTION (Bearish)`: Price moving UP, CVD moving DOWN (Limit sellers capping upside).
        - `ABSORPTION (Bullish)`: Price moving DOWN, CVD moving UP (Limit buyers catching dumps).
        - `PASSIVE WALL`: Huge volume, no price change.

## 9. Spot vs Perp Difference
**Answers Vision Q3: Spot vs Perps**
- **Added**: Comparison of Spot CVD vs Perp CVD.
- **Why**: Reveals the driver of the move. Spot-driven moves are durable (Accumulation). Perp-driven moves are fragile (Squeezes/FOMO).
- **How It Works**:
    - *Logic*: `SpotDelta - PerpDelta`.
    - *Outputs*:
        - **Green Bar (Spot Led)**: Spot buying > Perp buying.
        - **Red Bar (Perp Led)**: Perp buying > Spot buying (Leverage driven).

## 10. Liquidation Monitor
**Answers Vision Q2: Liquidity & Inventory**
- **Added**: Tracker for "Rekt" positions (Forced market buys/sells).
- **Why**: Liquidations provide liquidity for reversals.
- **How It Works**:
    - *Logic*: Listens to Binance ForceOrder stream.
    - *Outputs*:
        - `LONG LIQ`: Forced Sells (Price drops, triggered stops).
        - `SHORT LIQ`: Forced Buys (Price pops, triggered stops).
        - **Bar Color**: Dominant side (Red = More Longs rekt, typically bearish/cascade pressure).

## 11. Core Reality (Velocity)
**Answers Vision Q5: Volatility State**
- **Added**: Main price display with pulsing "heartbeat" border.
- **Why**: Immediate visceral feel for market speed (Volatility).
- **How It Works**:
    - *Logic*: Change in price over last 10 seconds.
    - *Visuals*:
        - **Green Pulse**: Fast Upside move.
        - **Red Pulse**: Fast Downside move.
        - **Static**: Low volatility.

## 12. Structural Acceptance (TPO)
**Answers Vision Q1: Structure & Regime**
- **Added**: "Time Price Opportunity" heuristic.
- **Why**: Distinguishes "Exploration" (Just passing through) vs "Acceptance" (Building value).
- **How It Works**:
    - *Logic*: Tracks how long price stays in a $25 bucket.
    - *Outputs*:
        - `ACCEPTED`: Price has spent >15% of session time here.
        - `BUILDING`: >5% time.
        - `EXPLORATION`: <5% time (Price is searching).