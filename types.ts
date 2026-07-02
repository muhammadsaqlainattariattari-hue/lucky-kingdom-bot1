export interface SimulatedUser {
  id: number;
  username: string;
  first_name: string;
  coins: number;
  xp: number;
  level: number;
  consecutive_days: number;
  last_daily: string | null;
  is_admin: boolean;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'bot' | 'system';
  text: string;
  timestamp: Date;
  isDice?: boolean;
  diceValue?: number;
  inlineKeyboard?: Array<Array<{ text: string; callback_data: string }>>;
  gameType?: 'spin' | 'guess' | 'treasure' | 'dice';
  gameData?: any;
}

export interface SQLiteLog {
  id: string;
  query: string;
  timestamp: string;
  status: 'SUCCESS' | 'ERROR';
  rowsAffected: number;
}

export interface TerminalLog {
  id: string;
  type: 'INFO' | 'DEBUG' | 'WARN' | 'ERROR';
  message: string;
  timestamp: string;
}

export interface PythonCodeFile {
  name: string;
  path: string;
  language: string;
  description: string;
  content: string;
}
