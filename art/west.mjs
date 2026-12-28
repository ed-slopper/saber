// Sculpts the two gunslingers of Standoff (original designs) and writes ../cowboys.js, in the same format as duelists.js.
//   npm i meshoptimizer ;  node art/west.mjs part <w_body|w_head|g_body|g_head> (can run in parallel) ;  node art/west.mjs pack
// Each is a signed-distance sculpt, meshed with surface nets and simplified. Hands come from duelists.js, without the gloves.
// Rest pose as in sculpt.py: faces -z, right hand = +x, y up, metres. w = the wanderer (poncho), g = the gunman (long coat).
import fs from 'fs'; import path from 'path'; import {fileURLToPath} from 'url'; import {createRequire} from 'module';
const HERE = path.dirname(fileURLToPath(import.meta.url)), TMP = process.env.SCULPT_TMP || path.join(HERE, 'tmp'); fs.mkdirSync(TMP, {recursive:true});
const {sin, cos, abs, max, min, sqrt, atan2, PI, hypot, exp, floor} = Math, clip = (x, a, b) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = clip((x - a)/(b - a), 0, 1); return x*x*(3 - 2*x); };
const add = (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]], sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], mul = (a, k) => [a[0]*k, a[1]*k, a[2]*k], len = a => hypot(...a), nrm = a => mul(a, 1/len(a)), crs = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]], dt = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const D = [.5, -.866, 0], mir = (v, g) => [v[0]*g, v[1], v[2]];
const J = {0:[0,1.56,-.04],1:[0,1.36,-.02],2:[0,1.11,-.01],3:[0,.86,0],4:[.18,1.33,0],10:[.1,.83,0],11:[.11,.38,0],12:[.12,-.07,0]};
J[5] = add(J[4], mul(D, .30)); J[6] = add(J[5], mul(D, .28)); for (const [a, b] of [[4,7],[5,8],[6,9],[10,13],[11,14],[12,15]]) J[b] = mir(J[a], -1);
const STICKS = [[3,2],[2,1],[1,0],[1,4],[4,5],[5,6],[1,7],[7,8],[8,9],[3,10],[10,11],[11,12],[3,13],[13,14],[14,15]], HAND_R = 15, HAND_L = 16, FOOT_R = 17, FOOT_L = 18, HEAD = 19;
const j = (i, g) => mir(J[i], g);
// r,g,b (linear), rough, metal, detail: 0 skin, 1 cloth, 2 leather, 3 metal, 4 wool, 5 hair, 6 felt
const SKIN=[.40,.225,.145,.55,0,0], SKING=[.40,.235,.160,.55,0,0], LIP=[.27,.105,.075,.5,0,0], EYE=[.52,.47,.42,.12,0,7], HAIRW=[.045,.024,.012,.62,0,5], HAIRG=[.014,.010,.008,.55,0,5];
const SHIRT=[.215,.150,.088,.92,0,1], TROUW=[.060,.040,.025,.90,0,1], PONCHO=[.150,.098,.064,.97,0,4], BOOTW=[.090,.047,.024,.60,0,2], BELT=[.115,.050,.024,.50,0,2], STRAP=[.075,.034,.017,.55,0,2], HATW=[.090,.055,.032,.93,0,6], BRASS=[.52,.32,.11,.30,1,3], STEEL=[.42,.42,.42,.30,1,3], WRAP=[.075,.045,.028,.9,0,2];
const COAT=[.030,.034,.030,.90,0,6], VEST=[.022,.023,.024,.82,0,1], SHIRTG=[.050,.030,.028,.85,0,1], TROUG=[.045,.031,.021,.90,0,1], BOOTG=[.032,.020,.013,.45,0,2], HATG=[.012,.012,.013,.85,0,6], BAND=[.028,.018,.012,.45,0,2], SOLE=[.018,.012,.008,.8,0,2];

class Sculpt {
  constructor(lo, hi, h){ this.lo = lo; this.h = h; this.n = [0,1,2].map(i => Math.ceil((hi[i]-lo[i])/h)+1); const N = this.n[0]*this.n[1]*this.n[2]; this.d = new Float32Array(N).fill(.2); this.c = new Uint8Array(N); this.mats = []; }
  put(lo, hi, fn, mat, k = 0, {bone = -1, fp = 0, op = 'u', col = null} = {}){
    const {n, h, d, c} = this, a = [0,1,2].map(i => clip(floor((lo[i]-.03-this.lo[i])/h), 0, n[i]-1)), b = [0,1,2].map(i => clip(floor((hi[i]+.03-this.lo[i])/h)+2, 1, n[i])); let id = 0;
    if (op === 'u'){ this.mats.push({mat, bone, fp, col}); id = this.mats.length-1; }
    for (let x = a[0]; x < b[0]; x++) for (let y = a[1]; y < b[1]; y++){ let i = (x*n[1]+y)*n[2]+a[2]; const X = x*h+this.lo[0], Y = y*h+this.lo[1];
      for (let z = a[2]; z < b[2]; z++, i++){ const v = fn(X, Y, z*h+this.lo[2]), o = d[i];
        if (op === 'cut'){ const e = k ? max(k-abs(-v-o), 0)/k : 0; d[i] = max(o, -v)+e*e*k*.25; continue; }
        if (v < o) c[i] = id; if (k > 0){ const e = max(k-abs(v-o), 0)/k; d[i] = min(v, o)-e*e*k*.25; } else if (v < o) d[i] = v; } }
  }
}
const segd = (x, y, z, a, b) => { const e = sub(b, a), t = clip(((x-a[0])*e[0]+(y-a[1])*e[1]+(z-a[2])*e[2])/dt(e, e), 0, 1); return [hypot(x-a[0]-t*e[0], y-a[1]-t*e[1], z-a[2]-t*e[2]), t]; };
const folds = (x, y, z, amp, f = 38, s = 0) => { const w = sin(x*17+y*9+s)*.9+sin(z*21-y*13+s*2)*.8; return amp*(abs(sin(y*f+x*f*.45+w*1.3+s))-.6+.5*sin(y*f*.43-z*f*.5+w*2+s*3)); };
const strands = (x, y, z, amp, f = 420) => amp*(sin(x*f+sin(y*60)*2.2)*.6+sin(z*f*.8+x*90+sin(y*47)*2)*.6);
const bb = (a, b, m) => [[0,1,2].map(i => min(a[i], b[i])-m), [0,1,2].map(i => max(a[i], b[i])+m)];
function limb(s, a, b, r0, r1, mat, k = .02, o = {}){ const {fold = 0, f = 38, sd = 0, bulge = 0, hair = 0} = o, m = max(r0, r1)+bulge+fold*2, [lo, hi] = bb(a, b, m);
  s.put(lo, hi, (x, y, z) => { const [d, t] = segd(x, y, z, a, b); return d-(r0+(r1-r0)*t+bulge*sin(PI*clip(t*1.25, 0, 1)))+(fold ? folds(x, y, z, fold, f, sd) : 0)+(hair ? strands(x, y, z, hair) : 0); }, mat, k, o); }
