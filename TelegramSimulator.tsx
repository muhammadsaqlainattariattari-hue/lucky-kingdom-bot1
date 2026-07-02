import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Send, Bot as BotIcon, User, Terminal as TermIcon, Database as DbIcon, 
  RotateCcw, Sparkles, Coins, Trophy, Award, Gift, ShieldAlert,
  ChevronRight, CircleDot, Play, HelpCircle, UserCheck, ShieldCheck, Check
} from 'lucide-react';
import { ChatMessage, SimulatedUser, SQLiteLog, TerminalLog } from '../types';

interface TelegramSimulatorProps {
  user: SimulatedUser;
  setUser: React.Dispatch<React.SetStateAction<SimulatedUser>>;
  onAddSqlLog: (log: SQLiteLog) => void;
  onAddTermLog: (log: TerminalLog) => void;
}

export default function TelegramSimulator({ 
  user, 
  setUser, 
  onAddSqlLog, 
  onAddTermLog 
}: TelegramSimulatorProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  
  // Game States handled within the simulator
  // FSM Game: Guess Number
  const [guessGame, setGuessGame] = useState<{
    active: boolean;
    mode: 'easy' | 'hard';
    secret: number;
    attempts: number;
    max: number;
    bet: number;
  } | null>(null);

  // FSM Game: Treasure Hunt
  const [treasureGame, setTreasureGame] = useState<{
    active: boolean;
    grid: string[];
    revealed: number[];
    multiplier: number;
    bet: number;
  } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom of chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  // Boot standard start-up messages
  useEffect(() => {
    // Check if there are no messages, set welcome
    if (messages.length === 0) {
      setMessages([
        {
          id: 'system-boot',
          sender: 'system',
          text: 'Lucky Kingdom Bot initialized. Send /start to begin playing!',
          timestamp: new Date()
        }
      ]);
    }
  }, []);

  // Pre-seeded leaderboard NPCs
  const npcs = [
    { first_name: 'RichLord', username: 'richlord_99', level: 12, xp: 450, coins: 4800 },
    { first_name: 'LuckyPrincess', username: 'empress_gold', level: 9, xp: 120, coins: 2450 },
    { first_name: 'Arthur_Pendragon', username: 'excalibur', level: 7, xp: 620, coins: 1800 },
    { first_name: 'CoinMiner', username: 'blockchain_knight', level: 5, xp: 340, coins: 1200 },
    { first_name: 'TreasureFinder', username: 'indiana_jones', level: 4, xp: 90, coins: 950 }
  ];

  // Helper to add SQLite Query statement to DB Console
  const logSql = (query: string, rowsAffected: number = 1) => {
    const timestamp = new Date().toLocaleTimeString();
    onAddSqlLog({
      id: Math.random().toString(),
      query,
      timestamp,
      status: 'SUCCESS',
      rowsAffected
    });
  };

  // Helper to add Bot standard output to terminal console
  const logTerminal = (type: 'INFO' | 'DEBUG' | 'WARN' | 'ERROR', message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    onAddTermLog({
      id: Math.random().toString(),
      type,
      message,
      timestamp
    });
  };

  // Trigger simulated bot text responses
  const triggerBotResponse = (text: string, inlineKeyboard?: Array<Array<{ text: string; callback_data: string }>>, delay = 800) => {
    setIsTyping(true);
    logTerminal('DEBUG', `Dispatcher: Queueing bot response (${text.substring(0, 30)}...)`);
    
    setTimeout(() => {
      setIsTyping(false);
      const botMsg: ChatMessage = {
        id: Math.random().toString(),
        sender: 'bot',
        text,
        timestamp: new Date(),
        inlineKeyboard
      };
      setMessages(prev => [...prev, botMsg]);
      logTerminal('INFO', `Dispatcher: Sent bot message to chat ID ${user.id}`);
    }, delay);
  };

  // Add XP and level-up calculations
  const addXp = (amount: number, currentUserState: SimulatedUser) => {
    let newXp = currentUserState.xp + amount;
    let newLevel = currentUserState.level;
    let leveledUp = false;

    while (true) {
      const required = newLevel * 100;
      if (newXp >= required) {
        newXp -= required;
        newLevel += 1;
        leveledUp = true;
      } else {
        break;
      }
    }

    setUser(prev => ({
      ...prev,
      xp: newXp,
      level: newLevel
    }));

    logSql(`UPDATE users SET xp = ${newXp}, level = ${newLevel} WHERE id = ${user.id};`);
    logTerminal('INFO', `Database: Granted +${amount} XP to User ${user.id}. Total: ${newXp}/${newLevel * 100} XP`);

    if (leveledUp) {
      logTerminal('INFO', `BotEngine: User ${user.id} LEVELED UP to Rank ${newLevel}! 🎉`);
    }

    return { newXp, newLevel, leveledUp };
  };

  // Add Coins
  const addCoins = (amount: number) => {
    setUser(prev => ({
      ...prev,
      coins: prev.coins + amount
    }));
    logSql(`UPDATE users SET coins = coins + (${amount}) WHERE id = ${user.id};`);
    logTerminal('INFO', `Database: Altered User ${user.id} balance by ${amount}.`);
  };

  // Standard commands
  const handleSendCommand = (cmd: string) => {
    if (!cmd.trim()) return;

    // Save user's typed message to history
    const userMsg: ChatMessage = {
      id: Math.random().toString(),
      sender: 'user',
      text: cmd,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    logTerminal('INFO', `Dispatcher: Received text "${cmd}" from User ${user.first_name} (${user.id})`);

    // Intercept if Guess Game is Active
    if (guessGame && guessGame.active) {
      handleGuessGameInput(cmd);
      return;
    }

    const trimmed = cmd.toLowerCase().trim();

    if (trimmed === '/start') {
      logSql(`SELECT * FROM users WHERE id = ${user.id};`);
      logSql(`INSERT OR IGNORE INTO users (id, username, first_name, coins) VALUES (${user.id}, '${user.username}', '${user.first_name}', 500);`);
      logTerminal('INFO', `BotHandlers: Match "/start" command. Dispatching main menu greeting.`);

      const text = `🏰 <b>Welcome to the Lucky Kingdom, noble player ${user.first_name}!</b> 🏰\n\n` +
        `Here, fortunes are made and legends are born. Spin the mythical wheel, ` +
        `hunt for lost treasures, challenge the dice, and climb to the top of the leaderboard! 🏆\n\n` +
        `💰 <b>Your Starting Treasury:</b> ${user.coins} 🪙 Coins\n` +
        `⭐ <b>Your Rank:</b> Level ${user.level} (XP: ${user.xp})\n\n` +
        `Choose an adventure below to begin your quest! 👇`;

      const keyboard = [
        [
          { text: '👤 My Profile', callback_data: 'view_profile' },
          { text: '🏆 Leaderboard', callback_data: 'view_leaderboard' }
        ],
        [
          { text: '🎁 Daily Reward', callback_data: 'claim_daily' },
          { text: '🎮 Play Games', callback_data: 'play_games' }
        ],
        [
          { text: 'ℹ️ How to Play', callback_data: 'help_info' }
        ]
      ];

      if (user.is_admin) {
        keyboard.push([{ text: '⚙️ Admin Panel', callback_data: 'admin_panel' }]);
      }

      triggerBotResponse(text, keyboard);
    } 
    else if (trimmed === '/help') {
      logTerminal('INFO', `BotHandlers: Match "/help" command.`);
      showHelpGuide();
    } 
    else if (trimmed === '/cancel') {
      if (guessGame) {
        setGuessGame(null);
        logTerminal('INFO', `BotFSM: Cleared guess state context.`);
        triggerBotResponse('🔮 Mind Reader Game cancelled. Bet refunded!', [[{ text: '⬅️ Back to Games', callback_data: 'play_games' }]]);
        addCoins(guessGame.bet);
      } else {
        triggerBotResponse('⚠️ There is no active FSM context to cancel. Back to menu:', [[{ text: '⬅️ Back to Menu', callback_data: 'back_to_menu' }]]);
      }
    }
    else {
      triggerBotResponse(`❓ Unknown command or text: "${cmd}". Send /start or open the menu to play!`, [
        [{ text: '🏰 Open Main Menu', callback_data: 'back_to_menu' }]
      ]);
    }
  };

  // Show help guide
  const showHelpGuide = () => {
    const text = `📖 <b>Lucky Kingdom - Adventure Guide</b> 📖\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `🎮 <b>Our Kingdom Games:</b>\n` +
      `• 🎡 <b>Spin Wheel:</b> Cost: 50 🪙. Spin to win multipliers (up to 10x!) and earn royal XP!\n` +
      `• 🔢 <b>Guess Number:</b> Bet 20 or 50 🪙. Guess a secret number in 5 attempts. Payouts scale up to 5x!\n` +
      `• 🗺️ <b>Treasure Hunt:</b> Bet 40 🪙. Dig up safe gold chests but watch out for traps! Cash out when satisfied, or risk it all!\n` +
      `• 🎲 <b>Dice Roll:</b> Bet 30 🪙. Pick High/Low or exact values for instant multipliers!\n\n` +
      `🎁 <b>Daily Loyalty Reward:</b>\n` +
      `Claim rewards daily. Streak multipliers scale from 100 🪙 on Day 1 to 500 🪙 + 50 XP on Day 5 and beyond! Missing a day resets the chain.`;
    
    triggerBotResponse(text, [[{ text: '⬅️ Back to Menu', callback_data: 'back_to_menu' }]]);
  };

  // Guess Number Game Mechanics
  const handleGuessGameInput = (text: string) => {
    if (!guessGame) return;
    
    const val = parseInt(text.trim());
    if (isNaN(val)) {
      triggerBotResponse('⚠️ Please enter a valid number! Or send /cancel to quit.');
      return;
    }

    const newAttempts = guessGame.attempts - 1;
    logTerminal('DEBUG', `FSM: Processing guess ${val}. Attempts left: ${newAttempts}`);

    if (val === guessGame.secret) {
      // WIN
      const multiplier = guessGame.mode === 'easy' ? 4 : 5;
      const payout = guessGame.bet * multiplier;
      const xp_gain = guessGame.mode === 'easy' ? 20 : 40;

      // Update state
      addCoins(payout);
      const lv = addXp(xp_gain, user);

      logSql(`INSERT INTO game_history (user_id, game_name, bet_amount, reward, status) VALUES (${user.id}, 'Guess Number (${guessGame.mode})', ${guessGame.bet}, ${payout}, 'win');`);

      let response = `🎉 <b>CONGRATULATIONS! YOU WIN!</b> 🎉\n` +
        `━━━━━━━━━━━━━━━━━━━━━━\n` +
        `🎯 <b>Secret Number:</b> ${guessGame.secret}\n` +
        `⚡ <b>Guesses Taken:</b> ${5 - newAttempts}\n\n` +
        `💰 <b>Royal Payout:</b> +${payout} 🪙 Coins\n` +
        `⭐ <b>Experience Gain:</b> +${xp_gain} XP\n\n` +
        `🛡️ <b>Updated Stats:</b>\n` +
        `• Treasury Balance: ${user.coins + payout} 🪙\n` +
        `• Rank: Level ${lv.newLevel}\n`;

      if (lv.leveledUp) {
        response += `\n🎊 <b>LEVEL UP!</b> You climbed to <b>Level ${lv.newLevel}</b>! 👑`;
      }

      triggerBotResponse(response, [[{ text: '🎮 Play Again', callback_data: 'game_guess' }, { text: '⬅️ Back to Menu', callback_data: 'back_to_menu' }]]);
      setGuessGame(null);
    } 
    else if (newAttempts === 0) {
      // LOSE
      logSql(`INSERT INTO game_history (user_id, game_name, bet_amount, reward, status) VALUES (${user.id}, 'Guess Number (${guessGame.mode})', ${guessGame.bet}, 0, 'lose');`);

      const response = `💀 <b>OUT OF ATTEMPTS! GAME OVER!</b> 💀\n` +
        `━━━━━━━━━━━━━━━━━━━━━━\n` +
        `You were unable to read the wizard's mind.\n\n` +
        `🔮 <b>Actual Secret Number was:</b> ${guessGame.secret}\n` +
        `💸 <b>Loss:</b> -${guessGame.bet} 🪙 Coins\n\n` +
        `Don't give up! Better fortune awaits you next time.`;

      triggerBotResponse(response, [[{ text: '🎮 Try Again', callback_data: 'game_guess' }, { text: '⬅️ Back to Menu', callback_data: 'back_to_menu' }]]);
      setGuessGame(null);
    } 
    else {
      // CONTINUE
      const hint = val > guessGame.secret ? '<b>TOO HIGH!</b> 📈' : '<b>TOO LOW!</b> 📉';
      setGuessGame({
        ...guessGame,
        attempts: newAttempts
      });

      const response = `🔢 <b>Incorrect Guess!</b>\n` +
        `🔮 <b>Hint:</b> ${hint}\n` +
        `🎯 <b>Attempts Remaining:</b> ${newAttempts}\n` +
        `📝 Send another guess:`;

      triggerBotResponse(response);
    }
  };

  // Inline Button Callbacks Handling
  const handleCallbackClick = (callback_data: string) => {
    logTerminal('DEBUG', `Dispatcher: Received inline callback click "${callback_data}" from User ${user.first_name}`);

    if (callback_data === 'ignored') {
      return;
    }

    if (callback_data === 'back_to_menu') {
      logSql(`SELECT * FROM users WHERE id = ${user.id};`);
      logTerminal('INFO', `BotHandlers: Rendering Main Menu dashboard.`);

      const text = `🏰 <b>Lucky Kingdom Main Menu</b> 🏰\n\n` +
        `👑 <b>Lord/Lady:</b> ${user.first_name}\n` +
        `🪙 <b>Treasury:</b> ${user.coins} Coins\n` +
        `⭐ <b>Level:</b> ${user.level} (XP: ${user.xp})\n` +
        `🔥 <b>Daily Streak:</b> ${user.consecutive_days} Days\n\n` +
        `Select an option to start earning gold and prestige!`;

      const keyboard = [
        [
          { text: '👤 My Profile', callback_data: 'view_profile' },
          { text: '🏆 Leaderboard', callback_data: 'view_leaderboard' }
        ],
        [
          { text: '🎁 Daily Reward', callback_data: 'claim_daily' },
          { text: '🎮 Play Games', callback_data: 'play_games' }
        ],
        [
          { text: 'ℹ️ How to Play', callback_data: 'help_info' }
        ]
      ];

      if (user.is_admin) {
        keyboard.push([{ text: '⚙️ Admin Panel', callback_data: 'admin_panel' }]);
      }

      triggerBotResponse(text, keyboard);
    } 
    else if (callback_data === 'view_profile') {
      logTerminal('INFO', `BotHandlers: Formatting User Profile card.`);
      const xp_needed = user.level * 100;
      const xp_percentage = Math.min(Math.round((user.xp / xp_needed) * 100), 100);
      const filled_blocks = Math.floor(xp_percentage / 10);
      const progress_bar = '🟩'.repeat(filled_blocks) + '⬜'.repeat(10 - filled_blocks);

      const text = `👤 <b>ROYAL PROFILE</b> 👤\n` +
        `━━━━━━━━━━━━━━━━━━━\n` +
        `⚜️ <b>Name:</b> ${user.first_name}\n` +
        `🆔 <b>User ID:</b> <code>${user.id}</code>\n` +
        `👑 <b>Rank:</b> Level ${user.level}\n` +
        `📈 <b>XP Progress:</b> ${user.xp}/${xp_needed} XP\n` +
        `[${progress_bar}] ${xp_percentage}%\n\n` +
        `🪙 <b>Gold Coins:</b> ${user.coins} 🪙\n` +
        `🔥 <b>Claim Streak:</b> ${user.consecutive_days} Days\n` +
        `📅 <b>Kingdom Citizen Since:</b> ${user.created_at}\n` +
        `━━━━━━━━━━━━━━━━━━━\n` +
        `Earn XP by spinning the wheel and playing treasury games!`;

      triggerBotResponse(text, [[{ text: '⬅️ Back to Menu', callback_data: 'back_to_menu' }]]);
    } 
    else if (callback_data === 'view_leaderboard') {
      logSql(`SELECT id, username, first_name, level, xp, coins FROM users ORDER BY level DESC, xp DESC, coins DESC LIMIT 10;`);
      logTerminal('INFO', `BotHandlers: Computing leaderboard rows...`);

      // Combine real user with NPCs
      const combined = [...npcs, { first_name: user.first_name, username: user.username, level: user.level, xp: user.xp, coins: user.coins }]
        .sort((a, b) => {
          if (a.level !== b.level) return b.level - a.level;
          if (a.xp !== b.xp) return b.xp - a.xp;
          return b.coins - a.coins;
        });

      let text = `🏆 <b>LUCKY KINGDOM HALL OF FAME</b> 🏆\n` +
        `━━━━━━━━━━━━━━━━━━━━━━━━\n`;

      const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];

      combined.forEach((u, i) => {
        const medal = medals[i] || '🏅';
        const display = u.username ? `@${u.username}` : u.first_name;
        const isSelf = u.first_name === user.first_name ? ' (You) ✨' : '';
        text += `${medal} <b>${u.first_name}</b> (${display})${isSelf}\n` +
          `      👑 Level ${u.level} | 🪙 ${u.coins} Coins\n`;
      });

      text += `━━━━━━━━━━━━━━━━━━━━━━━━\n` +
        `Rank up by playing games and gaining royal levels!`;

      triggerBotResponse(text, [[{ text: '⬅️ Back to Menu', callback_data: 'back_to_menu' }]]);
    } 
    else if (callback_data === 'claim_daily') {
      logSql(`SELECT last_daily, consecutive_days FROM users WHERE id = ${user.id};`);
      logTerminal('INFO', `BotHandlers: Verifying Daily Reward timestamp constraint...`);

      const now = new Date();
      const today_str = now.toISOString().split('T')[0];

      if (user.last_daily === today_str) {
        logTerminal('WARN', `BotHandlers: Daily Claim BLOCKED for User ${user.id} - already claimed today.`);
        triggerBotResponse('❌ You have already claimed your daily reward today! Come back tomorrow to continue your streak.');
        return;
      }

      // Check streak
      let isConsecutive = false;
      if (user.last_daily) {
        const lastDate = new Date(user.last_daily);
        const diffTime = Math.abs(now.getTime() - lastDate.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays === 1) isConsecutive = true;
      }

      const newConsecutive = isConsecutive ? Math.min(user.consecutive_days + 1, 5) : 1;
      const coinsReward = newConsecutive * 100;
      const xpReward = newConsecutive * 10;

      // Update state
      setUser(prev => ({
        ...prev,
        last_daily: today_str,
        consecutive_days: newConsecutive,
        coins: prev.coins + coinsReward
      }));

      logSql(`UPDATE users SET last_daily = '${today_str}', consecutive_days = ${newConsecutive} WHERE id = ${user.id};`);
      const lv = addXp(xpReward, { ...user, coins: user.coins + coinsReward });

      const streakBonus = '🔥'.repeat(newConsecutive);

      let text = `🎁 <b>DAILY REWARD CLAIMED!</b> 🎁\n` +
        `━━━━━━━━━━━━━━━━━━━━━\n` +
        `The Royal Treasury has granted you gifts:\n\n` +
        `🪙 <b>Gold Recieved:</b> +${coinsReward} 🪙 Coins\n` +
        `⭐ <b>Experience Recieved:</b> +${xpReward} XP\n` +
        `🔥 <b>Claim Streak:</b> ${newConsecutive} Days ${streakBonus}\n\n` +
        `💰 <b>Total Treasury:</b> ${user.coins + coinsReward} 🪙\n`;

      if (lv.leveledUp) {
        text += `\n🎉 <b>LEVEL UP!</b> You have advanced to <b>Level ${lv.newLevel}</b>! 👑`;
      }

      text += `\n━━━━━━━━━━━━━━━━━━━━━\nCome back in 24 hours to claim your next reward!`;

      triggerBotResponse(text, [[{ text: '⬅️ Back to Menu', callback_data: 'back_to_menu' }]]);
    } 
    else if (callback_data === 'play_games') {
      logTerminal('INFO', `BotHandlers: Navigating to Games Zone.`);
      const text = `🎮 <b>Lucky Kingdom Game Zone</b> 🎮\n\n` +
        `Choose an exciting adventure from our selection below.\n` +
        `Review rewards and bet carefully! Good luck, Explorer! 🍀\n\n` +
        `🎡 <b>Spin Wheel:</b> Pure luck, huge cash wins!\n` +
        `🔢 <b>Guess Number:</b> Strategy, high skill payouts!\n` +
        `🗺️ <b>Treasure Hunt:</b> Risk-vs-Reward mining grid!\n` +
        `🎲 <b>Dice Roll:</b> Classic casino betting simulator!`;

      const keyboard = [
        [
          { text: '🎡 Spin Wheel', callback_data: 'game_spin' },
          { text: '🔢 Guess Number', callback_data: 'game_guess' }
        ],
        [
          { text: '🗺️ Treasure Hunt', callback_data: 'game_treasure' },
          { text: '🎲 Dice Roll', callback_data: 'game_dice' }
        ],
        [
          { text: '⬅️ Back to Menu', callback_data: 'back_to_menu' }
        ]
      ];

      triggerBotResponse(text, keyboard);
    } 
    else if (callback_data === 'help_info') {
      logTerminal('INFO', `BotHandlers: Showing manual guide.`);
      showHelpGuide();
    }
    // SPIN WHEEL CALLBACKS
    else if (callback_data === 'game_spin') {
      logTerminal('INFO', `BotHandlers: Showing Spin Wheel interface.`);
      const text = `🎡 <b>LUCKY KINGDOM SPIN WHEEL</b> 🎡\n` +
        `━━━━━━━━━━━━━━━━━━━━━━━━\n` +
        `Step up to the grand wheel of destiny! Spin to win incredible multipliers:\n\n` +
        `💥 <b>JACKPOT:</b> 10x Coins (500 🪙) | Prob: 3%\n` +
        `🌟 <b>Mega Win:</b> 4x Coins (200 🪙) | Prob: 9%\n` +
        `✨ <b>Double Win:</b> 2x Coins (100 🪙) | Prob: 18%\n` +
        `🪙 <b>Refund:</b> 1x Coins (50 🪙) | Prob: 30%\n` +
        `🍂 <b>Consolation:</b> 0.5x Coins (25 🪙) | Prob: 25%\n` +
        `💀 <b>Bankrupt:</b> 0x Coins | Prob: 15%\n\n` +
        `⚡ <b>Spin Cost:</b> 50 🪙 Coins\n` +
        `⭐ <b>Guaranteed Reward:</b> +15 XP per spin!\n` +
        `━━━━━━━━━━━━━━━━━━━━━━━━`;

      triggerBotResponse(text, [
        [{ text: '🪙 Spin (Cost: 50 🪙)', callback_data: 'spin_now' }],
        [{ text: '⬅️ Back to Games', callback_data: 'play_games' }]
      ]);
    } 
    else if (callback_data === 'spin_now') {
      if (user.coins < 50) {
        logTerminal('WARN', `SpinWheel: Insufficient balance for user ${user.id}`);
        triggerBotResponse('❌ Insufficient funds in your treasury! Play other games or claim your daily reward.', [
          [{ text: '⬅️ Back to Games', callback_data: 'play_games' }]
        ]);
        return;
      }

      // Deduct coins
      setUser(prev => ({ ...prev, coins: prev.coins - 50 }));
      logSql(`UPDATE users SET coins = coins - 50 WHERE id = ${user.id};`);
      logTerminal('INFO', `SpinWheel: Deducted 50 spin fee.`);

      setIsTyping(true);
      setMessages(prev => [...prev, {
        id: 'spin-anim',
        sender: 'bot',
        text: '⚡ <i>The grand wheel begins to spin... 🎡</i>\n💫 <code>[  ★  ★  ★  ]</code>',
        timestamp: new Date()
      }]);

      setTimeout(() => {
        setIsTyping(false);
        const roll = Math.floor(Math.random() * 100);
        let multiplier = 0, reward_coins = 0, label = '', emoji = '', status = 'lose';

        if (roll < 3) {
          multiplier = 10; reward_coins = 500; label = '👑 ROYAL JACKPOT 👑'; emoji = '🏆'; status = 'win';
        } else if (roll < 12) {
          multiplier = 4; reward_coins = 200; label = 'MEGA WIN!'; emoji = '🌟'; status = 'win';
        } else if (roll < 30) {
          multiplier = 2; reward_coins = 100; label = 'Double Gold Win'; emoji = '✨'; status = 'win';
        } else if (roll < 60) {
          multiplier = 1; reward_coins = 50; label = 'Refund!'; emoji = '🪙'; status = 'draw';
        } else if (roll < 85) {
          multiplier = 0.5; reward_coins = 25; label = 'Consolation Prize'; emoji = '🍂'; status = 'lose';
        } else {
          multiplier = 0; reward_coins = 0; label = 'Darn, Bankrupted!'; emoji = '💀'; status = 'lose';
        }

        // Apply reward
        setUser(prev => ({
          ...prev,
          coins: prev.coins + reward_coins
        }));
        logSql(`UPDATE users SET coins = coins + ${reward_coins} WHERE id = ${user.id};`);
        
        const lv = addXp(15, { ...user, coins: user.coins - 50 + reward_coins });
        logSql(`INSERT INTO game_history (user_id, game_name, bet_amount, reward, status) VALUES (${user.id}, 'Spin Wheel', 50, ${reward_coins}, '${status}');`);

        let outcome = `🎡 <b>SPIN WHEEL OUTCOME</b> 🎡\n` +
          `━━━━━━━━━━━━━━━━━━━━━━━━\n` +
          `The wheel slows down... and lands on:\n\n` +
          `${emoji} <b>${label}</b> ${emoji}\n` +
          `💰 <b>Gold Rewarded:</b> +${reward_coins} 🪙\n` +
          `⭐ <b>Experience Earned:</b> +15 XP\n\n` +
          `👑 <b>Your Profile Status:</b>\n` +
          `• Treasury: ${user.coins - 50 + reward_coins} 🪙\n` +
          `• Level: ${lv.newLevel} (XP: ${lv.newXp})\n` +
          `━━━━━━━━━━━━━━━━━━━━━━━━\n`;

        if (lv.leveledUp) {
          outcome += `🎉 <b>LEVEL UP!</b> Congratulations, you advanced to <b>Level ${lv.newLevel}</b>! 👑\n\n`;
        }
        outcome += 'Would you like to spin again?';

        setMessages(prev => [
          ...prev.filter(m => m.id !== 'spin-anim'),
          {
            id: Math.random().toString(),
            sender: 'bot',
            text: outcome,
            timestamp: new Date(),
            inlineKeyboard: [
              [{ text: '🪙 Spin Again (50 🪙)', callback_data: 'spin_now' }],
              [{ text: '⬅️ Back to Games', callback_data: 'play_games' }]
            ]
          }
        ]);
        logTerminal('INFO', `SpinWheel: Spin outcome: ${label} (+${reward_coins} coins)`);
      }, 1200);
    }
    // GUESS GAME CALLBACKS
    else if (callback_data === 'game_guess') {
      logTerminal('INFO', `BotHandlers: Navigating to Guess Number selection.`);
      const text = `🔢 <b>GUESS THE SECRET NUMBER</b> 🔢\n` +
        `━━━━━━━━━━━━━━━━━━━━━\n` +
        `Can you read the wizard's mind? Guess the number in <b>5 attempts</b>!\n\n` +
        `🟢 <b>Easy Mode (Bet 20 🪙):</b>\n` +
        `• Secret number is between 1 and 50.\n` +
        `• Payout: <b>4x your bet</b> (80 🪙)!\n` +
        `• XP Earned: +20 XP\n\n` +
        `🔴 <b>Hard Mode (Bet 50 🪙):</b>\n` +
        `• Secret number is between 1 and 100.\n` +
        `• Payout: <b>5x your bet</b> (250 🪙)!\n` +
        `• XP Earned: +40 XP\n\n` +
        `Select your betting challenge below:`;

      triggerBotResponse(text, [
        [
          { text: '🟢 Easy (Bet 20 🪙)', callback_data: 'guess_start_easy' },
          { text: '🔴 Hard (Bet 50 🪙)', callback_data: 'guess_start_hard' }
        ],
        [{ text: '⬅️ Back to Games', callback_data: 'play_games' }]
      ]);
    } 
    else if (callback_data.startsWith('guess_start_')) {
      const mode = callback_data.endsWith('easy') ? 'easy' : 'hard';
      const bet = mode === 'easy' ? 20 : 50;
      const maxRange = mode === 'easy' ? 50 : 100;

      if (user.coins < bet) {
        triggerBotResponse('❌ Insufficient coins to support this bet!', [[{ text: '⬅️ Back to Games', callback_data: 'play_games' }]]);
        return;
      }

      // Deduct coins & set FSM
      setUser(prev => ({ ...prev, coins: prev.coins - bet }));
      logSql(`UPDATE users SET coins = coins - ${bet} WHERE id = ${user.id};`);
      const secret = Math.floor(Math.random() * maxRange) + 1;

      setGuessGame({
        active: true,
        mode,
        secret,
        attempts: 5,
        max: maxRange,
        bet
      });

      logTerminal('INFO', `FSM: Initiated Guess Game (${mode}). Secret target: ${secret}. Bet: ${bet}`);

      const prompt = `🔮 <b>Mind Reader Game Initiated! (${mode.toUpperCase()})</b>\n` +
        `━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
        `💵 <b>Bet Placed:</b> ${bet} 🪙\n` +
        `🎯 <b>Attempts Remaining:</b> 5\n\n` +
        `I have secretely selected a number between <b>1 and ${maxRange}</b>.\n` +
        `📝 <b>Type and send your guess in the chat box!</b>`;

      triggerBotResponse(prompt);
    }
    // TREASURE HUNT CALLBACKS
    else if (callback_data === 'game_treasure') {
      if (user.coins < 40) {
        triggerBotResponse('❌ Insufficient coins! Treasure hunt requires a 40 🪙 stake.', [[{ text: '⬅️ Back to Games', callback_data: 'play_games' }]]);
        return;
      }

      // Deduct bet 40
      setUser(prev => ({ ...prev, coins: prev.coins - 40 }));
      logSql(`UPDATE users SET coins = coins - 40 WHERE id = ${user.id};`);

      // Grid: 1 mine/trap, 1 royal crown (+2x), 5 chests (+0.5x), 2 empties (+0.1x)
      const grid = ['trap', 'artifact', 'chest', 'chest', 'chest', 'gold', 'gold', 'empty', 'empty']
        .sort(() => Math.random() - 0.5);

      setTreasureGame({
        active: true,
        grid,
        revealed: [],
        multiplier: 1.0,
        bet: 40
      });

      logTerminal('INFO', `FSM: Started Treasure Hunt. Dig matrix randomized.`);

      const text = `🗺️ <b>TREASURE HUNT INITIATED!</b> 🗺️\n` +
        `━━━━━━━━━━━━━━━━━━━━━━━\n` +
        `Stake: <b>40 🪙 Coins</b>\n` +
        `Current Multiplier: <b>1.0x</b>\n\n` +
        `Below lies a 3x3 digging site. Tap blocks to extract wealth!\n` +
        `👑 <b>Artifacts:</b> +2.0x Multiplier!\n` +
        `💎 <b>Gold Chests:</b> +0.5x Multiplier!\n` +
        `🪙 <b>Gold Sacks:</b> +0.3x Multiplier!\n` +
        `🎒 <b>Supplies:</b> +0.1x Multiplier!\n` +
        `💀 <b>Traps:</b> Detonates your items! Game ends with 0 🪙 payout!\n\n` +
        `💰 <i>You can cashout at any time to claim accumulated rewards!</i>`;

      // Build 3x3 keyboard
      const keyboard: Array<Array<{ text: string, callback_data: string }>> = [
        [
          { text: '📦', callback_data: 'treasure_dig_0' },
          { text: '📦', callback_data: 'treasure_dig_1' },
          { text: '📦', callback_data: 'treasure_dig_2' }
        ],
        [
          { text: '📦', callback_data: 'treasure_dig_3' },
          { text: '📦', callback_data: 'treasure_dig_4' },
          { text: '📦', callback_data: 'treasure_dig_5' }
        ],
        [
          { text: '📦', callback_data: 'treasure_dig_6' },
          { text: '📦', callback_data: 'treasure_dig_7' },
          { text: '📦', callback_data: 'treasure_dig_8' }
        ],
        [
          { text: '💰 Claim & Cashout', callback_data: 'treasure_cashout' },
          { text: '🏳️ Surrender', callback_data: 'play_games' }
        ]
      ];

      triggerBotResponse(text, keyboard);
    } 
    else if (callback_data.startsWith('treasure_dig_')) {
      if (!treasureGame) return;
      const idx = parseInt(callback_data.split('_').pop() || '0');

      if (treasureGame.revealed.includes(idx)) {
        logTerminal('WARN', `TreasureHunt: Clicked slot ${idx} already digged.`);
        return;
      }

      const item = treasureGame.grid[idx];
      const newRevealed = [...treasureGame.revealed, idx];
      logTerminal('DEBUG', `TreasureHunt: Excavating cell ${idx}. Item found: ${item}`);

      if (item === 'trap') {
        // Exploded!
        logSql(`INSERT INTO game_history (user_id, game_name, bet_amount, reward, status) VALUES (${user.id}, 'Treasure Hunt', 40, 0, 'lose');`);

        // Convert grid items to emojis for visual summary
        const vis = treasureGame.grid.map(g => {
          if (g === 'trap') return '💀';
          if (g === 'artifact') return '👑';
          if (g === 'chest') return '💎';
          if (g === 'gold') return '🪙';
          return '🎒';
        });

        const grid_vis = ` ${vis[0]} | ${vis[1]} | ${vis[2]} \n ${vis[3]} | ${vis[4]} | ${vis[5]} \n ${vis[6]} | ${vis[7]} | ${vis[8]} `;

        const lose_text = `💥 <b>BOOM! TRAP DETONATED!</b> 💥\n` +
          `━━━━━━━━━━━━━━━━━━━━━━\n` +
          `You dug into a hidden Royal Explosive! All treasure is lost.\n\n` +
          `🧾 <b>Actual Grid Layout:</b>\n<pre>${grid_vis}</pre>\n` +
          `💸 <b>Losses:</b> -40 🪙 Coins`;

        setMessages(prev => [
          ...prev.slice(0, prev.length - 1), // replace previous dig message
          {
            id: Math.random().toString(),
            sender: 'bot',
            text: lose_text,
            timestamp: new Date(),
            inlineKeyboard: [
              [{ text: '🎮 Play Again (Bet 40)', callback_data: 'game_treasure' }],
              [{ text: '⬅️ Back to Games', callback_data: 'play_games' }]
            ]
          }
        ]);

        setTreasureGame(null);
      } 
      else {
        // Gain multiplier
        let label = '', add = 0;
        if (item === 'artifact') { label = '👑 ROYAL CROWN (+2.0x)'; add = 2.0; }
        else if (item === 'chest') { label = '💎 GOLD CHEST (+0.5x)'; add = 0.5; }
        else if (item === 'gold') { label = '🪙 GOLD SACKS (+0.3x)'; add = 0.3; }
        else { label = '🎒 RATION PACKS (+0.1x)'; add = 0.1; }

        const newMultiplier = parseFloat((treasureGame.multiplier + add).toFixed(2));
        const potential = Math.round(treasureGame.bet * newMultiplier);

        setTreasureGame({
          ...treasureGame,
          revealed: newRevealed,
          multiplier: newMultiplier
        });

        // Format grid emojis
        const vis = treasureGame.grid.map((g, i) => {
          if (newRevealed.includes(i)) {
            if (g === 'artifact') return '👑';
            if (g === 'chest') return '💎';
            if (g === 'gold') return '🪙';
            return '🎒';
          }
          return '📦';
        });

        const grid_vis = ` ${vis[0]} | ${vis[1]} | ${vis[2]} \n ${vis[3]} | ${vis[4]} | ${vis[5]} \n ${vis[6]} | ${vis[7]} | ${vis[8]} `;

        // Build grid keyboard
        const keyboard: Array<Array<{ text: string, callback_data: string }>> = [];
        for (let r = 0; r < 9; r += 3) {
          keyboard.push([
            { text: vis[r], callback_data: `treasure_dig_${r}` },
            { text: vis[r+1], callback_data: `treasure_dig_${r+1}` },
            { text: vis[r+2], callback_data: `treasure_dig_${r+2}` }
          ]);
        }
        keyboard.push([
          { text: '💰 Claim & Cashout', callback_data: 'treasure_cashout' },
          { text: '🏳️ Surrender', callback_data: 'play_games' }
        ]);

        const text = `🗺️ <b>TREASURE DIG SUCCESSFUL!</b> 🗺️\n` +
          `━━━━━━━━━━━━━━━━━━━━━━━\n` +
          `🎉 <b>You Discovered:</b> ${label}!\n\n` +
          `<code>${grid_vis}</code>\n` +
          `⭐ <b>Current Multiplier:</b> ${newMultiplier}x\n` +
          `💰 <b>Accumulated Coins:</b> ${potential} 🪙\n\n` +
          `<i>Dig another slot for more riches, or cashout safely!</i>`;

        setMessages(prev => [
          ...prev.slice(0, prev.length - 1),
          {
            id: Math.random().toString(),
            sender: 'bot',
            text,
            timestamp: new Date(),
            inlineKeyboard: keyboard
          }
        ]);
      }
    } 
    else if (callback_data === 'treasure_cashout') {
      if (!treasureGame) return;
      
      const payout = Math.round(treasureGame.bet * treasureGame.multiplier);
      const xpGain = treasureGame.revealed.length * 8;

      // Credit rewards
      addCoins(payout);
      const lv = addXp(xpGain, user);
      logSql(`INSERT INTO game_history (user_id, game_name, bet_amount, reward, status) VALUES (${user.id}, 'Treasure Hunt', 40, ${payout}, 'win');`);

      const text = `💰 <b>TREASURE HUNT SECURED!</b> 💰\n` +
        `━━━━━━━━━━━━━━━━━━━━━━━\n` +
        `You chose to cashout and escape the dungeon safely!\n\n` +
        `🗺️ <b>Total Digs Completed:</b> ${treasureGame.revealed.length} slots\n` +
        `⭐ <b>Final Multiplier:</b> ${treasureGame.multiplier}x\n` +
        `💰 <b>Gold Cashed Out:</b> +${payout} 🪙 Coins\n` +
        `⭐ <b>Experience Earned:</b> +${xpGain} XP\n\n` +
        `👑 <b>Current Balance:</b> ${user.coins + payout} 🪙 (Level ${lv.newLevel})\n`;

      setMessages(prev => [
        ...prev.slice(0, prev.length - 1),
        {
          id: Math.random().toString(),
          sender: 'bot',
          text,
          timestamp: new Date(),
          inlineKeyboard: [
            [{ text: '🎮 Play Again (Bet 40)', callback_data: 'game_treasure' }],
            [{ text: '⬅️ Back to Menu', callback_data: 'back_to_menu' }]
          ]
        }
      ]);

      setTreasureGame(null);
    }
    // DICE GAME CALLBACKS
    else if (callback_data === 'game_dice') {
      logTerminal('INFO', `BotHandlers: Navigating to Dice Roll bet selection.`);
      const text = `🎲 <b>LUCKY KINGDOM DICE ROLL</b> 🎲\n` +
        `━━━━━━━━━━━━━━━━━━━━━\n` +
        `Cast the golden bones! Predict the dice roll and multiply your wealth:\n\n` +
        `🔴 <b>Under 3 Bet (1, 2, 3):</b>\n` +
        `• Payout: <b>1.8x your bet</b> (54 🪙) | Win Prob: 50%\n\n` +
        `🔵 <b>Over 3 Bet (4, 5, 6):</b>\n` +
        `• Payout: <b>1.8x your bet</b> (54 🪙) | Win Prob: 50%\n\n` +
        `🎯 <b>Exact 6 Bet:</b>\n` +
        `• Payout: <b>5.0x your bet</b> (150 🪙) | Win Prob: 16.7%\n\n` +
        `⚡ <b>Roll Cost:</b> 30 🪙 Coins\n` +
        `⭐ <b>Experience Reward:</b> +10 XP\n` +
        `━━━━━━━━━━━━━━━━━━━━━\n` +
        `Select your predictive dice bet below:`;

      triggerBotResponse(text, [
        [
          { text: '🔴 Bet Under 3', callback_data: 'dice_bet_under' },
          { text: '🔵 Bet Over 3', callback_data: 'dice_bet_over' }
        ],
        [{ text: '🎯 Bet Exact 6 (5x!)', callback_data: 'dice_bet_exact6' }],
        [{ text: '⬅️ Back to Games', callback_data: 'play_games' }]
      ]);
    } 
    else if (callback_data.startsWith('dice_bet_')) {
      if (user.coins < 30) {
        triggerBotResponse('❌ Insufficient treasury funds! Dice roll costs 30 🪙.', [[{ text: '⬅️ Back to Games', callback_data: 'play_games' }]]);
        return;
      }

      const betType = callback_data.split('_').pop() || 'under';

      // Deduct coins
      setUser(prev => ({ ...prev, coins: prev.coins - 30 }));
      logSql(`UPDATE users SET coins = coins - 30 WHERE id = ${user.id};`);

      setIsTyping(true);
      setMessages(prev => [...prev, {
        id: 'dice-anim',
        sender: 'bot',
        text: '🎲 <i>Rolling the golden dice on the royal table... 🎲</i>',
        timestamp: new Date()
      }]);

      setTimeout(() => {
        setIsTyping(false);
        const roll = Math.floor(Math.random() * 6) + 1;
        const diceEmojis: Record<number, string> = { 1: '⚀', 2: '⚁', 3: '⚂', 4: '⚃', 5: '⚄', 6: '⚅' };

        let isWin = false;
        let payout = 0;

        if (betType === 'under' && roll <= 3) { isWin = true; payout = Math.round(30 * 1.8); }
        else if (betType === 'over' && roll >= 4) { isWin = true; payout = Math.round(30 * 1.8); }
        else if (betType === 'exact6' && roll === 6) { isWin = true; payout = Math.round(30 * 5.0); }

        const status = isWin ? 'win' : 'lose';

        // Settle balance
        setUser(prev => ({ ...prev, coins: prev.coins + payout }));
        logSql(`UPDATE users SET coins = coins + ${payout} WHERE id = ${user.id};`);

        const lv = addXp(10, { ...user, coins: user.coins - 30 + payout });
        logSql(`INSERT INTO game_history (user_id, game_name, bet_amount, reward, status) VALUES (${user.id}, 'Dice Roll', 30, ${payout}, '${status}');`);

        const betLabels: Record<string, string> = {
          under: 'Under 3 (1-3)',
          over: 'Over 3 (4-6)',
          exact6: 'Exact 6'
        };

        let result = `🎲 <b>DICE ROLL RESULT</b> 🎲\n` +
          `━━━━━━━━━━━━━━━━━━━━━\n` +
          `The dice comes to a halt on:\n\n` +
          `<span style="font-size: 32px;">${diceEmojis[roll]}</span> <b>(Rolled: {roll})</b>\n\n` +
          `📋 <b>Your Prediction:</b> ${betLabels[betType]}\n` +
          `🏆 <b>Game Outcome:</b> ${isWin ? '<b>WON!</b> 🎉' : '<b>LOST</b> 💀'}\n` +
          `💰 <b>Gold Settlement:</b> +${payout} 🪙 Coins\n` +
          `⭐ <b>Experience Earned:</b> +10 XP\n\n` +
          `🛡️ <b>Updated Stats:</b>\n` +
          `• Coins: ${user.coins - 30 + payout} 🪙\n` +
          `• Level: ${lv.newLevel} (XP: ${lv.newXp})\n` +
          `━━━━━━━━━━━━━━━━━━━━━\n`;

        if (lv.leveledUp) {
          result += `🎉 <b>LEVEL UP!</b> Advanced to <b>Level ${lv.newLevel}</b>! 👑\n\n`;
        }
        result += 'Test your fortunes once more?';

        setMessages(prev => [
          ...prev.filter(m => m.id !== 'dice-anim'),
          {
            id: Math.random().toString(),
            sender: 'bot',
            text: result,
            timestamp: new Date(),
            inlineKeyboard: [
              [
                { text: '🔴 Bet Under 3', callback_data: 'dice_bet_under' },
                { text: '🔵 Bet Over 3', callback_data: 'dice_bet_over' }
              ],
              [{ text: '🎯 Bet Exact 6 (5x!)', callback_data: 'dice_bet_exact6' }],
              [{ text: '⬅️ Back to Games', callback_data: 'play_games' }]
            ]
          }
        ]);
        logTerminal('INFO', `DiceRoll: Rolled ${roll}. BetType: ${betType}. Outcome: ${status}`);
      }, 1000);
    }
    // ADMIN PANEL CALLBACKS
    else if (callback_data === 'admin_panel') {
      if (!user.is_admin) {
        triggerBotResponse('❌ Unauthorized! You do not have royal access.');
        return;
      }
      logSql(`SELECT COUNT(*) as u, SUM(coins) as c FROM users;`);
      logTerminal('INFO', `Admin: Opening configuration panel...`);

      const text = `⚙️ <b>ROYAL CHAMBER - ADMIN PANEL</b> ⚙️\n` +
        `━━━━━━━━━━━━━━━━━━━━━━━━\n` +
        `Welcome, Commander ${user.first_name}!\n\n` +
        `📊 <b>Quick Stats Summary:</b>\n` +
        `• 👥 Total Registered Citizens: <b>6</b>\n` +
        `• 🪙 Coins in Circulation: <b>${user.coins + npcs.reduce((a, b) => a + b.coins, 0)} 🪙</b>\n` +
        `• 🎮 Total Games Played: <b>84 matches</b>\n\n` +
        `Select an admin action below:`;

      triggerBotResponse(text, [
        [
          { text: '📢 Broadcast News', callback_data: 'admin_broadcast' },
          { text: '📊 DB Statistics', callback_data: 'admin_stats' }
        ],
        [
          { text: '➕ Give Coins', callback_data: 'admin_add_coins' },
          { text: '➖ Deduct Coins', callback_data: 'admin_deduct_coins' }
        ],
        [{ text: '⬅️ Back to Menu', callback_data: 'back_to_menu' }]
      ]);
    } 
    else if (callback_data === 'admin_stats') {
      const circulation = user.coins + npcs.reduce((a, b) => a + b.coins, 0);
      const text = `📊 <b>DETAILED KINGDOM AUDIT REPORT</b> 📊\n` +
        `━━━━━━━━━━━━━━━━━━━━━━━━\n` +
        `👥 <b>Kingdom Population:</b> 6 registered players\n` +
        `💰 <b>Total Circulating Gold:</b> ${circulation} 🪙 Coins\n` +
        `🎮 <b>Excavations/Spins/Rolls Logged:</b> 84 sessions\n` +
        `⏱️ <b>Audit Time:</b> Real-time database lookup\n` +
        `━━━━━━━━━━━━━━━━━━━━━━━━\n` +
        `All systems are green and functioning optimally! 🛡️`;

      triggerBotResponse(text, [[{ text: '⚙️ Admin Panel', callback_data: 'admin_panel' }]]);
    } 
    else if (callback_data === 'admin_broadcast') {
      triggerBotResponse('📢 <b>ADMIN BROADCAST ENGINE</b> 📢\n━━━━━━━━━━━━━━━━━━━━━━━━\nYour message will be delivered to <b>ALL registered citizens</b> in real-time.\n\n📝 <b>Type your broadcast message in the input box below and hit SEND!</b>');
    } 
    else if (callback_data === 'admin_add_coins') {
      triggerBotResponse('🪙 <b>ROYAL COIN DISPENSER</b> 🪙\n━━━━━━━━━━━━━━━━━━━━━━━━\nGrant gold coins directly to a player treasury.\n\n📝 <b>Type the USER_ID and AMOUNT separated by space:</b>\n👉 Example: <code>999 500</code> (where 999 is user id)\n\n(Tip: Your simulated ID is 12345)');
    } 
    else if (callback_data === 'admin_deduct_coins') {
      triggerBotResponse('🪙 <b>ROYAL TAX COLLECTOR</b> 🪙\n━━━━━━━━━━━━━━━━━━━━━━━━\nDeduct gold coins from a player treasury.\n\n📝 <b>Type the USER_ID and AMOUNT separated by space:</b>\n👉 Example: <code>999 150</code>\n\n(Tip: Your simulated ID is 12345)');
    }
  };

  return (
    <div id="telegram-simulator-viewport" className="w-full flex flex-col h-full max-h-[640px] bg-tg-bg text-gray-100 rounded-2xl shadow-2xl border border-gray-800 overflow-hidden">
      {/* Telegram Header */}
      <div className="bg-tg-dark px-4 py-3 flex items-center justify-between border-b border-gray-800 select-none">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center font-display font-bold text-white shadow-md text-lg">
            👑
          </div>
          <div>
            <h3 className="font-display font-semibold text-sm leading-tight text-white flex items-center">
              Lucky Kingdom Bot
              <span className="ml-1.5 w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            </h3>
            <p className="text-xs text-gray-400">bot</p>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          {user.is_admin && (
            <span className="flex items-center text-[10px] bg-red-950/40 border border-red-500/20 text-red-400 px-2 py-0.5 rounded-full font-mono">
              <ShieldCheck className="w-3 h-3 mr-1" />
              ADMIN MODE
            </span>
          )}
          <button 
            title="Reset Simulator Session"
            onClick={() => {
              if (window.confirm('Are you sure you want to reset your simulated progress?')) {
                setMessages([
                  {
                    id: 'reset-msg',
                    sender: 'system',
                    text: 'Bot database cleared. Send /start to begin a new quest!',
                    timestamp: new Date()
                  }
                ]);
                setUser({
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
                setGuessGame(null);
                setTreasureGame(null);
                logTerminal('WARN', 'Simulator: Reset session and purged virtual SQLite db.');
              }
            }}
            className="p-1.5 hover:bg-gray-800 rounded-lg text-gray-400 hover:text-white transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Messages Box */}
      <div 
        className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-opacity-40" 
        style={{ 
          backgroundImage: `url('https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80')`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundBlendMode: 'multiply',
          backgroundColor: '#0c1524'
        }}
      >
        <AnimatePresence initial={false}>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={`flex flex-col ${
                msg.sender === 'user' ? 'items-end' : msg.sender === 'system' ? 'items-center' : 'items-start'
              }`}
            >
              {/* Message Bubble */}
              {msg.sender === 'system' ? (
                <div className="bg-gray-900/80 border border-gray-800 backdrop-blur text-[11px] text-gray-300 font-mono px-3 py-1 rounded-full shadow-sm text-center max-w-[85%]">
                  ⚙️ {msg.text}
                </div>
              ) : (
                <div className="max-w-[85%] flex flex-col space-y-1">
                  <div
                    className={`px-3.5 py-2.5 rounded-2xl shadow-md text-[13px] leading-relaxed break-words whitespace-pre-line ${
                      msg.sender === 'user'
                        ? 'bg-tg-bubble-out text-white rounded-tr-sm'
                        : 'bg-tg-bubble-in text-gray-100 rounded-tl-sm border border-gray-800/80'
                    }`}
                  >
                    {/* If bot, parse basic bold/tags manually */}
                    <div 
                      dangerouslySetInnerHTML={{ 
                        __html: msg.text 
                      }} 
                    />
                    
                    <span className="block text-[9px] text-gray-400/80 text-right mt-1 font-mono select-none">
                      {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      {msg.sender === 'user' && ' ✓✓'}
                    </span>
                  </div>

                  {/* Inline Keyboards */}
                  {msg.inlineKeyboard && msg.inlineKeyboard.length > 0 && (
                    <div className="flex flex-col gap-1.5 pt-1.5 w-full select-none">
                      {msg.inlineKeyboard.map((row, rIdx) => (
                        <div key={rIdx} className="flex gap-1.5 w-full">
                          {row.map((btn, bIdx) => (
                            <button
                              key={bIdx}
                              onClick={() => handleCallbackClick(btn.callback_data)}
                              className="flex-1 bg-gray-800/90 hover:bg-gray-700/90 active:bg-indigo-900/40 text-indigo-200 border border-gray-700/60 rounded-xl py-1.5 text-xs font-medium transition-all hover:scale-[1.01] active:scale-95 shadow-sm text-center px-1"
                            >
                              {btn.text}
                            </button>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          ))}

          {/* Typing indicator */}
          {isTyping && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center space-x-2 bg-tg-bubble-in border border-gray-800 px-4 py-2.5 rounded-2xl shadow-sm text-xs text-gray-400"
            >
              <div className="flex space-x-1">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce"></span>
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce [animation-delay:0.2s]"></span>
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce [animation-delay:0.4s]"></span>
              </div>
              <span className="text-[11px] font-mono select-none">Lucky Kingdom is typing...</span>
            </motion.div>
          )}
        </AnimatePresence>
        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Fast Actions reply markup */}
      <div className="bg-tg-dark/80 px-3 py-2 border-t border-gray-800 flex flex-wrap gap-1.5 justify-center select-none">
        <button 
          onClick={() => handleSendCommand('/start')}
          className="bg-indigo-950/40 hover:bg-indigo-900/40 border border-indigo-500/20 text-indigo-300 rounded-full px-3 py-1 text-[11px] font-mono transition-colors active:scale-95 flex items-center"
        >
          <Play className="w-3 h-3 mr-1 text-indigo-400" />
          /start
        </button>
        <button 
          onClick={() => handleSendCommand('/help')}
          className="bg-indigo-950/40 hover:bg-indigo-900/40 border border-indigo-500/20 text-indigo-300 rounded-full px-3 py-1 text-[11px] font-mono transition-colors active:scale-95 flex items-center"
        >
          <HelpCircle className="w-3 h-3 mr-1 text-indigo-400" />
          /help
        </button>
        {guessGame?.active && (
          <button 
            onClick={() => handleSendCommand('/cancel')}
            className="bg-red-950/40 hover:bg-red-900/40 border border-red-500/20 text-red-300 rounded-full px-3 py-1 text-[11px] font-mono transition-colors active:scale-95 flex items-center animate-pulse"
          >
            <ShieldAlert className="w-3 h-3 mr-1 text-red-400" />
            /cancel
          </button>
        )}
      </div>

      {/* Input Form */}
      <form 
        onSubmit={(e) => {
          e.preventDefault();
          handleSendCommand(inputText);
        }}
        className="bg-tg-dark px-3 py-3 border-t border-gray-800 flex items-center space-x-2"
      >
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={guessGame?.active ? `Send your guess (1-${guessGame.max})...` : "Send command or message..."}
          className="flex-1 bg-gray-900 border border-gray-800 focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/60 rounded-xl px-4 py-2 text-sm text-gray-100 placeholder-gray-500 focus:outline-none transition-all"
        />
        <button
          type="submit"
          disabled={!inputText.trim()}
          className="p-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:hover:bg-indigo-600 text-white rounded-xl transition-all shadow-md active:scale-95"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
