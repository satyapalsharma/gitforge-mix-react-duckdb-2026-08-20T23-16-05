import { create } from "zustand";
import type { Notebook, Cell, NotebookCreateInput, NotebookUpdateInput, NotebookSection, CreateSectionInput, UpdateSectionInput } from "@/types/notebook";
import { NotebookService } from "@/services/notebook.service";
import { InviteService } from "@/services/invite.service";
import { logger } from "@/lib/logger";

interface NotebookState {
  notebooks: Notebook[];
  currentNotebook: Notebook | null;
  isLoading: boolean;
  error: string | null;
  fetchNotebooks: (userId: string) => Promise<void>;
  fetchNotebook: (notebookId: string) => Promise<void>;
  createNotebook: (input: NotebookCreateInput, ownerId: string) => Promise<Notebook>;
  updateNotebook: (notebookId: string, input: NotebookUpdateInput, userId: string) => Promise<Notebook | undefined>;
  deleteNotebook: (notebookId: string, userId: string) => Promise<boolean>;
  duplicateNotebook: (notebookId: string, userId: string) => Promise<Notebook | undefined>;
  addCell: (notebookId: string, type: Cell["type"], content: string, position: number, userId: string, sectionId?: string) => Promise<Cell>;
  updateCell: (notebookId: string, cellId: string, data: Partial<Cell>, userId: string) => Promise<Cell | undefined>;
  deleteCell: (notebookId: string, cellId: string, userId: string) => Promise<boolean>;
  executeCell: (notebookId: string, cellId: string, sql: string, userId: string) => Promise<{ result: import("@/types/query").QueryResult; history: import("@/types/query").QueryHistoryEntry }>;
  setCurrentNotebook: (notebook: Notebook | null) => void;
  clearError: () => void;
  // Section methods
  createSection: (notebookId: string, name: string, userId: string) => Promise<NotebookSection>;
  updateSection: (notebookId: string, sectionId: string, data: UpdateSectionInput, userId: string) => Promise<NotebookSection | undefined>;
  deleteSection: (notebookId: string, sectionId: string, userId: string) => Promise<boolean>;
  toggleSectionCollapse: (notebookId: string, sectionId: string, userId: string) => Promise<NotebookSection | undefined>;
  reorderSections: (notebookId: string, sectionIds: string[], userId: string) => Promise<NotebookSection[]>;
  moveCellToSection: (notebookId: string, cellId: string, sectionId: string | undefined, userId: string) => Promise<Cell | undefined>;
}

