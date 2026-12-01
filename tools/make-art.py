# Regenerates the project drawings in assets/art/. Usage: python3 tools/make-art.py assets/art
import math, random, sys, os
OUT=sys.argv[1]
C,S=math.cos(math.radians(30)),math.sin(math.radians(30))
def iso(x,y,z,ox,oy,k):
    return (ox+(x-y)*C*k, oy+(x+y)*S*k - z*k)
def pts(L): return " ".join(f"{a:.1f},{b:.1f}" for a,b in L)
def box(x,y,z,w,d,h,ox,oy,k,cls=""):
    P=lambda a,b,c: iso(a,b,c,ox,oy,k)
    top=[P(x,y,z+h),P(x+w,y,z+h),P(x+w,y+d,z+h),P(x,y+d,z+h)]
    left=[P(x,y+d,z),P(x+w,y+d,z),P(x+w,y+d,z+h),P(x,y+d,z+h)]
    right=[P(x+w,y,z),P(x+w,y+d,z),P(x+w,y+d,z+h),P(x+w,y,z+h)]
    return (f'<polygon points="{pts(left)}" class="f-l {cls}"/><polygon points="{pts(right)}" class="f-r {cls}"/>'
            f'<polygon points="{pts(top)}" class="f-t {cls}"/>')