function cone(s, a, b, r0, r1, mat, k = 0, o = {}){ const u = nrm(sub(b, a)), L = len(sub(b, a)), [lo, hi] = bb(a, b, max(r0, r1)+.01);
  s.put(lo, hi, (x, y, z) => { const q = [x-a[0], y-a[1], z-a[2]], h = dt(q, u); return max((len(sub(q, mul(u, h)))-(r0+(r1-r0)*clip(h/L, 0, 1))+(o.fold ? folds(x, y, z, o.fold, o.f, o.sd) : 0))*.96, -h, h-L); }, mat, k, o); }
function ell(s, c, r, mat, k = .02, o = {}){ const {fold = 0, f = 38, sd = 0, shell = 0, clip:cl, hair = 0} = o, m = shell+fold*2+.002;
  s.put(sub(c, add(r, [m,m,m])), add(c, add(r, [m,m,m])), (x, y, z) => { const a = (x-c[0])/r[0], b = (y-c[1])/r[1], e = (z-c[2])/r[2], l = hypot(a, b, e); let d = l*(l-1)/max(hypot(a/r[0], b/r[1], e/r[2]), 1e-6);
    if (fold) d += folds(x, y, z, fold, f, sd); if (hair) d += strands(x, y, z, hair); if (shell) d = abs(d)-shell; if (cl) d = max(d, cl(x, y, z)); return d; }, mat, k, o); }
const frame = (y, x = [1,0,0]) => { y = nrm(y); x = nrm(sub(x, mul(y, dt(x, y)))); return [x, y, crs(x, y)]; };
function box(s, c, half, mat, o = {}){ const {rd = .006, k = 0, R = [[1,0,0],[0,1,0],[0,0,1]]} = o, e = len(half);
  s.put(sub(c, [e,e,e]), add(c, [e,e,e]), (x, y, z) => { const p = [x-c[0], y-c[1], z-c[2]], q = R.map((r, i) => abs(dt(p, r))-(half[i]-rd)); return hypot(max(q[0], 0), max(q[1], 0), max(q[2], 0))+min(max(...q), 0)-rd; }, mat, k, o); }
const both = f => { f(1); f(-1); };
// a band round the body: middle height y0 + slope*x, half height w, just outside the ellipse rx, rz
const ring = (s, y0, slope, w, rx, rz, th, mat, o = {}) => s.put([-rx-.03, y0-w-.08, -rz-.03], [rx+.03, y0+w+.08, rz+.03], (x, y, z) => { const l = hypot(x/rx, z/rz); return max(abs(l-1)*min(rx, rz)-th, abs(y-y0-slope*x)-w); }, mat, 0, o);

// ---- shared pieces ---------------------------------------------------------------------------------------------
function boots(s, g, mat, top, dark){ const kn = j(11, g), ft = j(12, g), b = g > 0 ? FOOT_R : FOOT_L, bs = g > 0 ? 11 : 14;
  const sh = [kn[0]+g*.004, top, .004], an = add(ft, [0,.115,.008]);
  limb(s, sh, add(ft, [0,.27,.012]), .071, .064, mat, 0, {fold:.0022, f:34, sd:g}); limb(s, add(ft, [0,.27,.012]), an, .064, .047, mat, .03, {fold:.0042, f:62, sd:g*2});
  s.put([sh[0]-.1, top-.03, -.1], [sh[0]+.1, top+.05, .1], (x, y, z) => { const r = hypot(x-sh[0], z-sh[2]); return max(abs(r-.073)-.0045, abs(y-top-.012*cos(atan2(z, x-sh[0])*2))-.018); }, dark, 0, {bone:bs});       // the top edge, dipping at the sides
  ell(s, add(ft, [0,.075,.012]), [.046,.07,.058], mat, .03, {bone:b}); ell(s, add(ft, [g*.004,.040,-.070]), [.041,.040,.105], mat, .035, {bone:b, fold:.0014, f:70}); ell(s, add(ft, [g*.002,.034,-.135]), [.031,.028,.062], mat, .02, {bone:b});
  box(s, add(ft, [g*.003,.008,-.090]), [.036,.007,.098], SOLE, {bone:b, k:.004}); box(s, add(ft, [0,.012,.046]), [.030,.021,.026], SOLE, {bone:b, k:.003});
  s.put(add(ft, [-.07,.05,-.08]), add(ft, [.07,.12,.1]), (x, y, z) => { const r = hypot((x-ft[0])/.050, (z-.010)/.064); return max(abs(r-1)*.05-.0035, abs(y-ft[1]-.082-(z-.01)*.25)-.0085); }, dark, 0, {bone:b}); ell(s, add(ft, [g*.052,.082,.004]), [.006,.012,.012], STEEL, 0, {bone:b});   // spur strap
  limb(s, add(ft, [0,.062,.068]), add(ft, [0,.058,.098]), .0045, .0035, STEEL, 0, {bone:b}); s.put(add(ft, [-.02,.03,.08]), add(ft, [.02,.09,.13]), (x, y, z) => { const a = y-ft[1]-.058, b2 = z-.106, r = hypot(a, b2), t = atan2(a, b2); return max(r-.0135-.0045*cos(t*8), abs(x-ft[0])-.0025); }, STEEL, 0, {bone:b}); }
