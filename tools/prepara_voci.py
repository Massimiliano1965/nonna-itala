#!/usr/bin/env python3
"""Prepara le voci dei dialetti per Nonna Itala.
Per ogni registrazione produce 3 versioni (mp3 mono 32 kHz, come le clip del gioco):
  pulita  = solo pulizia (taglio silenzi, filtro, volume)           -> voce com'e'
  media   = +2 semitoni e +5% di velocita' (meta' tra pulita e leggera)
  leggera = +4 semitoni e +10% di velocita'                         -> da nonna, ancora riconoscibile
  ottava  = +12 semitoni (un'ottava), +15% di velocita'             -> come le voci in bergamasco
Uso:  prepara_voci.py CARTELLA_OUT file1 file2 ...   (i file nell'ordine delle frasi 1, 2, 3...)"""
import subprocess,sys,os,shutil
out=sys.argv[1];files=sys.argv[2:]
PULIZIA=("highpass=f=90,afftdn=nr=10:nf=-45,"
         "silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.05:detection=peak,"
         "areverse,silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.08:detection=peak,areverse")
VAR={'pulita':'','media':'rubberband=pitch=%.5f:tempo=1.05:formant=preserved,'%(2**(2/12)),'leggera':'rubberband=pitch=%.5f:tempo=1.10:formant=preserved,'%(2**(4/12)),'ottava':'rubberband=pitch=2.0:tempo=1.15:formant=shifted,'}
for i,f in enumerate(files,1):
    shutil.copy(f,os.path.join(out,'originali','%02d.ogg'%i))
    for nome,fx in VAR.items():
        dst=os.path.join(out,nome,'%02d.mp3'%i)
        # loudnorm a -15 LUFS (come le clip del gioco), picco massimo -1,3 dB, 30 ms di dissolvenza in entrata e uscita, 40 ms di aria all'inizio e alla fine
        flt=PULIZIA+','+fx+"loudnorm=I=-15:TP=-1.3:LRA=7,afade=t=in:d=0.02,areverse,afade=t=in:d=0.04,areverse,adelay=40,apad=pad_dur=0.04"
        subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f,'-af',flt,'-ac','1','-ar','32000','-b:a','96k',dst],check=True)
