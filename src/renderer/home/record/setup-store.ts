/** What the user picked on the Record page. Kept while the app is open. */
import { create } from 'zustand'

import type { SourceKind } from '../../../shared/ipc'

type RecordSetup = {
  mode: SourceKind
  selected: Record<SourceKind, string>
  setMode: (mode: SourceKind) => void
  select: (kind: SourceKind, id: string) => void
}

export const useRecordSetup = create<RecordSetup>()((set) => ({
  mode: 'screen',
  selected: { screen: '', window: '' },
  setMode: (mode) => {
    set({ mode })
  },
  select: (kind, id) => {
    set((state) => ({ selected: { ...state.selected, [kind]: id } }))
  },
}))
