        // CONFIG
        // CONFIG
        const WS_SPOT = 'wss://stream.binance.com:9443/stream?streams=btcusdt@trade/btcusdt@markPrice/ethusdt@trade/solusdt@trade/bnbusdt@trade/btcusdt@kline_1h/btcusdt@kline_4h/btcusdt@kline_1d';
        const WS_FUT = 'wss://fstream.binance.com/ws/btcusdt@aggTrade';
        const WS_LIQ = 'wss://fstream.binance.com/ws/!forceOrder@arr';

        // STATE
        const state = {
            btc: { current: 0, last: 0, history: [], startPrice: 0 },
            alts: { eth: 0, sol: 0, bnb: 0, ethStart: 0, solStart: 0, bnbStart: 0 },
            vol: { total: 0, whale: 0, buy: 0, sell: 0 }, // Session volume accumulators (decaying)
            perp: { buy: 0, sell: 0, price: 0 }, // Perp volume & price
            liq: { long: 0, short: 0 }, // Liquidation volumes
            tpo: {}, // Price bucket -> count
            cvd: 0, // Cumulative Volume Delta
            events: [], // Failure events
            lastHighVelEvent: null, // { time, price, dir }
            vwap: { sumProd: 0, sumVol: 0 },
            walls: {}, // price -> accumulated volume
            history: { btc: [], eth: [] }, // For correlation (1s snapshots)
            // NEW: Session context
            session: {
                startTime: Date.now(),
                tradeCount: 0,
                lastRegime: 'INITIALIZING',
                regimeChangeTime: Date.now()
            },
            // NEW: Momentum tracking (velocity history)
            velHistory: [], // {t, v} array for acceleration calc
            // NEW: Aggression efficiency (rolling window)
            effWindow: { delta: 0, priceChg: 0, startPrice: 0, startDelta: 0 },
            // NEW: Altcoin Universe (Dynamic Discovery)
            altUniverse: {
                tracked: {}, // symbol -> { price, startPrice, history, vol, tps, lastTrade }
                symbols: [], // Currently tracked symbols
                lastPromotion: null, // { symbol, time }
                wsConnection: null // Dynamic WebSocket
            },
            // NEW: HTF State
            htf: {
                '1h': { o: 0, h: 0, l: 0, c: 0, isGreen: false },
                '4h': { o: 0, h: 0, l: 0, c: 0, isGreen: false },
                '1d': { o: 0, h: 0, l: 0, c: 0, isGreen: false, chg: 0 }
            }
        };

        // UI CACHE
        const ui = {
            // CORE / HEADER
            clock: document.getElementById('clock'),
            status: document.getElementById('ws-status'), // Fixed: matches ui.status usage
            header: document.getElementById('main-header'), // Fixed: matches ui.header usage
            regimeBanner: document.getElementById('regime-banner'),

            // MAPPED KEYS (Matching Logic Usage)
            acceptState: document.getElementById('acceptance-state'),
            imbState: document.getElementById('imbalance-state'),
            imbBar: document.getElementById('imbalance-bar'),
            spotCvd: document.getElementById('spot-cvd-val'),
            perpCvd: document.getElementById('perp-cvd-val'),
            regime: document.getElementById('session-trend'), // Map old regime logic to new element

            // CONTEXT COL
            sessionAge: document.getElementById('session-age'),
            tradesSeen: document.getElementById('trades-seen'),
            sessionTrend: document.getElementById('session-trend'),
            regimeDuration: document.getElementById('regime-duration'),
            volRange: document.getElementById('vol-range'),
            volBar: document.getElementById('vol-bar'),
            htf1h: document.getElementById('htf-1h'),
            htf4h: document.getElementById('htf-4h'),
            htf1d: document.getElementById('htf-1d'),
            htfSummary: document.getElementById('htf-summary'),
            confluenceState: document.getElementById('confluence-state'),
            dayPosBar: document.getElementById('day-pos-bar'),
            dayChg: document.getElementById('day-chg'),

            // ENGINE COL
            btcPrice: document.getElementById('btc-price'),
            velVal: document.getElementById('vel-val'),
            velBar: document.getElementById('vel-bar'),
            momVel: document.getElementById('mom-vel'),
            momAcc: document.getElementById('mom-acc'),
            momBar: document.getElementById('mom-bar'),
            momState: document.getElementById('mom-state'),
            vwapVal: document.getElementById('vwap-val'),
            vwapDelta: document.getElementById('vwap-delta'),
            effRatio: document.getElementById('eff-ratio'),
            effState: document.getElementById('eff-state'),
            // New names for new logic
            imbalanceState: document.getElementById('imbalance-state'),
            imbalanceBar: document.getElementById('imbalance-bar'),
            spotCvdVal: document.getElementById('spot-cvd-val'),
            perpCvdVal: document.getElementById('perp-cvd-val'),

            cvdDiffBar: document.getElementById('cvd-diff-bar'),
            tensionBar: document.getElementById('tension-bar'),
            tensionState: document.getElementById('tension-state'),
            tensionDetail: document.getElementById('tension-detail'),

            // FIELD COL
            ethStr: document.getElementById('eth-str'),
            solStr: document.getElementById('sol-str'),
            bnbStr: document.getElementById('bnb-str'),
            corVal: document.getElementById('cor-val'),
            rotationBar: document.getElementById('rotation-bar'),
            altList: document.getElementById('alt-list'),
            altStatus: document.getElementById('alt-status'),
            altTrackingCount: document.getElementById('alt-tracking-count'),
            altLastPromo: document.getElementById('alt-last-promo'),
            whaleDom: document.getElementById('whale-dom-val'),
            whaleBar: document.getElementById('whale-bar'),
            liqQual: document.getElementById('liq-quality'),
            liqBar: document.getElementById('liq-bar'),
            liqLong: document.getElementById('liq-long-val'),
            liqShort: document.getElementById('liq-short-val'),
            liqTotal: document.getElementById('liq-total'),

            // Shared / Legacy support
            chg15m: document.getElementById('chg-15m'),
            trendRegime: document.getElementById('trend-regime'),

            // Round 4: Evidence Layer
            tapeList: document.getElementById('tape-list'),
            eventLog: document.getElementById('event-log'),
        };

        // CONNECT
        const ws = new WebSocket(WS_SPOT);
        const wsFut = new WebSocket(WS_FUT);
        const wsLiq = new WebSocket(WS_LIQ);

        ws.onopen = () => { ui.status.innerText = ":: ONLINE"; ui.status.style.color = "var(--accent-green)"; };
        ws.onmessage = (e) => {
            const msg = JSON.parse(e.data);
            if (msg.stream.includes('btcusdt@trade')) handleBTC(msg.data);
            else if (msg.stream.includes('kline')) handleKline(msg.data, msg.stream);
            else if (msg.stream.includes('trade')) handleAlt(msg.data, msg.stream.split('@')[0]);
        };

        wsFut.onmessage = (e) => {
            const t = JSON.parse(e.data);
            const price = parseFloat(t.p);
            const qty = parseFloat(t.q);
            const val = price * qty;
            const isSell = t.m;

            state.perp.price = price; // Track perp price

            if (isSell) state.perp.sell += val;
            else state.perp.buy += val;

            if (val > 250000) { // Smart Tape Threshold for Perps
                addTape(t, val, isSell, 'PERP');
            }
        };

        wsLiq.onmessage = (e) => {
            const data = JSON.parse(e.data);
            const liq = data.o; // Order object
            if (!liq) return;

            // "S": "SELL" -> Long liquidated (forced sell)
            // "S": "BUY"  -> Short liquidated (forced buy)
            const side = liq.S;
            const val = parseFloat(liq.q) * parseFloat(liq.p);

            if (side === 'SELL') state.liq.long += val;
            if (side === 'BUY') state.liq.short += val;

            if (val > 10000) {
                const type = side === 'SELL' ? 'LONG LIQ' : 'SHORT LIQ';
                const color = side === 'SELL' ? 'var(--accent-red)' : 'var(--accent-green)';
                // Logic: Long Liq = Forced Sell = Red Pressure. Short Liq = Forced Buy = Green Pressure.
                logEvent(type, `$${(val / 1000).toFixed(1)}k @ ${parseFloat(liq.p).toFixed(0)}`, color);
            }
        };

        function handleBTC(t) {
            const price = parseFloat(t.p);
            const qty = parseFloat(t.q);
            const val = price * qty;
            const isSell = t.m;

            if (state.btc.current === 0) state.btc.startPrice = price;
            state.btc.last = state.btc.current;
            state.btc.current = price;
            state.btc.history.push({ t: Date.now(), p: price });

            // Vol & Whale Stats
            state.vol.total += val;
            if (isSell) { state.vol.sell += val; state.cvd -= val; }
            else { state.vol.buy += val; state.cvd += val; }

            // Trade count for session context
            state.session.tradeCount++;

            if (val > 50000) { // Smart Tape Threshold
                state.vol.whale += val;
                addTape(t, val, isSell, 'SPOT');
            }

            // VWAP Accumulation
            state.vwap.sumProd += (price * qty);
            state.vwap.sumVol += qty;

            // Iceberg / Wall Detection (Heuristic: High Volume, Low Price Change)
            // We'll accumulate volume at specific price levels.
            // If a level absorbs > 50 BTC (approx 5M USD) without breaking, it's a wall.
            if (!state.walls[price]) state.walls[price] = 0;
            state.walls[price] += val;

            // Decay walls slowly to prevent stale levels
            // actually decay happens in loop

            if (state.walls[price] > 2000000) { // $2M absorbed
                // Check if price moved away? No, we are AT this price.
                // We need to check if we are STUCK here. 
                // Simple logic: huge volume at one price level = Interest.
                // We will log it if it gets really big.
                if (state.walls[price] > 5000000 && !state.walls[price + '_logged']) {
                    logEvent('ICEBERG', `>$5M absorbed at ${price}`, 'var(--accent-purple)');
                    state.walls[price + '_logged'] = true;
                }
            }

            // TPO (Acceptance)
            const bucket = Math.floor(price / 25) * 25; // $25 buckets
            state.tpo[bucket] = (state.tpo[bucket] || 0) + 1;

            // UI
            ui.btcPrice.innerText = price.toFixed(2);
            ui.btcPrice.style.color = price >= state.btc.last ? 'var(--accent-green)' : 'var(--accent-red)';
        }

        function handleAlt(t, s) {
            const p = parseFloat(t.p);
            if (s.includes('eth')) state.alts.eth = p;
            if (s.includes('sol')) state.alts.sol = p;
            if (s.includes('bnb')) state.alts.bnb = p;

            if (state.alts.ethStart === 0 && s.includes('eth')) state.alts.ethStart = p;
            if (state.alts.solStart === 0 && s.includes('sol')) state.alts.solStart = p;
            if (state.alts.bnbStart === 0 && s.includes('bnb')) state.alts.bnbStart = p;
        }

        function handleKline(k, stream) {
            const candle = k.k;
            const tf = stream.split('_')[1]; // 1h, 4h, 1d

            if (state.htf[tf]) {
                state.htf[tf].o = parseFloat(candle.o);
                state.htf[tf].h = parseFloat(candle.h);
                state.htf[tf].l = parseFloat(candle.l);
                state.htf[tf].c = parseFloat(candle.c);
                state.htf[tf].isGreen = state.htf[tf].c >= state.htf[tf].o;

                if (tf === '1d') {
                    // Calc daily change here for accuracy
                    const chg = ((state.htf['1d'].c - state.htf['1d'].o) / state.htf['1d'].o) * 100;
                    state.htf['1d'].chg = chg;
                }
            }
        }

        function addTape(t, val, isSell, type) {
            const row = document.createElement('div');
            row.className = 'tape-row';
            row.style.display = 'flex';
            row.style.justifyContent = 'space-between';
            row.style.fontSize = '0.7rem';
            row.style.marginBottom = '2px';

            const isSpot = type === 'SPOT';
            const color = isSell ? 'var(--accent-red)' : 'var(--accent-green)';

            row.style.color = color;
            if (!isSpot) row.style.opacity = '0.7'; // Dim perps slightly

            // Highlight Whales > 500k
            if (val > 500000) {
                row.style.background = isSell ? 'rgba(255, 59, 48, 0.2)' : 'rgba(52, 199, 89, 0.2)';
                row.style.fontWeight = 'bold';
                row.style.opacity = '1'; // Whales always bright
            }

            const time = new Date(t.T).toLocaleTimeString().split(' ')[0];
            const price = parseFloat(t.p).toFixed(2);
            const size = (val / 1000).toFixed(1) + 'k';
            const typeTag = isSpot ? 'S' : 'P';

            row.innerHTML = `<span style="width:30px; opacity:0.8">[${typeTag}]</span> <span>${price}</span> <span>${size}</span>`;

            ui.tapeList.prepend(row);
            if (ui.tapeList.children.length > 20) ui.tapeList.lastChild.remove();
        }

        function logEvent(type, desc, color) {
            const row = document.createElement('div');
            row.className = 'event-row';
            row.style.borderColor = color || '#888';

            const time = new Date().toLocaleTimeString().split(' ')[0];
            row.innerHTML = `<span style="color:${color || '#ccc'}; font-weight:bold;">${type}</span> <span style="color:#666;">${time}</span><br><span style="color:#aaa;">${desc}</span>`;

            // Clear "No events" msg
            if (ui.eventLog.innerText.includes('No events')) ui.eventLog.innerHTML = '';

            ui.eventLog.prepend(row);
            if (ui.eventLog.children.length > 10) ui.eventLog.lastChild.remove();
        }

        // ANALYSIS LOOP (1s)
        setInterval(() => {
            const now = Date.now();
            ui.clock.innerText = new Date().toLocaleTimeString();

            // Snapshot for Correlation
            if (state.btc.current > 0 && state.alts.eth > 0) {
                state.history.btc.push(state.btc.current);
                state.history.eth.push(state.alts.eth);
                if (state.history.btc.length > 300) { // Keep 5 mins
                    state.history.btc.shift();
                    state.history.eth.shift();
                }
            }

            // 1. VELOCITY & FAILURE DETECTION
            const h = state.btc.history;
            if (h.length < 10) return;

            // Prune history
            state.btc.history = h.filter(x => now - x.t < 900000); // 15m

            const pNow = state.btc.current;
            const p10s = h.find(x => x.t >= now - 10000)?.p || pNow;
            const vel = pNow - p10s;

            ui.velVal.innerText = vel.toFixed(2);
            ui.velVal.className = vel > 0 ? 'val-norm c-up' : (vel < 0 ? 'val-norm c-down' : 'val-norm');
            const velPct = Math.min(100, Math.max(0, 50 + (vel * 2)));
            ui.velBar.style.width = velPct + '%';
            ui.velBar.style.background = vel > 0 ? 'var(--accent-green)' : 'var(--accent-red)';

            // PULSE EFFECT
            ui.header.className = '';
            if (vel > 25) ui.header.className = 'pulse-up';
            if (vel < -25) ui.header.className = 'pulse-down';

            // Failure Logic
            if (Math.abs(vel) > 40 && !state.lastHighVelEvent) {
                // Register Event start
                state.lastHighVelEvent = { t: now, p: pNow, dir: vel > 0 ? 1 : -1, peak: pNow };
            } else if (state.lastHighVelEvent) {
                // Track outcome
                const e = state.lastHighVelEvent;
                if (e.dir === 1 && pNow > e.peak) e.peak = pNow;
                if (e.dir === -1 && pNow < e.peak) e.peak = pNow;

                // Check 10s later
                if (now - e.t > 10000) {
                    const moveSize = Math.abs(e.peak - e.p); // Size of move
                    const retracement = Math.abs(pNow - e.peak); // How much we gave back

                    if (retracement > moveSize * 0.8) {
                        logEvent('REJECTION', `Fast move to ${e.peak.toFixed(0)} fully retraced`, 'var(--accent-red)');
                    } else if (retracement < moveSize * 0.3) {
                        logEvent('VALIDATION', `Move to ${e.peak.toFixed(0)} accepted`, 'var(--accent-green)');
                    }
                    state.lastHighVelEvent = null;
                }
            }

            // 2. TPO / ACCEPTANCE
            const bucket = Math.floor(pNow / 25) * 25;
            const count = state.tpo[bucket] || 0;
            // Simple heuristic: if we've spent > 10% of ticks here, it's accepted
            const totalTicks = Object.values(state.tpo).reduce((a, b) => a + b, 0);
            const conc = count / totalTicks;

            if (conc > 0.15) {
                // ui.acceptState.innerText = "ACCEPTED";
                // ui.acceptState.style.color = "var(--accent-green)";
            } else if (conc > 0.05) {
                // ui.acceptState.innerText = "BUILDING";
                // ui.acceptState.style.color = "var(--text-main)";
            } else {
                // ui.acceptState.innerText = "EXPLORATION";
                // ui.acceptState.style.color = "var(--accent-yellow)";
            }

            // 3. INVENTORY IMBALANCE (CVD vs PRICE)
            // Normalize CVD since start
            const priceChg = pNow - state.btc.startPrice;
            // ui.cvdVal/dpVal removed

            // Heuristic: CVD and Price should move together.
            // If Price is UP but CVD is DOWN -> DIVERGENCE (Spot selling / perp aping?)
            let imbState = "BALANCED";
            let imbColor = "#555";
            let imbBarPos = 50;

            if (priceChg > 50 && state.cvd < -1000000) {
                imbState = "ABSORPTION (Bearish)";
                imbColor = "var(--accent-red)";
                imbBarPos = 20;
            } else if (priceChg < -50 && state.cvd > 1000000) {
                imbState = "ABSORPTION (Bullish)";
                imbColor = "var(--accent-green)";
                imbBarPos = 80;
            } else if (Math.abs(state.cvd) > 5000000 && Math.abs(priceChg) < 20) {
                imbState = "PASSIVE WALL";
                imbColor = "var(--accent-purple)";
            }

            ui.imbState.innerText = imbState;
            ui.imbState.style.color = imbColor;
            ui.imbBar.style.width = imbBarPos + '%';
            ui.imbBar.style.background = imbColor;

            // SPOT VS PERP RESTORED
            // Decay perp vols
            state.perp.buy *= 0.99; state.perp.sell *= 0.99;
            const spotDelta = state.vol.buy - state.vol.sell;
            const perpDelta = state.perp.buy - state.perp.sell;
            const deltaDiff = spotDelta - perpDelta; // Positive = Spot Leading, Negative = Perp Leading

            ui.spotCvd.innerText = "S: " + (spotDelta / 1000).toFixed(0) + "k";
            ui.perpCvd.innerText = "P: " + (perpDelta / 1000).toFixed(0) + "k";

            // Re-use logic: 0 = Perp Led (Red), 100 = Spot Led (Green)
            const diffMax = 2000000;
            const diffPct = 50 + ((deltaDiff / diffMax) * 50);
            ui.cvdDiffBar.style.width = Math.max(0, Math.min(100, diffPct)) + '%';
            ui.cvdDiffBar.style.background = deltaDiff > 0 ? 'var(--accent-green)' : 'var(--accent-red)';

            // BASIS (Removed UI)
            // if (state.btc.current && state.perp.price) { ... }

            // LIQUIDATIONS
            // Decay liqs
            state.liq.long *= 0.995; state.liq.short *= 0.995;
            const lLong = state.liq.long;
            const lShort = state.liq.short;
            const lTotal = lLong + lShort;

            ui.liqTotal.innerText = (lTotal / 1000).toFixed(0) + 'k';

            const lPct = lTotal > 0 ? (lLong / lTotal) * 100 : 50;
            // Bar shows Long Liqs (Left/Green?) vs Short Liqs (Right/Red?)
            // Let's normalize: Left = Longs Rekt (Sells), Right = Shorts Rekt (Buys).
            // Actually standard: Longs Rekt -> Sell Pressure. Shorts Rekt -> Buy Pressure.
            // Let's color the bar based on who is dominant.

            ui.liqBar.style.width = lPct + '%';
            // If Longs > Shorts (More Longs Rekt), usually bearish outcome (cascade). Color Red?
            // If Shorts > Longs (More Shorts Rekt), usually bullish outcome (squeeze). Color Green?
            ui.liqBar.style.background = lLong > lShort ? 'var(--accent-red)' : 'var(--accent-green)';

            ui.liqLong.innerText = "L: " + (lLong / 1000).toFixed(0) + "k";
            ui.liqShort.innerText = "S: " + (lShort / 1000).toFixed(0) + "k";

            // 4. BREADTH
            // Decay volumes
            state.vol.total *= 0.99; state.vol.whale *= 0.99;

            const whaleRatio = state.vol.total > 0 ? (state.vol.whale / state.vol.total) * 100 : 0;
            ui.whaleDom.innerText = whaleRatio.toFixed(1) + '%';
            ui.whaleBar.style.width = whaleRatio + '%';

            if (whaleRatio > 60) { ui.liqQual.innerText = "INSTITUTIONAL"; ui.liqQual.style.color = "var(--accent-purple)"; }
            else if (whaleRatio < 20) { ui.liqQual.innerText = "RETAIL / NOISE"; ui.liqQual.style.color = "var(--text-dim)"; }
            else { ui.liqQual.innerText = "MIXED"; ui.liqQual.style.color = "var(--text-main)"; }

            // 5. REGIME & MISC
            const chg15 = ((pNow - (h.find(x => x.t >= now - 900000)?.p || pNow)) / pNow) * 100;
            // ui.chg15m.innerText = (chg15 > 0 ? "+" : "") + chg15.toFixed(2) + "%";
            // ui.chg15m.className = chg15 > 0 ? 'val-norm c-up' : 'val-norm c-down';

            // Vol Compression
            let comp = 0;
            const recent = h.filter(x => now - x.t < 600000); // 10m
            if (recent.length > 0) {
                const highs = recent.map(x => x.p);
                const r = Math.max(...highs) - Math.min(...highs);
                ui.volRange.innerText = r.toFixed(0);
                const rPct = (r / pNow) * 100;
                comp = Math.max(0, Math.min(100, (1 - (rPct / 0.5)) * 100)); // normalized to 0.5% range
                ui.volBar.style.width = comp + '%';
                ui.volBar.style.background = comp > 80 ? "var(--accent-orange)" : "var(--accent-blue)";
            }

            // 6. VWAP Logic
            try {
                if (state.vwap && typeof state.vwap.sumVol === 'number' && state.vwap.sumVol > 0) {
                    const vwap = state.vwap.sumProd / state.vwap.sumVol;
                    ui.vwapVal.innerText = vwap.toFixed(2);

                    const diff = state.btc.current - vwap;
                    const diffPct = (diff / vwap) * 100;

                    ui.vwapDelta.innerText = diff.toFixed(2) + " (" + (diff > 0 ? "+" : "") + diffPct.toFixed(2) + "%)";
                    ui.vwapDelta.style.color = diff > 0 ? "var(--accent-green)" : "var(--accent-red)";

                    if (diffPct > 0.5) { // ui.trendRegime.innerText = "BULLISH EXTENSION"; ui.trendRegime.style.color = "var(--accent-green)"; 
                    } else if (diffPct < -0.5) { // ui.trendRegime.innerText = "BEARISH EXTENSION"; ui.trendRegime.style.color = "var(--accent-red)"; 
                    } else if (diff > 0) { // ui.trendRegime.innerText = "ABOVE VWAP"; ui.trendRegime.style.color = "var(--text-main)"; 
                    } else { // ui.trendRegime.innerText = "BELOW VWAP"; ui.trendRegime.style.color = "var(--text-main)"; 
                    }
                }
            } catch (e) { console.log(e); }

            // 7. Correlation Logic
            if (state.history.btc.length > 60) {
                // simple correlation
                const n = state.history.btc.length;
                const x = state.history.btc;
                const y = state.history.eth;

                let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;
                for (let i = 0; i < n; i++) {
                    sumX += x[i];
                    sumY += y[i];
                    sumXY += x[i] * y[i];
                    sumX2 += x[i] * x[i];
                    sumY2 += y[i] * y[i];
                }

                const numer = (n * sumXY) - (sumX * sumY);
                const denom = Math.sqrt(((n * sumX2) - (sumX * sumX)) * ((n * sumY2) - (sumY * sumY)));

                if (denom !== 0) {
                    const r = numer / denom;
                    ui.corVal.innerText = r.toFixed(3);
                    if (r > 0.8) ui.corVal.style.color = "var(--accent-green)";
                    else if (r < 0.3) ui.corVal.style.color = "var(--accent-wild)";
                    else ui.corVal.style.color = "var(--text-dim)";
                }
            }

            if (comp > 80) ui.regime.innerText = "COMPRESSED / COIL";
            else if (Math.abs(vel) > 30) ui.regime.innerText = "EXPANSION";
            else ui.regime.innerText = "BALANCED FLOW";

            // REGIME COLOR LOGIC
            let regTxt = "BALANCED FLOW";
            let regCol = "var(--text-main)";

            if (comp > 80) { regTxt = "COMPRESSED / COIL"; regCol = "var(--accent-yellow)"; }
            else if (vel > 25) { regTxt = "BULLISH IMPULSE"; regCol = "var(--accent-green)"; }
            else if (vel < -25) { regTxt = "BEARISH IMPULSE"; regCol = "var(--accent-red)"; }
            else if (chg15 > 0.25) { regTxt = "TREND UP"; regCol = "var(--accent-green)"; }
            else if (chg15 < -0.25) { regTxt = "TREND DOWN"; regCol = "var(--accent-red)"; }

            ui.regime.innerText = regTxt;
            ui.regime.style.color = regCol;

            // Rel Strength
            const ethP = state.alts.eth;
            const solP = state.alts.sol;
            const bnbP = state.alts.bnb;

            if (ethP && state.btc.current) {
                // Ratio changes since load
                const btcP = state.btc.current;
                const btcStart = state.btc.startPrice;
                const ethStart = state.alts.ethStart;

                const btcPerf = (btcP - btcStart) / btcStart;
                const ethPerf = (ethP - ethStart) / ethStart;
                const ethRel = (ethPerf - btcPerf) * 100;

                ui.ethStr.innerText = (ethRel > 0 ? "+" : "") + ethRel.toFixed(2) + '%';
                ui.ethStr.className = ethRel > 0.1 ? 'val-norm c-up' : (ethRel < -0.1 ? 'val-norm c-down' : 'val-norm');

                // Simplified placeholders for SOL/BNB logic (same pattern)
                // In production would refactor into helper
                ui.solStr.innerText = "0.00%";
                ui.bnbStr.innerText = "0.00%";

                // Fix for SOL rel strength calculation
                if (state.alts.solStart > 0) {
                    const solPerf = (solP - state.alts.solStart) / state.alts.solStart;
                    const solRel = (solPerf - btcPerf) * 100;
                    ui.solStr.innerText = (solRel > 0 ? "+" : "") + solRel.toFixed(2) + '%';
                    ui.solStr.className = solRel > 0.1 ? 'val-norm c-up' : (solRel < -0.1 ? 'val-norm c-down' : 'val-norm');
                }

                // Fix for BNB rel strength calculation
                if (state.alts.bnbStart > 0) {
                    const bnbPerf = (bnbP - state.alts.bnbStart) / state.alts.bnbStart;
                    const bnbRel = (bnbPerf - btcPerf) * 100;
                    ui.bnbStr.innerText = (bnbRel > 0 ? "+" : "") + bnbRel.toFixed(2) + '%';
                    ui.bnbStr.className = bnbRel > 0.1 ? 'val-norm c-up' : (bnbRel < -0.1 ? 'val-norm c-down' : 'val-norm');
                }

            }

            // Track regime changes for duration
            if (regTxt !== state.session.lastRegime) {
                state.session.lastRegime = regTxt;
                state.session.regimeChangeTime = now;
            }

            // =============================================
            // NEW PANEL LOGIC (Row 3)
            // =============================================

            // 8. SESSION CONTEXT
            const sessionAgeMs = now - state.session.startTime;
            const sessionAgeMins = Math.floor(sessionAgeMs / 60000);
            const sessionAgeHours = Math.floor(sessionAgeMins / 60);

            if (sessionAgeHours > 0) {
                ui.sessionAge.innerText = sessionAgeHours + 'h ' + (sessionAgeMins % 60) + 'm';
            } else {
                ui.sessionAge.innerText = sessionAgeMins + 'm';
            }

            ui.tradesSeen.innerText = state.session.tradeCount.toLocaleString();

            const regimeDurMs = now - state.session.regimeChangeTime;
            const regimeDurSec = Math.floor(regimeDurMs / 1000);
            const regimeDurMin = Math.floor(regimeDurSec / 60);
            if (regimeDurMin > 0) {
                ui.regimeDuration.innerText = regimeDurMin + 'm ' + (regimeDurSec % 60) + 's';
            } else {
                ui.regimeDuration.innerText = regimeDurSec + 's';
            }

            // Session trend: compare current to start
            const sessionChgPct = ((pNow - state.btc.startPrice) / state.btc.startPrice) * 100;
            if (Math.abs(sessionChgPct) < 0.1) {
                ui.sessionTrend.innerText = 'FLAT (' + sessionChgPct.toFixed(2) + '%)';
                ui.sessionTrend.style.color = 'var(--text-dim)';
            } else if (sessionChgPct > 0) {
                ui.sessionTrend.innerText = 'UP ' + sessionChgPct.toFixed(2) + '%';
                ui.sessionTrend.style.color = 'var(--accent-green)';
            } else {
                ui.sessionTrend.innerText = 'DOWN ' + sessionChgPct.toFixed(2) + '%';
                ui.sessionTrend.style.color = 'var(--accent-red)';
            }

            // 9. MOMENTUM HEALTH (Exhaustion Detection)
            // Store velocity history for acceleration
            state.velHistory.push({ t: now, v: vel });
            state.velHistory = state.velHistory.filter(x => now - x.t < 30000); // 30s window

            ui.momVel.innerText = vel.toFixed(1);
            ui.momVel.style.color = vel > 0 ? 'var(--accent-green)' : 'var(--accent-red)';

            // Calc acceleration: delta of velocity over last 5s
            let acc = 0;
            const recentVel = state.velHistory.filter(x => now - x.t < 5000);
            const olderVel = state.velHistory.filter(x => now - x.t >= 5000 && now - x.t < 10000);
            if (recentVel.length > 0 && olderVel.length > 0) {
                const avgRecent = recentVel.reduce((a, b) => a + b.v, 0) / recentVel.length;
                const avgOlder = olderVel.reduce((a, b) => a + b.v, 0) / olderVel.length;
                acc = avgRecent - avgOlder;
            }

            ui.momAcc.innerText = acc.toFixed(1);
            ui.momAcc.style.color = acc > 0 ? 'var(--accent-green)' : 'var(--accent-red)';

            // Momentum state heuristic
            let momState = 'STEADY';
            let momCol = 'var(--text-dim)';
            let momBarPct = 50;

            if (Math.abs(vel) > 15) { // Only care if there's movement
                if ((vel > 0 && acc > 5) || (vel < 0 && acc < -5)) {
                    momState = 'ACCELERATING';
                    momCol = vel > 0 ? 'var(--accent-green)' : 'var(--accent-red)';
                    momBarPct = vel > 0 ? 80 : 20;
                } else if ((vel > 0 && acc < -3) || (vel < 0 && acc > 3)) {
                    momState = 'EXHAUSTING';
                    momCol = 'var(--accent-yellow)';
                    momBarPct = 50;
                } else {
                    momState = 'CRUISING';
                    momCol = 'var(--text-main)';
                    momBarPct = vel > 0 ? 65 : 35;
                }
            }

            ui.momState.innerText = momState;
            ui.momState.style.color = momCol;
            ui.momBar.style.width = momBarPct + '%';
            ui.momBar.style.background = momCol;

            // 10. AGGRESSION EFFICIENCY
            // How well does delta (CVD) translate to price movement?
            // Rolling window: reset every 60s or when direction changes
            const effWindowAge = now - (state.effWindow.startTime || state.session.startTime);

            if (effWindowAge > 60000 || !state.effWindow.startTime) {
                // Reset window
                state.effWindow.startTime = now;
                state.effWindow.startPrice = pNow;
                state.effWindow.startDelta = state.cvd;
            }

            const windowDelta = state.cvd - state.effWindow.startDelta;
            const windowPriceChg = pNow - state.effWindow.startPrice;

            // ui.aggDelta/aggPrice removed

            // Efficiency = price movement per unit of CVD
            // If delta is pushing but price isn't moving = low efficiency (absorption)
            let effLabel = '--';
            let effCol = 'var(--text-dim)';
            let effStateText = 'measuring...';

            if (Math.abs(windowDelta) > 25000) { // Reduced threshold (approx 0.25 BTC)
                const effRatio = Math.abs(windowPriceChg) / (Math.abs(windowDelta) / 1000000);

                if (effRatio > 50) {
                    effLabel = 'HIGH';
                    effCol = 'var(--accent-green)';
                    effStateText = 'Price moving easily';
                } else if (effRatio > 20) {
                    effLabel = 'NORMAL';
                    effCol = 'var(--text-main)';
                    effStateText = 'Balanced translation';
                } else if (effRatio > 5) {
                    effLabel = 'LOW';
                    effCol = 'var(--accent-yellow)';
                    effStateText = 'Resistance detected';
                } else {
                    effLabel = 'ABSORBED';
                    effCol = 'var(--accent-red)';
                    effStateText = 'Hidden wall likely';
                }
            } else {
                // Low volume handling
                if (effWindowAge > 10000) {
                    effLabel = 'LOW VOL';
                    effStateText = 'Flow too weak to measure';
                }
            }

            ui.effRatio.innerText = effLabel;
            ui.effRatio.style.color = effCol;
            ui.effState.innerText = effStateText;
            ui.effState.style.color = effCol;

            // 11. MARKET TENSION (Signal Conflict)
            // Compare multiple signals for agreement/disagreement
            let tensions = [];
            let agreementScore = 0;

            // Signal 1: Velocity vs 15m trend (short vs medium term)
            const velDir = vel > 5 ? 1 : (vel < -5 ? -1 : 0);
            const trendDir = chg15 > 0.1 ? 1 : (chg15 < -0.1 ? -1 : 0);
            if (velDir !== 0 && trendDir !== 0) {
                if (velDir === trendDir) agreementScore += 1;
                else { agreementScore -= 1; tensions.push('Vel↔Trend'); }
            }

            // Signal 2: CVD direction vs Price direction
            const cvdDir = state.cvd > 500000 ? 1 : (state.cvd < -500000 ? -1 : 0);
            const priceDir = pNow > state.btc.startPrice + 20 ? 1 : (pNow < state.btc.startPrice - 20 ? -1 : 0);
            if (cvdDir !== 0 && priceDir !== 0) {
                if (cvdDir === priceDir) agreementScore += 1;
                else { agreementScore -= 1; tensions.push('CVD↔Price'); }
            }

            // Signal 3: Spot vs Perp leadership
            const spotLead = spotDelta > perpDelta + 100000;
            const perpLead = perpDelta > spotDelta + 100000;
            if ((spotLead && priceDir > 0) || (perpLead && priceDir < 0)) {
                agreementScore += 1;
            } else if ((perpLead && priceDir > 0) || (spotLead && priceDir < 0)) {
                agreementScore -= 0.5;
                tensions.push('Spot↔Perp');
            }

            // Signal 4: Momentum state vs velocity
            if (momState === 'EXHAUSTING' && Math.abs(vel) > 15) {
                agreementScore -= 1;
                tensions.push('Momentum Fade');
            }

            // Normalize to 0-100 bar
            const tensionBarPct = Math.max(0, Math.min(100, 50 + (agreementScore * 15)));
            ui.tensionBar.style.width = tensionBarPct + '%';

            let tensionState = 'UNCLEAR';
            let tensionCol = 'var(--accent-yellow)';

            if (agreementScore >= 2) {
                tensionState = 'ALIGNED';
                tensionCol = 'var(--accent-green)';
            } else if (agreementScore <= -1) {
                tensionState = 'CONFLICT';
                tensionCol = 'var(--accent-red)';
            } else if (tensions.length > 0) {
                tensionState = 'MIXED';
                tensionCol = 'var(--accent-yellow)';
            }

            ui.tensionState.innerText = tensionState;
            ui.tensionState.style.color = tensionCol;
            ui.tensionBar.style.background = tensionCol;

            // Silence Mixed/Unclear states
            if (tensionState === 'MIXED' || tensionState === 'UNCLEAR') {
                ui.tensionState.style.opacity = '0.5';
                ui.tensionBar.style.opacity = '0.3';
            } else {
                ui.tensionState.style.opacity = '1';
                ui.tensionBar.style.opacity = '1';
            }

            if (tensions.length > 0) {
                ui.tensionDetail.innerText = tensions.join(' | ');
            } else {
                ui.tensionDetail.innerText = agreementScore >= 2 ? 'Signals coherent' : 'No strong conflicts';
            }

            // TPO Logic
            const tpoCounts = Object.values(state.tpo);
            if (tpoCounts.length > 0) {
                const maxTpo = Math.max(...tpoCounts);
                const currentBucket = Math.floor(state.btc.current / 25) * 25;
                const currentCount = state.tpo[currentBucket] || 0;
                const conc = currentCount / maxTpo;

                // Helper to find acceptance
                let status = "EXPLORING";
                let col = "var(--text-dim)";

                if (conc > 0.8) { status = "ACCEPTED"; col = "var(--accent-green)"; }
                else if (conc < 0.2) { status = "REJECTED"; col = "var(--accent-red)"; }

                if (ui.acceptState) {
                    ui.acceptState.innerText = status;
                    ui.acceptState.style.color = col;

                }
            }

            // 12. HTF UI UPDATE (Row 4)
            // Render HTF Trends
            const t1h = state.htf['1h'];
            const t4h = state.htf['4h'];
            const t1d = state.htf['1d'];

            if (t1h.c > 0) {
                ui.htf1h.innerText = t1h.isGreen ? 'BULL' : 'BEAR';
                ui.htf1h.style.color = t1h.isGreen ? 'var(--accent-green)' : 'var(--accent-red)';

                ui.htf4h.innerText = t4h.isGreen ? 'BULL' : 'BEAR';
                ui.htf4h.style.color = t4h.isGreen ? 'var(--accent-green)' : 'var(--accent-red)';

                ui.htf1d.innerText = t1d.isGreen ? 'BULL' : 'BEAR';
                ui.htf1d.style.color = t1d.isGreen ? 'var(--accent-green)' : 'var(--accent-red)';

                // Summary Line
                let htfScore = 0;
                if (t1h.isGreen) htfScore++; else htfScore--;
                if (t4h.isGreen) htfScore++; else htfScore--;
                if (t1d.isGreen) htfScore++; else htfScore--;

                if (htfScore === 3) ui.htfSummary.innerText = "FULL TIMEFRAME ALIGNMENT (UP)";
                else if (htfScore === -3) ui.htfSummary.innerText = "FULL TIMEFRAME ALIGNMENT (DOWN)";
                else ui.htfSummary.innerText = "MIXED STRUCTURE";
            }

            // Render Daily Range
            if (t1d.c > 0) {
                ui.dayChg.innerText = (t1d.chg > 0 ? "+" : "") + t1d.chg.toFixed(2) + "%";
                ui.dayChg.className = t1d.chg > 0 ? "val-norm c-up" : "val-norm c-down";

                // Position in range
                const range = t1d.h - t1d.l;
                if (range > 0) {
                    const pos = t1d.c - t1d.l;
                    const posPct = (pos / range) * 100;
                    ui.dayPosBar.style.width = posPct + '%';

                    // Color based on where we are
                    if (posPct > 90) ui.dayPosBar.style.background = "var(--accent-green)"; // Breakout danger/opportunity
                    else if (posPct < 10) ui.dayPosBar.style.background = "var(--accent-red)"; // Breakdown danger/opportunity
                    else ui.dayPosBar.style.background = "var(--accent-blue)";
                }
            }

            // Render Confluence (LTF vs HTF)
            // LTF = Session Trend (sessionChgPct) + 15m Change
            // HTF = 4H + 1D direction
            if (t4h.c > 0 && Math.abs(state.btc.current) > 0) {
                let confPoints = 0;
                let confTotal = 0;

                // HTF Bias
                const htfBias = t4h.isGreen && t1d.isGreen ? 1 : ((!t4h.isGreen && !t1d.isGreen) ? -1 : 0);

                // LTF Bias
                const ltfBias = sessionChgPct > 0.1 ? 1 : (sessionChgPct < -0.1 ? -1 : 0);

                let confState = "NEUTRAL";
                let confCol = "#555";

                if (htfBias === 1) {
                    if (ltfBias === 1) { confState = "FULL BULL"; confCol = "var(--accent-green)"; confPoints = 10; }
                    else if (ltfBias === -1) { confState = "BULL CORRECTION"; confCol = "var(--accent-yellow)"; confPoints = 5; }
                    else { confState = "BULL DRIFT"; confCol = "var(--text-main)"; confPoints = 6; }
                } else if (htfBias === -1) {
                    if (ltfBias === -1) { confState = "FULL BEAR"; confCol = "var(--accent-red)"; confPoints = -10; }
                    else if (ltfBias === 1) { confState = "BEAR RALLY"; confCol = "var(--accent-yellow)"; confPoints = -5; }
                    else { confState = "BEAR DRIFT"; confCol = "var(--text-main)"; confPoints = -6; }
                } else {
                    // Mixed HTF
                    if (lTotal > 0) { // If significant liquidations 
                        confState = "CHOP / INDECISION";
                        confCol = "var(--text-dim)";
                    }
                }

                ui.confState.innerText = confState;
                ui.confState.style.color = confCol;

                // Bars logic removed for simplicity
            }

        }, 1000);

        // =============================================
        // DYANMIC ALTCOIN DISCOVERY LOGIC
        // =============================================

        // 1. Startup Discovery
        // 1. Startup Discovery via WebSocket (No CORS)
        function initAltcoinDiscovery() {
            ui.altStatus.innerText = "CONNECTING...";

            // Use !ticker@arr for initial population
            const wsTicker = new WebSocket('wss://stream.binance.com:9443/ws/!ticker@arr');

            wsTicker.onopen = () => {
                ui.altStatus.innerText = "SCANNING...";
            };

            wsTicker.onmessage = (e) => {
                const data = JSON.parse(e.data);
                if (!Array.isArray(data)) return;

                // Filter universe: USDT pairs, reasonable volume
                const universe = data.filter(t => {
                    return t.s.endsWith('USDT') &&
                        parseFloat(t.q) > 1000000 && // >$1M 24h vol
                        !t.s.includes('UPUSDT') &&
                        !t.s.includes('DOWNUSDT') &&
                        !t.s.includes('TUSD') &&
                        !t.s.includes('USDC') &&
                        !t.s.includes('FDUSD');
                });

                // Score candidates
                const candidates = universe.map(t => {
                    const priceChg = Math.abs(parseFloat(t.P));
                    const volObj = parseFloat(t.q);

                    // Simple static score
                    const score = (priceChg * 2) + (Math.log10(volObj) * 5);

                    return {
                        symbol: t.s,
                        score,
                        priceChg,
                        lastPrice: parseFloat(t.c)
                    };
                });

                // Sort and pick top 20
                candidates.sort((a, b) => b.score - a.score);
                const initialSet = candidates.slice(0, 20);

                // Initialize state
                state.altUniverse.symbols = initialSet.map(c => c.symbol);
                initialSet.forEach(c => {
                    state.altUniverse.tracked[c.symbol] = {
                        price: c.lastPrice,
                        startPrice: c.lastPrice,
                        history: [],
                        vol: 0,
                        tps: 0,
                        lastTrade: Date.now(),
                        score: 0,
                        staticScore: c.score,
                        reason: 'INIT'
                    };
                });

                ui.altStatus.innerText = "LIVE";
                ui.altTrackingCount.innerText = state.altUniverse.symbols.length;

                // Start tracking specific trades
                updateAltcoinStream();

                // Close ticker stream to save bandwidth (we switch to trade streams)
                wsTicker.close();
            };

            wsTicker.onerror = (err) => {
                console.error("Ticker WS Error", err);
                ui.altStatus.innerText = "WS ERR";
            };
        }

        // 2. Dynamic WebSocket
        function updateAltcoinStream() {
            if (state.altUniverse.wsConnection) {
                state.altUniverse.wsConnection.close();
            }

            const streams = state.altUniverse.symbols.map(s => `${s.toLowerCase()}@trade`).join('/');
            const socketUrl = `wss://stream.binance.com:9443/stream?streams=${streams}`;

            const wsAlt = new WebSocket(socketUrl);
            wsAlt.onmessage = (e) => {
                const msg = JSON.parse(e.data);
                if (msg.data) {
                    handleDynamicAlt(msg.data, msg.data.s);
                }
            };
            state.altUniverse.wsConnection = wsAlt;
        }

        function handleDynamicAlt(t, sym) {
            const p = parseFloat(t.p);
            const q = parseFloat(t.q);
            const val = p * q;

            const obj = state.altUniverse.tracked[sym];
            if (!obj) return; // Should not happen

            obj.price = p;
            obj.vol += val; // Session vol
            obj.tps++;
            obj.lastTrade = Date.now();
            obj.history.push({ t: Date.now(), p: p });

            // Keep 5m history
            if (obj.history.length > 300) obj.history.shift();
        }

        // 3. Continuous Re-ranking (5s loop)
        setInterval(() => {
            if (state.altUniverse.symbols.length === 0) return;

            const now = Date.now();
            const ranked = state.altUniverse.symbols.map(sym => {
                const obj = state.altUniverse.tracked[sym];
                if (!obj) return null;

                // Calc Metrics
                // 1. Momentum (5m velocity %)
                const pNow = obj.price;
                const fiveMinAgo = obj.history.find(x => now - x.t > 250000); // ~4-5m
                const startP = fiveMinAgo ? fiveMinAgo.p : obj.startPrice;
                const momPct = ((pNow - startP) / startP) * 100;

                // 2. Divergence from BTC (Session)
                // BTC session change
                const btcStart = state.btc.startPrice;
                const btcNow = state.btc.current;
                const btcPct = btcStart ? ((btcNow - btcStart) / btcStart) * 100 : 0;
                const divergence = momPct - btcPct;

                // 3. Volume Impulse (TPS)
                // Decay TPS every tick? No, just use current accumulation
                // Let's degrade TPS count in the main object or just reset it here?
                // Actually better to have rolling TPS.
                // For now, use raw TPS as proxy for "Now Activity"
                const activity = obj.tps;
                obj.tps = 0; // Reset for next 5s window

                // SCORING
                let score = 0;
                let reason = 'QUIET';
                let reasonClass = '';

                score += Math.abs(momPct) * 10; // 1% move = 10 pts
                if (activity > 50) score += 20; // High activity bonus

                // Reason Logic
                if (Math.abs(momPct) > 1.5) {
                    reason = 'MOMENTUM';
                    reasonClass = 'reason-momentum';
                } else if (activity > 100) {
                    reason = 'VOLUME SPIKE';
                    reasonClass = 'reason-volume';
                } else if (Math.abs(divergence) > 2.0) {
                    reason = 'DIVERGING';
                    reasonClass = 'reason-diverging';
                } else if (momPct > 0 && momPct > btcPct + 1) {
                    reason = 'LEADER';
                    reasonClass = 'reason-leader';
                } else if (momPct < 0 && momPct < btcPct - 1) {
                    reason = 'LAGGARD';
                    reasonClass = 'reason-laggard';
                }

                // If currently breaking out (session high/low) - need to track session range
                // Simplified for now.

                return { sym, score, reason, reasonClass, momPct, btcPct };
            }).filter(x => x);

            // Sort by score
            ranked.sort((a, b) => b.score - a.score);

            // Render Top 10
            const top5 = ranked.slice(0, 10); // Show Top 10

            ui.altList.innerHTML = '';
            top5.forEach(r => {
                const el = document.createElement('div');
                el.className = 'alt-row';

                // Icon mapping
                let icon = '';
                if (r.reason === 'MOMENTUM') icon = '⚡';
                else if (r.reason === 'VOLUME SPIKE') icon = '🌊';
                else if (r.reason === 'DIVERGING') icon = '≠';
                else if (r.reason === 'LEADER') icon = '👑';
                else if (r.reason === 'LAGGARD') icon = '🐢';
                else icon = '•';

                el.innerHTML = `
                    <div class="alt-sym" style="font-weight:700; color:#e0e0e0;">${r.sym.replace('USDT', '')}</div>
                    <div class="${r.momPct > 0 ? 'c-up' : 'c-down'}">${(r.momPct > 0 ? '+' : '')}${r.momPct.toFixed(1)}%</div>
                    <div style="text-align:right; font-size:0.8rem;" title="${r.reason}">${icon}</div>
                `;
                ui.altList.appendChild(el);
            });

        }, 5000);

        // 4. Hot-Swap Promotion (60s loop)
        // 4. Hot-Swap Promotion (60s loop) - WebSocket implementation
        // Use a persistent ticker connection for background scanning
        function initBackgroundScanner() {
            const wsScan = new WebSocket('wss://stream.binance.com:9443/ws/!ticker@arr');

            // Throttled processing to avoid CPU spike
            let lastScan = 0;

            wsScan.onmessage = (e) => {
                const now = Date.now();
                if (now - lastScan < 60000) return; // Only process every 60s
                lastScan = now;

                const data = JSON.parse(e.data);
                if (!Array.isArray(data)) return;

                // Look for big movers NOT in our list
                // Filter: USDT, >5% change
                const movers = data.filter(t =>
                    t.s.endsWith('USDT') &&
                    Math.abs(parseFloat(t.P)) > 5
                );

                let promoted = null;

                for (const m of movers) {
                    if (!state.altUniverse.symbols.includes(m.s)) {
                        // Found a mover not being tracked!
                        // Is it liquid?
                        if (parseFloat(m.q) > 5000000) { // $5M min for promotion
                            promoted = m;
                            break; // Just one per cycle
                        }
                    }
                }

                if (promoted) {
                    // Promotion Logic
                    // Remove lowest scoring tracked alt
                    const lowest = state.altUniverse.symbols[state.altUniverse.symbols.length - 1];

                    // Replace
                    const idx = state.altUniverse.symbols.indexOf(lowest);
                    if (idx !== -1) {
                        state.altUniverse.symbols[idx] = promoted.s;

                        // Init state
                        state.altUniverse.tracked[promoted.s] = {
                            price: parseFloat(promoted.c),
                            startPrice: parseFloat(promoted.c),
                            history: [],
                            vol: 0,
                            tps: 0,
                            lastTrade: Date.now(),
                            score: 100, // Boost score to ensure visibility immediately
                            reason: 'PROMOTED'
                        };

                        delete state.altUniverse.tracked[lowest];

                        // Log
                        state.altUniverse.lastPromotion = { symbol: promoted.s, time: Date.now() };
                        ui.altLastPromo.innerText = `PROMO: ${promoted.s.replace('USDT', '')} (${new Date().toLocaleTimeString().split(' ')[0]})`;

                        // Restart stream to include new symbol
                        updateAltcoinStream();
                    }
                }
            };
        }

        // Start background scanner
        initBackgroundScanner();

        // Start!
        initAltcoinDiscovery();

