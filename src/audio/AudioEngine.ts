export type WaveformType = 'sine' | 'square' | 'sawtooth' | 'triangle';

export interface EnvelopeSettings {
  attack: number;  // seconds
  decay: number;   // seconds
  sustain: number; // 0-1
  release: number; // seconds
}

export interface FilterSettings {
  cutoff: number;      // Hz (20-20000)
  envelopeAmount: number; // 0-1, how much filter envelope affects cutoff
}

export interface SupersawSettings {
  detune: number;  // 0-1, detune amount
  mix: number;     // 0-1, 0 = osc1 only, 1 = supersaw only
}

export interface LfoSettings {
  pitchFrequency: number;    // Hz (0.001-50)
  pitchAmount: number;       // 0-1, semitones of pitch modulation
  filterFrequency: number;   // Hz (0.001-50)
  filterAmount: number;      // 0-1, amount of filter cutoff modulation
}

// Detune factors for oscillators 2-7 in the supersaw
// These represent the offset from center frequency as a ratio
// Positive values = above base, negative = below base
// Final frequency = baseFrequency * (1 + factor * detune)
const SUPERSAW_DETUNE_FACTORS = [
  0.01953125,    // +1.95% when detune=1
  -0.01953125,   // -1.95% when detune=1
  0.06225585,    // +6.23% when detune=1
  -0.0628662,    // -6.29% when detune=1
  0.107421875,   // +10.74% when detune=1
  -0.10986328125 // -10.99% when detune=1
];

interface Voice {
  // Oscillator 1 (selectable waveform)
  oscillator1: OscillatorNode;
  osc1Gain: GainNode;
  // Supersaw oscillators (7 sawtooth)
  supersawOscs: OscillatorNode[];
  supersawHighpass: BiquadFilterNode;
  supersawGain: GainNode;
  // Shared
  filter: BiquadFilterNode;
  ampGainNode: GainNode;
  // Base frequency for this voice
  baseFrequency: number;
}

export class AudioEngine {
  private audioContext: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeVoices: Map<number, Voice> = new Map();

  // LFO nodes (global, not per-voice)
  private pitchLfo: OscillatorNode | null = null;
  private pitchLfoGain: GainNode | null = null;
  private filterLfo: OscillatorNode | null = null;
  private filterLfoGain: GainNode | null = null;

  private waveform: WaveformType = 'sawtooth';
  private ampEnvelope: EnvelopeSettings = {
    attack: 0.01,
    decay: 0.1,
    sustain: 0.7,
    release: 0.3
  };
  private filterEnvelope: EnvelopeSettings = {
    attack: 0.01,
    decay: 0.3,
    sustain: 0.3,
    release: 0.5
  };
  private filter: FilterSettings = {
    cutoff: 2000,
    envelopeAmount: 0.5
  };
  private supersaw: SupersawSettings = {
    detune: 0.5,
    mix: 0.5
  };
  private lfo: LfoSettings = {
    pitchFrequency: 5,
    pitchAmount: 0,
    filterFrequency: 2,
    filterAmount: 0
  };
  private masterVolume: number = 0.5;

  async initialize(): Promise<void> {
    if (this.audioContext) return;

    this.audioContext = new AudioContext();
    this.masterGain = this.audioContext.createGain();
    this.masterGain.gain.value = this.masterVolume;
    this.masterGain.connect(this.audioContext.destination);

    // Initialize pitch LFO
    this.pitchLfo = this.audioContext.createOscillator();
    this.pitchLfo.type = 'sine';
    this.pitchLfo.frequency.value = this.lfo.pitchFrequency;
    this.pitchLfoGain = this.audioContext.createGain();
    this.pitchLfoGain.gain.value = this.lfo.pitchAmount * 100; // cents
    this.pitchLfo.connect(this.pitchLfoGain);
    this.pitchLfo.start();

    // Initialize filter LFO
    this.filterLfo = this.audioContext.createOscillator();
    this.filterLfo.type = 'sine';
    this.filterLfo.frequency.value = this.lfo.filterFrequency;
    this.filterLfoGain = this.audioContext.createGain();
    this.filterLfoGain.gain.value = this.lfo.filterAmount * 2000; // Hz modulation
    this.filterLfo.connect(this.filterLfoGain);
    this.filterLfo.start();
  }

  setWaveform(waveform: WaveformType): void {
    this.waveform = waveform;
    for (const voice of this.activeVoices.values()) {
      voice.oscillator1.type = waveform;
    }
  }

  setAmpEnvelope(envelope: EnvelopeSettings): void {
    this.ampEnvelope = envelope;
  }

  setFilterEnvelope(envelope: EnvelopeSettings): void {
    this.filterEnvelope = envelope;
  }

  setFilterCutoff(cutoff: number): void {
    this.filter.cutoff = cutoff;
    for (const voice of this.activeVoices.values()) {
      voice.filter.frequency.setTargetAtTime(cutoff, this.audioContext!.currentTime, 0.01);
    }
  }

