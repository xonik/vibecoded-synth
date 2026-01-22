import React, { useRef, useEffect, useCallback, useState } from 'react';
import type { WaveformType } from '../audio/AudioEngine';
import { audioEngine } from '../audio/AudioEngine';
import './OscillatorControl.css';

interface OscillatorControlProps {
  waveform: WaveformType;
  detune: number;
  mix: number;
  onWaveformChange: (waveform: WaveformType) => void;
  onDetuneChange: (detune: number) => void;
  onMixChange: (mix: number) => void;
}

interface KnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  color?: string;
  logarithmic?: boolean;
  formatValue?: (value: number) => string;
  onChange: (value: number) => void;
}

const KNOB_SIZE = 60;
const KNOB_RADIUS = 25;
const ARC_WIDTH = 4;

const WAVEFORMS: { type: WaveformType; label: string; icon: string }[] = [
  { type: 'sine', label: 'Sine', icon: '∿' },
  { type: 'triangle', label: 'Tri', icon: '△' },
  { type: 'sawtooth', label: 'Saw', icon: '⩘' },
  { type: 'square', label: 'Sqr', icon: '⊓' },
];

const Knob: React.FC<KnobProps> = ({
  label, value, min, max, color = '#a855f7', logarithmic, formatValue, onChange
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDraggingRef = useRef(false);
  const lastYRef = useRef(0);

  const toNormalized = (val: number): number => {
    if (logarithmic) {
      const minLog = Math.log(min);
      const maxLog = Math.log(max);
      return (Math.log(val) - minLog) / (maxLog - minLog);
    }
    return (val - min) / (max - min);
  };

  const fromNormalized = (norm: number): number => {
    if (logarithmic) {
      const minLog = Math.log(min);
      const maxLog = Math.log(max);
      return Math.exp(minLog + norm * (maxLog - minLog));
    }
    return min + norm * (max - min);
  };

  const normalizedValue = toNormalized(value);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const centerX = KNOB_SIZE / 2;
    const centerY = KNOB_SIZE / 2;

    ctx.clearRect(0, 0, KNOB_SIZE, KNOB_SIZE);

    ctx.beginPath();
    ctx.arc(centerX, centerY, KNOB_RADIUS, Math.PI * 0.75, Math.PI * 2.25);
    ctx.strokeStyle = '#444';
    ctx.lineWidth = ARC_WIDTH;
    ctx.lineCap = 'round';
    ctx.stroke();

    const endAngle = Math.PI * 0.75 + normalizedValue * Math.PI * 1.5;
    ctx.beginPath();
    ctx.arc(centerX, centerY, KNOB_RADIUS, Math.PI * 0.75, endAngle);
    ctx.strokeStyle = color;
    ctx.lineWidth = ARC_WIDTH;
    ctx.lineCap = 'round';
    ctx.stroke();

    const gradient = ctx.createRadialGradient(
      centerX - 8, centerY - 8, 0,
      centerX, centerY, KNOB_RADIUS - 6
    );
    gradient.addColorStop(0, '#666');
    gradient.addColorStop(1, '#333');

    ctx.beginPath();
    ctx.arc(centerX, centerY, KNOB_RADIUS - 6, 0, Math.PI * 2);
    ctx.fillStyle = gradient;
    ctx.fill();

    const indicatorAngle = Math.PI * 0.75 + normalizedValue * Math.PI * 1.5;
    const innerRadius = 6;
    const outerRadius = KNOB_RADIUS - 10;

    ctx.beginPath();
    ctx.moveTo(
      centerX + Math.cos(indicatorAngle) * innerRadius,
      centerY + Math.sin(indicatorAngle) * innerRadius
    );
    ctx.lineTo(
      centerX + Math.cos(indicatorAngle) * outerRadius,
      centerY + Math.sin(indicatorAngle) * outerRadius
    );
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.stroke();
  }, [normalizedValue, color]);

  useEffect(() => {
    draw();
  }, [draw]);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.setPointerCapture(e.pointerId);
    isDraggingRef.current = true;
    lastYRef.current = e.clientY;
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current) return;

    const deltaY = lastYRef.current - e.clientY;
    lastYRef.current = e.clientY;

    const sensitivity = 0.005;
    const newNormalized = Math.max(0, Math.min(1, normalizedValue + deltaY * sensitivity));
    onChange(fromNormalized(newNormalized));
  }, [normalizedValue, onChange, fromNormalized]);

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.releasePointerCapture(e.pointerId);
    }
    isDraggingRef.current = false;
  }, []);

  const displayValue = formatValue ? formatValue(value) : `${(value * 100).toFixed(0)}%`;

  return (
    <div className="osc-knob">
      <label className="knob-label">{label}</label>
      <canvas
        ref={canvasRef}
        width={KNOB_SIZE}
        height={KNOB_SIZE}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        style={{ cursor: 'pointer', touchAction: 'none' }}
      />
      <span className="knob-value" style={{ color }}>{displayValue}</span>
    </div>
  );
};

// Frequency display component
const SupersawFrequencyDisplay: React.FC<{ detune: number }> = ({ detune }) => {
  const [frequencies, setFrequencies] = useState<number[]>([]);

  useEffect(() => {
    // Use A4 (440Hz) as reference for display
    const freqs = audioEngine.getSupersawFrequencies(440);
    setFrequencies(freqs);
  }, [detune]);

  const formatFreq = (freq: number) => {
    if (freq >= 1000) {
      return `${(freq / 1000).toFixed(2)}k`;
    }
    return freq.toFixed(1);
  };

  // Calculate percentage offset from center
  const getOffset = (freq: number) => {
    const center = 440;
    const offset = ((freq - center) / center) * 100;
    return offset.toFixed(2);
  };

  return (
    <div className="freq-display">
      <span className="freq-title">Supersaw @ A4</span>
      <div className="freq-list">
        {frequencies.map((freq, i) => (
          <div key={i} className="freq-item">
            <span className="freq-hz">{formatFreq(freq)}</span>
            <span className="freq-offset">
              {freq === 440 ? '±0' : `${Number(getOffset(freq)) > 0 ? '+' : ''}${getOffset(freq)}`}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const OscillatorControl: React.FC<OscillatorControlProps> = ({
  waveform,
  detune,
  mix,
  onWaveformChange,
  onDetuneChange,
  onMixChange,
}) => {
  return (
    <div className="oscillator-control">
      <h3>Oscillators</h3>

      <div className="osc-section">
        <span className="section-label">OSC 1</span>
        <div className="waveform-buttons">
          {WAVEFORMS.map(({ type, label, icon }) => (
            <button
              key={type}
              className={`waveform-btn ${waveform === type ? 'active' : ''}`}
              onClick={() => onWaveformChange(type)}
              title={label}
            >
              <span className="wf-icon">{icon}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="osc-section">
        <span className="section-label">SUPERSAW</span>
        <div className="supersaw-knob">
          <Knob
            label="Detune"
            value={detune}
            min={0}
            max={1}
            color="#a855f7"
            onChange={onDetuneChange}
          />
        </div>
        <SupersawFrequencyDisplay detune={detune} />
      </div>

      <div className="osc-section mix-section">
        <span className="section-label">MIX</span>
        <div className="mix-knob">
          <Knob
            label="OSC1 ↔ Super"
            value={mix}
            min={0}
            max={1}
            color="#22c55e"
            onChange={onMixChange}
          />
        </div>
        <div className="mix-labels">
          <span>OSC1</span>
          <span>SUPER</span>
        </div>
      </div>
    </div>
  );
};

