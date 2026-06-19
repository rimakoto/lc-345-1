import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Word, words as allWords } from '../data/words';

export type SortMode = 'random' | 'alphabetical';
export type ViewMode = 'study' | 'mastered' | 'pending';
export type WordStatus = 'mastered' | 'pending' | 'new';

interface WordProgress {
  status: 'mastered' | 'pending';
  reviewCount: number;
  lastReviewed: number;
}

interface AppState {
  progress: Record<number, WordProgress>;
  sortMode: SortMode;
  activeFilter: string | null;
  currentView: ViewMode;
  currentIndex: number;
  isFlipped: boolean;
  
  getFilteredWords: () => Word[];
  getMasteredWords: () => Word[];
  getPendingWords: () => Word[];
  getCurrentWord: () => Word | null;
  getStats: () => { total: number; mastered: number; pending: number; progress: number };
  
  markAsMastered: () => void;
  markAsPending: () => void;
  goToNext: () => void;
  goToPrev: () => void;
  goToIndex: (index: number) => void;
  setSortMode: (mode: SortMode) => void;
  setActiveFilter: (filter: string | null) => void;
  setCurrentView: (view: ViewMode) => void;
  toggleFlip: () => void;
  resetFlip: () => void;
  resetProgress: () => void;
}

const shuffleArray = <T>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      progress: {},
      sortMode: 'alphabetical',
      activeFilter: null,
      currentView: 'study',
      currentIndex: 0,
      isFlipped: false,

      getFilteredWords: () => {
        const { sortMode, activeFilter } = get();
        let result = [...allWords];
        
        if (activeFilter) {
          result = result.filter(word => word.tags.includes(activeFilter));
        }
        
        if (sortMode === 'alphabetical') {
          result.sort((a, b) => a.word.localeCompare(b.word));
        } else {
          result = shuffleArray(result);
        }
        
        return result;
      },

      getMasteredWords: () => {
        const { progress, getFilteredWords } = get();
        return getFilteredWords().filter(word => progress[word.id]?.status === 'mastered');
      },

      getPendingWords: () => {
        const { progress, getFilteredWords } = get();
        return getFilteredWords().filter(word => {
          const p = progress[word.id];
          return !p || p.status === 'pending';
        });
      },

      getCurrentWord: () => {
        const { currentView, currentIndex, getFilteredWords, getMasteredWords, getPendingWords } = get();
        let list: Word[];
        
        switch (currentView) {
          case 'mastered':
            list = getMasteredWords();
            break;
          case 'pending':
            list = getPendingWords();
            break;
          default:
            list = getFilteredWords();
        }
        
        if (list.length === 0) return null;
        const safeIndex = Math.min(currentIndex, list.length - 1);
        return list[safeIndex] || null;
      },

      getStats: () => {
        const { getFilteredWords, progress } = get();
        const filtered = getFilteredWords();
        const total = filtered.length;
        let mastered = 0;
        let pending = 0;
        
        filtered.forEach(word => {
          const p = progress[word.id];
          if (p?.status === 'mastered') {
            mastered++;
          } else {
            pending++;
          }
        });
        
        const progressPercent = total > 0 ? Math.round((mastered / total) * 100) : 0;
        
        return { total, mastered, pending, progress: progressPercent };
      },

      markAsMastered: () => {
        const { getCurrentWord, progress } = get();
        const word = getCurrentWord();
        if (!word) return;
        
        const existing = progress[word.id];
        set({
          progress: {
            ...progress,
            [word.id]: {
              status: 'mastered',
              reviewCount: (existing?.reviewCount || 0) + 1,
              lastReviewed: Date.now(),
            },
          },
          isFlipped: false,
        });
        
        setTimeout(() => get().goToNext(), 300);
      },

      markAsPending: () => {
        const { getCurrentWord, progress } = get();
        const word = getCurrentWord();
        if (!word) return;
        
        const existing = progress[word.id];
        set({
          progress: {
            ...progress,
            [word.id]: {
              status: 'pending',
              reviewCount: (existing?.reviewCount || 0) + 1,
              lastReviewed: Date.now(),
            },
          },
          isFlipped: false,
        });
        
        setTimeout(() => get().goToNext(), 300);
      },

      goToNext: () => {
        const { currentView, currentIndex, getFilteredWords, getMasteredWords, getPendingWords } = get();
        let list: Word[];
        
        switch (currentView) {
          case 'mastered':
            list = getMasteredWords();
            break;
          case 'pending':
            list = getPendingWords();
            break;
          default:
            list = getFilteredWords();
        }
        
        if (list.length === 0) return;
        const nextIndex = (currentIndex + 1) % list.length;
        set({ currentIndex: nextIndex, isFlipped: false });
      },

      goToPrev: () => {
        const { currentView, currentIndex, getFilteredWords, getMasteredWords, getPendingWords } = get();
        let list: Word[];
        
        switch (currentView) {
          case 'mastered':
            list = getMasteredWords();
            break;
          case 'pending':
            list = getPendingWords();
            break;
          default:
            list = getFilteredWords();
        }
        
        if (list.length === 0) return;
        const prevIndex = (currentIndex - 1 + list.length) % list.length;
        set({ currentIndex: prevIndex, isFlipped: false });
      },

      goToIndex: (index: number) => {
        set({ currentIndex: index, isFlipped: false });
      },

      setSortMode: (mode: SortMode) => {
        set({ sortMode: mode, currentIndex: 0, isFlipped: false });
      },

      setActiveFilter: (filter: string | null) => {
        set({ activeFilter: filter, currentIndex: 0, isFlipped: false });
      },

      setCurrentView: (view: ViewMode) => {
        set({ currentView: view, currentIndex: 0, isFlipped: false });
      },

      toggleFlip: () => {
        set(state => ({ isFlipped: !state.isFlipped }));
      },

      resetFlip: () => {
        set({ isFlipped: false });
      },

      resetProgress: () => {
        set({ progress: {}, currentIndex: 0, isFlipped: false });
      },
    }),
    {
      name: 'vocab-flashcards-storage',
      partialize: (state) => ({
        progress: state.progress,
        sortMode: state.sortMode,
        activeFilter: state.activeFilter,
        currentIndex: state.currentIndex,
      }),
    }
  )
);
