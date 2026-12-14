import numpy as np, wave, sys, os
SR=44100
out=sys.argv[1]; os.makedirs(out,exist_ok=True)
rng=np.random.default_rng(7)
def t(d): return np.arange(int(SR*d))/SR
def env(x,a=0.004,dec=4.0):
    n=len(x); tt=np.arange(n)/SR
    e=np.exp(-tt*dec); att=np.minimum(1,tt/a); return x*e*att
def bell(f,d,dec=3.0,partials=((1,1),(2.0,.45),(3.0,.25),(4.2,.12),(5.4,.06))):
    tt=t(d); s=sum(a*np.sin(2*np.pi*f*r*tt)*np.exp(-tt*dec*(1+r*0.35)) for r,a in partials)
    return s*np.minimum(1,tt/0.003)
def place(buf,s,at):
    i=int(at*SR); buf[i:i+len(s)]+=s[:len(buf)-i]
def save(name,x):
    x=x/np.max(np.abs(x))*0.85
    fade=int(0.02*SR); x[-fade:]*=np.linspace(1,0,fade)
    with wave.open(f"{out}/{name}.wav","wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x*32767).astype('<i2').tobytes())
# 1 doorbell: ding-dong (E5 -> C5)
b=np.zeros(int(SR*2.0)); place(b,bell(659.25,1.6,2.2),0); place(b,bell(523.25,1.5,2.2),0.42); save("doorbell",b)
# 2 front desk bell: single bright ding with inharmonic partials
b=np.zeros(int(SR*1.8)); place(b,bell(1568,1.8,2.0,((1,1),(2.76,.5),(5.4,.25),(8.9,.1))),0); save("desk-bell",b)
# 3 keys: jingle of short metallic hits
b=np.zeros(int(SR*1.0))
for i in range(9):
    f=rng.uniform(2800,5200); d=0.25
    s=bell(f,d,22,((1,1),(1.47,.6),(2.31,.4),(3.13,.2)))
    place(b,s*rng.uniform(.4,1),0.03+i*0.055+rng.uniform(0,.02))
save("keys",b)
# 4 cha-ching: noise click + two bright bells
b=np.zeros(int(SR*1.4)); n=rng.standard_normal(int(.05*SR)); place(b,env(n,0.001,80)*0.5,0)
place(b,bell(2093,1.2,3.5,((1,1),(2.4,.5),(4.1,.3))),0.08); place(b,bell(2637,1.2,3.5,((1,1),(2.4,.5),(4.1,.3))),0.2); save("cha-ching",b)
# 5 chime: rising arpeggio C6 E6 G6
b=np.zeros(int(SR*1.6))
for i,f in enumerate((1046.5,1318.5,1568)): place(b,bell(f,1.3,3.2,((1,1),(2,.2),(3,.08))),i*0.11)
save("chime",b)
# 6 bubble: two sine sweeps up
b=np.zeros(int(SR*0.6))
for i,(f0,f1) in enumerate(((500,1100),(700,1500))):
    tt=t(.09); f=f0*(f1/f0)**(tt/.09); ph=2*np.pi*np.cumsum(f)/SR
    place(b,np.sin(ph)*np.sin(np.pi*tt/.09),i*0.13)
save("bubble",b)
# 7 morning: soft marimba-like A4 C#5 E5 A5
b=np.zeros(int(SR*1.8))
for i,f in enumerate((440,554.37,659.25,880)): place(b,bell(f,1.0,6,((1,1),(4,.25),(10,.05))),i*0.13)
save("morning",b)
# 8 wave: filtered noise swell with a soft tone
d=1.6; tt=t(d); n=rng.standard_normal(len(tt))
k=np.ones(60)/60; n=np.convolve(n,k,'same')
sw=np.sin(np.pi*np.minimum(tt/d,1))**2
tone=0.15*np.sin(2*np.pi*392*tt)*sw
save("wave",n*sw+tone)
