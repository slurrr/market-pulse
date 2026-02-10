# Decisions

## 001. Architecture: Single File HTML/JS
- **Context**: Need to move fast, architecture doesn't matter, "throwaway" code.
- **Decision**: No build step, no framework (React/Vue/etc), just vanilla HTML5 + WebSocket.
- **Reason**: instant feedback loop, zero config, easier to just "open and run".

## 002. Data Source: Binance WebSocket
- **Context**: Need real-time "pulse".
- **Decision**: Connect directly to `wss://stream.binance.com:9443/ws/btcusdt@trade` in the client.
- **Reason**: Public, free, high fidelity, no API key needed for basic market data.

## 003. Initial Metrics
- **Decision**: Focus on Price, Velocity (10s change), Tape Speed (TPS), and Aggression (Buy/Sell Vol Ratio).
- **Reason**: These are the rawest units of "what is happening right now".

## 004. Regime Logic
- **Decision**: Define "Impulse" as high velocity + matched delta direction. Define "Absorption" as velocity opposing delta.
- **Reason**: Simple heuristic to detect if price is moving easily or fighting headwinds.

## 005. Market Pulse v0.6 Expansion (Situational Awareness)
- **Decision**: Shifted to a 3x3 Grid Layout.
  - **Why**: The single-column view was insufficient for monitoring multi-dimensional market state (Liquidity, Structure, Rotation) simultaneously.
- **Decision**: Added Binance Futures WebSocket (`fstream`).
  - **Why**: Spot data alone cannot detect leverage-driven moves or absorption. Comparing Spot CVD vs Perp CVD is a critical signal for "fake" vs "real" moves.
- **Decision**: Implemented "Liquidity Proxy" (Volume / PriceChange).
  - **Why**: We don't have full Orderbook Depth (L2) data via simple websocket streams easily without heaviness. This proxy ("Cost of Movement") effectively highlights hidden walls or thin books without needing L2 parsing.
- **Decision**: Visual "Pulsing" for High Velocity.
  - **Why**: Peripheral vision needs to catch "Panic" or "Euphoria" events even if the user isn't looking directly at the number.

## 006. HTF Context Integration
- **Decision**: Added `kline_1h`, `kline_4h`, `kline_1d` streams to the WebSocket.
- **Reason**: Needed real-time High Time Frame (HTF) context (trends, daily range) to calculate confluence without polling REST APIs.
- **Decision**: Added Row 4 to the Grid.
- **Reason**: HTF context is a "Foundation" layer. Placing it at the bottom anchor of the screen provides grounding without interrupting the flow of the Tape/L1 data.

## 007. Round 2: Refine & Consolidate (The Setup)
- **Context**: Dashboard had good data but felt "noisy" and scattered.
- **Decision**: Consolidate overlapping metrics.
  - **Action**: Merged "Aggression Efficiency" and "Inventory Imbalance" into a unified "Flow Quality" panel.
  - **Action**: Merged "HTF Trends", "Daily Range", and "Confluence" into a "Macro Structure" footer (later moved to Context column).
- **Reason**: Reduce number of panels to scan. Prerequisite for the radical "Triptych" simplification.

## 008. Round 3: Radical Simplification ("The Triptych")
- **Context**: Dashboard became a cluttered "kitchen sink" of 12+ disjointed panels. Failed to deliver "intelligible market states" (Vision Goal).
- **Decision**: Move to a strict **3-Column Layout** arranged by **Perspective** rather than Data Type.
  - **Col 1: The Setup (Context)**. Anchors the user. Contains Structure, Volatility, Session Context (Time/Trend). "Where are we?"
  - **Col 2: The Engine (Action)**. The active Pulse. Price, Velocity, Flow Quality (Merged), Market Tension. "What is happening now?"
  - **Col 3: The Field (Breadth)**. The environment. Altcoins, Relative Strength, Liquidations. "Who else is participating?"
- **Decision**: **Cut the Raw Tape**.
  - **Why**: It is "noise" that demands high cognitive load to parse.
  - **Replacement**: "Significant Trade Bubbles" integrated into the Flow/Price panel or similar high-level summary.
- **Decision**: **Delete "Anomalies" Panel**.
  - **Why**: "Listening for anomalies..." is usually empty space. Merge alerts into the main Pulse view as "Toasters" or status flags.

## 009. Round 4.5: Clarity & Evidence (Refinement)
- **Context**: "Radical Simplification" went too far by removing granular evidence (Tape/Events), eroding user trust in the high-level metrics.
- **Decision**: **Restore Granular Evidence Layer**.
  - **Action**: Re-introduced "Smart Tape" (filtered >$50k) and "Event Stream".
  - **Reason**: Users need to "verify" the high-level signals (e.g., "Why is regime Bullish?") by seeing the raw flow, even if filtered.
- **Decision**: **Differentiate Spot vs. Perp in Tape**.
  - **Action**: Tagged trades with `[S]` (Spot) and `[P]` (Perp) and dimmed Perps.
  - **Reason**: The structural difference between "Real Demand" (Spot) and "Leverage" (Perp) is critical for identifying traps and genuine moves (as per `vision.md`).
- **Decision**: **Restore TPO / Price Acceptance**.
  - **Action**: Added TPO visualization to Context column.
  - **Reason**: Essential for analyzing "Boring" markets (ranges/compression). Without it, the dashboard was blind to value building during low-volatility periods.
