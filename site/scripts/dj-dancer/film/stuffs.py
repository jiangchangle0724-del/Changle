"""The stuffs of what only her films wear (body/night.py): lace, knit, velvet, sheer chiffon, black mesh and bandage, patent, foil, chain, a net of
crystals, red stones, fringe. Each takes the Film and what stands after the colon in its name (a colour; what it runs into; over how many centimetres)."""
import math, numpy as np, bpy
SOCK = bpy.types.NodeSocket
def kit(name):
    from her import nodes, add
    m, t, o = nodes(name); A = lambda kind, **k: add(t, kind, **k)
    class K: pass
    k = K(); k.m, k.t, k.o, k.add = m, t, o, A; k.uv = A('UVMap', uv_map='UVMap').outputs[0]; q = A('SeparateXYZ', i={0: k.uv}); k.u, k.v = q.outputs[0], q.outputs[1]
    k.math = lambda op, *v, **kw: A('Math', operation=op, i=dict(enumerate(v)), **kw).outputs[0]
    k.at = lambda x, y, z=0.: A('CombineXYZ', i={0: x, 1: y, 2: z}).outputs[0]
    k.scale = lambda x, y: A('Mapping', i={'Vector': k.uv, 'Scale': (x, y, 1.)}).outputs[0]
    k.map = lambda v, a, b, c, d, soft=False: A('MapRange', interpolation_type='SMOOTHSTEP' if soft else 'LINEAR', i={0: v, 1: a, 2: b, 3: c, 4: d}).outputs[0]
    def mix(f, a, b, how='MIX'):
        x = A('Mix', data_type='RGBA', blend_type=how)
        for i, v in ((0, f), (6, a), (7, b)): t.links.new(v, x.inputs[i]) if isinstance(v, SOCK) else setattr(x.inputs[i], 'default_value', v)
        return x.outputs[2]
    k.mix = mix; k.noise = lambda vec, scale=1., detail=2., dist=0.: A('TexNoise', i={'Vector': vec, 'Scale': scale, 'Detail': detail, 'Distortion': dist}).outputs['Fac']
    k.bump = lambda h, s=.3, d=.003, n=None: A('Bump', i={'Strength': s, 'Distance': d, 'Height': h, **({'Normal': n} if n is not None else {})}).outputs[0]
    def done(see=None, **i):
        p = A('BsdfPrincipled', i={a.replace('_', ' '): v for a, v in i.items()}); out = p.outputs[0]
        if see is not None: out = A('MixShader', i={0: see, 1: A('BsdfTransparent').outputs[0], 2: out}).outputs[0]
        t.links.new(out, o.inputs[0]); return m
    k.done = done; k.facing = lambda b=.5: A('LayerWeight', i={'Blend': b}).outputs['Facing']
    def tilt(rnd, by):
        """a normal leaning its own way, as much as `by`: rnd a colour that is one thing's own"""
        d = A('VectorMath', operation='SUBTRACT', i={0: rnd, 1: (.5, .5, .5)}); d = A('VectorMath', operation='SCALE', i={0: d.outputs[0]}); d.inputs['Scale'].default_value = by*2; return A('VectorMath', operation='NORMALIZE', i={0: A('VectorMath', operation='ADD', i={0: A('NewGeometry').outputs['Normal'], 1: d.outputs[0]}).outputs[0]}).outputs[0]
    k.tilt = tilt
    def stones(size, random=.35, vec=None): v = A('TexVoronoi', feature='F1', i={'Vector': vec if vec is not None else k.uv, 'Scale': 1/size, 'Randomness': random}); v.voronoi_dimensions = '2D'; return v.outputs['Distance'], v.outputs['Color']
    k.stones = stones; return k
def col(r, or_):
    from her import lin
    q = [x for x in (r or '').split('-') if x]; return lin(q[0] if q else or_), lin(q[1] if len(q) > 1 and len(q[1]) == 6 else q[0] if q else or_), float(q[2])/100 if len(q) > 2 else None