function legs(s, mat, sd){ both(g => { const h = j(10, g), kn = j(11, g), ft = j(12, g); limb(s, h, kn, .094, .069, mat, .04, {fold:.0055, f:30, sd:g*2+sd}); limb(s, kn, add(ft, [0,.2,0]), .070, .058, mat, .03, {fold:.005, f:48, sd:g+sd}); }); }
// gun belt, its loops of cartridges, and the holster tied to the right thigh (standoff.js puts the revolver in it)
function gunbelt(s, y, mat, dark, buckle){ ring(s, y, -.10, .023, .176, .141, .0065, mat, {bone:0}); ring(s, y+.019, -.10, .0022, .176, .141, .0082, dark, {bone:0}); ring(s, y-.019, -.10, .0022, .176, .141, .0082, dark, {bone:0});
  for (let i = 0; i < 26; i++){ const a = -.35+i*.118+PI*.0, x = -cos(a)*.187*1.0, z = sin(a)*.151; if (x > .11) continue; const yy = y-.10*x; limb(s, [x, yy+.017, z], [x, yy-.022, z], .0052, .0052, BRASS, 0, {bone:0}); limb(s, [x, yy-.020, z], [x, yy-.030, z], .0045, .002, STEEL, 0, {bone:0}); }
  if (buckle){ box(s, [-.012, y, -.150], [.031,.026,.006], BRASS, {bone:0}); box(s, [-.012, y, -.155], [.020,.016,.006], dark, {bone:0, rd:.003}); limb(s, [-.012, y, -.161], [.020, y, -.160], .0032, .0032, BRASS, 0, {bone:0}); }
  const X = .212;                                         // pocket, flap behind, tie
  s.put([X-.05,.55,-.08], [X+.05,.94,.10], (x, y2, z) => { const t = clip((.885-y2)/.30, 0, 1), hw = .029-.010*t, hd = .052-.026*t, cz = .012+.006*t; const q = [abs(x-X)-hw+.012, abs(z-cz)-hd+.012]; return max(abs(hypot(max(q[0],0), max(q[1],0))+min(max(...q),0)-.012)-.0036, y2-.880-.35*(z-cz), .588-y2); }, mat, 0, {bone:10});
  ell(s, [X,.590,.018], [.019,.012,.026], mat, .004, {bone:10}); box(s, [X-.030,.815,.018], [.005,.100,.058], dark, {bone:10}); box(s, [X+.002,.775,.012], [.034,.010,.050], dark, {bone:10}); ell(s, [X+.036,.775,.0], [.005,.010,.010], BRASS, 0, {bone:10});
  s.put([-.02,.58,-.14], [.26,.70,.14], (x, y2, z) => { const r = hypot((x-.108)/.100, (z-.002)/.096); return max(abs(r-1)*.09-.0045, abs(y2-.640+.15*(x-.108))-.009); }, dark, 0, {bone:10}); }
// a weathered face; o: brow, squint, moustache, stubble, hair
function face(s, o){ const c = J[0], P = (x, y, z) => add(c, [x, y, z]), K = {bone:HEAD, fp:1}, {skin, hair} = o;
  const tone = (x, y, z) => { const u = y-c[1], v = -(z-c[2]), ax = abs(x), n = sin(x*310+y*170)*sin(y*290-z*210); let r = [...skin]; const st = o.stubble*ss(-.028, -.060, u+max(0, ax-.045)*1.0-ax*.15)*ss(-.03, .01, v+.035)*(1-ss(-.105, -.15, u)*.6)*(.8+.35*n);
    const red = ss(.028, 0, hypot(ax-.040, u+.022))*.18+ss(.016, .004, hypot(x, u+.030))*(v > .09 ? .20 : 0), sh = ss(.026, .012, hypot(ax-.031, (u-.006)*1.4))*.14, cr = .10*max(0, sin(u*520+cos(x*60)*1.4))*ss(.036, .05, u)*ss(.05, .0, ax);
    r[0] *= 1+red*.4-sh-cr; r[1] *= 1-red*.5-sh*1.2-cr; r[2] *= 1-red*.5-sh*1.2-cr; for (let i = 0; i < 3; i++) r[i] = r[i]*(1-st)+[.055,.042,.036][i]*st; return r; };
  const F = {...K, col:tone};
  ell(s, P(0,.030,.014), [.073,.088,.094], skin, 0, F); ell(s, P(0,-.032,-.026), [.057,.080,.064], skin, .030, F); ell(s, P(0,-.099,-.066), [.022,.016,.019], skin, .024, F);
  both(g => { ell(s, P(g*.046,-.068,-.012), [.017,.027,.030], skin, .028, F); ell(s, P(g*.043,-.016,-.054), [.021,.014,.022], skin, .026, F); limb(s, P(g*.010,.031,-.085), P(g*.050,.029,-.064), .0082, .0078, skin, .016, F); });
  limb(s, P(0,.026,-.087), P(0,-.024,-.108), .0070, .0088, skin, .014, F); ell(s, P(0,-.028,-.107), [.0102,.0090,.0100], skin, .008, F); both(g => ell(s, P(g*.0108,-.032,-.098), [.0062,.0068,.0105], skin, .006, F));
  both(g => { ell(s, P(g*.031,.0065,-.099), [.018,.0125,.0165], skin, .012, {op:'cut'}); s.put(P(g*.006-.003,-.044,-.115), P(g*.006+.003,-.034,-.095), (x, y, z) => hypot((x-c[0]-g*.0062), (y-c[1]+.041)*.8, (z-c[2]+.103)*.7)-.0036, skin, .002, {op:'cut'});
    limb(s, P(g*.017,-.030,-.094), P(g*.034,-.060,-.080), .0045, .003, skin, .010, {op:'cut'}); });                                                // folds from the nose to the mouth
  both(g => { const e = P(g*.0305,.0055,-.0735), look = nrm([0,-.02,-1]);
    ell(s, e, [.0125,.0125,.0125], EYE, 0, {...K, col:(x, y, z) => { const q = nrm(sub([x, y, z], e)), a = Math.acos(clip(dt(q, look), -1, 1)); return a < .20 ? [.004,.004,.004,.08,0,7] : a < .47 ? [...(o.iris.map(v => v*(.6+1.2*a)*(a > .42 ? .35 : 1))),.08,0,7] : EYE; }});
    for (const [up, y0] of [[1, .0132-o.squint], [-1, .0004+o.squint*.5]]) ell(s, e, [.0143,.0143,.0143], skin, .0015, {...F, shell:.0017, clip:(x, y, z) => max(up > 0 ? c[1]+y0-abs(x-e[0]+g*.002)*.18-y : y-c[1]-y0+abs(x-e[0])*.10, z-c[2]+.072)});
    limb(s, P(g*.014,.0315+o.brow*-.003,-.0945), P(g*.034,.036+o.brow*.002,-.089), .0030, .0034, hair, 0, {...K, hair:.0012}); limb(s, P(g*.034,.036+o.brow*.002,-.089), P(g*.051,.031,-.071), .0034, .0016, hair, 0, {...K, hair:.0012});
    ell(s, P(g*.077,-.004,.010), [.0085,.030,.018], skin, .006, F); ell(s, P(g*.084,-.002,.006), [.005,.018,.010], skin, .004, {op:'cut'}); });
  ell(s, P(0,-.0615,-.0890), [.0235,.0048,.0110], LIP, .004, K); ell(s, P(0,-.0710,-.0880), [.0195,.0056,.0110], LIP, .004, K); s.put(P(-.03,-.075,-.12), P(.03,-.055,-.07), (x, y, z) => max(abs(y-c[1]+.0662-.0012*cos(x*160))-.0009, abs(x)-.024, z-c[2]+.075), skin, .001, {op:'cut'});
  if (o.tache) both(g => { limb(s, P(g*.002,-.0500,-.1010), P(g*.022,-.0560,-.0950),   .0070, .0072, hair, .003, {...K, hair:.0013}); limb(s, P(g*.022,-.0560,-.0950), P(g*.038,-.0720,-.0800), .0070, .0048, hair, .004, {...K, hair:.0013}); limb(s, P(g*.038,-.0720,-.0800), P(g*.042,-.0900,-.0740), .0052, .0022, hair, .003, {...K, hair:.0010}); });
  // hair under the hat: sides and the back of the neck
  ell(s, P(0,.022,.022), [.0815,.094+o.long*.25,.0985], hair, 0, {...K, hair:.0026, clip:(x, y, z) => { const u = y-c[1], v = z-c[2]; return max(-(v+.030-.9*clip(-u, 0, .035)*(abs(x) < .06 ? 1 : .35)), -(u+.055+o.long*.6-.0*v)*1, u-.09, abs(x) > .066 && v < .030 ? -(u+.012+.5*v) : -9); }}); }
