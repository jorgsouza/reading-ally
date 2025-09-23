
import React, { useState, useCallback } from 'react';
import { UploadIcon } from './Icons';
import Loader from './Loader';

interface FileUploadProps {
  onFileChange: (file: File) => void;
  isLoading: boolean;
  error: string | null;
}

const FileUpload: React.FC<FileUploadProps> = ({ onFileChange, isLoading, error }) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragEnter = useCallback((e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFileChange(e.dataTransfer.files[0]);
    }
  }, [onFileChange]);
  
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFileChange(e.target.files[0]);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center text-center">
      {isLoading ? (
        <div className="flex flex-col items-center justify-center h-64">
          <Loader />
          <p className="mt-4 text-lg text-text-secondary">Processando seu arquivo...</p>
        </div>
      ) : (
        <>
          <label
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            className={`w-full h-64 border-2 border-dashed rounded-lg flex flex-col items-center justify-center cursor-pointer transition-colors duration-300 ${
              isDragging ? 'border-accent bg-accent/10' : 'border-border-color hover:border-accent/70'
            }`}
          >
            <input type="file" className="hidden" accept=".txt,.pdf,.epub" onChange={handleFileSelect} />
            <div className="space-y-4">
              <UploadIcon className="w-16 h-16 mx-auto text-text-secondary" />
              <p className="text-xl font-semibold">
                Arraste e solte um arquivo ou <span className="text-accent">clique para selecionar</span>
              </p>
              <p className="text-text-secondary">Formatos suportados: TXT, PDF, EPUB</p>
            </div>
          </label>
          {error && <p className="mt-4 text-red-400 font-medium">{error}</p>}
        </>
      )}
    </div>
  );
};

export default FileUpload;