  setFilterEnvelopeAmount(amount: number): void {
    this.filter.envelopeAmount = amount;
  }

  setSupersawDetune(detune: number): void {
    this.supersaw.detune = detune;
    if (!this.audioContext) return;
    for (const voice of this.activeVoices.values()) {
      const baseFrequency = voice.baseFrequency;
      // Update detuned oscillators (index 1-6, oscillator at index 0 is center)
      for (let i = 1; i < voice.supersawOscs.length; i++) {
        const factor = SUPERSAW_DETUNE_FACTORS[i - 1];
        // Frequency = baseFrequency * (1 + factor * detune)
        const newFreq = baseFrequency * (1 + factor * detune);
        voice.supersawOscs[i].frequency.setTargetAtTime(
          newFreq,
          this.audioContext.currentTime,
          0.01
        );
      }
    }
  }

  setOscillatorMix(mix: number): void {
    this.supersaw.mix = mix;
    if (!this.audioContext) return;
    for (const voice of this.activeVoices.values()) {
      voice.osc1Gain.gain.setTargetAtTime(1 - mix, this.audioContext.currentTime, 0.01);
      voice.supersawGain.gain.setTargetAtTime(mix, this.audioContext.currentTime, 0.01);
    }
  }

  setPitchLfoFrequency(frequency: number): void {
    this.lfo.pitchFrequency = frequency;
    if (this.pitchLfo) {
      this.pitchLfo.frequency.setTargetAtTime(frequency, this.audioContext!.currentTime, 0.01);
    }
  }

  setPitchLfoAmount(amount: number): void {
    this.lfo.pitchAmount = amount;
    if (this.pitchLfoGain) {
      // Amount in cents (100 cents = 1 semitone), max 2 semitones
      this.pitchLfoGain.gain.setTargetAtTime(amount * 200, this.audioContext!.currentTime, 0.01);
    }
  }

  setFilterLfoFrequency(frequency: number): void {
    this.lfo.filterFrequency = frequency;
    if (this.filterLfo) {
      this.filterLfo.frequency.setTargetAtTime(frequency, this.audioContext!.currentTime, 0.01);
    }
  }

  setFilterLfoAmount(amount: number): void {
    this.lfo.filterAmount = amount;
    if (this.filterLfoGain) {
      // Modulate cutoff by up to 4000Hz
      this.filterLfoGain.gain.setTargetAtTime(amount * 4000, this.audioContext!.currentTime, 0.01);
    }
  }

  setMasterVolume(volume: number): void {
    this.masterVolume = volume;
    if (this.masterGain) {
      this.masterGain.gain.value = volume;
    }
  }

  // Get supersaw frequencies for display
  getSupersawFrequencies(baseFrequency: number): number[] {
    const frequencies: number[] = [baseFrequency]; // Center oscillator
    for (const factor of SUPERSAW_DETUNE_FACTORS) {
      frequencies.push(baseFrequency * (1 + factor * this.supersaw.detune));
    }
    return frequencies.sort((a, b) => a - b);
  }

  getSupersawDetune(): number {
    return this.supersaw.detune;
  }

  getLfoSettings(): LfoSettings {
    return { ...this.lfo };
  }