// crown and brim. o: rx, rz crown; h height; bx, bz brim; curl of the sides; dip front and back; pinch
function hat(s, mat, band, o){ const c = J[0], y0 = c[1]+o.y, K = {bone:HEAD, fp:1}, zc = c[2]+.012, tl = o.tilt || 0;
  const loc = (x, y, z) => { const Y = y-y0, Z = z-zc; return [x, Y*cos(tl)-Z*sin(tl), Z*cos(tl)+Y*sin(tl)]; };
  s.put([-o.rx-.03, y0-.05, zc-o.rz-.04], [o.rx+.03, y0+o.h+.04, zc+o.rz+.04], (X, Yy, Zz) => { const [x, y, z] = loc(X, Yy, Zz), t = clip(y/o.h, 0, 1), fr = clip(-z/o.rz, -1, 1), pin = o.pinch*t*ss(.1, .9, fr);
    const rx = (o.rx*(1-.16*t*t)-pin)*(1), rz = o.rz*(1-.12*t*t), l = hypot(x/rx, z/rz), side = (l-1)*min(rx, rz)*.95, top = o.h-o.crease*exp(-((x/.026)**2))*ss(1.15, .2, l)-o.drop*ss(.0, 1, fr)+.004*sin(z*30), d1 = side, d2 = y-top, e = max(.022-abs(d1-d2), 0)/.022, d = max(d1, d2)+e*e*.022*.25; return max(d, -y-.012, -(d+.010)); }, mat, 0, K);
  s.put([-o.rx-.02, y0-.04, zc-o.rz-.03], [o.rx+.02, y0+.07, zc+o.rz+.03], (X, Yy, Zz) => { const [x, y, z] = loc(X, Yy, Zz), l = hypot(x/(o.rx+.0015), z/(o.rz+.0015)); return max(abs((l-1)*o.rx)-.0036, abs(y-.021)-o.bw); }, band, 0, K);
  s.put([-o.bx-.02, y0-.09, zc-o.bz-.03], [o.bx+.02, y0+.12, zc+o.bz+.03], (X, Yy, Zz) => { const [x, y, z] = loc(X, Yy, Zz), l = hypot(x/o.bx, z/o.bz), r = clip((l-.5)*2, 0, 1), sd = abs(x)/max(1e-4, hypot(x, z)), h = .004+o.curl*r*r*sd*sd-o.dip*r*r*(1-sd*sd)+o.wave*sin(atan2(z, x)*3+1)*r*r;
    const dd = max((abs(y-h)-.0034)*.86, (l-1)*min(o.bx, o.bz)*.9, (.93-hypot(x/o.rx, z/o.rz))*o.rx); return min(dd, hypot((l-1)*min(o.bx, o.bz)*.9, y-h)-.0050); }, mat, .006, K); }

