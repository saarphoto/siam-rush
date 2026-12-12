# SIAM RUSH economy simulation v2 (Dec 12 2026).
# Uses the game's own formulas from src/meta.js, and per-ride money measured by the skill bots in the real game
# (tests/simbot.mjs, Bangkok street, same day): weak ~1.5k, average ~17k, strong ~38k baht per ride at price factor 1.
import math, random, json, statistics as st, sys

CITIES = [  # id, price factor f, level needed, travel baht, travel stars
    ('bkk', 1.0, 1, 0, 0), ('cnx', 1.7, 6, 180000, 14), ('hkt', 2.9, 13, 1600000, 28),
    ('usm', 4.9, 20, 6000000, 40), ('kpg', 8.4, 26, 14000000, 52), ('pty', 14.0, 32, 30000000, 65)]
BIZ = {  # cost per level, base rate per hour per level, build minutes
    'shake':   ([10000, 25000, 60000, 140000], [1000, 2200, 4800, 10000], [2, 20, 60, 240]),
    'massage': ([30000, 75000, 170000, 380000], [2500, 5500, 11500, 24000], [10, 45, 120, 360]),
    'stay':    ([60000, 150000, 350000, 800000], [4500, 10000, 22000, 48000], [20, 90, 240, 720]),
    'attr':    ([50000, 120000, 280000, 600000], [3500, 8000, 18000, 38000], [15, 60, 180, 480])}
CAP_H = 6
NR = 13

def make_econ(**over):
    E = dict(
        rate_mul=0.5, rate_pow=0.3, cost_pow=1.2,
        xp_tab={1: 250, 2: 400, 3: 500}, xp_k=80, xp_pow=1.5,
        ride_xp=lambda prog, stars: 50 + int(prog * 100) + stars * 35,
        build_xp=lambda cost: max(10, round(cost / 250)),
        goal_xp=[60, 400, 150, 600, 60, 40], goal_st=[3, 5, 6, 8, 3, 2],
        gold_stars=3, lvl_stars=1, daily_baht=5000, daily_stars=5, full_stars=10, full_xp=1000,
        skip_min_per_star=4, travel=[c[3] for c in CITIES], travel_st=[c[4] for c in CITIES],
        tip_mean=6500, gold_cash=10000,
    )
    E.update(over); return E

def xp_for(E, l): return E['xp_tab'].get(l) or round(E['xp_k'] * l ** E['xp_pow'] / 10) * 10
def cost(E, f, k, lv): return round(BIZ[k][0][lv - 1] * f ** E['cost_pow'] / 500) * 500
def rate(E, f, k, lv): return round(BIZ[k][1][lv - 1] * E['rate_mul'] * f ** E['rate_pow'] / 10) * 10 if lv else 0

TIERS = {  # measured money per ride at f=1 (start -> after learning), finish chance, rider success, gold card chance, play pattern
    'weak':   dict(m0=3000, m1=12000, learn=60, fin0=0.0, fin1=0.35, rider=0.15, gold0=0.0, gold1=0.25, sessions=[10, 20], rides=3),
    'avg':    dict(m0=9000, m1=22000, learn=60, fin0=0.15, fin1=0.6, rider=0.35, gold0=0.2, gold1=0.6, sessions=[9, 14, 21], rides=4),
    'strong': dict(m0=25000, m1=40000, learn=40, fin0=0.7, fin1=0.95, rider=0.6, gold0=0.6, gold1=0.95, sessions=[8, 12, 16, 20, 23], rides=5),
}