  noteOn(midiNote: number): void {
    if (!this.audioContext || !this.masterGain) return;

    // Stop existing voice for this note if any
    this.noteOff(midiNote);

    const frequency = 440 * Math.pow(2, (midiNote - 69) / 12);
    const now = this.audioContext.currentTime;

    // === Oscillator 1 (selectable waveform) ===
    const oscillator1 = this.audioContext.createOscillator();
    oscillator1.type = this.waveform;
    oscillator1.frequency.value = frequency;

    // Connect pitch LFO to oscillator detune
    if (this.pitchLfoGain) {
      this.pitchLfoGain.connect(oscillator1.detune);
    }

    const osc1Gain = this.audioContext.createGain();
    osc1Gain.gain.value = 1 - this.supersaw.mix;

    oscillator1.connect(osc1Gain);

    // === Supersaw (7 sawtooth oscillators) ===
    const supersawOscs: OscillatorNode[] = [];
    const supersawMixer = this.audioContext.createGain();
    supersawMixer.gain.value = 1 / 7; // Each oscillator contributes 1/7

    // Center oscillator (no detune)
    const centerOsc = this.audioContext.createOscillator();
    centerOsc.type = 'sawtooth';
    centerOsc.frequency.value = frequency;
    // Connect pitch LFO
    if (this.pitchLfoGain) {
      this.pitchLfoGain.connect(centerOsc.detune);
    }
    centerOsc.connect(supersawMixer);
    supersawOscs.push(centerOsc);

    // Detuned oscillators (6 more)
    for (let i = 0; i < SUPERSAW_DETUNE_FACTORS.length; i++) {
      const osc = this.audioContext.createOscillator();
      osc.type = 'sawtooth';
      const factor = SUPERSAW_DETUNE_FACTORS[i];
      // Frequency = baseFrequency * (1 + factor * detune)
      osc.frequency.value = frequency * (1 + factor * this.supersaw.detune);
      // Connect pitch LFO
      if (this.pitchLfoGain) {
        this.pitchLfoGain.connect(osc.detune);
      }
      osc.connect(supersawMixer);
      supersawOscs.push(osc);
    }

    // === High-pass filter for supersaw (tracks at 80% of base frequency) ===
    const supersawHighpass = this.audioContext.createBiquadFilter();
    supersawHighpass.type = 'highpass';
    supersawHighpass.frequency.value = frequency * 0.8;
    supersawHighpass.Q.value = 0.7;

    const supersawGain = this.audioContext.createGain();
    supersawGain.gain.value = this.supersaw.mix;

    supersawMixer.connect(supersawHighpass);
    supersawHighpass.connect(supersawGain);

    // === Low-pass Filter ===
    const filter = this.audioContext.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 2;

    // Connect filter LFO to filter frequency
    if (this.filterLfoGain) {
      this.filterLfoGain.connect(filter.frequency);
    }

    // Calculate filter envelope range
    const baseCutoff = this.filter.cutoff;
    const maxCutoff = Math.min(20000, baseCutoff + (20000 - baseCutoff) * this.filter.envelopeAmount);

    // Apply filter envelope
    filter.frequency.setValueAtTime(baseCutoff, now);
    filter.frequency.linearRampToValueAtTime(maxCutoff, now + this.filterEnvelope.attack);
    const sustainCutoff = baseCutoff + (maxCutoff - baseCutoff) * this.filterEnvelope.sustain;
    filter.frequency.linearRampToValueAtTime(
      sustainCutoff,
      now + this.filterEnvelope.attack + this.filterEnvelope.decay
    );

    // === Amplitude envelope ===
    const ampGainNode = this.audioContext.createGain();
    ampGainNode.gain.value = 0;

    // Connect: osc1 + supersaw -> filter -> ampGain -> master
    osc1Gain.connect(filter);
    supersawGain.connect(filter);
    filter.connect(ampGainNode);
    ampGainNode.connect(this.masterGain);

    // Apply amplitude ADSR envelope
    ampGainNode.gain.setValueAtTime(0, now);
    ampGainNode.gain.linearRampToValueAtTime(1, now + this.ampEnvelope.attack);
    ampGainNode.gain.linearRampToValueAtTime(
      this.ampEnvelope.sustain,
      now + this.ampEnvelope.attack + this.ampEnvelope.decay
    );

    // Start all oscillators
    oscillator1.start(now);
    for (const osc of supersawOscs) {
      osc.start(now);
    }

    this.activeVoices.set(midiNote, {
      oscillator1,
      osc1Gain,
      supersawOscs,
      supersawHighpass,
      supersawGain,
      filter,
      ampGainNode,
      baseFrequency: frequency
    });
  }

  noteOff(midiNote: number): void {
    const voice = this.activeVoices.get(midiNote);
    if (!voice || !this.audioContext) return;

    const { oscillator1, supersawOscs, filter, ampGainNode } = voice;
    const now = this.audioContext.currentTime;

    // Apply amplitude release
    ampGainNode.gain.cancelScheduledValues(now);
    ampGainNode.gain.setValueAtTime(ampGainNode.gain.value, now);
    ampGainNode.gain.linearRampToValueAtTime(0, now + this.ampEnvelope.release);

    // Apply filter release
    filter.frequency.cancelScheduledValues(now);
    filter.frequency.setValueAtTime(filter.frequency.value, now);
    filter.frequency.linearRampToValueAtTime(this.filter.cutoff, now + this.filterEnvelope.release);

    // Stop and cleanup after release
    const releaseTime = Math.max(this.ampEnvelope.release, this.filterEnvelope.release);
    oscillator1.stop(now + releaseTime + 0.01);
    for (const osc of supersawOscs) {
      osc.stop(now + releaseTime + 0.01);
    }

    this.activeVoices.delete(midiNote);
  }

  getWaveform(): WaveformType {
    return this.waveform;
  }

  getAmpEnvelope(): EnvelopeSettings {
    return { ...this.ampEnvelope };
  }

  getFilterEnvelope(): EnvelopeSettings {
    return { ...this.filterEnvelope };
  }

  getFilterSettings(): FilterSettings {
    return { ...this.filter };
  }

  getSupersawSettings(): SupersawSettings {
    return { ...this.supersaw };
  }

  getMasterVolume(): number {
    return this.masterVolume;
  }
}

// Singleton instance
export const audioEngine = new AudioEngine();

