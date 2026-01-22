import React, { useRef, useEffect, useCallback } from 'react';

interface PianoKeyboardProps {
  onNoteOn: (midiNote: number) => void;
  onNoteOff: (midiNote: number) => void;
  startOctave?: number;
  octaves?: number;
}

interface KeyInfo {
  midiNote: number;
  isBlack: boolean;
  x: number;
  width: number;
  height: number;
  keyboardKey?: string;
}

const WHITE_KEY_WIDTH = 40;
const WHITE_KEY_HEIGHT = 150;
const BLACK_KEY_WIDTH = 24;
const BLACK_KEY_HEIGHT = 100;

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// Keyboard mapping: computer key -> semitone offset from C3 (MIDI 48)
// Lower row: Z-M for white keys, S,D,G,H,J for black keys
// Upper row: Q-U for white keys, 2,3,5,6,7 for black keys
const KEYBOARD_MAP: { [key: string]: number } = {
  // Lower octave (C3-B3) - bottom row
  'z': 0,   // C3
  's': 1,   // C#3
  'x': 2,   // D3
  'd': 3,   // D#3
  'c': 4,   // E3
  'v': 5,   // F3
  'g': 6,   // F#3
  'b': 7,   // G3
  'h': 8,   // G#3
  'n': 9,   // A3
  'j': 10,  // A#3
  'm': 11,  // B3
  ',': 12,  // C4

  // Upper octave (C4-B4) - top row
  'q': 12,  // C4
  '2': 13,  // C#4
  'w': 14,  // D4
  '3': 15,  // D#4
  'e': 16,  // E4
  'r': 17,  // F4
  '5': 18,  // F#4
  't': 19,  // G4
  '6': 20,  // G#4
  'y': 21,  // A4
  '7': 22,  // A#4
  'u': 23,  // B4
  'i': 24,  // C5
};

// Reverse map: semitone offset -> keyboard key (for display)
const OFFSET_TO_KEY: { [offset: number]: string } = {};
// Build reverse map, preferring lower row keys
for (const [key, offset] of Object.entries(KEYBOARD_MAP)) {
  if (!OFFSET_TO_KEY[offset] || 'zxcvbnm,'.includes(key) || 'sdfghj'.includes(key)) {
    OFFSET_TO_KEY[offset] = key.toUpperCase();
  }
}

