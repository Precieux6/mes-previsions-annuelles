import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface CosmicIntroProps {
  fullName: string;
  mode: 'date' | 'nom';
  anneePersonnelle: number;
  anneePersonnelleMaitre: number;
  expression?: number | null;
  signeNom?: string | null;
  medjiNom?: string | null;
  onClose: () => void;
}

interface PlaneteOrbite {
  id: string;
  nom: string;
  rayon: number; // px depuis le centre (pour viewBox 700x700)
  taille: number;
  duree: number; // secondes par tour
  departDeg: number;
  couleur: string;
  halo: string;
  anneau?: boolean;
}

const PLANETES_ORBITES: PlaneteOrbite[] = [
  { id: 'lune', nom: 'Lune', rayon: 64, taille: 9, duree: 8, departDeg: 35, couleur: '#e2e8f0', halo: 'rgba(226,232,240,0.6)' },
  { id: 'mercure', nom: 'Mercure', rayon: 96, taille: 10, duree: 13, departDeg: 145, couleur: '#cbd5e1', halo: 'rgba(203,213,225,0.45)' },
  { id: 'venus', nom: 'Vénus', rayon: 130, taille: 14, duree: 18, departDeg: 250, couleur: '#fcd34d', halo: 'rgba(252,211,77,0.6)' },
  { id: 'soleil', nom: 'Soleil', rayon: 168, taille: 24, duree: 25, departDeg: 20, couleur: '#fbbf24', halo: 'rgba(251,191,36,0.85)' },
  { id: 'mars', nom: 'Mars', rayon: 204, taille: 13, duree: 31, departDeg: 195, couleur: '#f87171', halo: 'rgba(248,113,113,0.65)' },
  { id: 'jupiter', nom: 'Jupiter', rayon: 244, taille: 22, duree: 42, departDeg: 95, couleur: '#fdba74', halo: 'rgba(253,186,116,0.6)' },
  { id: 'saturne', nom: 'Saturne', rayon: 282, taille: 18, duree: 54, departDeg: 310, couleur: '#fde68a', halo: 'rgba(253,230,138,0.6)', anneau: true },
  { id: 'uranus', nom: 'Uranus', rayon: 314, taille: 14, duree: 66, departDeg: 160, couleur: '#67e8f9', halo: 'rgba(103,232,249,0.55)' },
  { id: 'neptune', nom: 'Neptune', rayon: 342, taille: 14, duree: 78, departDeg: 55, couleur: '#60a5fa', halo: 'rgba(96,165,250,0.6)' },
];

/** Génère un mantra sonore apaisant (drone harmonique 136,1 Hz + bol tibétain doux) via Web Audio API */
class MantraAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private chimeTimer: number | null = null;
  private running = false;

  async start(): Promise<'playing' | 'blocked'> {
    if (this.running) return 'playing';
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return 'blocked';

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        return 'blocked';
      }
    }
    if (this.ctx.state !== 'running') {
      return 'blocked';
    }

    const ctx = this.ctx;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + 2.2);
    master.connect(ctx.destination);
    this.master = master;

    // Bourdon cosmique apaisant (136.1 Hz = fréquence Om / année terrestre + quinte + octave)
    const freqs = [136.1, 204.15, 272.2, 408.3];
    const gains = [0.42, 0.2, 0.16, 0.08];

    // Modulation lente de respiration sur le filtre
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    filter.connect(master);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.11; // ~9s par respiration
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      osc.detune.value = idx % 2 === 0 ? -3 : 3;
      g.gain.value = gains[idx];
      osc.connect(g);
      g.connect(filter);
      osc.start();
    });

    // Tintement cristallin périodique façon bol chantant
    const playBowl = () => {
      if (!this.ctx || !this.master || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const bowl = this.ctx.createOscillator();
      const bowlGain = this.ctx.createGain();
      bowl.type = 'sine';
      bowl.frequency.setValueAtTime(544.4, now);
      bowlGain.gain.setValueAtTime(0.0001, now);
      bowlGain.gain.exponentialRampToValueAtTime(0.06, now + 0.12);
      bowlGain.gain.exponentialRampToValueAtTime(0.0001, now + 4.0);
      bowl.connect(bowlGain);
      bowlGain.connect(this.master);
      bowl.start(now);
      bowl.stop(now + 4.1);
    };

    playBowl();
    this.chimeTimer = window.setInterval(playBowl, 4600);
    this.running = true;
    return 'playing';
  }

  duck(level = 0.05) {
    if (!this.ctx || !this.master) return;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(level, this.ctx.currentTime, 0.4);
  }

  restore(level = 0.14) {
    if (!this.ctx || !this.master) return;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(level, this.ctx.currentTime, 0.6);
  }

  stop() {
    if (this.chimeTimer !== null) {
      clearInterval(this.chimeTimer);
      this.chimeTimer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.master = null;
    this.running = false;
  }
}