export const useNotebookStore = create<NotebookState>((set, get) => ({
  notebooks: [],
  currentNotebook: null,
  isLoading: false,
  error: null,

  fetchNotebooks: async (userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const notebooks = NotebookService.findByUser(userId);
      set({ notebooks, isLoading: false });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to fetch notebooks";
      logger.error("Failed to fetch notebooks", error);
      set({ error: message, isLoading: false });
    }
  },

  fetchNotebook: async (notebookId: string) => {
    set({ isLoading: true, error: null });
    try {
      const notebook = NotebookService.findById(notebookId);
      if (notebook) {
        set({ currentNotebook: notebook, isLoading: false });
      } else {
        set({ error: "Notebook not found", isLoading: false });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to fetch notebook";
      logger.error("Failed to fetch notebook", error);
      set({ error: message, isLoading: false });
    }
  },

  createNotebook: async (input: NotebookCreateInput, ownerId: string) => {
    set({ isLoading: true, error: null });
    try {
      const notebook = NotebookService.create({ input, ownerId });
      set((state) => ({ notebooks: [...state.notebooks, notebook], isLoading: false }));
      return notebook;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to create notebook";
      logger.error("Failed to create notebook", error);
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  updateNotebook: async (notebookId: string, input: NotebookUpdateInput, userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const updated = NotebookService.update({ notebookId, input, userId });
      if (updated) {
        set((state) => ({
          notebooks: state.notebooks.map((nb) => (nb.id === notebookId ? updated : nb)),
          currentNotebook: state.currentNotebook?.id === notebookId ? updated : state.currentNotebook,
          isLoading: false,
        }));
      }
      return updated;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to update notebook";
      logger.error("Failed to update notebook", error);
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  deleteNotebook: async (notebookId: string, userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const deleted = NotebookService.delete(notebookId, userId);
      if (deleted) {
        set((state) => ({
          notebooks: state.notebooks.filter((nb) => nb.id !== notebookId),
          currentNotebook: state.currentNotebook?.id === notebookId ? null : state.currentNotebook,
          isLoading: false,
        }));
      }
      return deleted;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to delete notebook";
      logger.error("Failed to delete notebook", error);
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  duplicateNotebook: async (notebookId: string, userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const notebook = NotebookService.duplicate(notebookId, userId);
      if (notebook) {
        set((state) => ({ notebooks: [...state.notebooks, notebook], isLoading: false }));
      }
      return notebook;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to duplicate notebook";
      logger.error("Failed to duplicate notebook", error);
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  addCell: async (notebookId: string, type: Cell["type"], content: string, position: number, userId: string, sectionId?: string) => {
    set({ isLoading: true, error: null });
    try {
      const cell = NotebookService.addCell({ notebookId, type, content, position, sectionId }, userId);
      set((state) => {
        const notebooks = state.notebooks.map((nb) => {
          if (nb.id === notebookId) {
            return { ...nb, cells: [...nb.cells, cell] };
          }
          return nb;
        });
        const currentNotebook = state.currentNotebook?.id === notebookId
          ? { ...state.currentNotebook, cells: [...state.currentNotebook.cells, cell] }
          : state.currentNotebook;
        return { notebooks, currentNotebook, isLoading: false };
      });
      return cell;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to add cell";
      logger.error("Failed to add cell", error);
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  updateCell: async (notebookId: string, cellId: string, data: Partial<Cell>, userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const updated = NotebookService.updateCell(notebookId, cellId, data, userId);
      if (updated) {
        set((state) => {
          const notebooks = state.notebooks.map((nb) => {
            if (nb.id === notebookId) {
              return {
                ...nb,
                cells: nb.cells.map((c) => (c.id === cellId ? updated : c)),
              };
            }
            return nb;
          });
          const currentNotebook = state.currentNotebook?.id === notebookId
            ? {
                ...state.currentNotebook,
                cells: state.currentNotebook.cells.map((c) => (c.id === cellId ? updated : c)),
              }
            : state.currentNotebook;
          return { notebooks, currentNotebook, isLoading: false };
        });
      }
      return updated;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to update cell";
      logger.error("Failed to update cell", error);
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  deleteCell: async (notebookId: string, cellId: string, userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const deleted = NotebookService.deleteCell(notebookId, cellId, userId);
      if (deleted) {
        set((state) => {
          const notebooks = state.notebooks.map((nb) => {
            if (nb.id === notebookId) {
              return {
                ...nb,
                cells: nb.cells.filter((c) => c.id !== cellId),
              };
            }
            return nb;
          });
          const currentNotebook = state.currentNotebook?.id === notebookId
            ? {
                ...state.currentNotebook,
                cells: state.currentNotebook.cells.filter((c) => c.id !== cellId),
              }
            : state.currentNotebook;
          return { notebooks, currentNotebook, isLoading: false };
        });
      }
      return deleted;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to delete cell";
      logger.error("Failed to delete cell", error);
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  executeCell: async (notebookId: string, cellId: string, sql: string, userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const result = await NotebookService.executeCell(notebookId, cellId, sql, userId);
      set((state) => {
        const notebooks = state.notebooks.map((nb) => {
          if (nb.id === notebookId) {
            return {
              ...nb,
              cells: nb.cells.map((c) => (c.id === cellId ? { ...c, content: sql } : c)),
            };
          }
          return nb;
        });
        const currentNotebook = state.currentNotebook?.id === notebookId
          ? {
              ...state.currentNotebook,
              cells: state.currentNotebook.cells.map((c) => (c.id === cellId ? { ...c, content: sql } : c)),
            }
          : state.currentNotebook;
        return { notebooks, currentNotebook, isLoading: false };
      });
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to execute cell";
      logger.error("Failed to execute cell", error);
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  setCurrentNotebook: (notebook: Notebook | null) => {
    set({ currentNotebook: notebook });
  },

  clearError: () => {
    set({ error: null });
  },

  createSection: async (notebookId: string, name: string, userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const section = NotebookService.createSection({ notebookId, name }, userId);
      set((state) => {
        const notebooks = state.notebooks.map((nb) => {
          if (nb.id === notebookId) {
            return { ...nb, sections: [...nb.sections, section] };
          }
          return nb;
        });
        const currentNotebook = state.currentNotebook?.id === notebookId
          ? { ...state.currentNotebook, sections: [...state.currentNotebook.sections, section] }
          : state.currentNotebook;
        return { notebooks, currentNotebook, isLoading: false };
      });
      return section;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to create section";
      logger.error("Failed to create section", error);
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  updateSection: async (notebookId: string, sectionId: string, data: UpdateSectionInput, userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const updated = NotebookService.updateSection({ sectionId, notebookId, ...data }, userId);
      if (updated) {
        set((state) => {
          const notebooks = state.notebooks.map((nb) => {
            if (nb.id === notebookId) {
              return {
                ...nb,
                sections: nb.sections.map((s) => (s.id === sectionId ? updated : s)),
              };
            }
            return nb;
          });
          const currentNotebook = state.currentNotebook?.id === notebookId
            ? {
                ...state.currentNotebook,
                sections: state.currentNotebook.sections.map((s) => (s.id === sectionId ? updated : s)),
              }
            : state.currentNotebook;
          return { notebooks, currentNotebook, isLoading: false };
        });
      }
      return updated;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to update section";
      logger.error("Failed to update section", error);
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  deleteSection: async (notebookId: string, sectionId: string, userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const deleted = NotebookService.deleteSection(sectionId, notebookId, userId);
      if (deleted) {
        set((state) => {
          const notebooks = state.notebooks.map((nb) => {
            if (nb.id === notebookId) {
              return { ...nb, sections: nb.sections.filter((s) => s.id !== sectionId) };
            }
            return nb;
          });
          const currentNotebook = state.currentNotebook?.id === notebookId
            ? { ...state.currentNotebook, sections: state.currentNotebook.sections.filter((s) => s.id !== sectionId) }
            : state.currentNotebook;
          return { notebooks, currentNotebook, isLoading: false };
        });
      }
      return deleted;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to delete section";
      logger.error("Failed to delete section", error);
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  toggleSectionCollapse: async (notebookId: string, sectionId: string, userId: string) => {
    const section = get().currentNotebook?.sections.find((s) => s.id === sectionId);
    if (!section) return undefined;
    return get().updateSection(notebookId, sectionId, { isCollapsed: !section.isCollapsed }, userId);
  },

  reorderSections: async (notebookId: string, sectionIds: string[], userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const sections = NotebookService.reorderSections(notebookId, sectionIds, userId);
      set((state) => {
        const notebooks = state.notebooks.map((nb) => {
          if (nb.id === notebookId) {
            return { ...nb, sections };
          }
          return nb;
        });
        const currentNotebook = state.currentNotebook?.id === notebookId
          ? { ...state.currentNotebook, sections }
          : state.currentNotebook;
        return { notebooks, currentNotebook, isLoading: false };
      });
      return sections;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to reorder sections";
      logger.error("Failed to reorder sections", error);
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  moveCellToSection: async (notebookId: string, cellId: string, sectionId: string | undefined, userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const updated = await NotebookService.moveCellToSection(notebookId, cellId, sectionId, userId);
      if (updated) {
        set((state) => {
          const notebooks = state.notebooks.map((nb) => {
            if (nb.id === notebookId) {
              return {
                ...nb,
                cells: nb.cells.map((c) => (c.id === cellId ? updated : c)),
              };
            }
            return nb;
          });
          const currentNotebook = state.currentNotebook?.id === notebookId
            ? {
                ...state.currentNotebook,
                cells: state.currentNotebook.cells.map((c) => (c.id === cellId ? updated : c)),
              }
            : state.currentNotebook;
          return { notebooks, currentNotebook, isLoading: false };
        });
      }
      return updated;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to move cell";
      logger.error("Failed to move cell", error);
      set({ error: message, isLoading: false });
      throw error;
    }
  },
}));