more = lambda c, k, a=0.: tuple(min(1., x*k+a) for x in c[:3])+(1.,)
def picture(s, name, draw, w, h):
    """a picture drawn once (cairo), its light and where there is any of it"""
    if name not in s.IMG:
        import cairocffi as cairo; sf = cairo.ImageSurface(cairo.FORMAT_ARGB32, w, h); draw(cairo, cairo.Context(sf)); sf.flush(); f = f'/tmp/cyc_{name}.png'; sf.write_to_png(f); s.IMG[name] = bpy.data.images.load(f); s.IMG[name].colorspace_settings.name = 'Non-Color'
    return s.IMG[name]
def lace_strip(cairo, c, W=1536, H=1280, mm=25.6):
    """six centimetres of lace, five high: scallops with picots along its top edge (v = 0 there), roses and leaves in fine net, its far side fading out in leaves"""
    r = np.random.default_rng(3); yb = lambda y: y*mm; n = 4; R = W/n
    def path():
        c.move_to(0, yb(5.5))
        for i in range(n): c.curve_to(R*(i+.10), yb(.6), R*(i+.90), yb(.6), R*(i+1), yb(5.5))
        c.line_to(W, H); c.line_to(0, H); c.close_path()
    c.save(); path(); c.clip()
    # the net: hexagons, a millimetre and a half across
    a = 1.35*mm; c.set_line_width(.20*mm); c.set_source_rgba(.78, .78, .78, .85); dx, dy = a*math.sqrt(3), a*1.5; cols = round(W/dx); dx = W/cols; k = dx/math.sqrt(3)
    for j in range(int(H/dy)+2):
        for i in range(-1, cols+1):
            x, y = (i+(j % 2)*.5)*dx, j*dy; c.move_to(x, y-k); c.line_to(x+dx/2, y-k/2); c.line_to(x+dx/2, y+k/2); c.move_to(x, y-k); c.line_to(x-dx/2, y-k/2)
    c.stroke()
    def each(x, y, f):
        for q in (-W, 0, W): c.save(); c.translate(x+q, y); f(); c.restore()
    def leaf(l, t):
        def d(): c.rotate(t); c.move_to(0, 0); c.curve_to(l*.42, -l*.28, l*.30, -l*.82, 0, -l); c.curve_to(-l*.30, -l*.82, -l*.42, -l*.28, 0, 0); c.set_source_rgba(.86, .86, .86, 1); c.fill_preserve(); c.set_line_width(.34*mm); c.set_source_rgba(1, 1, 1, 1); c.stroke(); c.set_line_width(.2*mm); c.set_source_rgba(.5, .5, .5, .9); c.move_to(0, -l*.1); c.line_to(0, -l*.9); c.stroke()
        return d
    def rose(q, t):
        def d():
            c.rotate(t)
            for ring, m in ((1., 6), (.66, 5), (.36, 4)):
                for i in range(m):
                    c.save(); c.rotate(i*2*math.pi/m+ring*2); c.translate(0, -q*ring*.46); c.scale(q*ring*.44, q*ring*.50); c.arc(0, 0, 1, 0, 7); c.restore(); g = cairo.RadialGradient(0, 0, q*.05, 0, 0, q*ring); g.add_color_stop_rgba(0, .55, .55, .55, 1); g.add_color_stop_rgba(1, .97, .97, .97, 1); c.set_source(g); c.fill_preserve(); c.set_line_width(.26*mm); c.set_source_rgba(1, 1, 1, 1); c.stroke()
            c.arc(0, 0, q*.13, 0, 7); c.set_source_rgba(1, 1, 1, 1); c.fill()
        return d
    for i in range(n):
        x = R*(i+.5); big = 5.0*mm if i % 2 == 0 else 4.1*mm; y = yb(10.2 if i % 2 == 0 else 9.3)
        for t in (-2.2, -1.35, 1.35, 2.2): each(x+math.sin(t)*big*.75, y-math.cos(t)*big*.75, leaf(big*(.95 if abs(t) < 2 else 1.25), t))
        each(x, y, rose(big, i*.7))
    for i in range(n*2):
        x = R*(i+.5)/2+(R*.25 if 0 else 0); y = yb(19.5+2.5*(i % 2)); q = (3.1+.9*((i*7) % 3)/2)*mm
        for t in (-1.9, 1.9, 3.1): each(x+math.sin(t)*q*.7, y-math.cos(t)*q*.7, leaf(q*1.25, t))
        each(x, y, rose(q, i*1.3))
    for i in range(n*3): each(R*(i+.3)/3, yb(28.5+3*(i % 3)), leaf((3.8+i % 2)*mm, (-1)**i*.5+math.pi*.1)); each(R*(i+.75)/3, yb(25.5+2*(i % 2)), leaf(2.6*mm, (-1)**i*1.2))
    c.restore()
    # the edge: a cord along each scallop, a tooth of thread every other millimetre
    c.set_line_width(.62*mm); c.set_source_rgba(1, 1, 1, 1)
    for i in range(-1, n+1): c.move_to(R*i, yb(5.5)); c.curve_to(R*(i+.10), yb(.9), R*(i+.90), yb(.9), R*(i+1), yb(5.5)); c.stroke()
    for i in range(-1, n+1):
        for q in np.linspace(.02, .98, 15):
            p = [(1-q)**3*a0+3*(1-q)**2*q*a1+3*(1-q)*q*q*a2+q**3*a3 for a0, a1, a2, a3 in ((R*i, R*(i+.10), R*(i+.90), R*(i+1)), (yb(5.5), yb(.9), yb(.9), yb(5.5)))]; c.arc(p[0], p[1]-.42*mm, .36*mm, 0, 7); c.fill()
