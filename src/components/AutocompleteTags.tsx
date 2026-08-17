import React, { useState } from 'react';
import { X, Plus } from 'lucide-react';

interface AutocompleteTagsProps {
  label: string;
  placeholder: string;
  items: string[];
  onChange: (items: string[]) => void;
  suggestions: string[];
  onAddSuggestion?: (item: string) => void;
}

export const AutocompleteTags: React.FC<AutocompleteTagsProps> = ({ label, placeholder, items, onChange, suggestions, onAddSuggestion }) => {
  const [inputValue, setInputValue] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  const filtered = (suggestions || []).filter(s => s.toLowerCase().includes(inputValue.toLowerCase()) && !(items || []).includes(s));

  const handleAdd = (val: string) => {
    const trimmed = val.trim();
    if (trimmed && !(items || []).includes(trimmed)) {
      onChange([...items, trimmed]);
      if (onAddSuggestion && !suggestions.includes(trimmed)) {
        onAddSuggestion(trimmed);
      }
    }
    setInputValue('');
    setShowSuggestions(false);
  };

  return (
    <div className="w-full">
      <label className="block font-bold text-indigo-900 mb-2 border-b pb-1">{label}</label>
      
      <div className="flex flex-wrap gap-2 mb-2">
        {(items || []).map(item => (
          <span key={item} className="bg-indigo-100 text-indigo-800 px-2 py-1 rounded text-sm flex items-center gap-1 font-semibold">
            {item}
            <button type="button" onClick={() => onChange(items.filter(i => i !== item))} className="text-indigo-400 hover:text-rose-600"><X className="w-3.5 h-3.5" /></button>
          </span>
        ))}
      </div>

      <div className="relative flex gap-2">
        <input 
          type="text" 
          className="flex-1 border border-slate-300 rounded p-2 text-sm"
          value={inputValue}
          onChange={e => { setInputValue(e.target.value); setShowSuggestions(true); }}
          onFocus={() => setShowSuggestions(true)}
          placeholder={placeholder}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAdd(inputValue); } }}
        />
        <button type="button" onClick={() => handleAdd(inputValue)} className="bg-indigo-600 text-white p-2 rounded hover:bg-indigo-700">
          <Plus className="w-4 h-4" />
        </button>

        {showSuggestions && inputValue.length > 0 && filtered.length > 0 && (
          <div className="absolute top-full left-0 right-10 z-10 bg-white border border-slate-200 shadow-lg rounded mt-1 max-h-40 overflow-y-auto">
            {filtered.map(s => (
              <div 
                key={s} 
                className="p-2 text-sm hover:bg-indigo-50 cursor-pointer border-b last:border-0"
                onClick={() => handleAdd(s)}
              >
                {s}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
