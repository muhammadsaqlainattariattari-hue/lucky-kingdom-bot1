import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  Smartphone, FileCode, Server, ShieldCheck, Sparkles, 
  Coins, Award, User, HelpCircle, Terminal as TermIcon,
  BookOpen, Heart, Github, Star, Settings, Download
} from 'lucide-react';
import { SimulatedUser, SQLiteLog, TerminalLog } from './types';
import TelegramSimulator from './components/TelegramSimulator';
import CodeExplorer from './components/CodeExplorer';
import DeployGuide from './components/DeployGuide';
import DatabaseConsole from './components/DatabaseConsole';
import { pythonCodeFiles } from './data/codeFiles';
import JSZip from 'jszip';

export default function App() {
  const [user, setUser] = useState<SimulatedUser>({
    id: 12345,
    username: 'royal_challenger',
    first_name: 'Explorer',
    coins: 500,
    xp: 0,
    level: 1,
    consecutive_days: 0,
    last_daily: null,
    is_admin: false,
    created_at: new Date().toLocaleDateString()
  });

  const [activeTab, setActiveTab] = useState<'code' | 'guide'>('code');
  const [sqlLogs, setSqlLogs] = useState<SQLiteLog[]>([]);
  const [terminalLogs, setTerminalLogs] = useState<TerminalLog[]>([]);

  // Load state from localStorage on mount
  useEffect(() => {
    const savedUser = localStorage.getItem('lucky_kingdom_user_v2');
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {
        // Fallback
      }
    }

    // Default boot-up console streams
    setTerminalLogs([
      {
        id: '1',
        type: 'INFO',
        message: 'MasterProcess: Starting Lucky Kingdom game bot engine...',
        timestamp: new Date().toLocaleTimeString()
      },
      {
        id: '2',
        type: 'INFO',
        message: 'Database: Connection established with lucky_kingdom.db SQLite instance.',
        timestamp: new Date().toLocaleTimeString()
      },
      {
        id: '3',
        type: 'DEBUG',
        message: 'aiogram: Router main chains successfully mapped. Pending updates deleted.',
        timestamp: new Date().toLocaleTimeString()
      },
      {
        id: '4',
        type: 'INFO',
        message: 'Polling: Listening to Telegram Server stream via BOT_TOKEN...',
        timestamp: new Date().toLocaleTimeString()
      }
    ]);
  }, []);

  // Save state on updates
  useEffect(() => {
    localStorage.setItem('lucky_kingdom_user_v2', JSON.stringify(user));
  }, [user]);

  // Log helpers
  const handleAddSqlLog = (log: SQLiteLog) => {
    setSqlLogs(prev => [...prev, log]);
  };

  const handleAddTermLog = (log: TerminalLog) => {
    setTerminalLogs(prev => [...prev, log]);
  };

  const handleClearLogs = () => {
    setSqlLogs([]);
    setTerminalLogs([]);
  };

  // Adjust User State directly via Sandbox Controllers
  const updateSandboxName = (val: string) => {
    setUser(prev => {
      const updated = { ...prev, first_name: val || 'Explorer' };
      handleAddSqlLog({
        id: Math.random().toString(),
        query: `UPDATE users SET first_name = '${val || 'Explorer'}' WHERE id = ${prev.id};`,
        timestamp: new Date().toLocaleTimeString(),
        status: 'SUCCESS',
        rowsAffected: 1
      });
      handleAddTermLog({
        id: Math.random().toString(),
        type: 'INFO',
        message: `Sandbox: Admin modified simulated profile first_name to "${val || 'Explorer'}"`,
        timestamp: new Date().toLocaleTimeString()
      });
      return updated;
    });
  };

  const updateSandboxCoins = (val: number) => {
    setUser(prev => {
      const updated = { ...prev, coins: val };
      handleAddSqlLog({
        id: Math.random().toString(),
        query: `UPDATE users SET coins = ${val} WHERE id = ${prev.id};`,
        timestamp: new Date().toLocaleTimeString(),
        status: 'SUCCESS',
        rowsAffected: 1
      });
      handleAddTermLog({
        id: Math.random().toString(),
        type: 'INFO',
        message: `Sandbox: Admin adjusted simulated treasury balance to ${val} coins`,
        timestamp: new Date().toLocaleTimeString()
      });
      return updated;
    });
  };

  const updateSandboxLevel = (val: number) => {
    setUser(prev => {
      const updated = { ...prev, level: Math.max(1, val), xp: 0 };
      handleAddSqlLog({
        id: Math.random().toString(),
        query: `UPDATE users SET level = ${Math.max(1, val)}, xp = 0 WHERE id = ${prev.id};`,
        timestamp: new Date().toLocaleTimeString(),
        status: 'SUCCESS',
        rowsAffected: 1
      });
      handleAddTermLog({
        id: Math.random().toString(),
        type: 'INFO',
        message: `Sandbox: Admin configured simulated level to Rank ${Math.max(1, val)}`,
        timestamp: new Date().toLocaleTimeString()
      });
      return updated;
    });
  };

  const toggleSandboxAdmin = () => {
    setUser(prev => {
      const updated = { ...prev, is_admin: !prev.is_admin };
      handleAddSqlLog({
        id: Math.random().toString(),
        query: `UPDATE users SET is_admin = ${!prev.is_admin ? 1 : 0} WHERE id = ${prev.id};`,
        timestamp: new Date().toLocaleTimeString(),
        status: 'SUCCESS',
        rowsAffected: 1
      });
      handleAddTermLog({
        id: Math.random().toString(),
        type: 'INFO',
        message: `Sandbox: Toggled admin credentials status to: ${!prev.is_admin ? 'GRANTED' : 'REVOKED'}`,
        timestamp: new Date().toLocaleTimeString()
      });
      return updated;
    });
  };

  const [zipping, setZipping] = useState(false);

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
      }
    } finally {
      setZipping(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060b13] text-gray-100 font-sans selection:bg-indigo-600 selection:text-white pb-12">
      {/* Decorative background glows */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-indigo-600/10 rounded-full blur-[100px] pointer-events-none select-none"></div>
      <div className="absolute top-1/3 right-1/4 w-96 h-96 bg-emerald-600/5 rounded-full blur-[120px] pointer-events-none select-none"></div>

      {/* Main Header Container */}
      <header className="border-b border-gray-800/80 bg-gray-950/45 backdrop-blur-md sticky top-0 z-40 px-6 py-4 select-none">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center space-x-3.5">
            <div className="w-11 h-11 bg-gradient-to-tr from-indigo-600 to-violet-500 rounded-xl flex items-center justify-center shadow-lg border border-indigo-500/30">
              <span className="text-xl">🏰</span>
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="font-display font-bold text-lg tracking-tight text-white">
                  Lucky Kingdom Bot
                </h1>
                <span className="text-[10px] font-mono px-2 py-0.5 bg-indigo-950 border border-indigo-500/30 text-indigo-400 rounded-full">
                  v1.4.0 (aiogram 3.x)
                </span>
              </div>
              <p className="text-xs text-gray-400 font-sans mt-0.5">
                Complete modular Python game bot & interactive live-testing workspace simulator
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <button
              onClick={handleDownloadAllZip}
              disabled={zipping}
              className="text-xs bg-emerald-600/90 hover:bg-emerald-500 active:scale-[0.97] transition-all text-white font-semibold px-3 py-1.5 rounded-lg border border-emerald-500/30 flex items-center space-x-1.5 shadow-md shadow-emerald-950/20 cursor-pointer disabled:bg-gray-800 disabled:text-gray-500"
            >
              <Download className={`w-3.5 h-3.5 ${zipping ? 'animate-spin' : 'animate-bounce'}`} />
              <span>{zipping ? 'Zipping...' : 'ڈاؤن لوڈ زپ (ZIP)'}</span>
            </button>
            <span className="text-gray-700">|</span>
            <a 
              href="#code-explorer-viewport"
              className="text-xs text-gray-400 hover:text-white transition-colors flex items-center space-x-1.5"
            >
              <FileCode className="w-4 h-4 text-indigo-400" />
              <span>Browse Source Code</span>
            </a>
            <span className="text-gray-700">|</span>
            <span className="text-xs text-emerald-400 flex items-center">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse mr-2"></span>
              Virtual SQLite Sandbox Connected
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 pt-8 grid grid-cols-1 xl:grid-cols-12 gap-8">
        
        {/* Left Column: Telegram Mobile Simulator & Console (xl: 5) */}
        <div className="xl:col-span-5 flex flex-col space-y-6">
          <div className="space-y-3 px-1 select-none">
            <h2 className="font-display font-semibold text-white text-base flex items-center space-x-2">
              <Smartphone className="w-4.5 h-4.5 text-indigo-400" />
              <span>Live Telegram Bot Sandbox</span>
            </h2>
            <p className="text-xs text-gray-400 leading-relaxed">
              Play with the fully simulated bot live! Interact using inline buttons, command fast tabs, or custom inputs to inspect reactions.
            </p>
          </div>

          {/* Interactive Phone mockup */}
          <TelegramSimulator 
            user={user} 
            setUser={setUser} 
            onAddSqlLog={handleAddSqlLog}
            onAddTermLog={handleAddTermLog}
          />

          {/* Real-time Query / Terminal Logs console */}
          <DatabaseConsole 
            sqlLogs={sqlLogs} 
            terminalLogs={terminalLogs} 
            onClearLogs={handleClearLogs}
          />
        </div>

        {/* Right Column: Codebase Browser, Guide, and Config panels (xl: 7) */}
        <div className="xl:col-span-7 flex flex-col space-y-6">
          
          {/* Quick Sandbox User State modifier widget */}
          <div className="bg-gray-950/60 border border-gray-800 p-5 rounded-2xl shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-gray-800 pb-3 select-none">
              <div className="flex items-center space-x-2.5">
                <Settings className="w-4.5 h-4.5 text-indigo-400" />
                <h3 className="font-display font-semibold text-xs text-gray-200">
                  Developer Sandbox Control Panel
                </h3>
              </div>
              <span className="text-[10px] font-mono text-gray-500 uppercase">
                Simulated User ID: {user.id}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[10px] font-mono text-gray-400 uppercase mb-1.5 select-none">
                  Player Name
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 w-4 h-4 text-gray-500" />
                  <input
                    type="text"
                    value={user.first_name}
                    onChange={(e) => updateSandboxName(e.target.value)}
                    className="w-full bg-gray-900 border border-gray-800 focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/60 rounded-xl pl-9 pr-3 py-1.5 text-xs text-gray-100 font-sans focus:outline-none transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono text-gray-400 uppercase mb-1.5 select-none">
                  Treasury Balance (Coins)
                </label>
                <div className="relative">
                  <Coins className="absolute left-3 top-2.5 w-4 h-4 text-gray-500" />
                  <input
                    type="number"
                    value={user.coins}
                    onChange={(e) => updateSandboxCoins(parseInt(e.target.value) || 0)}
                    className="w-full bg-gray-900 border border-gray-800 focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/60 rounded-xl pl-9 pr-3 py-1.5 text-xs text-gray-100 font-sans focus:outline-none transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono text-gray-400 uppercase mb-1.5 select-none">
                  Royal Level Rank
                </label>
                <div className="relative">
                  <Award className="absolute left-3 top-2.5 w-4 h-4 text-gray-500" />
                  <input
                    type="number"
                    min="1"
                    value={user.level}
                    onChange={(e) => updateSandboxLevel(parseInt(e.target.value) || 1)}
                    className="w-full bg-gray-900 border border-gray-800 focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/60 rounded-xl pl-9 pr-3 py-1.5 text-xs text-gray-100 font-sans focus:outline-none transition-all"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-t border-gray-800/65">
              <p className="text-[11px] text-gray-400 leading-normal max-w-sm font-sans select-none">
                Toggle credentials instantly! Ticking <b>"Admin Privileges"</b> grants access to the bot's secret <code>⚙️ Admin Panel</code> buttons.
              </p>
              
              <button
                onClick={toggleSandboxAdmin}
                className={`flex items-center space-x-2 px-4 py-2 border rounded-xl text-xs font-semibold select-none transition-all duration-200 ${
                  user.is_admin
                    ? 'bg-red-600/10 hover:bg-red-600/15 border-red-500/30 text-red-400'
                    : 'bg-gray-900 hover:bg-gray-850 border-gray-800 text-gray-400 hover:text-gray-200'
                }`}
              >
                <ShieldCheck className={`w-4 h-4 ${user.is_admin ? 'text-red-400 animate-pulse' : 'text-gray-500'}`} />
                <span>{user.is_admin ? 'Admin Access: ACTIVE' : 'Enable Admin Access'}</span>
              </button>
            </div>
          </div>

          {/* Main workspace panels */}
          <div className="flex-1 flex flex-col bg-gray-950/30 border border-gray-800/80 rounded-2xl overflow-hidden shadow-xl">
            {/* Header tab navigation */}
            <div className="bg-gray-950 border-b border-gray-800/80 px-6 py-4 flex items-center justify-between select-none">
              <div className="flex space-x-6">
                <button
                  onClick={() => setActiveTab('code')}
                  className={`font-display text-sm font-semibold tracking-tight transition-all relative pb-4 -mb-4 ${
                    activeTab === 'code' ? 'text-indigo-400' : 'text-gray-400 hover:text-gray-200'
                  }`}
                >
                  <span className="flex items-center space-x-2">
                    <FileCode className="w-4 h-4" />
                    <span>Python Source Code Files</span>
                  </span>
                  {activeTab === 'code' && (
                    <motion.div layoutId="tab-underline" className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500" />
                  )}
                </button>

                <button
                  onClick={() => setActiveTab('guide')}
                  className={`font-display text-sm font-semibold tracking-tight transition-all relative pb-4 -mb-4 ${
                    activeTab === 'guide' ? 'text-indigo-400' : 'text-gray-400 hover:text-gray-200'
                  }`}
                >
                  <span className="flex items-center space-x-2">
                    <BookOpen className="w-4 h-4" />
                    <span>Installation & Deploy Guide</span>
                  </span>
                  {activeTab === 'guide' && (
                    <motion.div layoutId="tab-underline" className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500" />
                  )}
                </button>
              </div>
              
              <span className="hidden sm:inline-block text-[10px] text-gray-500 font-mono">
                Tab: {activeTab.toUpperCase()} VIEW
              </span>
            </div>

            {/* Panel Viewports */}
            <div className="p-6">
              {activeTab === 'code' ? (
                <CodeExplorer />
              ) : (
                <DeployGuide />
              )}
            </div>
          </div>

        </div>
      </main>

      {/* Aesthetic Footer */}
      <footer className="max-w-7xl mx-auto px-6 pt-16 border-t border-gray-850 flex flex-col sm:flex-row items-center justify-between text-gray-500 text-xs select-none">
        <p className="flex items-center">
          Crafted with 
          <Heart className="w-3.5 h-3.5 text-red-500/85 mx-1 animate-pulse" /> 
          for Telegram game developers. Lucky Kingdom Bot Workspace.
        </p>
        <p className="mt-2 sm:mt-0 font-mono text-[10px] text-gray-650">
          React 19 • Tailwind CSS • aiogram 3.x • SQLite3
        </p>
      </footer>
    </div>
  );
}
