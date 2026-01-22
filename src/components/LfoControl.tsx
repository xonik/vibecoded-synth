import React, { useRef, useEffect, useCallback } from 'react';
import './LfoControl.css';

interface LfoControlProps {
  pitchFrequency: number;
  pitchAmount: number;
  filterFrequency: number;
  filterAmount: number;
  onPitchFrequencyChange: (freq: number) => void;
  onPitchAmountChange: (amount: number) => void;
  onFilterFrequencyChange: (freq: number) => void;
  onFilterAmountChange: (amount: number) => void;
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

const KNOB_SIZE = 50;
const KNOB_RADIUS = 20;
const ARC_WIDTH = 3;

const Knob: React.FC<KnobProps> = ({
  label, value, min, max, color = '#ec4899', logarithmic, formatValue, onChange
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
      centerX - 6, centerY - 6, 0,
      centerX, centerY, KNOB_RADIUS - 5
    );
    gradient.addColorStop(0, '#666');
    gradient.addColorStop(1, '#333');

    ctx.beginPath();
    ctx.arc(centerX, centerY, KNOB_RADIUS - 5, 0, Math.PI * 2);
    ctx.fillStyle = gradient;
    ctx.fill();

    const indicatorAngle = Math.PI * 0.75 + normalizedValue * Math.PI * 1.5;
    const innerRadius = 4;
    const outerRadius = KNOB_RADIUS - 8;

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
    <div className="lfo-knob">
      <label className="lfo-knob-label">{label}</label>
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
      <span className="lfo-knob-value" style={{ color }}>{displayValue}</span>
    </div>
  );
};

const formatFrequency = (freq: number): string => {
  if (freq < 1) {
    return `${(freq * 1000).toFixed(0)}m`;
  }
  return `${freq.toFixed(1)}`;
};

export const LfoControl: React.FC<LfoControlProps> = ({
  pitchFrequency,
  pitchAmount,
  filterFrequency,
  filterAmount,
  onPitchFrequencyChange,
  onPitchAmountChange,
  onFilterFrequencyChange,
  onFilterAmountChange,
}) => {
  return (
    <div className="lfo-control">
      <h3>LFO</h3>

      <div className="lfo-section">
        <span className="lfo-section-label">Pitch LFO</span>
        <div className="lfo-knobs">
          <Knob
            label="Rate"
            value={pitchFrequency}
            min={0.01}
            max={50}
            color="#ec4899"
            logarithmic={true}
            formatValue={(v) => `${formatFrequency(v)}Hz`}
            onChange={onPitchFrequencyChange}
          />
          <Knob
            label="Amount"
            value={pitchAmount}
            min={0}
            max={1}
            color="#ec4899"
            formatValue={(v) => `${(v * 100).toFixed(0)}%`}
            onChange={onPitchAmountChange}
          />
        </div>
      </div>

      <div className="lfo-section">
        <span className="lfo-section-label">Filter LFO</span>
        <div className="lfo-knobs">
          <Knob
            label="Rate"
            value={filterFrequency}
            min={0.01}
            max={50}
            color="#f97316"
            logarithmic={true}
            formatValue={(v) => `${formatFrequency(v)}Hz`}
            onChange={onFilterFrequencyChange}
          />
          <Knob
            label="Amount"
            value={filterAmount}
            min={0}
            max={1}
            color="#f97316"
            formatValue={(v) => `${(v * 100).toFixed(0)}%`}
            onChange={onFilterAmountChange}
          />
        </div>
      </div>
    </div>
  );
};

