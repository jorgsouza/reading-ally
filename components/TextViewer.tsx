import React, { useMemo, useRef, useEffect } from 'react';

interface TextViewerProps {
  text: string;
  progressPercent: number | null;
  highlightColor: string;
}

/**
 * Finds the start and end indices of a word around a given character index.
 * It robustly handles cases where the index is in the middle of a word.
 * @param text The full text.
 * @param charIndex The character index to search around.
 * @returns A tuple [start, end] of the word boundaries, or [-1, -1] if no word is found.
 */
const findWordBoundaries = (text: string, charIndex: number): [number, number] => {
    // Guard against invalid index.
    if (charIndex < 0 || charIndex >= text.length) {
        return [-1, -1];
    }

    // Use a regex with Unicode property escapes to define what constitutes a word character.
    // \p{L}: any Unicode letter
    // \p{N}: any Unicode number
    // '-: apostrophe and hyphen (intra-word)
    const wordPartRegex = /[\p{L}\p{N}'-]/u;

    // If the character at the index is not part of a word (e.g., whitespace, punctuation), return no match.
    if (!wordPartRegex.test(text[charIndex])) {
        return [-1, -1];
    }
    
    // Backtrack to find the start of the word.
    let start = charIndex;
    while (start > 0 && wordPartRegex.test(text[start - 1])) {
        start--;
    }

    // Move forward to find the end of the word. The end index will be exclusive.
    let end = charIndex;
    while (end < text.length && wordPartRegex.test(text[end])) {
        end++;
    }

    return [start, end];
};


const TextViewer: React.FC<TextViewerProps> = ({ text, progressPercent, highlightColor }) => {
    const highlightRef = useRef<HTMLSpanElement>(null);

    // Effect to scroll the active highlight into view.
    useEffect(() => {
        if (highlightRef.current) {
            highlightRef.current.scrollIntoView({
                behavior: 'smooth',
                block: 'nearest',
                inline: 'nearest'
            });
        }
    }, [progressPercent]); // Rerun whenever the highlight position changes.

    const content = useMemo(() => {
        if (progressPercent === null || !text || text.length === 0) {
            return <p>{text}</p>;
        }

        const charIndex = Math.floor(progressPercent * text.length);
        // Ensure charIndex is within bounds, as Math.floor could result in text.length
        const safeCharIndex = Math.min(charIndex, text.length - 1);
        
        const [start, end] = findWordBoundaries(text, safeCharIndex);

        if (start === -1) {
            return <p>{text}</p>;
        }

        const before = text.substring(0, start);
        const word = text.substring(start, end);
        const after = text.substring(end);

        return (
            <p>
                {before}
                <span ref={highlightRef} className={`px-1 rounded transition-colors duration-150 ${highlightColor}`}>
                    {word}
                </span>
                {after}
            </p>
        );

    }, [text, progressPercent, highlightColor]);

    return content;
};

// Use React.memo to prevent unnecessary re-renders if props haven't changed.
export default React.memo(TextViewer);