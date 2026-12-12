# Round 2 of the economy checks: runs everything and writes /home/claude/round2.json
import sys, json, statistics as st
sys.path.insert(0, '/home/claude/thailife/tools')
import econ_sim3 as E

bots = E.load_bots()
OUT = {}
F = {c[0]: c[1] for c in E.CITIES}

# 1. measured rides per route and skill
routes = {}
for (cid, route), runs in sorted(bots.items()):
    f = F[cid]; row = {}
    for t, rs in runs.items():
        e = [r['earn'] / f for r in rs]
        row[t] = dict(n=len(rs), earn_f1_mean=round(st.mean(e)), p10=round(E.pct(e, .1)), p50=round(E.pct(e, .5)), p90=round(E.pct(e, .9)),
                      finish=round(sum(r['won'] for r in rs) / len(rs), 2), gold=round(sum(r['gold'] for r in rs) / len(rs), 2),
                      coins=round(st.mean(r['coins'] for r in rs)), chain=round(st.mean(r['chain'] for r in rs)), secs=round(st.mean(r['t'] for r in rs)))
    routes[f'{cid}-{route}'] = row
OUT['routes'] = routes

# 2. passengers: success rate and expected tip per ride (at f=1), over all 12 routes
riders = {}
for t in ['weak', 'avg', 'strong']:
    for rid, (tip, lv) in E.RIDERS.items():
        ok = []; val = []
        for (cid, route), runs in bots.items():
            f = F[cid]
            for r in runs[t]: ok.append(E.rider_met(rid, r, f)); val.append(E.rider_tip(rid, r, f) / f)
        riders.setdefault(rid, {})[t] = dict(success=round(sum(ok) / len(ok), 2), exp_tip=round(st.mean(val)))
OUT['riders'] = riders

# 3. VIP thresholds
vip = {}
for th in [150, 200, 250, 300]:
    for t in ['weak', 'avg', 'strong']:
        rs = [r for runs in bots.values() for r in runs[t]]
        vip.setdefault(th, {})[t] = round(sum(r['chain'] >= th for r in rs) / len(rs), 2)
OUT['vip'] = vip

# 4. learning check: what each scenario means in Bangkok street money
bkk = {t: st.mean(r['earn'] for r in bots[('bkk', 'street')][t]) for t in ['weak', 'avg', 'strong']}
OUT['learning'] = {t: dict(measured=round(bkk[t]), assumed_start=round(bkk[t] * E.LEARN['assumed'][t][0]), assumed_after=round(bkk[t] * E.LEARN['assumed'][t][1]), rides_to_learn=E.LEARN['assumed'][t][2]) for t in bkk}

# 5. payback of each single upgrade
OUT['upgrade_roi'] = E.upgrade_roi()

# 6. progression: every play pattern x income cap, with and without learning
import os; SEEDS = int(os.environ.get('SEEDS', 40))
prog = {}
for learn in ['assumed', 'none']:
    for pat in E.PATTERNS:
        for cap in [6, 8, 12]:
            prog[f'{learn}|{pat}|{cap}'] = E.batch(bots, pat, seeds=SEEDS, cap=cap, learn=learn, days=365)
            print('done', learn, pat, cap, file=sys.stderr)
OUT['progress'] = prog

# 6b. passenger choice: the game's order vs. swiping to the best-paying passenger (average and weak players, cap 6)
OUT['pick'] = {f'{pat}|{pk}': E.batch(bots, pat, seeds=SEEDS, pick=pk, days=365) for pat in ['avg', 'weak', 'casual'] for pk in ['order', 'smart', 'best']}

# 7. star strategies (average player, cap 6, learning as assumed)
OUT['skip'] = {sk: E.batch(bots, 'avg', seeds=SEEDS, skip=sk, days=365) for sk in ['never', 'le3', 'le10', 'always']}

# 8. the first hour
fh = {}
for pat in ['weak', 'avg', 'strong']:
    for learn in ['assumed', 'none']:
        sn = [E.first_hour(bots, pat, seed=s, learn=learn) for s in range(SEEDS)]
        fh[f'{pat}|{learn}'] = {m: {k: (round(E.pct([x[m][k] for x in sn], .5), 1) if not isinstance(sn[0][m][k], bool) else round(sum(x[m][k] for x in sn) / len(sn), 2)) for k in sn[0][m]} for m in sn[0]}
OUT['first_hour'] = fh

json.dump(OUT, open('/home/claude/round2.json', 'w'), ensure_ascii=False, indent=1)
print('ok')
