import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt
from pathlib import Path
import subprocess, tempfile
SR=44100
ROOT=Path(__file__).resolve().parent/'assets/audio'; ROOT.mkdir(parents=True,exist_ok=True)
rng=np.random.default_rng(12012026)
def grid(d): return np.arange(round(d*SR))/SR
def osc(t,f,phase=0): return np.sin(2*np.pi*round(f*len(t)/SR)*t/(len(t)/SR)+phase)
def periodic_noise(t,lo,hi):
 n=len(t); f=np.fft.rfftfreq(n,1/SR); a=(1-np.exp(-(f/max(lo,1))**4))*np.exp(-(f/hi)**2); a[0]=0
 x=np.fft.irfft((rng.normal(size=len(f))+1j*rng.normal(size=len(f)))*a,n); return x/(np.std(x)+1e-10)
def scale(x,peak): return x/(np.max(np.abs(x))+1e-10)*peak
def stereo(mid,side): return np.stack((mid+side,mid-side),axis=1)
def save(name,x,peak):
 x=scale(x,peak); p=ROOT/(name+'.ogg')
 with tempfile.TemporaryDirectory() as tmp:
  wav=Path(tmp)/'a.wav'; wavfile.write(wav,SR,(x*32767).astype(np.int16)); subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(wav),'-c:a','libvorbis','-q:a','4',str(p)],check=True)
 print(name, len(x)/SR, p.stat().st_size, 'peak',round(float(np.max(np.abs(x))),3))
def pad(t,f,phase):
 mod=0.74+0.18*osc(t,1/(len(t)/SR),phase)+0.08*osc(t,3/(len(t)/SR),phase+1)
 return mod*(osc(t,f,phase)+.20*osc(t,f*2+.035,phase+.8)+.07*osc(t,f*3,phase+1.5)+.10*osc(t,f-.055,phase+.3))
def swell(t,at,width):
 d=len(t)/SR; dist=(t-at+d/2)%d-d/2;return np.exp(-.5*(dist/width)**2)
# restrained original D minor-ish modal textures, no sampled instruments
for name,d,notes in [('world_music',48,[55,82.4069,110,130.8128]),('field_music',36,[36.7081,55,73.4162])]:
 t=grid(d); a=np.zeros(len(t)); b=np.zeros_like(a)
 for i,f in enumerate(notes):
  a+=pad(t,f,.5+i)*(.14/(1+i*.3)); b+=pad(t,f*2+.06,2+i)*.025
 for j,(at,f) in enumerate([(d*.18,146.832),(d*.47,130.813),(d*.79,110)] if name=='world_music' else [(d*.29,73.416),(d*.72,82.407)]):
  env=swell(t,at,2.4 if name=='world_music' else 3.6); a+=env*pad(t,f,1+j)*.08; b+=env*pad(t,f*2,2+j)*.02
 a+=periodic_noise(t,35,220)*.008
 save(name,stereo(a,b),.22 if name=='world_music' else .16)
# low wind with slow periodic swells; no human recordings
for name,d in [('world_wind',24),('field_wind',30)]:
 t=grid(d); low=periodic_noise(t,35,240); air=periodic_noise(t,180,1800); side=periodic_noise(t,250,2000)
 gust=.35+.3*(osc(t,1/d,.4)+1)/2+.25*(osc(t,3/d,1.7)+1)/2
 mid=gust*(.64*low+.22*air)+.08*pad(t,43,1)
 save(name,stereo(mid,.13*gust*side),.17 if name=='world_wind' else .23)
# per-step soft heel, grit, cloth; a short low-key confirmation tick
for name,d in [('step',.38),('safe',.24)]:
 t=grid(d); white=rng.normal(size=len(t)); low=sosfilt(butter(2,[60,330],btype='bandpass',fs=SR,output='sos'),white); grit=sosfilt(butter(2,[450,3100],btype='bandpass',fs=SR,output='sos'),white)
 if name=='step':
  env=(1-np.exp(-t/.009))*np.exp(-t/.075); late=np.maximum(t-.10,0); env2=(1-np.exp(-late/.012))*np.exp(-late/.065); x=env*(.8*low+.13*grit+.2*np.sin(2*np.pi*85*t))+env2*.12*grit
 else:
  env=(1-np.exp(-t/.007))*np.exp(-t/.045); x=env*(.4*low+.12*grit+.12*np.sin(2*np.pi*198*t))
 x*=np.minimum(1,(d-t)/.025);save(name,x,.30 if name=='step' else .16)
