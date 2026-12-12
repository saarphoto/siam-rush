# SIAM RUSH economy simulation v3 (Dec 12 2026) - second round, after the ChatGPT review.
# Same game formulas as econ_sim2 (src/meta.js), plus:
#  - per-route ride results measured by bots in the real game (tests/simbot2.mjs, 30 rides x 3 skills x 12 routes)
#  - casual players (one visit a day), two learning scenarios (as assumed / none: measured money stays flat)
#  - business income cap of 6 / 8 / 12 hours, star-skip strategies, surprise cards (live since Dec 12)
#  - milestones to 100% completion, the first hour minute by minute, p10/p50/p90 ranges
#  - a ledger check: every baht and star in and out must add up to the balance after every step
import math, random, json, statistics as st, sys, glob, os

CITIES = [('bkk', 1.0, 1, 0, 0), ('cnx', 1.7, 6, 180000, 15), ('hkt', 2.9, 13, 2000000, 40),
          ('usm', 4.9, 20, 8000000, 70), ('kpg', 8.4, 26, 20000000, 80), ('pty', 14.0, 32, 45000000, 100)]
CID = [c[0] for c in CITIES]
BIZ = {'shake': ([10000, 25000, 60000, 140000], [1000, 2200, 4800, 10000], [2, 20, 60, 240]),
       'massage': ([30000, 75000, 170000, 380000], [2500, 5500, 11500, 24000], [10, 45, 120, 360]),
       'stay': ([60000, 150000, 350000, 800000], [4500, 10000, 22000, 48000], [20, 90, 240, 720]),
       'attr': ([50000, 120000, 280000, 600000], [3500, 8000, 18000, 38000], [15, 60, 180, 480])}
CREW_COST = [20, 50]  # stars for the 2nd and 3rd build crew
RIDERS = {  # id: (tip at f=1, level it opens in Bangkok)
    'pack': (5000, 1), 'shake': (3000, 1), 'aunt': (250, 1), 'heavy': (3500, 1), 'yoga': (12000, 2), 'acct': (6000, 2),
    'shanti': (6500, 2), 'scared': (7000, 3), 'comp': (8000, 3), 'gold': (12000, 3), 'acro': (8000, 4), 'vip': (9000, 4), 'honey': (15000, 5)}
CARDS_B = [16000, 14000, 14000, 15000, 15000, 10000, 10000, 16000, 12000, 10000, 12000, 12000, 18000, 20000, 14000, 9000, 8000, 15000, 18000, 12000]
CARDS_S = [5, 4, 4, 4, 5, 3, 4, 5, 4, 3, 4, 4, 6, 6, 4, 3, 5, 5, 5, 4]
NR = len(RIDERS)
SKIP_R = {'scared'}  # the allergic tourist: the bots grab every shake and sticky rice, so his rate cannot be measured; left out of 'all passengers'
NRX = NR - len(SKIP_R)

def rider_met(rid, r, f, vip=300):
    if rid == 'pack': return r['won']
    if rid == 'shake': return r['shakes'] >= 2
    if rid == 'aunt': return r['big'] >= 5
    if rid == 'heavy': return r['heartsT'] >= 2
    if rid == 'acct': return r['coins'] >= 400
    if rid == 'scared': return r['won'] and r['shakes'] == 0 and r['sticky'] == 0
    if rid == 'shanti': return r['won']  # with this passenger aboard the game lets big coins pass through (mods.noBig)
    if rid == 'yoga': return r['won'] and r['hearts'] >= 3
    if rid == 'comp': return r['earn'] >= 35000 * f
    if rid == 'gold': return r['won'] and r['bigMissed'] == 0 and r['big'] > 0
    if rid == 'acro': return r['ramps'] >= 10
    if rid == 'vip': return r['chain'] >= vip
    if rid == 'honey': return r['won'] and r['hits'] == 0

def rider_tip(rid, r, f):
    tip = RIDERS[rid][0]
    if rid == 'aunt': return tip * r['big'] * f  # paid per big coin
    return tip * f if rider_met(rid, r, f) else 0

def exp_table(bots):
    T = {}
    for t in ['weak', 'avg', 'strong']:
        for rid in RIDERS:
            v = [rider_tip(rid, r, dict((c[0], c[1]) for c in CITIES)[cid]) / dict((c[0], c[1]) for c in CITIES)[cid] for (cid, rt), runs in bots.items() for r in runs[t]]
            T[(t, rid)] = sum(v) / len(v) if v else 0
    return T

