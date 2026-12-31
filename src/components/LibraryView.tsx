import React, { useState } from 'react';
import { Search, Play, Trash2, Copy, Check } from 'lucide-react';
import { Difficulty, FluteSong, NotationMode } from '../types/music';
import { formatNoteLabel } from '../data/fluteNotes';

interface LibraryViewProps {
  savedSongs: FluteSong[];
  repertoire: FluteSong[];
  notationMode: NotationMode;
  onOpenSong: (song: FluteSong) => void;
  onDeleteSong: (id: string) => void;
}

const SOURCE_LABELS: Record<FluteSong['source'], string> = {
  repertorio: 'Repertorio',
  ia: 'Generada',
  audio: 'Audio',
  transcripcion: 'Transcripción',
};

export const LibraryView: React.FC<LibraryViewProps> = ({
  savedSongs,
  repertoire,
  notationMode,
  onOpenSong,
  onDeleteSong,
}) => {
  const [search, setSearch] = useState('');
  const [diffFilter, setDiffFilter] = useState<'todas' | Difficulty>('todas');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filterList = (list: FluteSong[]) =>
    list.filter((s) => {
      const matchesDiff = diffFilter === 'todas' || s.difficulty === diffFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.composer.toLowerCase().includes(q) ||
        s.key.toLowerCase().includes(q);
      return matchesDiff && matchesSearch;
    });

  const filteredSaved = filterList(savedSongs);
  const filteredRepertoire = filterList(repertoire);

  const handleCopy = async (song: FluteSong) => {
    const line = song.notes
      .map((n) => (n.pitch === 'R' ? '(silencio)' : formatNoteLabel(n.pitch, notationMode)))
      .join('  ');
    try {
      await navigator.clipboard.writeText(`${song.title}\n\n${line}`);
      setCopiedId(song.id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-semibold text-[#F2F4F8]">Biblioteca</h1>
          <p className="mt-1.5 text-sm text-[#9BA3B4]">
            Tus canciones guardadas y el repertorio base.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-[#6E778B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar…"
              className="h-9 pl-9 pr-3 text-xs bg-[#13161C] border border-[#232833] rounded-lg text-[#F2F4F8] placeholder:text-[#6E778B] focus:border-[#4FD1C5] focus:outline-none w-full sm:w-48"
            />
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-[#13161C] border border-[#232833] rounded-lg">
            {(['todas', 'Principiante', 'Intermedio', 'Avanzado'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setDiffFilter(lvl)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  diffFilter === lvl ? 'bg-[#212734] text-[#F2F4F8]' : 'text-[#8B93A5] hover:text-[#F2F4F8]'
                }`}
              >
                {lvl === 'todas' ? 'Todas' : lvl}
              </button>
            ))}
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-medium text-[#8B93A5]">Guardadas</h2>
          <span className="text-xs text-[#6E778B] font-mono tabular-nums">{filteredSaved.length}</span>
        </div>

        {filteredSaved.length === 0 ? (
          <div className="bg-[#13161C] border border-[#232833] rounded-2xl p-8 text-center">
            <p className="text-sm text-[#8B93A5]">
              {savedSongs.length === 0 ? 'Aún no tienes canciones guardadas.' : 'Sin resultados.'}
            </p>
          </div>
        ) : (
          <div className="bg-[#13161C] border border-[#232833] rounded-2xl divide-y divide-[#1E232E]">
            {filteredSaved.map((song) => (
              <div
                key={song.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#171B22] transition-colors"
              >
                <div className="min-w-0">
                  <h3 className="text-base font-medium text-[#F2F4F8] truncate">{song.title}</h3>
                  <p className="text-xs text-[#8B93A5] mt-0.5 flex flex-wrap items-center gap-x-2">
                    <span>{SOURCE_LABELS[song.source]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{song.tempo} BPM</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{song.notes.length} notas</span>
                    <span aria-hidden="true">·</span>
                    <span>{song.difficulty}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenSong(song)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#4FD1C5] hover:bg-[#6AE0D5] text-[#071A19] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Abrir
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopy(song)}
                    className="p-1.5 rounded-lg border border-[#2A3140] hover:bg-[#1C212C] text-[#9BA3B4] cursor-pointer"
                    aria-label="Copiar"
                  >
                    {copiedId === song.id ? <Check className="w-4 h-4 text-[#34D399]" /> : <Copy className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSong(song.id)}
                    className="p-1.5 rounded-lg border border-[#2A3140] hover:bg-[#1C212C] text-[#F87171] cursor-pointer"
                    aria-label="Eliminar"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-medium text-[#8B93A5]">Repertorio</h2>
          <span className="text-xs text-[#6E778B] font-mono tabular-nums">{filteredRepertoire.length}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRepertoire.map((song) => (
            <article
              key={song.id}
              className="bg-[#13161C] border border-[#232833] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#343C4D] transition-colors"
            >
              <div>
                <p className="text-[11px] text-[#6E778B]">
                  {song.difficulty} · {song.notes.length} notas
                </p>
                <h3 className="text-base font-semibold text-[#F2F4F8] mt-1">{song.title}</h3>
                <p className="text-xs text-[#8B93A5] mt-0.5">{song.composer}</p>
              </div>
              <div className="flex items-center gap-2 pt-3 border-t border-[#1E232E]">
                <button
                  type="button"
                  onClick={() => onOpenSong(song)}
                  className="flex-1 px-3 py-2 rounded-lg bg-[#142B2C] hover:bg-[#1B3A3B] text-[#4FD1C5] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  Tocar
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopy(song)}
                  className="p-2 rounded-lg border border-[#2A3140] hover:bg-[#1C212C] text-[#9BA3B4] cursor-pointer"
                  aria-label="Copiar"
                >
                  {copiedId === song.id ? <Check className="w-4 h-4 text-[#34D399]" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