def sheet(W,H,title,sub,body,label):
    tb_w=190
    return f'''<svg viewBox="0 0 {W} {H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="{label}">
<rect x="6" y="6" width="{W-12}" height="{H-12}" class="s-frame"/>
<rect x="14" y="14" width="{W-28}" height="{H-28}" class="s-frame2"/>
<g class="s-zone">{"".join(f'<text x="{14+ (W-28)*(i+.5)/6:.0f}" y="12">{"ABCDEF"[i]}</text>' for i in range(6))}</g>
{body}
<g transform="translate({W-14-tb_w} {H-14-46})">
<rect width="{tb_w}" height="46" class="s-tb"/><line x1="0" y1="18" x2="{tb_w}" y2="18" class="s-tbl"/><line x1="120" y1="18" x2="120" y2="46" class="s-tbl"/>
<text x="8" y="13" class="s-t1">{title}</text><text x="8" y="31" class="s-t2">{sub}</text><text x="8" y="41" class="s-t2">BRYAN WONG</text>
<text x="128" y="31" class="s-t2">ILLUSTRATION</text><text x="128" y="41" class="s-t2">SCALE NTS</text></g>
</svg>'''
def dim(x1,y1,x2,y2,t,off=0):
    mx,my=(x1+x2)/2,(y1+y2)/2
    return (f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" class="d-ln" marker-start="url(#ar)" marker-end="url(#ar)"/>'
            f'<text x="{mx:.1f}" y="{my-5+off:.1f}" class="d-tx" text-anchor="middle">{t}</text>')
MK='<defs><marker id="ar" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 2 L10 5 L0 8 z" class="d-ar"/></marker><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" class="h-ln"/></pattern></defs>'

# 1 tray base
ox,oy,k=215,95,0.6
b=MK+box(0,0,0,325,125,25,ox,oy,k)
for j in range(2):
    for i in range(4):
        cls="acc" if (i,j)==(2,1) else ""
        b+=box(22+i*76,20+j*52,25,48,34,8,ox,oy,k,cls)
p0=iso(0,125,0,ox,oy,k); p1=iso(325,125,0,ox,oy,k)
b+=dim(p0[0],p0[1]+24,p1[0],p1[1]+24,"325 ±1")
q0=iso(325,0,0,ox,oy,k); q1=iso(325,125,0,ox,oy,k)
b+=dim(q0[0]+22,q0[1]+12,q1[0]+22,q1[1]+12,"125")
# flatness frame
b+='<g transform="translate(40 34)"><rect width="96" height="22" class="g-fr"/><line x1="26" y1="0" x2="26" y2="22" class="g-fr"/><path d="M6 15 L20 15 M9 8 L23 8" class="g-sym"/><text x="34" y="15" class="g-tx">0.02</text><text x="0" y="36" class="d-tx">BASE FLATNESS</text><text x="0" y="48" class="d-tx">AVG 0.0079</text></g>'
b+='<g transform="translate(40 250)"><text class="d-tx">MATERIAL AL 6061-T6</text><text y="12" class="d-tx">2 SIDES ≤ 2 H CYCLE</text></g>'
open(f"{OUT}/tray-base.svg","w").write(sheet(520,300,"TRAY BASE","SP FYP · ONN WAH TECH",b,"Isometric technical drawing of a configurable aluminium tray base with raised islands, dimensions and a flatness callout"))

# 2 mobile manipulator
ox,oy,k=150,120,0.46
b=MK
b+=box(0,0,0,220,140,70,ox,oy,k)                      # base
for (x,y) in [(30,140),(190,140)]:
    cx,cy=iso(x,y,10,ox,oy,k); b+=f'<ellipse cx="{cx:.1f}" cy="{cy:.1f}" rx="13" ry="9" class="w"/>'
b+=box(80,40,70,60,60,30,ox,oy,k)                     # arm mount
# arm chain
J=[(110,70,100),(110,70,250),(260,-10,300),(370,-80,230)]
P=[iso(*j,ox,oy,k) for j in J]
for a,c in zip(P,P[1:]):
    b+=f'<line x1="{a[0]:.1f}" y1="{a[1]:.1f}" x2="{c[0]:.1f}" y2="{c[1]:.1f}" class="arm"/>'
for i,a in enumerate(P):
    b+=f'<circle cx="{a[0]:.1f}" cy="{a[1]:.1f}" r="{9 if i<3 else 6}" class="jt"/>'
g=P[-1]; b+=f'<path d="M{g[0]-7:.1f} {g[1]+6:.1f} l-2 14 M{g[0]+7:.1f} {g[1]+6:.1f} l2 14" class="arm2"/>'
# camera on wrist
b+=f'<rect x="{g[0]+8:.1f}" y="{g[1]-16:.1f}" width="16" height="11" rx="2" class="cam"/>'
# station
b+=box(330,-150,0,120,110,150,ox,oy,k)
fx,fy=iso(370,-40,150,ox,oy,k)
mk=iso(385,-100,150,ox,oy,k)
b+=f'<g transform="translate({mk[0]-14:.1f} {mk[1]-10:.1f})">'+"".join(f'<rect x="{i*7}" y="{j*7}" width="7" height="7" class="{"mk1" if (i+j)%2==0 else "mk0"}"/>' for i in range(4) for j in range(3))+'</g>'
b+=f'<path d="M{g[0]+16:.1f} {g[1]-5:.1f} L{mk[0]-16:.1f} {mk[1]+12:.1f} M{g[0]+16:.1f} {g[1]-5:.1f} L{mk[0]+16:.1f} {mk[1]+14:.1f}" class="ray"/>'
b+=f'<circle cx="{mk[0]:.1f}" cy="{mk[1]:.1f}" r="22" class="ray"/>'
for lab,(x,y,z),dx in [("UR10e",(250,70,300),0),("MiR250",(110,140,0),-30),("WRIST CAM",(370,-80,260),-80),("STATION",(450,-120,60),20)]:
    a=iso(x,y,z,ox,oy,k); b+=f'<text x="{a[0]+dx:.1f}" y="{a[1]+18:.1f}" class="c-tx">{lab}</text>'
open(f"{OUT}/calibration.svg","w").write(sheet(520,300,"MOBILE MANIPULATOR","A*STAR ARTC · CALIBRATION",b,"Isometric drawing of a UR10e arm on a MiR250 base, with a wrist camera sighting a fiducial marker on a station"))

# 3 BC vs PPO plot
random.seed(4)
b=MK; X0,Y0,Wp,Hp=56,40,300,180
b+=f'<rect x="{X0}" y="{Y0}" width="{Wp}" height="{Hp}" class="pl-bg"/>'
for i in range(1,6): b+=f'<line x1="{X0+Wp*i/6:.0f}" y1="{Y0}" x2="{X0+Wp*i/6:.0f}" y2="{Y0+Hp}" class="pl-g"/>'
for i in range(1,4): b+=f'<line x1="{X0}" y1="{Y0+Hp*i/4:.0f}" x2="{X0+Wp}" y2="{Y0+Hp*i/4:.0f}" class="pl-g"/>'
def curve(noise,seed):
    random.seed(seed); L=[]
    for i in range(61):
        t=i/60; y=1-(1-t)**2.2
        L.append((X0+t*Wp, Y0+Hp-(0.08+0.82*y)*Hp + random.uniform(-noise,noise)*(1-t*.4)))
    return L
for n,s,cls in [(3,1,"tr-a"),(14,7,"tr-b")]:
    L=curve(n,s); b+=f'<polyline points="{pts(L)}" class="{cls}"/>'
b+=f'<text x="{X0+Wp/2}" y="{Y0+Hp+22}" class="c-tx" text-anchor="middle">EPISODE TIME</text>'
b+=f'<text x="{X0-12}" y="{Y0+Hp/2}" class="c-tx" text-anchor="middle" transform="rotate(-90 {X0-12} {Y0+Hp/2})">DISTANCE TO GOAL</text>'
b+=f'<g transform="translate({X0+Wp+22} {Y0+10})"><line x1="0" y1="6" x2="22" y2="6" class="tr-a"/><text x="28" y="10" class="c-tx">POLICY A</text><line x1="0" y1="26" x2="22" y2="26" class="tr-b"/><text x="28" y="30" class="c-tx">POLICY B</text>'
b+='<text x="0" y="62" class="d-tx">METRICS</text><text x="0" y="76" class="d-tx">· TASK SUCCESS</text><text x="0" y="88" class="d-tx">· COMPLETION TIME</text><text x="0" y="100" class="d-tx">· SMOOTHNESS</text></g>'
b+=box(0,0,0,30,30,30,X0+Wp+70,Y0+150,0.7,"acc")
open(f"{OUT}/bc-ppo.svg","w").write(sheet(520,300,"BC VS PPO","NTU URECA · ISAAC LAB",b,"Illustrative plot comparing a smooth and a noisy policy trajectory, with the three evaluation metrics"))

# 4 SHAP beeswarm
random.seed(9)
b=MK; X0,Y0,Wp=110,36,290; rows=6; rh=30
cx=X0+Wp*0.42
b+=f'<line x1="{cx:.0f}" y1="{Y0-8}" x2="{cx:.0f}" y2="{Y0+rows*rh}" class="pl-z"/>'
for r in range(rows):
    y=Y0+r*rh+rh/2
    b+=f'<text x="{X0-12}" y="{y+4:.0f}" class="c-tx" text-anchor="end">FEATURE {r+1}</text>'
    b+=f'<line x1="{X0}" y1="{y:.0f}" x2="{X0+Wp}" y2="{y:.0f}" class="pl-g"/>'
    spread=(rows-r)/rows
    for n in range(46):
        v=random.gauss(0,0.33*spread+0.04); hi=random.random()
        x=cx+v*Wp*0.9; x=max(X0+4,min(X0+Wp-4,x))
        yy=y+random.uniform(-8,8)*(0.4+spread*0.6)
        b+=f'<circle cx="{x:.1f}" cy="{yy:.1f}" r="2.6" class="sh" style="opacity:{0.35+0.65*(hi if v>0 else 1-hi):.2f}" />'
b+=f'<text x="{cx:.0f}" y="{Y0+rows*rh+18}" class="c-tx" text-anchor="middle">IMPACT ON REJECTION →</text>'

open(f"{OUT}/rejection.svg","w").write(sheet(520,300,"REJECTION DRIVERS","NTU–HP · XGBOOST + SHAP",b,"Illustrative SHAP beeswarm plot ranking which features push predictions toward rejection"))
print("ok")