def lace(s, r):
    """`lace:colour`: its scalloped edge where its cloth's own places begin (a neckline). `lace:colour-hem-cm`: along the hem of a skirt so long; `-two-cm`: a band so wide, scalloped both ways"""
    hem, two = '-hem-' in r, '-two-' in r; c, _, _ = col(r.split('-')[0], 'fffaf8'); k = kit('lace '+r); ln = float(r.split('-')[2])/100 if hem or two else 0; far = k.math('SUBTRACT', ln, k.v) if hem else k.math('MINIMUM', k.v, k.math('SUBTRACT', ln, k.v)) if two else k.v; w = .060 if hem else .036 if two else .030; hi = w*1280/1536
    tx = k.add('TexImage', image=picture(s, 'lace', lace_strip, 1536, 1280), extension='REPEAT', i={'Vector': k.at(k.math('DIVIDE', k.u, w), k.math('SUBTRACT', 1., k.math('DIVIDE', far, hi)))}); on = k.math('MULTIPLY', tx.outputs[1], k.math('MULTIPLY', k.math('GREATER_THAN', far, 0.), k.math('LESS_THAN', far, hi*.985))); on = k.math('MULTIPLY', on, k.map(far, hi*.62, hi*.97, 1., .0, True)) if hem else on
    return k.done(k.math('MULTIPLY', on, .97), Base_Color=k.mix(1., c, k.add('ValToRGB', i={'Fac': k.map(tx.outputs[0], .4, 1., .55, 1.)}).outputs[0], 'MULTIPLY'), Roughness=.55, Sheen_Weight=.6, Sheen_Roughness=.35, Sheen_Tint=more(c, 1.1), Normal=k.bump(tx.outputs[0], .5, .0007), Subsurface_Weight=.15, Subsurface_Scale=.002)