export const PianoKeyboard: React.FC<PianoKeyboardProps> = ({
  onNoteOn,
  onNoteOff,
  startOctave = 3,
  octaves = 3,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const keysRef = useRef<KeyInfo[]>([]);
  const pressedKeysRef = useRef<Set<number>>(new Set());
  const activePointerRef = useRef<number | null>(null);
  const keyboardPressedRef = useRef<Set<string>>(new Set());

  const baseMidiNote = startOctave * 12; // C3 = 48

  // Generate key positions
  const generateKeys = useCallback((): KeyInfo[] => {
    const whiteKeys: KeyInfo[] = [];
    const blackKeys: KeyInfo[] = [];

    let whiteKeyIndex = 0;

    for (let octave = 0; octave < octaves; octave++) {
      for (let note = 0; note < 12; note++) {
        const midiNote = (startOctave + octave) * 12 + note;
        const isBlack = NOTE_NAMES[note].includes('#');
        const offset = midiNote - baseMidiNote;
        const keyboardKey = OFFSET_TO_KEY[offset];

        if (isBlack) {
          const x = whiteKeyIndex * WHITE_KEY_WIDTH - BLACK_KEY_WIDTH / 2;
          blackKeys.push({
            midiNote,
            isBlack: true,
            x,
            width: BLACK_KEY_WIDTH,
            height: BLACK_KEY_HEIGHT,
            keyboardKey,
          });
        } else {
          whiteKeys.push({
            midiNote,
            isBlack: false,
            x: whiteKeyIndex * WHITE_KEY_WIDTH,
            width: WHITE_KEY_WIDTH,
            height: WHITE_KEY_HEIGHT,
            keyboardKey,
          });
          whiteKeyIndex++;
        }
      }
    }

    // Add final C
    const finalMidiNote = (startOctave + octaves) * 12;
    const finalOffset = finalMidiNote - baseMidiNote;
    whiteKeys.push({
      midiNote: finalMidiNote,
      isBlack: false,
      x: whiteKeyIndex * WHITE_KEY_WIDTH,
      width: WHITE_KEY_WIDTH,
      height: WHITE_KEY_HEIGHT,
      keyboardKey: OFFSET_TO_KEY[finalOffset],
    });

    return [...whiteKeys, ...blackKeys];
  }, [octaves, startOctave, baseMidiNote]);

  // Draw the keyboard
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const keys = keysRef.current;
    const pressedKeys = pressedKeysRef.current;

    // Clear canvas
    ctx.fillStyle = '#333';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw white keys first
    for (const key of keys) {
      if (key.isBlack) continue;

      const isPressed = pressedKeys.has(key.midiNote);

      // Key body
      ctx.fillStyle = isPressed ? '#ccc' : '#fff';
      ctx.fillRect(key.x, 0, key.width - 1, key.height);

      // Key border
      ctx.strokeStyle = '#333';
      ctx.lineWidth = 1;
      ctx.strokeRect(key.x, 0, key.width - 1, key.height);

      // Note label
      const noteName = NOTE_NAMES[key.midiNote % 12];
      const octaveNum = Math.floor(key.midiNote / 12) - 1;
      ctx.fillStyle = '#666';
      ctx.font = 'bold 11px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(`${noteName}${octaveNum}`, key.x + key.width / 2, key.height - 25);

      // Keyboard key label
      if (key.keyboardKey) {
        ctx.fillStyle = '#4a9eff';
        ctx.font = 'bold 14px Arial';
        ctx.fillText(key.keyboardKey, key.x + key.width / 2, key.height - 8);
      }
    }

    // Draw black keys on top
    for (const key of keys) {
      if (!key.isBlack) continue;

      const isPressed = pressedKeys.has(key.midiNote);

      ctx.fillStyle = isPressed ? '#444' : '#111';
      ctx.fillRect(key.x, 0, key.width, key.height);

      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1;
      ctx.strokeRect(key.x, 0, key.width, key.height);

      // Keyboard key label for black keys
      if (key.keyboardKey) {
        ctx.fillStyle = '#4a9eff';
        ctx.font = 'bold 11px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(key.keyboardKey, key.x + key.width / 2, key.height - 8);
      }
    }
  }, []);

  // Find key at position
  const getKeyAtPosition = useCallback((x: number, y: number): KeyInfo | null => {
    const keys = keysRef.current;

    // Check black keys first (they're on top)
    for (let i = keys.length - 1; i >= 0; i--) {
      const key = keys[i];
      if (key.isBlack) {
        if (x >= key.x && x < key.x + key.width && y >= 0 && y < key.height) {
          return key;
        }
      }
    }

    // Then check white keys
    for (const key of keys) {
      if (!key.isBlack) {
        if (x >= key.x && x < key.x + key.width && y >= 0 && y < key.height) {
          return key;
        }
      }
    }

    return null;
  }, []);

  // Handle pointer events
  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.setPointerCapture(e.pointerId);
    activePointerRef.current = e.pointerId;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const key = getKeyAtPosition(x, y);
    if (key) {
      pressedKeysRef.current.add(key.midiNote);
      onNoteOn(key.midiNote);
      draw();
    }
  }, [getKeyAtPosition, onNoteOn, draw]);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerRef.current !== e.pointerId) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const key = getKeyAtPosition(x, y);
    const pressedKeys = pressedKeysRef.current;

    // Release keys that are no longer under pointer
    for (const midiNote of pressedKeys) {
      if (key?.midiNote !== midiNote && !keyboardPressedRef.current.size) {
        pressedKeys.delete(midiNote);
        onNoteOff(midiNote);
      }
    }

    // Press new key if any
    if (key && !pressedKeys.has(key.midiNote)) {
      pressedKeys.add(key.midiNote);
      onNoteOn(key.midiNote);
    }

    draw();
  }, [getKeyAtPosition, onNoteOn, onNoteOff, draw]);

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerRef.current !== e.pointerId) return;

    const canvas = canvasRef.current;
    if (canvas) {
      canvas.releasePointerCapture(e.pointerId);
    }

    activePointerRef.current = null;

    // Release all pointer-pressed keys (but not keyboard-pressed)
    for (const midiNote of pressedKeysRef.current) {
      // Check if this note is being held by keyboard
      const offset = midiNote - baseMidiNote;
      const isKeyboardHeld = Array.from(keyboardPressedRef.current).some(
        k => KEYBOARD_MAP[k] === offset
      );
      if (!isKeyboardHeld) {
        pressedKeysRef.current.delete(midiNote);
        onNoteOff(midiNote);
      }
    }
    draw();
  }, [onNoteOff, draw, baseMidiNote]);

  // Handle keyboard events
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (KEYBOARD_MAP[key] === undefined) return;
      if (keyboardPressedRef.current.has(key)) return; // Already pressed
      if (e.repeat) return;

      keyboardPressedRef.current.add(key);
      const midiNote = baseMidiNote + KEYBOARD_MAP[key];

      if (!pressedKeysRef.current.has(midiNote)) {
        pressedKeysRef.current.add(midiNote);
        onNoteOn(midiNote);
        draw();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (KEYBOARD_MAP[key] === undefined) return;

      keyboardPressedRef.current.delete(key);
      const midiNote = baseMidiNote + KEYBOARD_MAP[key];

      // Only release if no other key maps to same note and pointer isn't holding it
      const stillHeld = Array.from(keyboardPressedRef.current).some(
        k => KEYBOARD_MAP[k] === KEYBOARD_MAP[key]
      );

      if (!stillHeld && pressedKeysRef.current.has(midiNote)) {
        pressedKeysRef.current.delete(midiNote);
        onNoteOff(midiNote);
        draw();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [baseMidiNote, onNoteOn, onNoteOff, draw]);

  // Initialize
  useEffect(() => {
    keysRef.current = generateKeys();
    draw();
  }, [generateKeys, draw]);

  // Calculate canvas width
  const whiteKeyCount = octaves * 7 + 1;
  const canvasWidth = whiteKeyCount * WHITE_KEY_WIDTH;

  return (
    <canvas
      ref={canvasRef}
      width={canvasWidth}
      height={WHITE_KEY_HEIGHT}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      tabIndex={0}
      style={{
        cursor: 'pointer',
        touchAction: 'none',
        borderRadius: '0 0 8px 8px',
        outline: 'none',
      }}
    />
  );
};