// ---- the wanderer ----------------------------------------------------------------------------------------------
function w_body(){ const s = new Sculpt([-.62,-.12,-.34], [.62,1.60,.34], .0050);
  limb(s, [0,1.33,0], [0,1.50,-.022], .062, .056, SKIN, 0, {fp:1}); ell(s, [0,1.17,0], [.176,.235,.120], SHIRT, 0, {fold:.0045, f:26}); ell(s, [0,.95,0], [.155,.14,.122], SHIRT, .05, {fold:.006, f:36}); ell(s, [0,.86,.004], [.158,.12,.128], TROUW, .02, {fold:.003, f:30});
  legs(s, TROUW, 0); both(g => boots(s, g, BOOTW, .335, STRAP));
  // braces and a cartridge strap over the right shoulder
  s.put([-.24,.90,-.18], [.24,1.42,.18], (x, y, z) => { const t = y-1.15, q = hypot(x/.187, (y-1.17)/.246, z/.130); return max(abs(x*.80-t*.58)-.021, abs(q-1)*.13-.0065, .92-y); }, STRAP, 0, {fp:1});
  both(g => { const sh = j(4, g), el = j(5, g), ha = j(6, g), d = mir(D, g); ell(s, add(sh, [-g*.014,-.004,0]), [.076,.076,.074], SHIRT, .05, {fold:.003}); limb(s, sh, el, .064, .056, SHIRT, .04, {fold:.0065, f:52, sd:g*2}); limb(s, el, add(el, mul(d, .105)), .057, .053, SHIRT, .03, {fold:.007, f:66, sd:g});
    cone(s, add(el, mul(d, .092)), add(el, mul(d, .128)), .0575, .0555, SHIRT, .003, {fold:.002, f:90});                               // rolled cuff
    limb(s, add(el, mul(d, .10)), add(ha, mul(d, -.040)), .044, .0315, SKIN, 0); cone(s, add(el, mul(d, .145)), add(ha, mul(d, -.052)), .0475, .0385, WRAP, .002, {fold:.0012, f:80}); for (const t of [.158,.186,.208]) cone(s, add(el, mul(d, t)), add(el, mul(d, t+.007)), .0485-(t-.15)*.1, .0483-(t-.15)*.1, STRAP, 0); });
  ring(s, .985, 0, .020, .166, .132, .006, STRAP, {bone:0}); box(s, [0,.985,-.139], [.024,.022,.005], BRASS, {bone:0}); gunbelt(s, .915, BELT, STRAP, true);
  // the poncho: thrown over the left shoulder and arm, open on the right so the gun arm is free; ragged hem
  const A = j(4, -1), E = j(5, -1), H = j(6, -1);
  s.put([-.60,.55,-.30], [.30,1.50,.30], (x, y, z) => { const a = atan2(z, x+.10), dn = clip((1.42-y)/.75, 0, 1);
    const q = hypot(x/(.200+.055*dn), z/(.140+.060*dn)), tor = (q-1)*(.150+.05*dn), yy = max(y, .9), [ds] = segd(x, max(y, .95), z*.92, A, E), arm = ds-(.094+.030*dn), nk = hypot(x*.9, z+.012)-(.060+clip(1.50-y, 0, .3)*.82), k = .09;
    let sh = min(tor, 9); { const e = max(k-abs(arm-sh), 0)/k; sh = min(arm, sh)-e*e*k*.25; } sh = max(sh, y > 1.33 ? nk : -9);
    const pl = .5+.5*sin(a*9+2.2*sin(a*2+1)+dn*2.0), pl2 = sin(a*17-dn*3+x*8); sh -= (.026*pl+.007*pl2)*ss(.08, .9, dn)+.006*sin(y*34+x*22+z*12)*ss(.0, .25, dn)*(1-dn);
    const fr = .5+.5*sin(a*120), hem = .735+.030*sin(a*3+.6)+.018*sin(a*11)+.026*fr*ss(.0, 1, fr)-.10*clip(-x-.15, 0, .3), edge = x*.90-(.030+.62*(y-1.18))*1.0-.018*sin(y*31+z*9);      // runs from the right side of the neck down across the belly
    return max((abs(sh)-.0055)*.72, hem-y, y-1.475, edge*.75); }, PONCHO, .002, {bone:-4, fp:1});
  s.put([-.12,1.36,-.13], [.12,1.52,.11], (x, y, z) => { const a = atan2(z, x), q = hypot(x, z+.012); return hypot((q-.070-.006*cos(a*5))*1.1, (y-1.438-.018*cos(a-PI/2))*.62)-.021-folds(x, y, z, .004, 70, 3); }, [.105,.035,.025,.92,0,1], 0, {fp:1});      // neckerchief
  // its thick folds round the neck
  for (const [y, r, w, n, tl] of [[1.376,.104,.030,0,.08],[1.412,.084,.025,1,.04],[1.342,.135,.029,2,.14]]) s.put([-.22,1.24,-.22], [.22,1.52,.22], (x, yy, z) => { const a = atan2(z, x), q = hypot(x*.92, z+.006); return hypot((q-r-.006*sin(a*3+n))*1.1, yy-y-.016*sin(a+n*2)-tl*x*.6+.030*cos(a-PI/2)*-1*(z > 0 ? -.3 : .8))-w-folds(x, yy, z, .005, 60, n); }, PONCHO, .010, {fp:1});
  return [s, 60000]; }
function w_head(){ const s = new Sculpt([-.21,1.38,-.27], [.21,1.80,.24], .0018); face(s, {skin:SKIN, hair:HAIRW, stubble:.55, squint:.0022, brow:.6, iris:[.10,.16,.20], tache:0, long:.035});
  hat(s, HATW, STRAP, {y:.050, rx:.087, rz:.106, h:.118, bx:.172, bz:.196, curl:.052, dip:.026, wave:.004, crease:.022, drop:.014, pinch:.016, bw:.012, tilt:-.10}); return [s, 42000]; }