def knit(s, r):
    """soft ribbed wool: its ribs, its stitches, and the down that stands off it against the light"""
    c, _, _ = col(r, 'f0c3cf'); k = kit('knit '+r); q = k.math('MULTIPLY', k.u, 2*math.pi/.0052); rib = k.math('POWER', k.math('ABSOLUTE', k.math('SINE', k.math('MULTIPLY', q, .5))), .7); st = k.math('SINE', k.math('ADD', k.math('MULTIPLY', k.v, 2*math.pi/.0034), k.math('MULTIPLY', k.math('ABSOLUTE', k.math('SINE', q)), 1.9))); h = k.math('ADD', rib, k.math('MULTIPLY', st, .16)); big = k.noise(k.scale(26., 11.), 1., 2., .5); b = k.bump(h, .9, .0016, k.bump(big, .35, .006)); dim = k.map(rib, 0., .55, .58, 1., True)
    return k.done(None, Base_Color=k.mix(1., c, k.at(dim, dim, dim), 'MULTIPLY'), Roughness=.85, Specular_IOR_Level=.2, Sheen_Weight=1., Sheen_Roughness=.5, Sheen_Tint=more(c, 1.25, .10), Normal=b, Subsurface_Weight=.3, Subsurface_Scale=.004, Subsurface_Radius=(1., .6, .55))
def velvet(s, r): c, _, _ = col(r, '0e0b10'); k = kit('velvet '+r); return k.done(None, Base_Color=c, Roughness=.9, Specular_IOR_Level=.1, Sheen_Weight=1., Sheen_Roughness=.28, Sheen_Tint=more(c, 3., .25))
def sheer(s, r):
    """fine chiffon with nothing sewn on it: her legs show through it, and it gathers colour where it folds"""
    lined = r.endswith('-lined'); r = r.replace('-lined', ''); c, d, ln = col(r, 'efcdd4'); k = kit('sheer '+r); f = k.map(k.v, 0., ln or .35, 0., 1., True); hem = k.map(k.v, (ln or .35)-.006, (ln or .35)-.002, 0., 1.); see = k.math('MAXIMUM', k.map(k.math('POWER', k.facing(), 1.2), 0., 1., .20, .86), k.math('MULTIPLY', hem, .75)); top = k.map(k.v, 0., .05, .35, 0., True); see = k.math('ADD', see, top, use_clamp=True); base = k.mix(f, c, d)
    if lined: see = k.math('MAXIMUM', see, k.map(k.v, (ln or .35)*.50, (ln or .35)*.86, .93, .0, True))     # (a second layer under it over her hips, gone towards the hem)
    return k.done(see, Base_Color=base, Roughness=.55, Specular_IOR_Level=.4, Sheen_Weight=.8, Sheen_Roughness=.35, Sheen_Tint=more(c, 1.2, .1), Transmission_Weight=.15, Normal=s.gathers(k.t, .45))
def mesh(s, r):
    """stretch net, close on her: her skin through it, black where it turns away; its little holes"""
    c, _, _ = col(r, '08070a'); k = kit('mesh '+r); d, _ = k.stones(.0021, .0, k.at(k.math('ADD', k.u, k.math('MULTIPLY', k.v, .5)), k.v)); hole = k.math('MULTIPLY', k.math('LESS_THAN', d, .30), .55); see = k.math('SUBTRACT', k.map(k.math('POWER', k.facing(.45), 1.1), 0., 1., .56, .97), k.math('MULTIPLY', hole, k.map(k.facing(), 0., .6, .8, 0.)), use_clamp=True)
    return k.done(see, Base_Color=c, Roughness=.42, Specular_IOR_Level=.5, Sheen_Weight=.5, Sheen_Roughness=.3, Sheen_Tint=more(c, 2., .22))
