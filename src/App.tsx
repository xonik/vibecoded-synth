import { useState, useCallback, useEffect } from 'react';
import { audioEngine, type WaveformType, type EnvelopeSettings } from './audio/AudioEngine';
import { PianoKeyboard } from './components/PianoKeyboard';
import { EnvelopeControl } from './components/EnvelopeControl';
import { FilterControl } from './components/FilterControl';
import { OscillatorControl } from './components/OscillatorControl';
import { LfoControl } from './components/LfoControl';
import { VolumeKnob } from './components/VolumeKnob';
import './App.css';

function App() {
  const [isInitialized, setIsInitialized] = useState(false);
  const [waveform, setWaveform] = useState<WaveformType>('sawtooth');
  const [supersawDetune, setSupersawDetune] = useState(0.5);
  const [oscMix, setOscMix] = useState(0.5);
  const [ampEnvelope, setAmpEnvelope] = useState<EnvelopeSettings>({
    attack: 0.01,
    decay: 0.1,
    sustain: 0.7,
    release: 0.3,
  });
  const [filterCutoff, setFilterCutoff] = useState(2000);
  const [filterEnvelopeAmount, setFilterEnvelopeAmount] = useState(0.5);
  const [filterEnvelope, setFilterEnvelope] = useState<EnvelopeSettings>({
    attack: 0.01,
    decay: 0.3,
    sustain: 0.3,
    release: 0.5,
  });
  const [pitchLfoFrequency, setPitchLfoFrequency] = useState(5);
  const [pitchLfoAmount, setPitchLfoAmount] = useState(0);
  const [filterLfoFrequency, setFilterLfoFrequency] = useState(2);
  const [filterLfoAmount, setFilterLfoAmount] = useState(0);
  const [volume, setVolume] = useState(0.5);

  const initAudio = useCallback(async () => {
    await audioEngine.initialize();
    setIsInitialized(true);
  }, []);

  useEffect(() => {
    audioEngine.setWaveform(waveform);
  }, [waveform]);

  useEffect(() => {
    audioEngine.setSupersawDetune(supersawDetune);
  }, [supersawDetune]);

  useEffect(() => {
    audioEngine.setOscillatorMix(oscMix);
  }, [oscMix]);

  useEffect(() => {
    audioEngine.setAmpEnvelope(ampEnvelope);
  }, [ampEnvelope]);

  useEffect(() => {
    audioEngine.setFilterCutoff(filterCutoff);
  }, [filterCutoff]);

  useEffect(() => {
    audioEngine.setFilterEnvelopeAmount(filterEnvelopeAmount);
  }, [filterEnvelopeAmount]);

  useEffect(() => {
    audioEngine.setFilterEnvelope(filterEnvelope);
  }, [filterEnvelope]);

  useEffect(() => {
    audioEngine.setPitchLfoFrequency(pitchLfoFrequency);
  }, [pitchLfoFrequency]);

  useEffect(() => {
    audioEngine.setPitchLfoAmount(pitchLfoAmount);
  }, [pitchLfoAmount]);

  useEffect(() => {
    audioEngine.setFilterLfoFrequency(filterLfoFrequency);
  }, [filterLfoFrequency]);

  useEffect(() => {
    audioEngine.setFilterLfoAmount(filterLfoAmount);
  }, [filterLfoAmount]);

  useEffect(() => {
    audioEngine.setMasterVolume(volume);
  }, [volume]);

  const handleNoteOn = useCallback((midiNote: number) => {
    if (!isInitialized) {
      initAudio().then(() => {
        audioEngine.noteOn(midiNote);
      });
    } else {
      audioEngine.noteOn(midiNote);
    }
  }, [isInitialized, initAudio]);

  const handleNoteOff = useCallback((midiNote: number) => {
    audioEngine.noteOff(midiNote);
  }, []);

  return (
    <div className="app">
      <header className="header">
        <h1>WebAudio Synthesizer</h1>
        {!isInitialized && (
          <p className="hint">Click a key or press a keyboard key to start</p>
        )}
      </header>

      <main className="main">
        <div className="controls">
          <OscillatorControl
            waveform={waveform}
            detune={supersawDetune}
            mix={oscMix}
            onWaveformChange={setWaveform}
            onDetuneChange={setSupersawDetune}
            onMixChange={setOscMix}
          />
          <FilterControl
            cutoff={filterCutoff}
            envelopeAmount={filterEnvelopeAmount}
            envelope={filterEnvelope}
            onCutoffChange={setFilterCutoff}
            onEnvelopeAmountChange={setFilterEnvelopeAmount}
            onEnvelopeChange={setFilterEnvelope}
          />
          <EnvelopeControl envelope={ampEnvelope} onChange={setAmpEnvelope} />
          <LfoControl
            pitchFrequency={pitchLfoFrequency}
            pitchAmount={pitchLfoAmount}
            filterFrequency={filterLfoFrequency}
            filterAmount={filterLfoAmount}
            onPitchFrequencyChange={setPitchLfoFrequency}
            onPitchAmountChange={setPitchLfoAmount}
            onFilterFrequencyChange={setFilterLfoFrequency}
            onFilterAmountChange={setFilterLfoAmount}
          />
          <VolumeKnob value={volume} onChange={setVolume} />
        </div>

        <div className="keyboard-container">
          <PianoKeyboard
            onNoteOn={handleNoteOn}
            onNoteOff={handleNoteOff}
            startOctave={3}
            octaves={3}
          />
        </div>
      </main>
    </div>
  );
}

export default App;