def suc_table(bots):
    F = dict((c[0], c[1]) for c in CITIES); T = {}
    for t in ['weak', 'avg', 'strong']:
        for rid in RIDERS:
            v = [rider_met(rid, r, F[cid]) for (cid, rt), runs in bots.items() for r in runs[t]]
            T[(t, rid)] = sum(v) / len(v) if v else 0
    return T

def load_bots(path='/home/claude/botout'):
    D = {}
    for fn in glob.glob(path + '/*.json'):
        try: d = json.loads(open(fn).read().strip().splitlines()[0])
        except Exception: continue
        D[(d['city'], d['route'])] = d['runs']
    return D

def xp_for(l): return {1: 250, 2: 400, 3: 500}.get(l) or round(80 * l ** 1.5 / 10) * 10
def cost(f, k, lv): return round(BIZ[k][0][lv - 1] * f ** 1.2 / 500) * 500
def rate(f, k, lv): return round(BIZ[k][1][lv - 1] * 0.85 * f ** 0.85 / 10) * 10 if lv else 0
def ride_xp(prog, stars): return 50 + int(prog * 100) + stars * 35
def sea_need(ci): return 3 if ci == 0 else CITIES[ci][2] + 1

PATTERNS = {  # visits per day (hour of day) and rides per visit; skill = which bot results are drawn
    'casual': dict(skill='avg', sessions=[20], rides=(2, 3)),
    'casual_weak': dict(skill='weak', sessions=[20], rides=(2, 3)),
    'weak': dict(skill='weak', sessions=[10, 20], rides=(3, 3)),
    'avg': dict(skill='avg', sessions=[9, 14, 21], rides=(4, 4)),
    'strong': dict(skill='strong', sessions=[8, 12, 16, 20, 23], rides=(5, 5)),
}
# learning: money of a drawn bot ride is multiplied by a factor that grows over the first rides.
# 'assumed' reproduces econ_sim2 (weak 3k->12k, avg 9k->22k, strong 25k->40k at Bangkok);
# 'none' keeps the measured bot money flat for the whole game
LEARN = {'assumed': {'weak': (2.0, 8.0, 60), 'avg': (0.53, 1.3, 60), 'strong': (0.66, 1.05, 40)},
         'none': {'weak': (1, 1, 1), 'avg': (1, 1, 1), 'strong': (1, 1, 1)}}