def bandage(s, r):
    """wide elastic bands, one under the other, pulled tight round her: a dull shine on each"""
    c, _, _ = col(r, '0b0a0d'); k = kit('bandage '+r); w = k.math('ABSOLUTE', k.math('SINE', k.math('MULTIPLY', k.v, math.pi/.021))); big = k.math('POWER', w, .28); fine = k.math('SINE', k.math('MULTIPLY', k.v, 2*math.pi/.0016)); h = k.math('ADD', big, k.math('MULTIPLY', fine, .05)); dim = k.map(big, .35, .8, .25, 1.)
    return k.done(None, Base_Color=k.mix(1., more(c, 1.3, .004), k.at(dim, dim, dim), 'MULTIPLY'), Roughness=.36, Specular_IOR_Level=.75, Sheen_Weight=.6, Sheen_Roughness=.3, Sheen_Tint=more(c, 2., .25), Coat_Weight=.18, Coat_Roughness=.3, Normal=k.bump(h, .8, .0016))
def patent(s, r):
    """black lacquer over leather: it mirrors the lights, and breaks them where it creases"""
    c, _, _ = col(r, '0a090b'); k = kit('patent '+(r or '')); cr = k.noise(k.scale(30., 46.), 1., 3., .9); big = k.noise(k.scale(12., 7.), 1., 2., .4); return k.done(None, Base_Color=c, Roughness=.16, Specular_IOR_Level=.8, Coat_Weight=1., Coat_Roughness=.04, Coat_IOR=1.7, Normal=k.bump(cr, .28, .0035, k.bump(big, .3, .010)))
def foil(s, r):
    """thin metal on soft leather, creased where it sits"""
    c, _, _ = col(r, '8b90a0'); k = kit('foil '+r); cr = k.noise(k.scale(60., 60.), 1., 4., 1.2); big = k.noise(k.scale(16., 26.), 1., 2., .8); return k.done(None, Base_Color=more(c, 1.9, .10), Metallic=.72, Roughness=.30, Specular_IOR_Level=.8, Coat_Weight=.3, Coat_Roughness=.15, Normal=k.bump(cr, .30, .0018, k.bump(big, .55, .006)))
def chain(s, r):
    """chain metal: small flat plates linked corner to corner, hanging like water, each leaning a little its own way"""
    c, _, _ = col(r, 'd6dae4'); k = kit('chain '+r); z = .0084; q = k.at(k.math('ADD', k.u, k.v), k.math('SUBTRACT', k.u, k.v)); v = k.add('TexVoronoi', feature='F1', distance='CHEBYCHEV', i={'Vector': q, 'Scale': 1/z, 'Randomness': 0.}); v.voronoi_dimensions = '2D'; edge = k.map(v.outputs['Distance'], .36, .47, 1., 0., True); f = k.map(k.add('SeparateColor', i={0: v.outputs['Color']}).outputs[2], 0., 1., .74, 1.12); dim = k.math('MULTIPLY', k.math('ADD', k.math('MULTIPLY', edge, .88), .12), f)
    return k.done(None, Base_Color=k.mix(1., more(c, 1.2, .05), k.at(dim, dim, dim), 'MULTIPLY'), Metallic=.62, Roughness=.20, Specular_IOR_Level=.9, Coat_Weight=.4, Coat_Roughness=.08, Normal=k.bump(edge, .6, .0006, k.tilt(v.outputs['Color'], .30)), Coat_Normal=k.tilt(v.outputs['Color'], .30))
def fishnet(s, r):
    """a net of fine thread, a crystal on every knot (its cloth's own places are counted in meshes: body/night.py legs())"""
    c, _, _ = col(r, 'e8ecf6'); k = kit('fishnet '+r); a = k.math('ADD', k.u, k.v); b = k.math('SUBTRACT', k.u, k.v); pp = lambda x: k.math('PINGPONG', x, .5); da, db = pp(a), pp(b); line = k.math('MAXIMUM', k.math('LESS_THAN', da, .040), k.math('LESS_THAN', db, .040)); rr = k.math('SQRT', k.math('ADD', k.math('MULTIPLY', da, da), k.math('MULTIPLY', db, db))); gem = k.math('LESS_THAN', rr, .125)
    rnd = k.add('TexWhiteNoise', noise_dimensions='2D', i={'Vector': k.at(k.math('FLOOR', k.math('ADD', a, .5)), k.math('FLOOR', k.math('ADD', b, .5)))}).outputs['Color']; cut = k.stones(.045, 1., k.at(a, b))[1]; n = k.tilt(k.mix(.5, rnd, cut), .55); nn = k.add('Mix', data_type='VECTOR', i={0: gem, 4: k.add('NewGeometry').outputs['Normal'], 5: n}).outputs[1]
    return k.done(k.math('MAXIMUM', k.math('MULTIPLY', line, .92), gem), Base_Color=k.mix(gem, more(c, .55), more(c, 1.1)), Metallic=k.math('MULTIPLY', gem, .9), Roughness=k.map(gem, 0., 1., .45, .07), Coat_Weight=gem, Coat_Roughness=.03, Normal=nn, Coat_Normal=nn)
