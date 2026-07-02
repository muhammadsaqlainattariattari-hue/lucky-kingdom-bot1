import React, { useEffect, useRef, useState } from 'react';
import { SQLiteLog, TerminalLog } from '../types';
import { Terminal as TermIcon, Database as DbIcon, Trash2, ArrowDownCircle } from 'lucide-react';

interface DatabaseConsoleProps {
  sqlLogs: SQLiteLog[];
  terminalLogs: TerminalLog[];
  onClearLogs: () => void;
}

export default function DatabaseConsole({ 
  sqlLogs, 
  terminalLogs, 
  onClearLogs 
}: DatabaseConsoleProps) {
  const [activeTab, setActiveTab] = useState<'terminal' | 'sql'>('terminal');
  const termEndRef = useRef<HTMLDivElement>(null);
  const sqlEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeTab === 'terminal') {
      termEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    } else {
      sqlEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [sqlLogs, terminalLogs, activeTab]);

  return (
    <div id="database-console-viewport" className="bg-gray-950 border border-gray-800 rounded-2xl flex flex-col h-[280px] overflow-hidden shadow-xl select-text">
      {/* Console Tab Selector */}
      <div className="bg-gray-900 border-b border-gray-800 px-4 py-2 flex items-center justify-between select-none">
        <div className="flex space-x-2">
          <button
            onClick={() => setActiveTab('terminal')}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-mono transition-all ${
              activeTab === 'terminal'
                ? 'bg-indigo-600/10 border border-indigo-500/25 text-indigo-400 font-semibold'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <TermIcon className="w-3.5 h-3.5" />
            <span>Bot Terminal Console</span>
          </button>
          
          <button
            onClick={() => setActiveTab('sql')}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-mono transition-all ${
              activeTab === 'sql'
                ? 'bg-emerald-600/10 border border-emerald-500/25 text-emerald-400 font-semibold'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <DbIcon className="w-3.5 h-3.5" />
            <span>SQLite Execution Logs</span>
            {sqlLogs.length > 0 && (
              <span className="bg-emerald-950/60 text-emerald-400 text-[9px] px-1.5 py-0.2 rounded-full border border-emerald-500/30">
                {sqlLogs.length}
              </span>
            )}
          </button>
        </div>

        <button
          onClick={onClearLogs}
          title="Clear Console History"
          className="p-1 text-gray-500 hover:text-red-400 hover:bg-gray-800 rounded-md transition-all active:scale-95"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Console Output Screen */}
      <div className="flex-1 overflow-y-auto p-4 font-mono text-[11px] leading-relaxed bg-black/35 select-text">
        {activeTab === 'terminal' ? (
          <div className="space-y-1.5">
            {terminalLogs.length === 0 ? (
              <div className="text-gray-500 italic select-none">No bot processes logged. Start interacting with the Telegram Simulator above to view terminal streams...</div>
            ) : (
              terminalLogs.map((log) => {
                const colors = {
                  INFO: 'text-sky-400',
                  DEBUG: 'text-purple-400',
                  WARN: 'text-yellow-500',
                  ERROR: 'text-red-400'
                };
                return (
                  <div key={log.id} className="flex space-x-2 hover:bg-white/[0.02] py-0.5 px-1 rounded transition-colors">
                    <span className="text-gray-500">[{log.timestamp}]</span>
                    <span className={`${colors[log.type]} font-bold shrink-0`}>[{log.type}]</span>
                    <span className="text-gray-300 break-all">{log.message}</span>
                  </div>
                );
              })
            )}
            <div ref={termEndRef} />
          </div>
        ) : (
          <div className="space-y-2">
            {sqlLogs.length === 0 ? (
              <div className="text-gray-500 italic select-none">No SQLite queries executed. Registers, coin changes, claims, or games will trigger real SQLite queries logged here...</div>
            ) : (
              sqlLogs.map((log) => (
                <div key={log.id} className="border-l-2 border-emerald-500/30 pl-3 py-1 space-y-0.5 hover:bg-white/[0.02] transition-colors rounded-r">
                  <div className="flex items-center space-x-2 text-[9px] text-gray-500 select-none">
                    <span>{log.timestamp}</span>
                    <span>•</span>
                    <span className="text-emerald-500 font-bold">STATUS: {log.status}</span>
                    <span>•</span>
                    <span>Rows Affected: {log.rowsAffected}</span>
                  </div>
                  <div className="text-emerald-400 font-semibold text-xs break-all selection:bg-emerald-950">
                    {log.query}
                  </div>
                </div>
              ))
            )}
            <div ref={sqlEndRef} />
          </div>
        )}
      </div>
    </div>
  );
}
