import { pitchToMidi, midiToFrequency } from '../data/fluteNotes';

class FluteSynthesizer {
  private ctx: AudioContext | null = null;
  private activeNodes: Set<AudioNode> = new Set();

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public stopAll() {
    this.activeNodes.forEach((node) => {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // Node already stopped
      }
    });
    this.activeNodes.clear();
  }

  public playNote(pitch: string, durationSeconds = 0.65, volume = 0.24) {
    if (!pitch || pitch === 'R') return;
    const midi = pitchToMidi(pitch);
    if (midi < 0) return;

    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const freq = midiToFrequency(midi);
    const dur = Math.max(0.14, durationSeconds);

    // Master envelope per note (soft woody recorder attack & gentle release)
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(volume, now + Math.min(0.045, dur * 0.18));
    masterGain.gain.setValueAtTime(volume * 0.92, now + Math.min(0.11, dur * 0.45));
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.05);

    // Warm low-pass filter to emulate wooden recorder timbre
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(4200, freq * 3.1), now);
    filter.Q.setValueAtTime(0.8, now);

    // Fundamental sine wave
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    // Subtle 2nd harmonic triangle for hollow woodwind warmth
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);
    const harm2Gain = ctx.createGain();
    harm2Gain.gain.setValueAtTime(0.11, now);

    // Very soft breath noise burst on attack
    const bufferSize = Math.floor(ctx.sampleRate * Math.min(0.16, dur));
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(Math.min(3500, freq * 1.9), now);
    noiseFilter.Q.setValueAtTime(2.6, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.045, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(0.12, dur));

    // Gentle vibrato for longer notes
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(5.1, now);
    lfoGain.gain.setValueAtTime(0, now);
    if (dur > 0.45) {
      lfoGain.gain.linearRampToValueAtTime(freq * 0.0045, now + Math.min(0.32, dur * 0.6));
    }
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    osc1.connect(filter);
    osc2.connect(harm2Gain);
    harm2Gain.connect(filter);
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(filter);
    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.activeNodes.add(osc1);
    this.activeNodes.add(osc2);
    this.activeNodes.add(lfo);

    osc1.start(now);
    osc2.start(now);
    noise.start(now);
    lfo.start(now);

    const stopAt = now + dur + 0.07;
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    noise.stop(Math.min(stopAt, now + 0.17));
    lfo.stop(stopAt);

    osc1.onended = () => {
      this.activeNodes.delete(osc1);
      this.activeNodes.delete(osc2);
      this.activeNodes.delete(lfo);
      try {
        masterGain.disconnect();
        filter.disconnect();
      } catch {
        // ignore
      }
    };
  }
}

export const fluteSynth = new FluteSynthesizer();
