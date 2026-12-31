export type HoleState = 0 | 0.5 | 1;

export type NotationMode = 'solfege' | 'american' | 'both';

export type Difficulty = 'Principiante' | 'Intermedio' | 'Avanzado';

export type NoteLevel = 1 | 2 | 3;

export type BreathPressure = 'Suave' | 'Medio' | 'Firme';

export interface FluteNoteInfo {
  pitch: string; // e.g., "C5", "F#5", "Bb5"
  solfege: string; // e.g., "Do", "Fa#", "Si♭"
  solfegeFull: string; // e.g., "Do5", "Fa#5", "Si♭5"
  american: string; // e.g., "C", "F#", "B♭"
  octave: number;
  midi: number;
  frequency: number;
  isAccidental: boolean;
  level: NoteLevel;
  breath: BreathPressure;
  /** [thumb, h1, h2, h3, h4, h5, h6, h7] — 0 open, 0.5 half, 1 closed */
  fingering: [HoleState, HoleState, HoleState, HoleState, HoleState, HoleState, HoleState, HoleState];
  /** Diatonic step relative to C4 (0=C4, 1=D4, ..., 7=C5, 11=G5, ...) */
  staffStep: number;
  accidentalSymbol?: '#' | 'b';
  tip: string;
}

export interface SongNote {
  pitch: string; // e.g., "G5" or "R" for rest
  beats: number;
  lyric?: string;
  section?: string;
}

export interface FluteSong {
  id: string;
  title: string;
  composer: string;
  key: string;
  tempo: number;
  timeSignature: string;
  difficulty: Difficulty;
  summary: string;
  notes: SongNote[];
  source: 'repertorio' | 'ia' | 'audio' | 'transcripcion';
  createdAt?: string;
}
