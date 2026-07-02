import React, { useState } from 'react';
import { pythonCodeFiles } from '../data/codeFiles';
import { PythonCodeFile } from '../types';
import { FileCode, Clipboard, Check, Download, Layers, Sparkles } from 'lucide-react';
import JSZip from 'jszip';

export default function CodeExplorer() {
  const [selectedFile, setSelectedFile] = useState<PythonCodeFile>(pythonCodeFiles[0]);
  const [copied, setCopied] = useState(false);
  const [zipping, setZipping] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(selectedFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const element = document.createElement("a");
    const file = new Blob([selectedFile.content], {type: 'text/plain'});
    element.href = URL.createObjectURL(file);
    element.download = selectedFile.name;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const handleDownloadAllZip = async () => {
    setZipping(true);
    try {
      // Fetch full workspace archive from backend server
      const response = await fetch('/api/download-workspace');
      if (response.ok) {
        const blob = await response.blob();
        const element = document.createElement("a");
        element.href = URL.createObjectURL(blob);
        element.download = "lucky-kingdom-complete-project.zip";
        document.body.appendChild(element);
        element.click();
        document.body.removeChild(element);
      } else {
        throw new Error("Server-side zip failed, trying client fallback");
      }
    } catch (error) {
      console.warn("Server ZIP export failed. Falling back to local python bundle zipping...", error);
      try {
        const zip = new JSZip();
        
        // Add all Python files to the ZIP preserving paths
        pythonCodeFiles.forEach((file) => {
          zip.file(file.path, file.content);
        });

        // Generate the ZIP file as a blob
        const blob = await zip.generateAsync({ type: 'blob' });
        
        const element = document.createElement("a");
        element.href = URL.createObjectURL(blob);
        element.download = "lucky-kingdom-telegram-bot-fallback.zip";
        document.body.appendChild(element);
        element.click();
        document.body.removeChild(element);
      } catch (fallbackError) {
        console.error("Local client ZIP fallback also failed:", fallbackError);
        alert("ZIP generation failed. Please try downloading files individually from the code tabs.");
      }
    } finally {
      setZipping(false);
    }
  };

  return (
    <div id="code-explorer-viewport" className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full min-h-[580px]">
      {/* File Tree / Sidebar */}
      <div className="lg:col-span-4 flex flex-col space-y-3">
        <h3 className="font-display font-semibold text-gray-200 text-sm flex items-center space-x-2 px-1">
          <Layers className="w-4 h-4 text-indigo-400" />
          <span>Lucky Kingdom Source Tree</span>
        </h3>
        <p className="text-xs text-gray-400 px-1 leading-relaxed">
          The Python implementation is divided into clean, modular components conforming to modern <b>aiogram v3</b> standards.
        </p>

        {/* Dynamic ZIP Downloader Button */}
        <button
          onClick={handleDownloadAllZip}
          disabled={zipping}
          className="w-full flex items-center justify-center space-x-2 py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 disabled:from-gray-800 disabled:to-gray-800 text-white text-xs font-semibold shadow-lg shadow-emerald-950/20 hover:shadow-emerald-900/30 transition-all active:scale-[0.98] cursor-pointer"
        >
          <Download className="w-4 h-4 shrink-0 animate-bounce" />
          <div className="text-left">
            <div className="font-bold">سارا کوڈ ڈاؤن لوڈ کریں (ZIP)</div>
            <div className="text-[10px] text-emerald-100 font-normal">Download All Code as ZIP</div>
          </div>
          {zipping && <span className="text-[10px] animate-pulse">(Zipping...)</span>}
        </button>

        <div className="flex-1 overflow-y-auto bg-gray-950/60 border border-gray-800 rounded-xl p-2.5 space-y-1 max-h-[480px]">
          {pythonCodeFiles.map((file) => {
            const isSelected = file.name === selectedFile.name;
            return (
              <button
                key={file.name}
                onClick={() => {
                  setSelectedFile(file);
                  setCopied(false);
                }}
                className={`w-full flex items-start space-x-3 text-left p-3 rounded-lg transition-all ${
                  isSelected 
                    ? 'bg-indigo-600/15 border border-indigo-500/30 text-indigo-200' 
                    : 'hover:bg-gray-850 border border-transparent text-gray-300'
                }`}
              >
                <FileCode className={`w-5 h-5 mt-0.5 shrink-0 ${isSelected ? 'text-indigo-400' : 'text-gray-500'}`} />
                <div className="overflow-hidden">
                  <div className="font-mono text-xs font-semibold truncate">{file.name}</div>
                  <div className="text-[10px] text-gray-400 truncate mt-0.5">{file.path}</div>
                  <div className="text-[11px] text-gray-400 mt-1 line-clamp-2 leading-snug font-sans">
                    {file.description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Code Editor Mockup */}
      <div className="lg:col-span-8 flex flex-col bg-gray-950/80 border border-gray-800 rounded-xl overflow-hidden shadow-lg h-full">
        {/* Editor Tab bar */}
        <div className="bg-gray-900 px-4 py-2 flex items-center justify-between border-b border-gray-800 select-none">
          <div className="flex items-center space-x-2">
            <div className="flex space-x-1">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500/80"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/80"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-green-500/80"></span>
            </div>
            <span className="text-xs font-mono text-gray-400 pl-2 border-l border-gray-800">
              {selectedFile.path}
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleCopy}
              className="flex items-center space-x-1.5 px-2.5 py-1 text-[11px] bg-gray-850 hover:bg-gray-800 border border-gray-750 hover:border-gray-700 text-gray-300 rounded-lg transition-all active:scale-95"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Copied!</span>
                </>
              ) : (
                <>
                  <Clipboard className="w-3.5 h-3.5" />
                  <span>Copy Code</span>
                </>
              )}
            </button>
            <button
              onClick={handleDownload}
              title="Download Python File"
              className="p-1.5 bg-gray-850 hover:bg-gray-800 border border-gray-750 text-gray-300 rounded-lg transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Code Content */}
        <div className="flex-1 overflow-auto p-4 font-mono text-xs text-gray-300 leading-relaxed bg-black/40">
          <pre className="whitespace-pre overflow-x-auto select-text">
            <code>{selectedFile.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