export default function CosmicIntro({
  fullName,
  mode,
  anneePersonnelle,
  anneePersonnelleMaitre,
  expression,
  signeNom,
  medjiNom,
  onClose,
}: CosmicIntroProps) {
  const [audioStatus, setAudioStatus] = useState<'pending' | 'playing' | 'muted' | 'blocked'>('pending');
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceDone, setVoiceDone] = useState(false);
  const [phaseText, setPhaseText] = useState('Alignement des sphères célestes autour de votre Terre intérieure…');

  const engineRef = useRef<MantraAudioEngine | null>(null);
  const voiceTriggeredRef = useRef(false);
  const endTimerRef = useRef<number | null>(null);

  const annonceTexte = useMemo(() => {
    const nomAffiche = fullName.trim() || 'cher voyageur';
    if (mode === 'date') {
      const anneeTexte =
        anneePersonnelleMaitre > 9
          ? `${anneePersonnelleMaitre}, nombre maître réduit à ${anneePersonnelle}`
          : `${anneePersonnelle}`;
      const astroDetail = signeNom ? `, sous l'influence du signe ${signeNom}` : '';
      const medjiDetail = medjiNom ? ` et du signe sacré ${medjiNom}` : '';
      return `Bienvenue en 2027, ${nomAffiche}, dans votre année personnelle ${anneeTexte}${astroDetail}${medjiDetail}. Ce que vous allez découvrir maintenant concerne des informations exclusives sur vous que vous ne découvrirez à nul autre endroit. Apprêtez-vous bien, et que le voyage commence !`;
    }
    const expDetail = expression ? `, guidé par votre nombre d'expression ${expression}` : '';
    return `Bienvenue en 2027, ${nomAffiche}, dans votre cycle universel 11, réduit à 2${expDetail}. Ce que vous allez découvrir maintenant concerne des informations exclusives sur vous que vous ne découvrirez à nul autre endroit. Apprêtez-vous bien, et que le voyage commence !`;
  }, [fullName, mode, anneePersonnelle, anneePersonnelleMaitre, expression, signeNom, medjiNom]);

  const etoiles = useMemo(
    () =>
      Array.from({ length: 65 }, (_, i) => ({
        id: i,
        left: `${(i * 37) % 100}%`,
        top: `${(i * 53) % 100}%`,
        size: (i % 3) + 1.2,
        delay: `${(i % 7) * 0.55}s`,
        duration: `${2.8 + (i % 4)}s`,
      })),
    []
  );

  const parlerAnnonce = () => {
    if (voiceTriggeredRef.current) return;
    voiceTriggeredRef.current = true;
    setPhaseText(annonceTexte);

    const terminerAvecDelai = (ms: number) => {
      if (endTimerRef.current !== null) clearTimeout(endTimerRef.current);
      endTimerRef.current = globalThis.setTimeout(() => {
        onClose();
      }, ms) as unknown as number;
    };

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceActive(true);
      endTimerRef.current = globalThis.setTimeout(() => {
        setVoiceActive(false);
        setVoiceDone(true);
        terminerAvecDelai(900);
      }, 5500) as unknown as number;
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(annonceTexte);
      utter.lang = 'fr-FR';
      utter.rate = 0.93;
      utter.pitch = 0.98;
      utter.volume = 1;

      const voices = window.speechSynthesis.getVoices();
      const frVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('fr') && /natural|google|thomas|amelie|denise|henri/i.test(v.name)) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('fr'));
      if (frVoice) utter.voice = frVoice;

      utter.onstart = () => {
        setVoiceActive(true);
        engineRef.current?.duck(0.055);
      };
      utter.onend = () => {
        setVoiceActive(false);
        setVoiceDone(true);
        engineRef.current?.restore(0.12);
        terminerAvecDelai(900);
      };
      utter.onerror = () => {
        setVoiceActive(false);
        setVoiceDone(true);
        engineRef.current?.restore(0.12);
        terminerAvecDelai(900);
      };

      window.speechSynthesis.speak(utter);
    } catch {
      setVoiceDone(true);
    }
  };

  const activerSonEtVoix = async () => {
    if (!engineRef.current) {
      engineRef.current = new MantraAudioEngine();
    }
    const res = await engineRef.current.start();
    if (res === 'playing') {
      setAudioStatus('playing');
      window.setTimeout(parlerAnnonce, 2600);
    } else {
      setAudioStatus('blocked');
    }
  };

  useEffect(() => {
    engineRef.current = new MantraAudioEngine();
    let mounted = true;
    let fallbackTimer: number | null = null;

    // Pré-chargement des voix
    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }

    engineRef.current.start().then((res) => {
      if (!mounted) return;
      if (res === 'playing') {
        setAudioStatus('playing');
        fallbackTimer = window.setTimeout(parlerAnnonce, 2800);
      } else {
        setAudioStatus('blocked');
        // Affiche quand même les sous-titres après 3s même si l'audio est bloqué par le navigateur
        fallbackTimer = window.setTimeout(() => {
          setPhaseText(annonceTexte);
        }, 3000);
      }
    });

    return () => {
      mounted = false;
      if (fallbackTimer !== null) clearTimeout(fallbackTimer);
      if (endTimerRef.current !== null) clearTimeout(endTimerRef.current);
      engineRef.current?.stop();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleAudio = async () => {
    if (audioStatus === 'playing') {
      engineRef.current?.stop();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      setAudioStatus('muted');
    } else {
      voiceTriggeredRef.current = false;
      await activerSonEtVoix();
    }
  };

  const rejouerTout = async () => {
    voiceTriggeredRef.current = false;
    setVoiceDone(false);
    setPhaseText('Alignement des sphères célestes autour de votre Terre intérieure…');
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    await activerSonEtVoix();
  };

  return (
    <div
      className="cosmic-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Ouverture cosmique 2027"
      onClick={() => {
        if (audioStatus === 'blocked') {
          activerSonEtVoix();
        }
      }}
    >
      {/* Champ d'étoiles animé */}
      <div className="cosmic-stars" aria-hidden="true">
        {etoiles.map((e) => (
          <span
            key={e.id}
            className="cosmic-star"
            style={{
              left: e.left,
              top: e.top,
              width: `${e.size}px`,
              height: `${e.size}px`,
              animationDelay: e.delay,
              animationDuration: e.duration,
            }}
          />
        ))}
      </div>

      {/* Barre supérieure de contrôle */}
      <div className="cosmic-topbar">
        <div className="cosmic-pill-badge">
          <span className="cosmic-pulse-dot" />
          <span>{mode === 'date' ? `Année Personnelle ${anneePersonnelle}` : 'Cycle Universel 11 / 2'} · 2027</span>
        </div>

        <div className="cosmic-controls">
          {audioStatus === 'blocked' && (
            <button type="button" onClick={activerSonEtVoix} className="cosmic-btn cosmic-btn-glow">
              🔊 Activer le mantra & la voix
            </button>
          )}
          <button type="button" onClick={toggleAudio} className="cosmic-btn">
            {audioStatus === 'playing' ? '🔇 Couper le son' : '🔊 Son & Mantra'}
          </button>
          <button type="button" onClick={rejouerTout} className="cosmic-btn">
            ↺ Rejouer
          </button>
          <button type="button" onClick={onClose} className="cosmic-btn cosmic-btn-primary">
            Passer vers les points clés →
          </button>
        </div>
      </div>

      {/* Système solaire géocentrique : La Terre au centre, les astres gravitent autour */}
      <div className="cosmic-stage">
        <div className="cosmic-nebula" />
        <div className="orrery-container">
          <div className="orrery-plane">
            {/* Terre au centre */}
            <div className="earth-core" title="La Terre — Votre point d'ancrage en 2027">
              <div className="earth-atmosphere" />
              <div className="earth-globe" />
              <span className="earth-label">Terre</span>
            </div>

            {/* Orbites & Planètes */}
            {PLANETES_ORBITES.map((p) => (
              <div
                key={p.id}
                className="orbit-ring"
                style={{
                  width: `${p.rayon * 2}px`,
                  height: `${p.rayon * 2}px`,
                  animationDuration: `${p.duree}s`,
                  ['--start-deg' as string]: `${p.departDeg}deg`,
                }}
              >
                <div className="planet-carrier" style={{ transform: `rotate(${p.departDeg}deg)` }}>
                  <div
                    className={`planet-body ${p.anneau ? 'has-ring' : ''}`}
                    style={{
                      width: `${p.taille}px`,
                      height: `${p.taille}px`,
                      background: `radial-gradient(circle at 32% 30%, #ffffff 0%, ${p.couleur} 58%, rgba(15,23,42,0.85) 100%)`,
                      boxShadow: `0 0 ${Math.round(p.taille * 1.1)}px ${p.halo}`,
                    }}
                  >
                    <span className="planet-name">{p.nom}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Sous-titres synchronisés & CTA */}
      <div className="cosmic-caption-box">
        <div className="cosmic-voice-indicator">
          <span className={`voice-wave ${voiceActive ? 'speaking' : ''}`}>
            <i /><i /><i /><i /><i />
          </span>
          <span>
            {voiceActive
              ? 'Message sacré en cours…'
              : audioStatus === 'blocked'
              ? 'Touchez n’importe où pour activer le mantra et la voix'
              : 'Mantra d’harmonisation 2027'}
          </span>
        </div>
        <p className="cosmic-caption-text">« {phaseText} »</p>
        {voiceDone && (
          <button type="button" onClick={onClose} className="cosmic-enter-btn">
            ✨ Entrer dans mon sanctuaire 2027 →
          </button>
        )}
      </div>
    </div>
  );
}
