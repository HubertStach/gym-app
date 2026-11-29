import { create } from 'zustand';

type PickerState = {
  /** Ids chosen in the exercise picker, waiting for the calling screen. */
  result: string[] | null;
  /** Exercise created from inside the picker (to preselect when it regains focus). */
  createdId: string | null;
  setResult: (ids: string[]) => void;
  /** Returns the pending result once, then clears it. */
  consume: () => string[] | null;
  setCreated: (id: string | null) => void;
  consumeCreated: () => string | null;
};

/** Ephemeral hand-off between the exercise picker modal and its caller. */
export const usePickerStore = create<PickerState>()((set, get) => ({
  result: null,
  createdId: null,
  setResult: (ids) => set({ result: ids }),
  consume: () => {
    const { result } = get();
    if (result) set({ result: null });
    return result;
  },
  setCreated: (id) => set({ createdId: id }),
  consumeCreated: () => {
    const { createdId } = get();
    if (createdId) set({ createdId: null });
    return createdId;
  },
}));
