import React, { useRef, useEffect, useCallback } from 'react';
import type { EnvelopeSettings } from '../audio/AudioEngine';
import './FilterControl.css';

interface FilterControlProps {
  cutoff: number;
  envelopeAmount: number;
  envelope: EnvelopeSettings;
  onCutoffChange: (cutoff: number) => void;
  onEnvelopeAmountChange: (amount: number) => void;
  onEnvelopeChange: (envelope: EnvelopeSettings) => void;
}

interface KnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  logarithmic?: boolean;
  onChange: (value: number) => void;
}

const KNOB_SIZE = 60;
const KNOB_RADIUS = 25;
const ARC_WIDTH = 4;

const Knob: React.FC<KnobProps> = ({ label, value, min, max, unit, logarithmic, onChange }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDraggingRef = useRef(false);
  const lastYRef = useRef(0);

  // For logarithmic scaling (useful for frequency)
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

    // Background arc
    ctx.beginPath();
    ctx.arc(centerX, centerY, KNOB_RADIUS, Math.PI * 0.75, Math.PI * 2.25);
    ctx.strokeStyle = '#444';
    ctx.lineWidth = ARC_WIDTH;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Value arc
    const endAngle = Math.PI * 0.75 + normalizedValue * Math.PI * 1.5;
    ctx.beginPath();
    ctx.arc(centerX, centerY, KNOB_RADIUS, Math.PI * 0.75, endAngle);
    ctx.strokeStyle = '#ff9f4a';
    ctx.lineWidth = ARC_WIDTH;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Knob body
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

    // Indicator line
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
  }, [normalizedValue]);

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

  const formatValue = (): string => {
    if (unit === 'Hz') {
      if (value >= 1000) {
        return `${(value / 1000).toFixed(1)}k`;
      }
      return `${Math.round(value)}`;
    }
    if (unit === '%') {
      return `${(value * 100).toFixed(0)}%`;
    }
    if (unit === 's') {
      return `${value.toFixed(2)}s`;
    }
    return value.toFixed(2);
  };

  return (
    <div className="filter-knob">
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
      <span className="knob-value">{formatValue()}</span>
    </div>
  );
};

export const FilterControl: React.FC<FilterControlProps> = ({
  cutoff,
  envelopeAmount,
  envelope,
  onCutoffChange,
  onEnvelopeAmountChange,
  onEnvelopeChange,
}) => {
  const updateEnvelope = (key: keyof EnvelopeSettings, value: number) => {
    onEnvelopeChange({ ...envelope, [key]: value });
  };

  return (
    <div className="filter-control">
      <h3>Filter (LPF)</h3>
      <div className="filter-main-knobs">
        <Knob
          label="Cutoff"
          value={cutoff}
          min={20}
          max={20000}
          unit="Hz"
          logarithmic={true}
          onChange={onCutoffChange}
        />
        <Knob
          label="Env Amt"
          value={envelopeAmount}
          min={0}
          max={1}
          unit="%"
          onChange={onEnvelopeAmountChange}
        />
      </div>
      <div className="filter-envelope">
        <span className="envelope-label">Filter Envelope</span>
        <div className="filter-envelope-knobs">
          <Knob
            label="A"
            value={envelope.attack}
            min={0.001}
            max={2}
            unit="s"
            onChange={(v) => updateEnvelope('attack', v)}
          />
          <Knob
            label="D"
            value={envelope.decay}
            min={0.001}
            max={2}
            unit="s"
            onChange={(v) => updateEnvelope('decay', v)}
          />
          <Knob
            label="S"
            value={envelope.sustain}
            min={0}
            max={1}
            unit="%"
            onChange={(v) => updateEnvelope('sustain', v)}
          />
          <Knob
            label="R"
            value={envelope.release}
            min={0.001}
            max={3}
            unit="s"
            onChange={(v) => updateEnvelope('release', v)}
          />
        </div>
      </div>
    </div>
  );
};