// ---- the gunman ------------------------------------------------------------------------------------------------
function g_body(){ const s = new Sculpt([-.62,-.12,-.32], [.62,1.60,.32], .0050);
  limb(s, [0,1.33,0], [0,1.50,-.022], .062, .056, SKING, 0, {fp:1}); ell(s, [0,1.17,0], [.170,.230,.114], SHIRTG, 0, {fold:.003}); ell(s, [0,.86,.004], [.155,.12,.124], TROUG, .02, {fold:.003, f:30});
  // open shirt collar
  both(g => box(s, [g*.036,1.405,-.076], [.007,.036,.022], SHIRTG, {R:frame([g*.55,1,.35], [1,0,g*.6]), fp:1, k:.004})); s.put([-.05,1.27,-.16], [.05,1.42,-.05], (x, y, z) => max(abs(x)-.004-.26*max(0, y-1.300), 1.300-y, abs(hypot(x/.17, (y-1.17)/.23, (z)/.114)-1)*.12-.006), SKING, 0, {fp:1});
  // waistcoat with buttons and a watch chain
  s.put([-.2,.88,-.16], [.2,1.36,.16], (x, y, z) => { const q = hypot(x/.176, (y-1.15)/(.300), z/.122), v = max(0, y-1.235)*.62; return max(abs((q-1)*.13)-.006+folds(x, y, z, .0016, 44), .905+.10*abs(x)*(z < 0 ? -1 : 0)-y, z < 0 ? v+.004-abs(x)-(y > 1.235 ? 0 : 9) : -9); }, VEST, .002);
  s.put([-.02,.9,-.17], [.02,1.24,-.10], (x, y, z) => max(abs(x-.010)-.0016, abs(hypot(x/.176, (y-1.15)/.3, z/.122)-1.05)*.12-.0022), SOLE, 0); for (let n = 0; n < 5; n++) ell(s, [0,1.210-.058*n,-.1235-.004*sin(n*.8)], [.0068,.0068,.0045], BRASS, 0);
  for (let i = 0; i < 26; i++){ const t = i/25, x = -.085+.170*t, y = 1.085-.052*sin(PI*t); ell(s, [x, y, -.129*sqrt(max(.1, 1-(x/.178)**2))-.0015], [.0040,.0026,.0026], BRASS, 0); }
  legs(s, TROUG, 1); both(g => boots(s, g, BOOTG, .345, SOLE)); gunbelt(s, .905, BELT, STRAP, true);
  // the coat: open in front, skirts to the knee, the right one tucked behind the gun
  const open = (x, y) => .052+.30*max(0, 1.02-y)*.42+.16*max(0, y-1.12)*(y < 1.31 ? 1 : 0)*.55;
  s.put([-.24,.92,-.2], [.24,1.44,.2], (x, y, z) => { const q = hypot(x/.196, (y-1.155)/.335, z/.140); return max((abs(q-1)*.15-.0065+folds(x, y, z, .0026, 24, 2))*.9, .93-y, y-1.425, z < 0 ? open(x, y)-abs(x) : -9, hypot(x, z+.012)-.0 < .080 && y > 1.36 ? .01 : -9); }, COAT, .003);
  const skirt = g => s.put(g > 0 ? [0,.36,-.32] : [-.36,.36,-.32], g > 0 ? [.36,.96,.32] : [0,.96,.32], (x, y, z) => { const t = clip((.95-y)/.55, 0, 1), a = atan2(z, x*g), rx = .188+.075*t+(g > 0 ? .040*ss(0, .35, t) : 0), rz = .146+.085*t, q = hypot(x/rx, z/rz), back = g > 0 ? .10+.55*t*.4 : 9;
    const fl = .014*t*sin(a*7+g+2*sin(a*2)); return max((abs((q-1)*.19-fl)-.0060)*.8, y-.955, .405+.018*sin(a*3)-y, g > 0 ? (.012+.04*t)-z : (z < 0 ? open(x, y)+.02*t-abs(x) : -9), z > 0 ? .004+.030*t-x*g : -9); }, COAT, .004, {bone:-2}); both(skirt);
  // collar and lapels
  s.put([-.16,1.30,-.14], [.16,1.50,.13], (x, y, z) => { const q = hypot(x/1.04, z+.006), t = clip((1.49-y)/.12, 0, 1); return max(abs(q-.079-.052*t*t)-.0062, 1.372-.0*x-y, y-1.462-.10*z, -(z+.050+.35*(1.46-y))); }, COAT, .006, {fp:1});
  both(g => s.put(g > 0 ? [0,1.08,-.20] : [-.17,1.08,-.20], g > 0 ? [.17,1.42,-.03] : [0,1.42,-.03], (x, y, z) => { const q = hypot(x/.196, (y-1.155)/.335, z/.140), t = clip((y-1.12)/.27, 0, 1), i = open(x, y)-.002, w = .006+.062*sin(PI*min(1, t*.72))*(y > 1.335 && y < 1.350 ? .55 : 1); return max(abs((q-1)*.15-.0125)-.0042, i-abs(x), abs(x)-i-w, 1.125-y, y-1.395); }, COAT, .0015, {fp:0}));
  both(g => { const sh = j(4, g), el = j(5, g), ha = j(6, g), d = mir(D, g); ell(s, add(sh, [-g*.012,.0,0]), [.074,.072,.076], COAT, .05, {fold:.003}); limb(s, sh, el, .066, .060, COAT, .04, {fold:.006, f:46, sd:g*2}); limb(s, el, add(ha, mul(d, -.066)), .060, .049, COAT, .03, {fold:.0055, f:54, sd:g}); cone(s, add(ha, mul(d, -.100)), add(ha, mul(d, -.050)), .0545, .0560, COAT, .003); cone(s, add(ha, mul(d, -.055)), add(ha, mul(d, -.040)), .040, .040, SHIRTG, 0); limb(s, add(ha, mul(d, -.08)), add(ha, mul(d, -.038)), .033, .031, SKING, 0);
    for (let n = 0; n < 3; n++) ell(s, add(add(ha, mul(d, -.090+.016*n)), [0,0,.056]), [.005,.005,.004], BRASS, 0, {bone:g > 0 ? 5 : 8}); });
  return [s, 58000]; }
function g_head(){ const s = new Sculpt([-.20,1.38,-.26], [.20,1.78,.24], .0018); face(s, {skin:SKING, hair:HAIRG, stubble:.38, squint:.0026, brow:1.4, iris:[.05,.035,.02], tache:1, long:.0});
  hat(s, HATG, BAND, {y:.050, rx:.087, rz:.103, h:.100, bx:.170, bz:.182, curl:.016, dip:.006, wave:.002, crease:.006, drop:.002, pinch:.004, bw:.011, tilt:-.05}); for (let i = 0; i < 14; i++){ const a = i/14*2*PI, c = J[0]; ell(s, [cos(a)*.0915, c[1]+.0735+.05*sin(a)*.103, c[2]+.012+sin(a)*.1075], [.0048,.0055,.0048], STEEL, 0, {bone:HEAD, fp:1}); } return [s, 42000]; }

