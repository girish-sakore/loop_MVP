// stores/ui-store.ts  (replace the whole file)
import { create } from "zustand";

type UiState = {
  isMapNavVisible: boolean;
  toggleMapNav: () => void;
  setMapNavVisible: (visible: boolean) => void;

  // true when a navigation has taken longer than the delay (server is probably cold)
  isNavLoading: boolean;
  setNavLoading: (loading: boolean) => void;
};

export const useUiStore = create<UiState>((set) => ({
  isMapNavVisible: false,
  toggleMapNav: () => set((s) => ({ isMapNavVisible: !s.isMapNavVisible })),
  setMapNavVisible: (visible) => set({ isMapNavVisible: visible }),

  isNavLoading: false,
  setNavLoading: (loading) => set({ isNavLoading: loading }),
}));