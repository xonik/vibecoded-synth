import React from 'react';
import type { WaveformType } from '../audio/AudioEngine';
import './WaveformSelector.css';

interface WaveformSelectorProps {
  waveform: WaveformType;
  onChange: (waveform: WaveformType) => void;
}

const WAVEFORMS: { type: WaveformType; label: string; icon: string }[] = [
  { type: 'sine', label: 'Sine', icon: '∿' },
  { type: 'triangle', label: 'Triangle', icon: '△' },
  { type: 'sawtooth', label: 'Sawtooth', icon: '⩘' },
  { type: 'square', label: 'Square', icon: '⊓' },
];

export const WaveformSelector: React.FC<WaveformSelectorProps> = ({ waveform, onChange }) => {
  return (
    <div className="waveform-selector">
      <h3>Waveform</h3>
      <div className="waveform-buttons">
        {WAVEFORMS.map(({ type, label, icon }) => (
          <button
            key={type}
            className={`waveform-button ${waveform === type ? 'active' : ''}`}
            onClick={() => onChange(type)}
            title={label}
          >
            <span className="waveform-icon">{icon}</span>
            <span className="waveform-label">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

