import React, { useEffect, useState } from 'react';
import { Mic } from 'lucide-react';
import { BUILTIN_SONGS } from './data/songs';
import { FluteSong, NotationMode } from './types/music';
import { SongConverterView } from './components/SongConverterView';
import { NoteGuideView } from './components/NoteGuideView';
import { TranscriberView } from './components/TranscriberView';
import { LibraryView } from './components/LibraryView';

type TabKey = 'convertir' | 'aprender' | 'transcribir' | 'biblioteca';

const STORAGE_SONGS_KEY = 'syrinx_saved_songs_v1';
const STORAGE_NOTATION_KEY = 'syrinx_notation_mode_v1';

const NAV_ITEMS: { id: TabKey; label: string }[] = [
  { id: 'convertir', label: 'Convertir' },
  { id: 'aprender', label: 'Aprender' },
  { id: 'transcribir', label: 'Transcribir' },
  { id: 'biblioteca', label: 'Biblioteca' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('convertir');
  const [currentSong, setCurrentSong] = useState<FluteSong>(BUILTIN_SONGS[0]);
  const [autoStartSignal, setAutoStartSignal] = useState(0);

  const [notationMode, setNotationMode] = useState<NotationMode>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_NOTATION_KEY);
      if (saved === 'solfege' || saved === 'american' || saved === 'both') return saved;
    } catch {
      // ignore
    }
    return 'solfege';
  });

  const [savedSongs, setSavedSongs] = useState<FluteSong[]>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_SONGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_NOTATION_KEY, notationMode);
    } catch {
      // ignore
    }
  }, [notationMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_SONGS_KEY, JSON.stringify(savedSongs));
    } catch {
      // ignore
    }
  }, [savedSongs]);

  const handleSaveSong = (song: FluteSong) => {
    setSavedSongs((prev) => {
      if (prev.some((s) => s.id === song.id)) return prev;
      return [song, ...prev];
    });
  };

  const handleDeleteSong = (id: string) => {
    setSavedSongs((prev) => prev.filter((s) => s.id !== id));
  };

  const handleOpenSongInStudio = (song: FluteSong) => {
    setCurrentSong(song);
    setActiveTab('convertir');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickRecord = () => {
    setActiveTab('transcribir');
    setAutoStartSignal((n) => n + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isCurrentSongSaved = savedSongs.some((s) => s.id === currentSong.id);

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0D11] text-[#F2F4F8]">
      {/* Strict 3-zone minimalist dark top bar */}
      <header className="sticky top-0 z-30 bg-[#0B0D11]/90 backdrop-blur-md border-b border-[#1D222C]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('convertir')}
            className="font-display text-xl font-semibold tracking-tight text-[#F2F4F8] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Syrinx
          </button>

          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium"
            aria-label="Navegación principal"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#F2F4F8] border-[#4FD1C5]'
                      : 'text-[#8B93A5] border-transparent hover:text-[#F2F4F8]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleQuickRecord}
              className="px-4 py-2 rounded-lg bg-[#4FD1C5] hover:bg-[#6AE0D5] text-[#071A19] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mic className="w-4 h-4" />
              Grabar flauta
            </button>
          </div>
        </div>

        {/* Compact mobile nav */}
        <nav
          className="md:hidden border-t border-[#1D222C] px-4 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar"
          aria-label="Navegación móvil"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`py-2.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                  active ? 'text-[#4FD1C5] border-[#4FD1C5]' : 'text-[#8B93A5] border-transparent'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {activeTab === 'convertir' && (
          <SongConverterView
            song={currentSong}
            onSongChange={setCurrentSong}
            repertoire={BUILTIN_SONGS}
            notationMode={notationMode}
            onNotationModeChange={setNotationMode}
            onSaveSong={handleSaveSong}
            isSaved={isCurrentSongSaved}
          />
        )}

        {activeTab === 'aprender' && (
          <NoteGuideView
            notationMode={notationMode}
            onNotationModeChange={setNotationMode}
          />
        )}

        {activeTab === 'transcribir' && (
          <TranscriberView
            notationMode={notationMode}
            onNotationModeChange={setNotationMode}
            onSaveSong={handleSaveSong}
            onOpenInStudio={handleOpenSongInStudio}
            autoStartSignal={autoStartSignal}
          />
        )}

        {activeTab === 'biblioteca' && (
          <LibraryView
            savedSongs={savedSongs}
            repertoire={BUILTIN_SONGS}
            notationMode={notationMode}
            onOpenSong={handleOpenSongInStudio}
            onDeleteSong={handleDeleteSong}
          />
        )}
      </main>

      <footer className="border-t border-[#1D222C] mt-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#6E778B]">
          <span>Syrinx · Flauta dulce soprano (Do5–Re7)</span>
          <span>Guardado local en tu navegador</span>
        </div>
      </footer>
    </div>
  );
}
