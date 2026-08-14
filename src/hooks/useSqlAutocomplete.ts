import { useState, useCallback, useEffect, useRef } from "react";
import { getAutocompleteSuggestions, fetchTableNames, getInsertionText } from "@/lib/sql-keywords";

export interface UseSqlAutocompleteOptions {
  minChars?: number;
}

export interface UseSqlAutocompleteReturn {
  suggestions: string[];
  selectedIndex: number;
  isOpen: boolean;
  cursorPosition: { top: number; left: number } | null;
  handleChange: (value: string, cursorPos: number) => void;
  handleKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => boolean;
  handleSelect: (suggestion: string) => string;
  close: () => void;
  reset: () => void;
}

export function useSqlAutocomplete(
  options: UseSqlAutocompleteOptions = {}
): UseSqlAutocompleteReturn {
  const { minChars = 2 } = options;
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [cursorPosition, setCursorPosition] = useState<{ top: number; left: number } | null>(null);
  const [tableNames, setTableNames] = useState<string[]>([]);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const mirrorRef = useRef<HTMLDivElement | null>(null);
  const currentWordRef = useRef("");
  const currentCursorPosRef = useRef(0);

  useEffect(() => {
    fetchTableNames().then((names) => setTableNames(names)).catch(() => {
      setTableNames([]);
    });
  }, []);

  const updateCursorPosition = useCallback((textarea: HTMLTextAreaElement, cursorPos: number) => {
    const mirror = mirrorRef.current;
    if (!mirror) return;

    const style = window.getComputedStyle(textarea);
    const properties = [
      "fontFamily",
      "fontSize",
      "fontWeight",
      "fontStyle",
      "letterSpacing",
      "textTransform",
      "wordSpacing",
      "textIndent",
      "whiteSpace",
      "wordBreak",
      "wordWrap",
      "lineHeight",
      "paddingTop",
      "paddingRight",
      "paddingBottom",
      "paddingLeft",
      "borderTopWidth",
      "borderRightWidth",
      "borderBottomWidth",
      "borderLeftWidth",
      "boxSizing",
    ] as const;

    mirror.style.position = "absolute";
    mirror.style.visibility = "hidden";
    mirror.style.whiteSpace = "pre-wrap";
    mirror.style.wordWrap = "break-word";
    mirror.style.top = "0px";
    mirror.style.left = "0px";

    for (const prop of properties) {
      mirror.style[prop as string] = style.getPropertyValue(prop);
    }

    const textBeforeCursor = textarea.value.slice(0, cursorPos);
    const textAfterCursor = textarea.value.slice(cursorPos);

    mirror.textContent = textBeforeCursor;

    const span = document.createElement("span");
    span.textContent = "|";
    mirror.appendChild(span);

    const spanRect = span.getBoundingClientRect();
    const textareaRect = textarea.getBoundingClientRect();

    const top = textareaRect.top + spanRect.top - textareaRect.top + parseInt(style.lineHeight || "20", 10);
    const left = textareaRect.left + spanRect.left - textareaRect.left;

    setCursorPosition({ top, left });
  }, []);

  const handleChange = useCallback(
    (value: string, cursorPos: number) => {
      currentCursorPosRef.current = cursorPos;
      const word = getCurrentWord(value, cursorPos);
      currentWordRef.current = word;

      if (word.length >= minChars) {
        const newSuggestions = getAutocompleteSuggestions(value, cursorPos, tableNames);
        setSuggestions(newSuggestions);
        setSelectedIndex(0);
        setIsOpen(newSuggestions.length > 0);

        if (newSuggestions.length > 0 && textareaRef.current) {
          updateCursorPosition(textareaRef.current, cursorPos);
        }
      } else {
        setSuggestions([]);
        setIsOpen(false);
      }
    },
    [minChars, tableNames, updateCursorPosition]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>): boolean => {
      if (!isOpen) return false;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % suggestions.length);
        return true;
      }

      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
        return true;
      }

      if (e.key === "Enter") {
        e.preventDefault();
        if (suggestions.length > 0) {
          return true;
        }
        setIsOpen(false);
        return false;
      }

      if (e.key === "Escape") {
        e.preventDefault();
        setIsOpen(false);
        return true;
      }

      return false;
    },
    [isOpen, suggestions.length]
  );

  const handleSelect = useCallback(
    (suggestion: string): string => {
      setIsOpen(false);
      setSuggestions([]);
      return getInsertionText(suggestion, currentWordRef.current);
    },
    []
  );

  const close = useCallback(() => {
    setIsOpen(false);
    setSuggestions([]);
  }, []);

  const reset = useCallback(() => {
    setIsOpen(false);
    setSuggestions([]);
    setSelectedIndex(0);
    setCursorPosition(null);
  }, []);

  return {
    suggestions,
    selectedIndex,
    isOpen,
    cursorPosition,
    handleChange,
    handleKeyDown,
    handleSelect,
    close,
    reset,
  };
}

function getCurrentWord(text: string, cursorPos: number): string {
  let start = cursorPos;
  while (start > 0 && /[\w]/.test(text[start - 1])) {
    start--;
  }
  return text.slice(start, cursorPos);
}
