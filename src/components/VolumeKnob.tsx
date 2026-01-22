import React, { useRef, useEffect, useCallback } from 'react';
import './VolumeKnob.css';

interface VolumeKnobProps {
  value: number; // 0-1
  onChange: (value: number) => void;
}

const KNOB_SIZE = 80;
const KNOB_RADIUS = 35;
const ARC_WIDTH = 6;

export const VolumeKnob: React.FC<VolumeKnobProps> = ({ value, onChange }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDraggingRef = useRef(false);
  const lastYRef = useRef(0);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const centerX = KNOB_SIZE / 2;
    const centerY = KNOB_SIZE / 2;

    // Clear
    ctx.clearRect(0, 0, KNOB_SIZE, KNOB_SIZE);

    // Background arc
    ctx.beginPath();
    ctx.arc(centerX, centerY, KNOB_RADIUS, Math.PI * 0.75, Math.PI * 2.25);
    ctx.strokeStyle = '#444';
    ctx.lineWidth = ARC_WIDTH;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Value arc
    const endAngle = Math.PI * 0.75 + value * Math.PI * 1.5;
    ctx.beginPath();
    ctx.arc(centerX, centerY, KNOB_RADIUS, Math.PI * 0.75, endAngle);
    ctx.strokeStyle = '#4a9eff';
    ctx.lineWidth = ARC_WIDTH;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Knob body
    const gradient = ctx.createRadialGradient(
      centerX - 10, centerY - 10, 0,
      centerX, centerY, KNOB_RADIUS - 8
    );
    gradient.addColorStop(0, '#666');
    gradient.addColorStop(1, '#333');

    ctx.beginPath();
    ctx.arc(centerX, centerY, KNOB_RADIUS - 8, 0, Math.PI * 2);
    ctx.fillStyle = gradient;
    ctx.fill();

    // Indicator line
    const indicatorAngle = Math.PI * 0.75 + value * Math.PI * 1.5;
    const innerRadius = 10;
    const outerRadius = KNOB_RADIUS - 12;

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
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke();
  }, [value]);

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
    const newValue = Math.max(0, Math.min(1, value + deltaY * sensitivity));
    onChange(newValue);
  }, [value, onChange]);

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.releasePointerCapture(e.pointerId);
    }
    isDraggingRef.current = false;
  }, []);

  return (
    <div className="volume-knob">
      <h3>Volume</h3>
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
      <span className="volume-value">{Math.round(value * 100)}%</span>
    </div>
  );
};

