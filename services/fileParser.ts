// This file relies on global scripts loaded in index.html for pdf.js and epub.js
// Ensure `pdfjsLib`, `epub`, and `JSZip` are available in the global scope.

declare const pdfjsLib: any;
declare const ePub: any;

export interface Chapter {
  title: string;
  index: number; // Start index in the chunks array
  subitems: Chapter[];
}

export interface ParseResult {
  textChunks: string[];
  chapters: Chapter[];
}

const splitTextIntoChunks = (text: string): string[] => {
  return text
    .split(/\n\s*\n/) // Split by blank lines (paragraphs)
    .map(chunk => chunk.trim())
    .filter(chunk => chunk.length > 0);
};

// Helper to read file as ArrayBuffer
const readFileAsArrayBuffer = (file: File): Promise<ArrayBuffer> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
};

// Helper to read file as text
const readFileAsText = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsText(file);
  });
};

// --- Parsers ---

const parseTxt = async (file: File): Promise<ParseResult> => {
  const text = await readFileAsText(file);
  return {
    textChunks: splitTextIntoChunks(text),
    chapters: [],
  };
};

const parsePdf = async (file: File): Promise<ParseResult> => {
  const arrayBuffer = await readFileAsArrayBuffer(file);
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const numPages = pdf.numPages;

  const textChunks: string[] = [];
  const pageToChunkIndex: { [pageNumber: number]: number } = {};

  // First, extract all text and map pages to chunk start indices
  for (let i = 1; i <= numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items.map((item: any) => item.str).join(' ');
    
    const pageChunks = splitTextIntoChunks(pageText);

    if (pageChunks.length > 0) {
      pageToChunkIndex[i] = textChunks.length;
      textChunks.push(...pageChunks);
    }
  }

  const outline = await pdf.getOutline();
  let chapters: Chapter[] = [];

  // If there's an outline (bookmarks), use it as the chapter list
  if (outline && outline.length > 0) {
    const buildTree = async (outlineItems: any[]): Promise<Chapter[]> => {
      const chapterItems: Chapter[] = [];
      for (const item of outlineItems) {
        let dest = item.dest;
        // If dest is a string, it's a named destination that needs to be resolved
        if (typeof dest === 'string') {
          dest = await pdf.getDestination(dest);
        }

        let chunkIndex = -1;
        if (Array.isArray(dest)) {
          const pageRef = dest[0];
          try {
            const pageIndex = await pdf.getPageIndex(pageRef); // 0-based
            const pageNumber = pageIndex + 1;
            chunkIndex = pageToChunkIndex[pageNumber] ?? -1;
          } catch (e) {
            console.warn(`Could not find page index for destination`, dest, e);
          }
        }
        
        const subitems = await buildTree(item.items);

        // A chapter is valid if it points to parsed content or has valid children
        if (chunkIndex !== -1 || subitems.length > 0) {
            chapterItems.push({
                title: item.title.trim(),
                index: chunkIndex,
                subitems: subitems,
            });
        }
      }
      return chapterItems;
    };
    chapters = await buildTree(outline);
  }

  // Fallback: If no chapters were parsed from outline, create chapters per page
  if (chapters.length === 0) {
    for (let i = 1; i <= numPages; i++) {
      const chunkIndex = pageToChunkIndex[i];
      if (chunkIndex !== undefined) {
        chapters.push({ title: `Página ${i}`, index: chunkIndex, subitems: [] });
      }
    }
  }

  return {
    textChunks,
    chapters,
  };
};

const parseEpub = async (file: File): Promise<ParseResult> => {
  const arrayBuffer = await readFileAsArrayBuffer(file);
  const book = ePub(arrayBuffer);
  await book.ready;

  const textChunks: string[] = [];
  const hrefToChunkIndex: { [href: string]: number } = {};

  // Process spine to get all text chunks in reading order and map hrefs to chunk indices
  for (const item of book.spine.spineItems) {
    try {
      const section = await item.load(book.load.bind(book));
      const body = section.document.body;
      if (body) {
        const text = body.innerText || '';
        const sectionChunks = splitTextIntoChunks(text);
        if (sectionChunks.length > 0) {
          hrefToChunkIndex[item.href] = textChunks.length;
          textChunks.push(...sectionChunks);
        }
      }
    } catch (e) {
      console.warn(`Could not load EPUB spine item`, e);
    }
  }

  // Recursively build chapter tree from TOC
  const buildTree = (tocItems: any[]): Chapter[] => {
    if (!tocItems) return [];
    return tocItems
      .map(tocItem => {
        const cleanHref = tocItem.href.split('#')[0];
        const index = hrefToChunkIndex[cleanHref] ?? -1;

        return {
          title: tocItem.label.trim(),
          index: index,
          subitems: buildTree(tocItem.subitems),
        };
      })
      // A chapter is only valid if it points to content we could parse.
      // We also keep parent chapters that have valid children.
      .filter(chapter => chapter.index !== -1 || chapter.subitems.length > 0);
  };

  const chapters = buildTree(book.navigation.toc);
  
  return { textChunks, chapters };
};


// --- Main Export ---

export const parseFile = async (file: File): Promise<ParseResult> => {
  const extension = file.name.split('.').pop()?.toLowerCase();

  switch (extension) {
    case 'txt':
      return parseTxt(file);
    case 'pdf':
      if (typeof pdfjsLib === 'undefined') {
        throw new Error('PDF.js library not loaded. Check index.html.');
      }
      return parsePdf(file);
    case 'epub':
      if (typeof ePub === 'undefined') {
        throw new Error('ePub.js library not loaded. Check index.html.');
      }
      return parseEpub(file);
    default:
      throw new Error(`Unsupported file type: .${extension}`);
  }
};