class Sim:
    def __init__(s, bots, pat, cap=6, learn='assumed', skip='le3', days=120, seed=1, vip=300, route_mix=0.5, minutes=False, pick='smart'):
        s.B, s.P, s.cap, s.L, s.skipm, s.days, s.R, s.vip, s.mix, s.pick = bots, PATTERNS[pat], cap, LEARN[learn][PATTERNS[pat]['skill']], skip, days, random.Random(seed), vip, route_mix, pick
        s.w = 0; s.stars = 5; s.xp = 0; s.lvl = 1; s.rides = 0; s.crews = 1
        s.led = dict(w_in=0, w_out=0, s_in=5, s_out=0); s.src = dict(ride=0, tip=0, biz=0, gold=0, gift=0, card=0, grant=0)
        s.st_src = dict(ride=0, gold=0, lvl=0, goal=0, gift=0, card=0, full=0); s.st_use = dict(travel=0, skip=0, crew=0)
        s.cs = {}; s.city = 0; s.reveal = [0]; s.events = {}; s.max_err = 0
        s.card_at = 3; s.rng_card = list(range(20)); s.R.shuffle(s.rng_card)
        s.EXP = exp_table(bots); s.SUC = suc_table(bots)
        s.newcity(0); s.goal(0, 5)
    # ---- ledger
    def win(s, n, kind):
        s.w += n; s.led['w_in'] += n; s.src[kind] = s.src.get(kind, 0) + n
    def wout(s, n): s.w -= n; s.led['w_out'] += n
    def sin(s, n, kind): s.stars += n; s.led['s_in'] += n; s.st_src[kind] += n
    def sout(s, n, kind): s.stars -= n; s.led['s_out'] += n; s.st_use[kind] += n
    def check(s):
        e = abs(s.led['w_in'] - s.led['w_out'] - s.w) + abs(s.led['s_in'] - s.led['s_out'] - s.stars) + (1e9 if s.w < -1e-6 or s.stars < 0 else 0)
        s.max_err = max(s.max_err, e)
    # ---- game rules
    def newcity(s, ci): s.cs[ci] = dict(b={k: [0, 0.0, 0.0] for k in BIZ}, goal=[0] * 5 + [1 if ci else 0], rd=set(), full=0, gold=0, sea_done=0)
    def add_xp(s, n):
        s.xp += n
        while s.xp >= xp_for(s.lvl): s.xp -= xp_for(s.lvl); s.lvl += 1; s.sin(1, 'lvl')
    def goal(s, ci, i):
        c = s.cs[ci]
        if i == 5 and ci != 0: c['goal'][5] = 1; return  # naming is a Bangkok-only goal
        if not c['goal'][i]: c['goal'][i] = 1; s.sin([3, 5, 6, 8, 3, 2][i], 'goal'); s.add_xp([60, 400, 150, 600, 60, 40][i])
    def collect(s, ci, now):
        f = CITIES[ci][1]
        for k, b in s.cs[ci]['b'].items():
            if b[0] and now >= b[2]:
                h = min(s.cap, now - max(b[1], b[2]))
                if h > 0: s.win(int(h * rate(f, k, b[0])), 'biz')
                b[1] = now
    def agent(s, ci): return all(b[0] == 4 for b in s.cs[ci]['b'].values())
    def riders_open(s, ci): return [r for r, (t, lv) in RIDERS.items() if ci != 0 or s.lvl >= lv]
    def mark(s, key, now, day):
        if key not in s.events: s.events[key] = dict(day=day, hour=round(now, 2), rides=s.rides, lvl=s.lvl, stars=s.stars, s_in=s.led['s_in'], s_out=s.led['s_out'], w=round(s.w), src=dict(s.src))
    # ---- one ride
    def ride(s, now, day):
        ci = s.city; f = CITIES[ci][1]; c = s.cs[ci]
        sea_ok = s.lvl >= sea_need(ci)
        route = 'sea' if sea_ok and (s.R.random() < s.mix or not c['sea_done']) else 'street'
        key = (CID[ci], route) if (CID[ci], route) in s.B else (CID[ci], 'street') if (CID[ci], 'street') in s.B else ('bkk', 'street')
        r = dict(s.R.choice(s.B[key][s.P['skill']]))
        r['earn'] = r['earn'] * f / CITIES[CID.index(key[0])][1]  # data from another city: rescale to this city's prices
        a, b_, n = s.L; k = min(1, s.rides / n); mult = a + (b_ - a) * k
        # choose a passenger: the next one not yet satisfied here (random), like the game
        opn = s.riders_open(ci); left = [x for x in opn if x not in c['rd']] or opn
        # 'order': the passenger the game offers (random, not yet satisfied here); 'best': the player swipes to the one
        # that pays most on average for his skill (from the bot table, s.EXP), satisfied or not
        # 'smart': swipes to the not-yet-satisfied passenger he is most likely to satisfy (then the best payer once all are done)
        sk = s.P['skill']
        if s.pick == 'order': rid = s.R.choice(left)
        elif s.pick == 'best': rid = max(opn, key=lambda x: s.EXP.get((sk, x), 0))
        else:
            todo = [x for x in opn if x not in c['rd'] and x not in SKIP_R and s.SUC.get((sk, x), 0) > 0]
            rid = max(todo, key=lambda x: s.SUC[(sk, x)] + s.R.random() * 0.05) if todo else max(opn, key=lambda x: s.EXP.get((sk, x), 0))
        earn = r['earn'] * mult  # the gold card's cash is already inside the ride's earnings
        met = rider_met(rid, r, f, s.vip); tip = rider_tip(rid, r, f)
        s.win(int(earn), 'ride'); s.win(int(tip), 'tip')
        if s.rides == 0:
            first = cost(1.0, 'shake', 1)
            if s.w < first: s.win(first - s.w, 'grant')
        won = r['won']; stars = (1 if won else 0) + (1 if met else 0) + (1 if won and r['hits'] <= 1 else 0)
        s.sin((1 if won else 0) + (1 if stars == 3 else 0), 'ride')
        if r['gold']: s.sin(1, 'gold')
        prog = min(1, r['dist'] / 3800)
        s.add_xp(ride_xp(prog, stars)); s.rides += 1
        if met: c['rd'].add(rid)
        if len(c['rd'] - SKIP_R) >= NRX: s.goal(ci, 3)
        if won and route == 'street': s.goal(ci, 0)
        if won and route == 'sea': s.goal(ci, 4); c['sea_done'] = 1
        if r['gold']:
            c['gold'] += 1
            if c['gold'] >= 5: s.goal(ci, 2)
        # surprise card: after the 3rd ride, then every 4-7 rides
        if s.rides >= s.card_at:
            i = s.rng_card.pop(0)
            if not s.rng_card: s.rng_card = list(range(20)); s.R.shuffle(s.rng_card)
            s.win(round(CARDS_B[i] * f / 100) * 100, 'card'); s.sin(CARDS_S[i], 'card'); s.card_at = s.rides + 4 + s.R.randrange(4)
        s.check()
        return r
    # ---- spending
    def build(s, now, saving):
        ci = s.city; f = CITIES[ci][1]; c = s.cs[ci]
        if saving: return
        while True:
            busy = sum(1 for cc in s.cs.values() for bb in cc['b'].values() if bb[2] > now)
            if busy >= s.crews: break
            opts = sorted((cost(f, kk, b[0] + 1), kk) for kk, b in c['b'].items() if b[0] < 4 and now >= b[2])
            if not opts or s.w < opts[0][0]: break
            cc_, kk = opts[0]; b = c['b'][kk]; s.collect(ci, now); s.wout(cc_); b[0] += 1; b[1] = now; b[2] = now + BIZ[kk][2][b[0] - 1] / 60
            s.add_xp(max(10, round(cc_ / 250)))
            if all(bb[0] > 0 for bb in c['b'].values()): s.goal(ci, 1)
        s.check()
    def skip(s, now, keep):
        lim = {'never': 0, 'le3': 3, 'le10': 10, 'always': 10 ** 6}[s.skipm]
        if lim == 0: return
        for cc in s.cs.values():
            for bb in cc['b'].values():
                if bb[2] > now:
                    need = max(2, math.ceil((bb[2] - now) * 60 / 4))
                    if need <= lim and s.stars - need >= keep: s.sout(need, 'skip'); bb[1] = bb[2] = now
        # 'always' also buys build crews once it has the stars
        if s.skipm in ('le10', 'always') and s.crews < 3 and s.stars - CREW_COST[s.crews - 1] >= keep: s.sout(CREW_COST[s.crews - 1], 'crew'); s.crews += 1
        s.check()
    def run(s):
        P = s.P
        for day in range(s.days):
            gift = False
            for hr in P['sessions']:
                now0 = day * 24 + hr
                for ci in list(s.cs):
                    if ci == s.city or s.agent(ci): s.collect(ci, now0)
                if s.rides > 0 and day > 0 and not gift: s.win(5000 * s.lvl, 'gift'); s.sin(5, 'gift'); gift = True
                n = s.R.randint(*P['rides'])
                for ri in range(n):
                    now = now0 + ri * 0.04
                    s.ride(now, day)
                    ci = s.city
                    # travel: the next unrevealed city as soon as level, baht and stars allow
                    nxt = len(s.reveal)
                    saving = False; keep = 0
                    if nxt < len(CITIES):
                        _, nf, nl, nb, ns = CITIES[nxt]; keep = ns if s.lvl >= nl else 0
                        if s.lvl >= nl and s.w >= nb and s.stars >= ns:
                            s.wout(nb); s.sout(ns, 'travel'); s.reveal.append(nxt); s.newcity(nxt); s.city = nxt
                            s.mark('arrive_' + CID[nxt], now, day); s.check(); continue
                        saving = s.lvl >= nl
                    else:
                        # all cities open: ride where there is still something to do - first unfinished businesses, then passengers/goals
                        if s.agent(ci):
                            todo = [x for x in s.reveal if not s.agent(x)]
                            if todo: s.city = todo[0]
                            elif ri == n - 1:  # everything built: move on each visit to the next city that still has passengers or goals left
                                rest = [x for x in s.reveal if not s.cs[x]['full']]
                                if rest: s.city = rest[(rest.index(ci) + 1) % len(rest)] if ci in rest else rest[0]
                    s.build(now, saving); s.skip(now, keep)
                    c = s.cs[s.city]
                    if all(c['goal']) and len(c['rd'] - SKIP_R) >= NRX and s.agent(s.city) and not c['full']: c['full'] = 1; s.sin(10, 'full'); s.add_xp(1000)
                    # milestones
                    if len(s.reveal) == 6: s.mark('all_cities', now, day)
                    if len(s.reveal) == 6 and all(s.cs[x]['goal'][0] and s.cs[x]['goal'][4] for x in s.reveal): s.mark('all_routes', now, day)
                    if len(s.reveal) == 6 and all(s.agent(x) for x in s.reveal): s.mark('all_biz', now, day)
                    if len(s.reveal) == 6 and all(len(s.cs[x]['rd'] - SKIP_R) >= NRX for x in s.reveal): s.mark('all_riders', now, day)
                    if len(s.reveal) == 6 and all(s.cs[x]['full'] for x in s.reveal): s.mark('done_100', now, day); return s
        return s

