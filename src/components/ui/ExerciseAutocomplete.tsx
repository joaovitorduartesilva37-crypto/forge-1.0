import { useId, useState, type KeyboardEvent } from 'react';
import { useExerciseSuggestions } from '../../hooks/useExerciseSuggestions';
import { normalizeExerciseName } from '../../utils/exerciseName';

interface ExerciseAutocompleteProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSubmitName?: (value: string) => void;
  placeholder?: string;
  error?: string;
  hint?: string;
  disabled?: boolean;
  excludeNormalized?: readonly string[];
}

export function ExerciseAutocomplete({
  label,
  value,
  onChange,
  onSubmitName,
  placeholder = 'Ex.: Supino reto, Barra fixa, Rosca direta...',
  error,
  hint,
  disabled = false,
  excludeNormalized = [],
}: ExerciseAutocompleteProps) {
  const inputId = useId();
  const listboxId = `${inputId}-listbox`;
  const errorId = error ? `${inputId}-error` : undefined;
  const hintId = hint ? `${inputId}-hint` : undefined;

  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const rawSuggestions = useExerciseSuggestions(value, 6);
  const excludedSet = new Set(excludeNormalized);
  const currentNormalized = normalizeExerciseName(value);

  const suggestions = rawSuggestions.filter(
    (item) =>
      !excludedSet.has(item.normalizedName) &&
      item.normalizedName !== currentNormalized
  );

  const showDropdown = isOpen && suggestions.length > 0 && !disabled;

  function selectSuggestion(name: string) {
    onChange(name);
    setIsOpen(false);
    setHighlightedIndex(-1);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (showDropdown && event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIndex((prev) =>
        prev < suggestions.length - 1 ? prev + 1 : 0
      );
      return;
    }

    if (showDropdown && event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : suggestions.length - 1
      );
      return;
    }

    if (event.key === 'Escape' && showDropdown) {
      event.preventDefault();
      setIsOpen(false);
      setHighlightedIndex(-1);
      return;
    }

    if (event.key === 'Enter') {
      if (showDropdown && highlightedIndex >= 0 && suggestions[highlightedIndex]) {
        event.preventDefault();
        selectSuggestion(suggestions[highlightedIndex].name);
        return;
      }
      if (onSubmitName) {
        event.preventDefault();
        onSubmitName(value);
        setIsOpen(false);
        setHighlightedIndex(-1);
      }
    }
  }

  return (
    <div className="field-stack autocomplete-root">
      <label htmlFor={inputId} className="field-label">
        {label}
      </label>

      <input
        id={inputId}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showDropdown}
        aria-controls={showDropdown ? listboxId : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          [errorId, hintId].filter(Boolean).join(' ') || undefined
        }
        className={`forge-input ${error ? 'is-error' : ''}`.trim()}
        placeholder={placeholder}
        maxLength={80}
        value={value}
        disabled={disabled}
        autoComplete="off"
        onFocus={() => setIsOpen(true)}
        onBlur={() => {
          setTimeout(() => {
            setIsOpen(false);
            setHighlightedIndex(-1);
          }, 140);
        }}
        onChange={(e) => {
          onChange(e.target.value);
          setIsOpen(true);
          setHighlightedIndex(-1);
        }}
        onKeyDown={handleKeyDown}
      />

      {showDropdown ? (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="Sugestões do seu histórico"
          className="autocomplete-list"
        >
          {suggestions.map((item, idx) => (
            <li
              key={item.id}
              role="option"
              aria-selected={idx === highlightedIndex}
            >
              <button
                type="button"
                className={`autocomplete-option ${
                  idx === highlightedIndex ? 'is-highlighted' : ''
                }`}
                onMouseDown={(event) => {
                  event.preventDefault();
                  selectSuggestion(item.name);
                }}
              >
                <span>{item.name}</span>
                <span className="autocomplete-meta">
                  {item.useCount === 1 ? '1 uso' : `${item.useCount} usos`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {error ? (
        <p id={errorId} className="field-error" role="alert">
          {error}
        </p>
      ) : null}

      {hint && !error ? (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