def sim(E, tier, build=True, days=60, seed=1):
    R = random.Random(seed); T = TIERS[tier]
    S = dict(w=0, xp=0, lvl=1, stars=5, rides=0, earned_ride=0, earned_pass=0, earned_tip=0, st_in=0, st_out=0)
    city = 0
    def newcity(): return dict(b={k: [0, 0.0, 0.0] for k in BIZ}, goal=[0] * 6, rd=0, full=0, gold=0)
    cs = {0: newcity()}; arrive = {0: (0, 0, 1)}
    def add_st(n): S['stars'] += n; S['st_in'] += n
    def add_xp(n):
        S['xp'] += n
        while S['xp'] >= xp_for(E, S['lvl']): S['xp'] -= xp_for(E, S['lvl']); S['lvl'] += 1; add_st(E['lvl_stars'])
    def goal(ci, i):
        c = cs[ci]
        if not c['goal'][i]: c['goal'][i] = 1; add_st(E['goal_st'][i]); add_xp(E['goal_xp'][i])
    def collect(ci, now):
        f = CITIES[ci][1]
        for k, b in cs[ci]['b'].items():
            if b[0] and now >= b[2]:
                h = min(CAP_H, now - max(b[1], b[2])); g = int(h * rate(E, f, k, b[0])); S['w'] += g; S['earned_pass'] += g; b[1] = now
    def agent(ci): return all(b[0] == 4 for b in cs[ci]['b'].values())
    goal(0, 5)  # names himself early
    for day in range(days):
        gift = False
        for hr in T['sessions']:
            now = day * 24 + hr
            for ci in cs:
                if ci == city or agent(ci) or hr == T['sessions'][0]: collect(ci, now)
            if S['rides'] > 0 and not gift and day > 0: S['w'] += E['daily_baht'] * S['lvl']; add_st(E['daily_stars']); gift = True
            for ri in range(T['rides']):
                now = day * 24 + hr + ri * 0.05
                f = CITIES[city][1]; k = min(1, S['rides'] / T['learn'])
                fin = R.random() < T['fin0'] + (T['fin1'] - T['fin0']) * k
                prog = 1.0 if fin else R.uniform(0.25, 0.9)
                earn = (T['m0'] + (T['m1'] - T['m0']) * k) * f * R.uniform(0.7, 1.3)
                gold = R.random() < (T['gold0'] + (T['gold1'] - T['gold0']) * k) * prog
                if gold: earn += E['gold_cash'] * f
                met = R.random() < T['rider']
                tip = E['tip_mean'] * f if met else 0
                c = cs[city]
                if met and c['rd'] < NR and R.random() < max(0.3, 1 - c['rd'] / NR): c['rd'] += 1
                if c['rd'] >= NR: goal(city, 3)
                stars = (1 if fin else 0) + (1 if met else 0) + (1 if fin and R.random() < 0.5 else 0)
                add_st((1 if fin else 0) + (1 if stars == 3 else 0) + (E['gold_stars'] if gold else 0))
                add_xp(E['ride_xp'](prog, stars))
                S['w'] += int(earn + tip); S['earned_ride'] += int(earn); S['earned_tip'] += int(tip); S['rides'] += 1
                if fin: goal(city, 0)
                if fin and R.random() < 0.5: goal(city, 4)
                if gold:
                    c['gold'] += 1
                    if c['gold'] >= 5: goal(city, 2)
                # travel first when everything is in place
                if city + 1 < len(CITIES):
                    _, nf, nl, nb, ns = CITIES[city + 1]; nb = E['travel'][city + 1]; ns = E['travel_st'][city + 1]
                    if S['lvl'] >= nl and S['w'] >= nb and S['stars'] >= ns:
                        S['w'] -= nb; S['stars'] -= ns; S['st_out'] += ns; city += 1; cs[city] = newcity(); arrive[city] = (day, S['rides'], S['lvl'], S['stars'] + ns, S['w'] + nb); continue
                    saving = S['lvl'] >= nl  # level is there: save for the ticket
                else: saving = False
                if build and not saving:
                    while True:
                        busy = sum(1 for cc in cs.values() for bb in cc['b'].values() if bb[2] > now)
                        if busy >= 1: break
                        opts = sorted((cost(E, f, kk, b[0] + 1), kk) for kk, b in c['b'].items() if b[0] < 4 and now >= b[2])
                        if not opts or S['w'] < opts[0][0]: break
                        cc_, kk = opts[0]; b = c['b'][kk]; collect(city, now); S['w'] -= cc_; b[0] += 1; b[1] = now; b[2] = now + BIZ[kk][2][b[0] - 1] / 60; add_xp(E['build_xp'](cc_))
                        if all(bb[0] > 0 for bb in c['b'].values()): goal(city, 1)
                # finish a build with stars when it is cheap (<= 3 stars)
                for cc in cs.values():
                    for bb in cc['b'].values():
                        if bb[2] > now:
                            need = max(2, math.ceil((bb[2] - now) * 60 / E['skip_min_per_star']))
                            if need <= 3 and S['stars'] >= need + 2: S['stars'] -= need; S['st_out'] += need; bb[1] = bb[2] = now
                if all(c['goal']) and c['rd'] >= NR and agent(city) and not c['full']: c['full'] = 1; add_st(E['full_stars']); add_xp(E['full_xp'])
        if city == len(CITIES) - 1 and day > arrive[city][0] + 2: break
    return dict(arrive={CITIES[ci][0]: v for ci, v in arrive.items()}, S=S)

def report(E, label, seeds=24):
    out = {'label': label}
    for tier in TIERS:
        for build in (True, False):
            rs = [sim(E, tier, build, seed=s) for s in range(seeds)]
            row = {}
            for c in [x[0] for x in CITIES[1:]]:
                got = [r['arrive'][c] for r in rs if c in r['arrive']]
                row[c] = None if len(got) < seeds / 2 else dict(day=round(st.median(g[0] for g in got), 1), rides=round(st.median(g[1] for g in got)), lvl=round(st.median(g[2] for g in got)), stars=round(st.median(g[3] for g in got)), wallet=round(st.median(g[4] for g in got)))
            Ss = [r['S'] for r in rs]
            tot = [s['earned_ride'] + s['earned_pass'] + s['earned_tip'] for s in Ss]
            row['passive_share'] = round(st.mean(s['earned_pass'] / t for s, t in zip(Ss, tot)), 2)
            row['tip_share'] = round(st.mean(s['earned_tip'] / t for s, t in zip(Ss, tot)), 2)
            row['stars_in'] = round(st.mean(s['st_in'] for s in Ss)); row['stars_out'] = round(st.mean(s['st_out'] for s in Ss))
            out[f"{tier}_{'build' if build else 'hoard'}"] = row
    return out

def payback(E):
    rows = []
    for ci, (cid, f, *_rest) in enumerate(CITIES[:3]):
        for k in BIZ:
            for lv in range(1, 5):
                c = cost(E, f, k, lv); add = rate(E, f, k, lv) - rate(E, f, k, lv - 1)
                rows.append((cid, k, lv, c, rate(E, f, k, lv), round(c / add, 1)))
    return rows

if __name__ == '__main__':
    print(json.dumps(report(make_econ(), 'current'), ensure_ascii=False))