def pct(a, q):
    a = sorted(a); i = (len(a) - 1) * q; lo = math.floor(i); hi = math.ceil(i)
    return a[lo] + (a[hi] - a[lo]) * (i - lo)

def batch(bots, pat, seeds=40, **kw):
    sims = [Sim(bots, pat, seed=sd, **kw).run() for sd in range(seeds)]
    out = {}
    for key in ['arrive_' + c for c in CID[1:]] + ['all_cities', 'all_routes', 'all_biz', 'all_riders', 'done_100']:
        ds = [x.events[key]['day'] for x in sims if key in x.events]
        out[key] = dict(n=len(ds), p10=round(pct(ds, .1), 1), p50=round(pct(ds, .5), 1), p90=round(pct(ds, .9), 1)) if len(ds) >= seeds / 2 else dict(n=len(ds))
    tot = lambda x: sum(x.src.values())
    out['biz_share'] = round(st.mean(x.src['biz'] / tot(x) for x in sims), 3)
    out['tip_share'] = round(st.mean(x.src['tip'] / tot(x) for x in sims), 3)
    out['src'] = {k: round(st.mean(x.src[k] / tot(x) for x in sims), 3) for k in sims[0].src}
    out['st_src'] = {k: round(st.mean(x.st_src[k] for x in sims)) for k in sims[0].st_src}
    out['st_use'] = {k: round(st.mean(x.st_use[k] for x in sims)) for k in sims[0].st_use}
    out['max_ledger_err'] = max(x.max_err for x in sims)
    ar = [x.events['arrive_pty'] for x in sims if 'arrive_pty' in x.events]
    if ar:
        out['at_pty'] = dict(stars_in=round(st.median(a['s_in'] for a in ar)), stars_out=round(st.median(a['s_out'] for a in ar)), stars_left=round(st.median(a['stars'] for a in ar)),
                             check=max(abs(a['s_in'] - a['s_out'] - a['stars']) for a in ar),
                             biz_share=round(st.mean(a['src']['biz'] / sum(a['src'].values()) for a in ar), 3), tip_share=round(st.mean(a['src']['tip'] / sum(a['src'].values()) for a in ar), 3),
                             card_share=round(st.mean(a['src']['card'] / sum(a['src'].values()) for a in ar), 3))
    return out