def crystal(s, r):
    """stones set close, each cut in faces: most are deep red, a few flash"""
    c, _, _ = col(r, 'c4122c'); k = kit('crystal '+r); z = .0040; d, cc = k.stones(z, .22); _, face = k.stones(z*.36, .9); f = k.add('SeparateColor', i={0: cc}); dome = k.map(d, .30, .50, 1., 0., True); tone = k.math('MULTIPLY', k.map(f.outputs[2], 0., 1., .55, 1.25), k.map(dome, 0., 1., .10, 1.))
    # (its clear coat leans with each stone too: flat over all of them, the big lamp's mirror in it looked like a hole with skin in it)
    n = k.tilt(k.mix(.62, cc, face), .50); return k.done(None, Base_Color=k.mix(1., more(c, 1.25, .01), k.at(tone, tone, tone), 'MULTIPLY'), Metallic=.72, Roughness=k.map(f.outputs[1], 0., 1., .05, .20), Specular_IOR_Level=.9, Coat_Weight=1., Coat_Roughness=.03, Coat_IOR=1.9, Normal=n, Coat_Normal=n)
def fringe(s, r):
    """long strings of little stones, a sheet of them: each string a little aside of the next, air between"""
    c, _, ln = col(r, 'd01a34'); ln = ln or .40; k = kit('fringe '+r); z = .0042; wave = k.math('MULTIPLY', k.math('SUBTRACT', k.noise(k.at(k.math('MULTIPLY', k.u, 60.), k.math('MULTIPLY', k.v, 3.5)), 1., 1.), .5), .0045); u = k.math('DIVIDE', k.math('ADD', k.u, wave), z); n = k.math('FLOOR', u); x = k.math('ABSOLUTE', k.math('SUBTRACT', k.math('FRACT', u), .5)); one = k.add('TexWhiteNoise', noise_dimensions='1D'); k.t.links.new(n, one.inputs['W']); own = k.add('SeparateColor', i={0: one.outputs['Color']}); ends = k.math('LESS_THAN', k.v, k.map(own.outputs[0], 0., 1., ln-.030, ln)); bead = k.math('ABSOLUTE', k.math('SUBTRACT', k.math('FRACT', k.math('DIVIDE', k.v, .0036)), .5)); fat = k.map(bead, .2, .5, .27, .16, True); on = k.math('MULTIPLY', k.math('LESS_THAN', x, fat), ends); rnd = k.add('TexWhiteNoise', noise_dimensions='2D', i={'Vector': k.at(n, k.math('FLOOR', k.math('DIVIDE', k.v, .0036)))}).outputs['Color']
    tone = k.map(own.outputs[1], 0., 1., .6, 1.15); nn = k.tilt(rnd, .55); return k.done(on, Base_Color=k.mix(1., more(c, 1.25, .01), k.at(tone, tone, tone), 'MULTIPLY'), Metallic=.65, Roughness=.12, Coat_Weight=1., Coat_Roughness=.04, Coat_IOR=1.8, Normal=nn, Coat_Normal=nn)
KINDS = {f.__name__: f for f in (lace, knit, velvet, sheer, mesh, bandage, patent, foil, chain, fishnet, crystal, fringe)}
