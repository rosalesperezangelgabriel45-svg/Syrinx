import { SongNote } from '../types/music';
import { frequencyToNearestNote } from '../data/fluteNotes';

export interface PitchResult {
  frequency: number;
  clarity: number; // 0..1
  rms: number;
}

/**
 * YIN-inspired normalized autocorrelation pitch detector optimized for soprano recorder (240 Hz – 2500 Hz).
 */
export function detectPitch(buffer: Float32Array, sampleRate: number): PitchResult {
  const size = buffer.length;
  let rms = 0;
  for (let i = 0; i < size; i++) {
    rms += buffer[i] * buffer[i];
  }
  rms = Math.sqrt(rms / size);
  if (rms < 0.014) {
    return { frequency: -1, clarity: 0, rms };
  }

  const minFreq = 240; // ~B3 (catches flute + voice humming cleanly)
  const maxFreq = 2450; // ~D#7
  const minTau = Math.max(2, Math.floor(sampleRate / maxFreq));
  const maxTau = Math.min(Math.floor(size / 2) - 1, Math.floor(sampleRate / minFreq));

  if (maxTau <= minTau) {
    return { frequency: -1, clarity: 0, rms };
  }

  const diff = new Float32Array(maxTau + 1);
  const cmndf = new Float32Array(maxTau + 1);
  cmndf[0] = 1;
  let runningSum = 0;

  for (let tau = 1; tau <= maxTau; tau++) {
    let sum = 0;
    const limit = size - tau;
    for (let i = 0; i < limit; i++) {
      const delta = buffer[i] - buffer[i + tau];
      sum += delta * delta;
    }
    diff[tau] = sum;
    runningSum += sum;
    cmndf[tau] = runningSum > 0 ? (sum * tau) / runningSum : 1;
  }

  // Absolute threshold (slightly stricter for clean flute sine-like tones)
  const threshold = 0.14;
  let bestTau = -1;
  for (let tau = minTau; tau <= maxTau; tau++) {
    if (cmndf[tau] < threshold) {
      while (tau + 1 <= maxTau && cmndf[tau + 1] < cmndf[tau]) {
        tau++;
      }
      bestTau = tau;
      break;
    }
  }

  if (bestTau === -1) {
    // Fallback to global minimum inside valid range
    let minVal = Infinity;
    for (let tau = minTau; tau <= maxTau; tau++) {
      if (cmndf[tau] < minVal) {
        minVal = cmndf[tau];
        bestTau = tau;
      }
    }
    if (minVal > 0.32) {
      return { frequency: -1, clarity: 0, rms };
    }
  }

  // Parabolic interpolation for sub-sample accuracy
  let refinedTau = bestTau;
  if (bestTau > minTau && bestTau < maxTau) {
    const x0 = cmndf[bestTau - 1];
    const x1 = cmndf[bestTau];
    const x2 = cmndf[bestTau + 1];
    const denom = 2 * (2 * x1 - x2 - x0);
    if (Math.abs(denom) > 1e-6) {
      refinedTau = bestTau + (x2 - x0) / denom;
    }
  }

  const frequency = sampleRate / refinedTau;
  const clarity = Math.max(0, Math.min(1, 1 - cmndf[bestTau]));
  return { frequency, clarity, rms };
}

/**
 * Quantizes raw note duration in seconds to a clean musical beat value at the given BPM.
 */
export function quantizeDurationToBeats(seconds: number, bpm: number): number {
  const rawBeats = (seconds * bpm) / 60;
  const grid = [0.5, 1, 1.5, 2, 3, 4];
  let best = 1;
  let minDiff = Infinity;
  for (const g of grid) {
    const d = Math.abs(rawBeats - g);
    if (d < minDiff) {
      minDiff = d;
      best = g;
    }
  }
  return best;
}

/**
 * Fast client-side monophonic melody extraction directly from an uploaded audio File.
 * Used as an instant acoustic preview or offline fallback when desired.
 */
export async function analyzeAudioFileLocally(file: File, bpm = 108): Promise<SongNote[]> {
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    const channelData = decoded.getChannelData(0);
    const sampleRate = decoded.sampleRate;
    const windowSize = 2048;
    const hopSize = Math.floor(sampleRate * 0.055); // ~55ms step
    const maxSamples = Math.min(channelData.length, sampleRate * 45); // Analyze first 45s

    const rawEvents: { pitch: string; time: number }[] = [];
    for (let offset = 0; offset + windowSize < maxSamples; offset += hopSize) {
      const slice = channelData.subarray(offset, offset + windowSize);
      const res = detectPitch(slice, sampleRate);
      if (res.frequency > 0 && res.clarity >= 0.72) {
        const mapped = frequencyToNearestNote(res.frequency);
        rawEvents.push({ pitch: mapped ? mapped.note.pitch : 'R', time: offset / sampleRate });
      } else {
        rawEvents.push({ pitch: 'R', time: offset / sampleRate });
      }
    }

    // Group consecutive frames with same pitch (minimum ~130ms for a note)
    const notes: SongNote[] = [];
    let i = 0;
    while (i < rawEvents.length && notes.length < 96) {
      const currentPitch = rawEvents[i].pitch;
      const startTime = rawEvents[i].time;
      let j = i + 1;
      while (j < rawEvents.length && rawEvents[j].pitch === currentPitch) {
        j++;
      }
      const durationSec = (j < rawEvents.length ? rawEvents[j].time : maxSamples / sampleRate) - startTime;
      if (currentPitch !== 'R' && durationSec >= 0.13) {
        notes.push({
          pitch: currentPitch,
          beats: quantizeDurationToBeats(durationSec, bpm),
        });
      } else if (currentPitch === 'R' && durationSec >= 0.45 && notes.length > 0 && notes[notes.length - 1].pitch !== 'R') {
        notes.push({
          pitch: 'R',
          beats: Math.min(2, quantizeDurationToBeats(durationSec, bpm)),
        });
      }
      i = j;
    }

    return notes;
  } finally {
    await ctx.close();
  }
}

export function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de audio.'));
    reader.readAsDataURL(file);
  });
}
