
import os

# 1. Read the parts we have
with open('index.html', 'r') as f:
    lines = f.readlines()

# Header: Lines 1-340 (0-339 index)
header = "".join(lines[:340])

# Body: triptych_body.html
with open('triptych_body.html', 'r') as f:
    body = f.read()

# Script: Lines 623 (approx) to end
# We need to find the <script> tag which was around line 623 in the OLD file
# In the current file (since we ran sed), it's likely after the new body.
# Wait, I already ran sed to replace the body.
# So 'index.html' ON DISK already has the new body.
# The only thing missing is the JS updates which foiled me.

# So I can just read 'index.html' as it is now (which is correct HTML, broken JS).
# And I will use Python to replace the `ui` object string and the deprecated logic.

full_content = "".join(lines)

# 2. DEFINITIONS OF NEW CONTENT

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

# 3. LOCATE AND REPLACE `ui` OBJECT
# We look for "const ui = {" and the closing "};"
import re
ui_pattern = re.compile(r"const ui = \{.*?\};", re.DOTALL)
full_content = ui_pattern.sub(new_ui_object, full_content)

# 4. REMOVE DEPRECATED LOGIC
# Remove `addTape` function usage and definition?
# definition: function addTape(t, val, isSell) { ... }
# usage: addTape(t, val, isSell);

# Remove addTape function
add_tape_def_pattern = re.compile(r"function addTape\(.*?\n\s+}", re.DOTALL)
# Actually regex for function is hard.
# Let's just comment out the usage line.
full_content = full_content.replace("addTape(t, val, isSell);", "// addTape(t, val, isSell); // Removed")

# Remove ui.tape references
full_content = full_content.replace("ui.tape", "// ui.tape")

# Remove logEvent usage for ICEBERG if it relies on removed UI? 
# logEvent uses ui.failLog. failLog IS NOT in my new UI object.
# Wait, I removed failLog from new UI object.
# So I need to keep failLog in UI object OR remove logEvent.
# I want to remove noise. Fail Log is noise?
# "Remove Raw Tape and Anomalies panels".
# Yes, remove it.

# Remove logEvent function
# We will just replace the function body with empty or remove calls.
full_content = full_content.replace("logEvent(", "// logEvent(")

# 5. WRITE
with open('index.html', 'w') as f:
    f.write(full_content)