if __name__ == '__main__':
    bots = load_bots()
    print(json.dumps(batch(bots, sys.argv[1] if len(sys.argv) > 1 else 'avg', seeds=10), ensure_ascii=False, indent=1))

def first_hour(bots, pat, seed=1, learn='assumed', overhead_s=30):
    """A new player plays one hour straight. Clock = ride length measured by the bot + time in menus."""
    s = Sim(bots, pat, seed=seed, learn=learn); t = 0.0; snaps = {}; marks = [5, 15, 30, 60]
    while t < 60:
        s.collect(s.city, t / 60)
        r = s.ride(t / 60, 0)
        t += (r['t'] + overhead_s) / 60
        s.build(t / 60, False); s.skip(t / 60, 0)
        for m in marks:
            if t >= m and m not in snaps:
                c = s.cs[0]
                snaps[m] = dict(rides=s.rides, lvl=s.lvl, wallet=round(s.w), stars=s.stars,
                                biz=sum(b[0] for b in c['b'].values()), biz_open=sum(1 for b in c['b'].values() if b[0]),
                                riders_open=len(s.riders_open(0)), riders_done=len(c['rd']), sea=s.lvl >= sea_need(0), cards=sum(1 for _ in range(0)))
    return snaps

def upgrade_roi():
    rows = []
    for cid, f, *_ in CITIES:
        for k in BIZ:
            for lv in range(1, 5):
                c = cost(f, k, lv); add = rate(f, k, lv) - rate(f, k, lv - 1)
                rows.append(dict(city=cid, biz=k, lv=lv, cost=c, add_per_h=add, payback_h=round(c / add, 1)))
    return rows
