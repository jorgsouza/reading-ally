
import React, { useState, useEffect, useRef } from 'react';
import { Chapter } from '../services/fileParser';
import { ChevronDownIcon, ChevronRightIcon } from './Icons';

interface ChapterListProps {
  chapters: Chapter[];
  currentChunkIndex: number;
  onChapterSelect: (index: number) => void;
}

interface RecursiveChapterItemProps {
  chapter: Chapter;
  level: number;
  onChapterSelect: (index: number) => void;
  activePath: Set<Chapter>;
}

// Updated findActivePath to work with Chapter objects for robustness
const findActivePath = (chapters: Chapter[], currentChunkIndex: number): Set<Chapter> => {
    let bestMatch: Chapter | null = null;
    let bestPath: Chapter[] = [];

    const traverse = (items: Chapter[], currentPath: Chapter[]) => {
      for (const item of items) {
        // A chapter is a candidate if its content starts at or before the current chunk
        if (item.index !== -1 && item.index <= currentChunkIndex) {
          // If it's a better match than what we have, it becomes the new best match
          if (!bestMatch || item.index > bestMatch.index) {
            bestMatch = item;
            bestPath = [...currentPath, item];
          }
        }
        // Always traverse into sub-items
        if (item.subitems && item.subitems.length > 0) {
          traverse(item.subitems, [...currentPath, item]);
        }
      }
    };

    traverse(chapters, []);
    return new Set(bestPath);
};

const RecursiveChapterItem: React.FC<RecursiveChapterItemProps> = ({ chapter, level, onChapterSelect, activePath }) => {
    const itemRef = useRef<HTMLLIElement>(null); // Ref for the list item element
    const hasSubitems = chapter.subitems && chapter.subitems.length > 0;
    
    // Updated logic to use object comparison
    const isPartOfActivePath = activePath.has(chapter);
    const [isOpen, setIsOpen] = useState(isPartOfActivePath);
    
    // An item is "directly active" if it's the last one in the active path.
    const isDirectlyActive = Array.from(activePath).pop() === chapter;

    useEffect(() => {
        if (isPartOfActivePath) {
            setIsOpen(true);
        }
    }, [isPartOfActivePath]);

    // Effect to scroll the active item into view
    useEffect(() => {
        if (isDirectlyActive) {
            itemRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'center',
            });
        }
    }, [isDirectlyActive]);

    return (
        <li ref={itemRef}>
            <div
                className="flex items-center"
                style={{ paddingLeft: `${level * 1}rem` }}
            >
                {hasSubitems ? (
                    <button onClick={() => setIsOpen(!isOpen)} className="p-1 -ml-1 flex-shrink-0 rounded-full hover:bg-white/10" aria-expanded={isOpen}>
                        {isOpen ? <ChevronDownIcon className="w-4 h-4 text-text-secondary" /> : <ChevronRightIcon className="w-4 h-4 text-text-secondary" />}
                    </button>
                ) : <span className="w-6 flex-shrink-0"></span> /* Indentation spacer */}
                
                <button
                    onClick={() => onChapterSelect(chapter.index)}
                    className={`w-full flex items-center justify-between text-left py-1.5 px-2 rounded-md text-sm transition-colors duration-200 ${
                        isDirectlyActive
                            ? 'bg-accent text-white font-semibold'
                            : 'text-text-primary hover:bg-secondary'
                    }`}
                    title={chapter.title}
                    aria-current={isDirectlyActive ? 'page' : undefined}
                    disabled={chapter.index === -1}
                >
                    <span className="truncate pr-2">{chapter.title}</span>
                    {chapter.index !== -1 && (
                        <span className={`flex-shrink-0 text-xs ${isDirectlyActive ? 'text-white/80' : 'text-text-secondary'}`}>
                            {chapter.index + 1}
                        </span>
                    )}
                </button>
            </div>
            {hasSubitems && isOpen && (
                <ul className="mt-1">
                    {chapter.subitems.map((subChapter, index) => (
                        <RecursiveChapterItem
                            key={index}
                            chapter={subChapter}
                            level={level + 1}
                            onChapterSelect={onChapterSelect}
                            activePath={activePath}
                        />
                    ))}
                </ul>
            )}
        </li>
    );
}

const ChapterList: React.FC<ChapterListProps> = ({ chapters, currentChunkIndex, onChapterSelect }) => {
  if (!chapters || chapters.length === 0) {
    return null;
  }

  const activePath = findActivePath(chapters, currentChunkIndex);

  return (
    <div className="bg-primary p-4 rounded-lg h-80 flex flex-col">
      <h3 className="text-lg font-bold text-text-secondary mb-3 px-2">Capítulos</h3>
      <nav className="overflow-y-auto flex-grow pr-2">
        <ul className="space-y-1">
          {chapters.map((chapter, index) => (
            <RecursiveChapterItem 
                key={index} 
                chapter={chapter} 
                level={0}
                onChapterSelect={onChapterSelect}
                activePath={activePath}
            />
          ))}
        </ul>
      </nav>
    </div>
  );
};

export default ChapterList;