// ---- meshing ---------------------------------------------------------------------------------------------------
async function mesh(s, tris){ const {d, n, h, lo} = s, sx = n[1]*n[2], sy = n[2], id = new Int32Array(d.length).fill(-1), P = [], T = [];
  const cor = [[0,0,0],[0,0,1],[0,1,0],[0,1,1],[1,0,0],[1,0,1],[1,1,0],[1,1,1]], ed = []; for (let a = 0; a < 8; a++) for (const b of [1,2,4]) if (!(a & b)) ed.push([a, a|b]);
  for (let x = 0; x < n[0]-1; x++) for (let y = 0; y < n[1]-1; y++) for (let z = 0; z < n[2]-1; z++){ const i = x*sx+y*sy+z; let m = 0; const v = cor.map((c, k) => { const w = d[i+c[0]*sx+c[1]*sy+c[2]]; if (w < 0) m |= 1 << k; return w; }); if (!m || m === 255) continue;
    let q = [0,0,0], c = 0; for (const [a, b] of ed) if ((v[a] < 0) !== (v[b] < 0)){ const t = v[a]/(v[a]-v[b]); for (let k = 0; k < 3; k++) q[k] += cor[a][k]+(cor[b][k]-cor[a][k])*t; c++; } id[i] = P.length/3; P.push((x+q[0]/c)*h+lo[0], (y+q[1]/c)*h+lo[1], (z+q[2]/c)*h+lo[2]); }
  for (let x = 1; x < n[0]-1; x++) for (let y = 1; y < n[1]-1; y++) for (let z = 1; z < n[2]-1; z++){ const i = x*sx+y*sy+z, a = d[i] < 0; for (const [st, u, w] of [[sx, sy, 1],[sy, 1, sx],[1, sx, sy]]){ if (a === d[i+st] < 0) continue; const q = [id[i-u-w], id[i-w], id[i], id[i-u]]; if (min(...q) < 0) continue; a ? T.push(q[0],q[1],q[2],q[0],q[2],q[3]) : T.push(q[0],q[2],q[1],q[0],q[3],q[2]); } }
  const {MeshoptSimplifier:M} = createRequire(path.join(process.env.NODE_MODS || HERE, 'x.js'))('meshoptimizer'); await M.ready;
  let I = new Uint32Array(T); const V = new Float32Array(P); console.log('raw', V.length/3, I.length/3); { const r = M.simplify(I, V, 3, tris*3, 1); I = r[0]; }
  const map = new Int32Array(V.length/3).fill(-1), Q = []; const F = Array.from(I, i => { if (map[i] < 0){ map[i] = Q.length/3; Q.push(V[3*i], V[3*i+1], V[3*i+2]); } return map[i]; });
  const smp = (x, y, z) => { const g = [(x-lo[0])/h, (y-lo[1])/h, (z-lo[2])/h].map((v, k) => clip(v, 0, n[k]-1.001)), f = g.map(floor), [a, b, c] = g.map((v, k) => v-f[k]), i = f[0]*sx+f[1]*sy+f[2], L = (p, q, t) => p+(q-p)*t; return L(L(L(d[i], d[i+1], c), L(d[i+sy], d[i+sy+1], c), b), L(L(d[i+sx], d[i+sx+1], c), L(d[i+sx+sy], d[i+sx+sy+1], c), b), a); };
  const N = [], ao = [], mats = []; for (let i = 0; i < Q.length; i += 3){ const [x, y, z] = [Q[i], Q[i+1], Q[i+2]]; const g = nrm([smp(x+h,y,z)-smp(x-h,y,z), smp(x,y+h,z)-smp(x,y-h,z), smp(x,y,z+h)-smp(x,y,z-h)].map(v => v+1e-9)); N.push(...g);
    let o = 0; [.012,.03,.06].forEach((r, k) => o += clip(smp(x+g[0]*r, y+g[1]*r, z+g[2]*r)/r, 0, 1)*[.4,.35,.25][k]); ao.push(clip(o, 0, 1));
    const c = [0,1,2].map(k => clip(Math.round(([x, y, z][k]-g[k]*h*.6-lo[k])/h), 0, n[k]-1)), m = s.mats[s.c[c[0]*sx+c[1]*sy+c[2]]]; mats.push({...m, mat:m.col ? m.col(x, y, z) : m.mat}); }
  // every triangle faces the way its corners do
  let good = 0; for (let t = 0; t < F.length; t += 3){ const p = k => Q.slice(3*F[t+k], 3*F[t+k]+3), fn = crs(sub(p(1), p(0)), sub(p(2), p(0))); if (dt(fn, N.slice(3*F[t], 3*F[t]+3)) > 0) good++; } if (good < F.length/6) for (let t = 0; t < F.length; t += 3){ const q = F[t+1]; F[t+1] = F[t+2]; F[t+2] = q; }
  return {P:Q, N, T:F, ao, mats}; }
