
import re

# 1. Read current index.html (with new body)
with open('index.html', 'r') as f:
    content = f.read()

# 2. Define new UI object
new_ui_object = """            // UI CACHE
            const ui = {
                clock: document.getElementById('clock'),
                wsStatus: document.getElementById('ws-status'),
                regimeBanner: document.getElementById('regime-banner'),
                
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
                liqQuality: document.getElementById('liq-quality'),
                liqBar: document.getElementById('liq-bar'),
                liqLong: document.getElementById('liq-long-val'),
                liqShort: document.getElementById('liq-short-val'),
                liqTotal: document.getElementById('liq-total'),
                
                // Shared / Legacy support
                chg15m: document.getElementById('chg-15m'),
                acceptanceState: document.getElementById('acceptance-state'),
                trendRegime: document.getElementById('trend-regime'), 
            };"""

# 3. Replace UI Object
# Use regex to find block "const ui = { ... };"
# Be careful with whitespace match.
ui_pattern = re.compile(r"const ui\s*=\s*\{.*?\};", re.DOTALL)
content = ui_pattern.sub(new_ui_object, content)

# 4. Safely disable deprecated functions
# First rename definitions so we don't break syntax
content = content.replace("function addTape", "function addTape_removed")
content = content.replace("function logEvent", "function logEvent_removed")

# Then comment out calls
# Need regex to avoid matching inside comments? Probably ok to match globally for now.
content = content.replace("addTape(", "// addTape(")
content = content.replace("logEvent(", "// logEvent(")

# 5. Remove UI references
content = content.replace("ui.tape", "// ui.tape")
content = content.replace("ui.failLog", "// ui.failLog")
content = content.replace("ui.aggPrice", "// ui.aggPrice") # If present

# 6. Write back
with open('index.html', 'w') as f:
    f.write(content)

print("Successfully updated index.html JS.")