function weights(P, mats){ const n = P.length/3, idx = new Uint8Array(4*n), w = new Float64Array(4*n), home = new Uint8Array(n), ht = new Float64Array(n), par = {15:5, 16:8, 17:11, 18:14, 19:2};
  for (let i = 0; i < n; i++){ const x = P[3*i], y = P[3*i+1], z = P[3*i+2], S = STICKS.map(([a, b]) => segd(x, y, z, J[a], J[b])), d = S.map(q => q[0]), b = mats[i].bone, put = (l, h) => { l.forEach(([k, v], q) => { idx[4*i+q] = k; w[4*i+q] = v; }); home[i] = h; };
    d[3] += .03; d[6] += .03; d[9] += .035; d[12] += .035; if (x < .02) d[4] = d[5] = d[3] = 9; if (x > -.02) d[7] = d[8] = d[6] = 9; if (x < 0) d[10] = d[11] = d[9] = 9; if (x > 0) d[13] = d[14] = d[12] = 9;
    if (b === -2){ const q = clip((.93-y)/.34, 0, 1)*.62; put([[0, 1-q], [x > 0 ? 10 : 13, q]], 0); continue; }
    if (b === -4){ const q = ss(-.10, -.30, x)*ss(1.42, 1.22, y)*.55, lo = ss(1.12, .92, y); put([[1, (1-q)*(1-lo)], [0, (1-q)*lo], [7, q]], y > 1.11 ? 1 : 0); ht[i] = 0; continue; }      // the poncho: the trunk, and a little of the left arm
    if (b >= 0){ put([[b, 1]], par[b] ?? b); ht[i] = b in par ? 1 : S[home[i]][1]; continue; }
    const m = min(...d), o = d.map((v, k) => [k, exp(-(v-m)/.022)]).filter(q => q[1] >= .03).sort((p, q) => q[1]-p[1]).slice(0, 4), t = o.reduce((a, q) => a+q[1], 0); put(o.map(q => [q[0], q[1]/t]), o[0][0]); ht[i] = S[o[0][0]][1]; }
  return {idx, w, home, ht}; }
const PARTS = {w_body, w_head, g_body, g_head};
async function run(name){ const t0 = Date.now(), [s, tris] = PARTS[name](), m = await mesh(s, tris), W = weights(m.P, m.mats); fs.writeFileSync(path.join(TMP, name+'.json'), JSON.stringify({P:m.P.map(v => +v.toFixed(5)), N:m.N.map(v => +v.toFixed(3)), T:m.T, ao:m.ao.map(v => +v.toFixed(3)), m:m.mats.map(q => q.mat), fp:m.mats.map(q => q.fp), idx:[...W.idx], w:[...W.w].map(v => +v.toFixed(4)), home:[...W.home], ht:[...W.ht].map(v => +v.toFixed(4))})); console.log(name, m.P.length/3, m.T.length/3, ((Date.now()-t0)/1000).toFixed(1)+'s'); }
function pack(){ const window = {}; eval(fs.readFileSync(path.join(HERE, '..', 'duelists.js'), 'utf8')); const src = window.DUELISTS.drifter, u = Buffer.from(src.b64, 'base64'), n0 = src.n, f0 = src.fist, H = n0-f0, out = {rest:[...Array(16).keys()].map(i => J[i])};
  const at = {q:0, n:n0*6, col:n0*9, mat:n0*13, idx:n0*17, w:n0*21, home:n0*25, ht:n0*26, tri:n0*27}; at.oq = at.tri+src.tris*6; at.on = at.oq+H*6; const cut = (o, k) => u.subarray(o+f0*k, o+n0*k); const tri = new Uint16Array(Uint8Array.from(u.subarray(at.tri, at.oq)).buffer), hand = []; for (let t = 0; t < tri.length; t += 3) if (tri[t] >= f0) hand.push(tri[t]-f0, tri[t+1]-f0, tri[t+2]-f0);
  const u8 = v => clip(Math.round(v*255), 0, 255);
  for (const [ch, nm, skin] of [['g', 'gunman', SKING], ['w', 'wanderer', SKIN]]){ const z = ['body', 'head'].map(p => JSON.parse(fs.readFileSync(path.join(TMP, `${ch}_${p}.json`)))), n1 = z[0].P.length/3, fist = n1+z[1].P.length/3, n = fist+H, all = k => z[0][k].concat(z[1][k]); if (n > 65535) throw Error('too many vertices');
    const T = z[0].T.concat(z[1].T.map(i => i+n1)), fp = all('fp'), A = [], B = []; for (let t = 0; t < T.length; t += 3){ const q = T.slice(t, t+3); (fp[q[0]]+fp[q[1]]+fp[q[2]] >= 2 ? B : A).push(...q); } A.push(...hand.map(i => i+fist)); const tr = Uint16Array.from(A.concat(B));
    const q = Int16Array.from(all('P'), (v, i) => Math.round((v-(i%3 === 1 ? .9 : 0))/1.1*32767)), m = all('m'), ao = all('ao'), ww = all('w'), hc = Buffer.from(cut(at.col, 4)), hm = Buffer.from(cut(at.mat, 4)); for (let i = 0; i < H; i++){ for (let k = 0; k < 3; k++) hc[4*i+k] = u8(sqrt(skin[k])); hc[4*i+3] = u8(.55); hm[4*i] = 0; hm[4*i+1] = 0; hm[4*i+3] = 0; }
    const wq = Buffer.alloc(4*fist); for (let i = 0; i < fist; i++){ const r = [0,1,2,3].map(k => u8(ww[4*i+k])), b = r.indexOf(max(...r)); r[b] += 255-r[0]-r[1]-r[2]-r[3]; r.forEach((v, k) => wq[4*i+k] = v); }
    const buf = Buffer.concat([Buffer.from(q.buffer), cut(at.q, 6), Buffer.from(Int8Array.from(all('N'), v => Math.round(v*127)).buffer), cut(at.n, 3), Buffer.from(m.flatMap(c => [...c.slice(0, 3).map(v => u8(sqrt(v))), u8(c[3])])), hc, Buffer.from(m.flatMap((c, i) => [u8(c[4]), c[5]*32, u8(ao[i]), 0])), hm, Buffer.from(all('idx')), cut(at.idx, 4), wq, cut(at.w, 4), Buffer.from(all('home')), cut(at.home, 1), Buffer.from(all('ht').map(u8)), cut(at.ht, 1), Buffer.from(tr.buffer), u.subarray(at.oq)]);
    out[nm] = {n, tris:tr.length/3, body:A.length/3, fist, b64:buf.toString('base64')}; console.log(nm, n, tr.length/3); }
  fs.writeFileSync(path.join(HERE, '..', 'cowboys.js'), '// Generated by art/west.mjs: the two gunslingers of Standoff\nwindow.COWBOYS = '+JSON.stringify(out)+';\n'); }
process.argv[2] === 'part' ? await run(process.argv[3]) : pack();
