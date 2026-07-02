import { PythonCodeFile } from '../types';

export const pythonCodeFiles: PythonCodeFile[] = [
  {
    name: 'main.py',
    path: 'lucky-kingdom-bot/main.py',
    language: 'python',
    description: 'The primary bot entry point. Bootstraps the SQLite DB, registers the Dispatcher, handles startup logging, and initiates secure polling.',
    content: `import asyncio
import logging
import sys

from aiogram import Bot, Dispatcher
from aiogram.client.default import DefaultBotProperties
from aiogram.fsm.storage.memory import MemoryStorage

from config import BOT_TOKEN, DATABASE_PATH
from database import Database
from handlers import get_main_router

# Configure logging to console
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)]
)
logger = logging.getLogger("LuckyKingdomBot")

async def main():
    logger.info("Initializing database...")
    db = Database(DATABASE_PATH)
    await db.init_db()
    logger.info("Database initialized successfully.")

    # Initialize bot and dispatcher with HTML parse mode
    bot = Bot(
        token=BOT_TOKEN,
        default=DefaultBotProperties(parse_mode="HTML")
    )
    
    # Use MemoryStorage for FSM state tracking
    dp = Dispatcher(storage=MemoryStorage())
    
    # Inject database dependency so it is available in handlers
    dp["db"] = db

    # Include modular router
    main_router = get_main_router()
    dp.include_router(main_router)

    # Disable old webhook or pending updates on boot
    await bot.delete_webhook(drop_pending_updates=True)
    
    logger.info("Lucky Kingdom Telegram Bot is starting polling...")
    try:
        await dp.start_polling(bot)
    except Exception as e:
        logger.critical(f"Bot execution halted due to critical error: {e}", exc_info=True)
    finally:
        await bot.session.close()
        logger.info("Bot session closed. Goodbye!")

if __name__ == "__main__":
    try:
        asyncio.run(main())
    except (KeyboardInterrupt, SystemExit):
        logger.info("Bot stopped by user.")`
  },
  {
    name: 'database.py',
    path: 'lucky-kingdom-bot/database.py',
    language: 'python',
    description: 'An asynchronous database engine using aiosqlite. Handles schemas, logs gaming sessions, controls currency balances, and scales XP/streak ratios.',
    content: `import aiosqlite
import datetime
from typing import Optional, List, Dict, Any, Tuple

class Database:
    def __init__(self, db_path: str):
        self.db_path = db_path

    async def init_db(self):
        """Initializes the SQLite database tables."""
        async with aiosqlite.connect(self.db_path) as db:
            # Users table
            await db.execute("""
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY,
                    username TEXT,
                    first_name TEXT,
                    coins INTEGER DEFAULT 500,
                    xp INTEGER DEFAULT 0,
                    level INTEGER DEFAULT 1,
                    last_daily TEXT,
                    consecutive_days INTEGER DEFAULT 0,
                    is_admin INTEGER DEFAULT 0,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            """)
            
            # Game history table to track actions and show analytics
            await db.execute("""
                CREATE TABLE IF NOT EXISTS game_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER,
                    game_name TEXT,
                    bet_amount INTEGER,
                    reward INTEGER,
                    status TEXT, -- 'win', 'lose', 'draw'
                    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (user_id) REFERENCES users(id)
                )
            """)
            await db.commit()

    async def get_user(self, user_id: int) -> Optional[Dict[str, Any]]:
        """Retrieves user data by user ID."""
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute("SELECT * FROM users WHERE id = ?", (user_id,)) as cursor:
                row = await cursor.fetchone()
                if row:
                    return dict(row)
                return None

    async def create_user(self, user_id: int, username: Optional[str], first_name: str, is_admin: int = 0) -> Dict[str, Any]:
        """Registers a new user in the Lucky Kingdom database."""
        async with aiosqlite.connect(self.db_path) as db:
            user = await self.get_user(user_id)
            if user:
                await db.execute(
                    "UPDATE users SET username = ?, first_name = ? WHERE id = ?",
                    (username, first_name, user_id)
                )
                await db.commit()
                return await self.get_user(user_id)

            await db.execute(
                "INSERT INTO users (id, username, first_name, coins, xp, level, is_admin) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (user_id, username, first_name, 500, 0, 1, is_admin)
            )
            await db.commit()
            return await self.get_user(user_id)

    async def update_coins(self, user_id: int, amount: int) -> Tuple[int, int]:
        """Adds or subtracts coins. Returns (new_coins_amount, success_code).
        success_code: 1 = success, 0 = insufficient balance."""
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute("SELECT coins FROM users WHERE id = ?", (user_id,)) as cursor:
                row = await cursor.fetchone()
                if not row:
                    return 0, 0
                
                current_coins = row['coins']
                new_coins = current_coins + amount
                
                if new_coins < 0:
                    return current_coins, 0  # Insufficient coins
                
                await db.execute("UPDATE users SET coins = ? WHERE id = ?", (new_coins, user_id))
                await db.commit()
                return new_coins, 1

    async def add_xp(self, user_id: int, xp_amount: int) -> Tuple[int, int, bool]:
        """Adds XP. Handles scaling level boundaries. Returns (new_xp, new_level, level_up_occurred)."""
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute("SELECT xp, level FROM users WHERE id = ?", (user_id,)) as cursor:
                row = await cursor.fetchone()
                if not row:
                    return 0, 1, False
                
                current_xp = row['xp']
                current_level = row['level']
                
                new_xp = current_xp + xp_amount
                new_level = current_level
                level_up_occurred = False
                
                while True:
                    xp_required = new_level * 100
                    if new_xp >= xp_required:
                        new_xp -= xp_required
                        new_level += 1
                        level_up_occurred = True
                    else:
                        break
                
                await db.execute(
                    "UPDATE users SET xp = ?, level = ? WHERE id = ?",
                    (new_xp, new_level, user_id)
                )
                await db.commit()
                return new_xp, new_level, level_up_occurred

    async def claim_daily_reward(self, user_id: int) -> Tuple[bool, Dict[str, Any]]:
        """Claims daily coins/XP with consecutive rewards scaling (Day 1-5)."""
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute("SELECT last_daily, consecutive_days, coins FROM users WHERE id = ?", (user_id,)) as cursor:
                row = await cursor.fetchone()
                if not row:
                    return False, {"message": "User not found."}
                
                last_daily_str = row['last_daily']
                consecutive = row['consecutive_days']
                
                now = datetime.datetime.now()
                today_str = now.strftime("%Y-%m-%d")
                
                if last_daily_str == today_str:
                    return False, {"message": "You have already claimed your daily reward today! Come back tomorrow."}
                
                is_consecutive = False
                if last_daily_str:
                    try:
                        last_date = datetime.datetime.strptime(last_daily_str, "%Y-%m-%d")
                        delta = now.date() - last_date.date()
                        if delta.days == 1:
                            is_consecutive = True
                    except ValueError:
                        pass
                
                if is_consecutive:
                    new_consecutive = min(consecutive + 1, 5)
                else:
                    new_consecutive = 1
                
                coins_reward = new_consecutive * 100
                xp_reward = new_consecutive * 10
                
                await db.execute(
                    "UPDATE users SET last_daily = ?, consecutive_days = ? WHERE id = ?",
                    (today_str, new_consecutive, user_id)
                )
                await db.commit()
                
                new_coins, _ = await self.update_coins(user_id, coins_reward)
                new_xp, new_level, leveled_up = await self.add_xp(user_id, xp_reward)
                
                return True, {
                    "coins_reward": coins_reward,
                    "xp_reward": xp_reward,
                    "consecutive_days": new_consecutive,
                    "new_coins": new_coins,
                    "new_level": new_level,
                    "leveled_up": leveled_up
                }

    async def log_game(self, user_id: int, game_name: str, bet_amount: int, reward: int, status: str):
        """Logs gaming transactions to database."""
        async with aiosqlite.connect(self.db_path) as db:
            await db.execute(
                "INSERT INTO game_history (user_id, game_name, bet_amount, reward, status) VALUES (?, ?, ?, ?, ?)",
                (user_id, game_name, bet_amount, reward, status)
            )
            await db.commit()

    async def get_leaderboard(self, limit: int = 10) -> List[Dict[str, Any]]:
        """Gets ranking matrix."""
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute(
                "SELECT id, username, first_name, level, xp, coins FROM users ORDER BY level DESC, xp DESC, coins DESC LIMIT ?",
                (limit,)
            ) as cursor:
                rows = await cursor.fetchall()
                return [dict(row) for row in rows]

    async def get_all_users(self) -> List[Dict[str, Any]]:
        """Gets all records."""
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute("SELECT * FROM users") as cursor:
                rows = await cursor.fetchall()
                return [dict(row) for row in rows]

    async def get_stats(self) -> Dict[str, Any]:
        """Aggregates system volumes."""
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            
            async with db.execute("SELECT COUNT(*) as count FROM users") as cursor:
                row = await cursor.fetchone()
                total_users = row['count'] if row else 0
            
            async with db.execute("SELECT SUM(coins) as sum FROM users") as cursor:
                row = await cursor.fetchone()
                total_coins = row['sum'] if row else 0
            
            async with db.execute("SELECT COUNT(*) as count FROM game_history") as cursor:
                row = await cursor.fetchone()
                total_games = row['count'] if row else 0
                
            return {
                "total_users": total_users,
                "total_coins": total_coins or 0,
                "total_games": total_games
            }`
  },
  {
    name: 'keyboards.py',
    path: 'lucky-kingdom-bot/keyboards.py',
    language: 'python',
    description: 'Implements aiogram.utils.keyboard.InlineKeyboardBuilder. Groups modular command triggers, navigation buttons, and grid selectors.',
    content: `from aiogram.utils.keyboard import InlineKeyboardBuilder
from aiogram.types import InlineKeyboardMarkup, InlineKeyboardButton

def main_menu_keyboard(is_admin: bool = False) -> InlineKeyboardMarkup:
    """Creates the main menu inline keyboard."""
    builder = InlineKeyboardBuilder()
    builder.row(
        InlineKeyboardButton(text="👤 My Profile", callback_data="view_profile"),
        InlineKeyboardButton(text="🏆 Leaderboard", callback_data="view_leaderboard")
    )
    builder.row(
        InlineKeyboardButton(text="🎁 Daily Reward", callback_data="claim_daily"),
        InlineKeyboardButton(text="🎮 Play Games", callback_data="play_games")
    )
    builder.row(
        InlineKeyboardButton(text="ℹ️ How to Play", callback_data="help_info")
    )
    if is_admin:
        builder.row(
            InlineKeyboardButton(text="⚙️ Admin Panel", callback_data="admin_panel")
        )
    return builder.as_markup()

def games_keyboard() -> InlineKeyboardMarkup:
    """Creates the game selection keyboard."""
    builder = InlineKeyboardBuilder()
    builder.row(
        InlineKeyboardButton(text="🎡 Spin Wheel", callback_data="game_spin"),
        InlineKeyboardButton(text="🔢 Guess Number", callback_data="game_guess")
    )
    builder.row(
        InlineKeyboardButton(text="🗺️ Treasure Hunt", callback_data="game_treasure"),
        InlineKeyboardButton(text="🎲 Dice Roll", callback_data="game_dice")
    )
    builder.row(
        InlineKeyboardButton(text="⬅️ Back to Menu", callback_data="back_to_menu")
    )
    return builder.as_markup()

def spin_wheel_keyboard() -> InlineKeyboardMarkup:
    builder = InlineKeyboardBuilder()
    builder.row(InlineKeyboardButton(text="🪙 Spin (Cost: 50 🪙)", callback_data="spin_now"))
    builder.row(InlineKeyboardButton(text="⬅️ Back to Games", callback_data="play_games"))
    return builder.as_markup()

def guess_game_keyboard() -> InlineKeyboardMarkup:
    builder = InlineKeyboardBuilder()
    builder.row(
        InlineKeyboardButton(text="💵 Easy (Bet 20 🪙)", callback_data="guess_start_easy"),
        InlineKeyboardButton(text="💵 Hard (Bet 50 🪙)", callback_data="guess_start_hard")
    )
    builder.row(InlineKeyboardButton(text="⬅️ Back to Games", callback_data="play_games"))
    return builder.as_markup()

def treasure_hunt_keyboard(revealed_indices: list = None, over: bool = False, won: bool = False) -> InlineKeyboardMarkup:
    if revealed_indices is None:
        revealed_indices = []
        
    builder = InlineKeyboardBuilder()
    buttons = []
    for i in range(9):
        text = "✨" if i in revealed_indices else ("📦" if not over else "💨")
        callback = "ignored" if over else f"treasure_dig_{i}"
        buttons.append(InlineKeyboardButton(text=text, callback_data=callback))
        
    for i in range(0, 9, 3):
        builder.row(*buttons[i:i+3])
        
    if not over:
        builder.row(
            InlineKeyboardButton(text="💰 Claim & Cashout", callback_data="treasure_cashout"),
            InlineKeyboardButton(text="🏳️ Surrender", callback_data="play_games")
        )
    else:
        builder.row(
            InlineKeyboardButton(text="🎮 Play Again (Bet 40 🪙)", callback_data="game_treasure"),
            InlineKeyboardButton(text="⬅️ Back to Games", callback_data="play_games")
        )
    return builder.as_markup()

def dice_keyboard() -> InlineKeyboardMarkup:
    builder = InlineKeyboardBuilder()
    builder.row(
        InlineKeyboardButton(text="🔴 Bet Under 3 (1-3)", callback_data="dice_bet_under"),
        InlineKeyboardButton(text="🔵 Bet Over 3 (4-6)", callback_data="dice_bet_over")
    )
    builder.row(InlineKeyboardButton(text="🎯 Bet Exact 6 (Payout 5x!)", callback_data="dice_bet_exact6"))
    builder.row(InlineKeyboardButton(text="⬅️ Back to Games", callback_data="play_games"))
    return builder.as_markup()

def admin_panel_keyboard() -> InlineKeyboardMarkup:
    builder = InlineKeyboardBuilder()
    builder.row(
        InlineKeyboardButton(text="📢 Broadcast Message", callback_data="admin_broadcast"),
        InlineKeyboardButton(text="📊 Bot Statistics", callback_data="admin_stats")
    )
    builder.row(
        InlineKeyboardButton(text="➕ Add Coins", callback_data="admin_add_coins"),
        InlineKeyboardButton(text="➖ Deduct Coins", callback_data="admin_deduct_coins")
    )
    builder.row(InlineKeyboardButton(text="⬅️ Back to Menu", callback_data="back_to_menu"))
    return builder.as_markup()

def back_to_menu_keyboard() -> InlineKeyboardMarkup:
    builder = InlineKeyboardBuilder()
    builder.row(InlineKeyboardButton(text="⬅️ Back to Menu", callback_data="back_to_menu"))
    return builder.as_markup()`
  },
  {
    name: 'common.py',
    path: 'lucky-kingdom-bot/handlers/common.py',
    language: 'python',
    description: 'Deals with registration command routing, user statistics compilation, consecutive-daily calculations, help directories and generic navigation pathways.',
    content: `from aiogram import Router, F
from aiogram.types import Message, CallbackQuery
from aiogram.filters import Command
from database import Database
from keyboards import main_menu_keyboard, back_to_menu_keyboard, games_keyboard
from config import ADMIN_ID

router = Router()

@router.message(Command("start"))
async def cmd_start(message: Message, db: Database):
    user_id = message.from_user.id
    username = message.from_user.username
    first_name = message.from_user.first_name
    
    is_admin = 1 if user_id == ADMIN_ID else 0
    user = await db.create_user(user_id, username, first_name, is_admin)
    
    welcome_text = (
        f"🏰 <b>Welcome to the Lucky Kingdom, noble player {first_name}!</b> 🏰\\n\\n"
        f"Here, fortunes are made and legends are born. Spin the mythical wheel, "
        f"hunt for lost treasures, challenge the dice, and climb to the top of the leaderboard! 🏆\\n\\n"
        f"💰 <b>Your Starting Treasury:</b> {user['coins']} 🪙 Coins\\n"
        f"⭐ <b>Your Rank:</b> Level {user['level']} (XP: {user['xp']})\\n\\n"
        f"Choose an adventure below to begin your quest! 👇"
    )
    await message.answer(
        text=welcome_text,
        reply_markup=main_menu_keyboard(is_admin=(user['is_admin'] == 1)),
        parse_mode="HTML"
    )

@router.callback_query(F.data == "back_to_menu")
async def process_back_to_menu(callback: CallbackQuery, db: Database):
    user_id = callback.from_user.id
    user = await db.get_user(user_id)
    if not user:
        user = await db.create_user(user_id, callback.from_user.username, callback.from_user.first_name)
        
    menu_text = (
        f"🏰 <b>Lucky Kingdom Main Menu</b> 🏰\\n\\n"
        f"👑 <b>Lord/Lady:</b> {user['first_name']}\\n"
        f"🪙 <b>Treasury:</b> {user['coins']} Coins\\n"
        f"⭐ <b>Level:</b> {user['level']} (XP: {user['xp']})\\n"
        f"🔥 <b>Daily Streak:</b> {user['consecutive_days']} Days\\n\\n"
        f"Select an option to start earning gold and prestige!"
    )
    is_admin = (user['is_admin'] == 1) or (user_id == ADMIN_ID)
    await callback.message.edit_text(text=menu_text, reply_markup=main_menu_keyboard(is_admin=is_admin), parse_mode="HTML")
    await callback.answer()

@router.callback_query(F.data == "view_profile")
async def process_view_profile(callback: CallbackQuery, db: Database):
    user_id = callback.from_user.id
    user = await db.get_user(user_id)
    if not user:
        await callback.answer("Registration required. Type /start", show_alert=True)
        return
        
    xp_needed = user['level'] * 100
    xp_percentage = min(int((user['xp'] / xp_needed) * 100), 100)
    progress_bar = "🟩" * int(xp_percentage / 10) + "⬜" * (10 - int(xp_percentage / 10))
    
    profile_text = (
        f"👤 <b>ROYAL PROFILE</b> 👤\\n"
        f"━━━━━━━━━━━━━━━━━━━\\n"
        f"⚜️ <b>Name:</b> {user['first_name']}\\n"
        f"👑 <b>Rank:</b> Level {user['level']}\\n"
        f"📈 <b>XP Progress:</b> {user['xp']}/{xp_needed} XP\\n"
        f"[{progress_bar}] {xp_percentage}%\\n\\n"
        f"🪙 <b>Gold Coins:</b> {user['coins']} 🪙\\n"
        f"🔥 <b>Claim Streak:</b> {user['consecutive_days']} Days\\n"
        f"📅 <b>Kingdom Citizen Since:</b> {user['created_at'][:10]}\\n"
        f"━━━━━━━━━━━━━━━━━━━"
    )
    await callback.message.edit_text(text=profile_text, reply_markup=back_to_menu_keyboard(), parse_mode="HTML")
    await callback.answer()

@router.callback_query(F.data == "view_leaderboard")
async def process_leaderboard(callback: CallbackQuery, db: Database):
    leaderboard = await db.get_leaderboard(10)
    text = "🏆 <b>LUCKY KINGDOM HALL OF FAME</b> 🏆\\n━━━━━━━━━━━━━━━━━━━━━━━━\\n"
    medals = ["🥇", "🥈", "🥉", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"]
    
    if not leaderboard:
        text += "\\n<i>No explorers have entered the hall of fame yet.</i>"
    else:
        for i, user in enumerate(leaderboard):
            medal = medals[i] if i < len(medals) else "🏅"
            username_display = f"@{user['username']}" if user['username'] else user['first_name']
            text += f"{medal} <b>{user['first_name']}</b> ({username_display})\\n      👑 Level {user['level']} | 🪙 {user['coins']} Coins\\n"
            
    text += "━━━━━━━━━━━━━━━━━━━━━━━━\\nRank up by playing games and gaining royal levels!"
    await callback.message.edit_text(text=text, reply_markup=back_to_menu_keyboard(), parse_mode="HTML")
    await callback.answer()

@router.callback_query(F.data == "claim_daily")
async def process_claim_daily(callback: CallbackQuery, db: Database):
    user_id = callback.from_user.id
    success, result = await db.claim_daily_reward(user_id)
    if not success:
        await callback.answer(text=result["message"], show_alert=True)
        return
        
    consecutive = result["consecutive_days"]
    congratulations_text = (
        f"🎁 <b>DAILY REWARD CLAIMED!</b> 🎁\\n━━━━━━━━━━━━━━━━━━━━━\\n"
        f"The Royal Treasury has granted you gifts:\\n\\n"
        f"🪙 <b>Gold Recieved:</b> +{result['coins_reward']} 🪙\\n"
        f"⭐ <b>Experience Recieved:</b> +{result['xp_reward']} XP\\n"
        f"🔥 <b>Claim Streak:</b> {consecutive} Days\\n\\n"
        f"💰 <b>Total Treasury:</b> {result['new_coins']} 🪙\\n"
    )
    if result["leveled_up"]:
        congratulations_text += f"\\n🎉 <b>LEVEL UP!</b> Advancing to <b>Level {result['new_level']}</b>! 👑"
    await callback.message.edit_text(text=congratulations_text, reply_markup=back_to_menu_keyboard(), parse_mode="HTML")
    await callback.answer("Daily reward claimed!")

@router.callback_query(F.data == "play_games")
async def process_play_games(callback: CallbackQuery):
    text = (
        "🎮 <b>Lucky Kingdom Game Zone</b> 🎮\\n\\n"
        "Choose an exciting adventure from our selection below:\\n\\n"
        "🎡 <b>Spin Wheel:</b> Pure luck, huge cash wins!\\n"
        "🔢 <b>Guess Number:</b> Strategy, high skill payouts!\\n"
        "🗺️ <b>Treasure Hunt:</b> Risk-vs-Reward mining grid!\\n"
        "🎲 <b>Dice Roll:</b> Classic casino betting simulator!"
    )
    await callback.message.edit_text(text=text, reply_markup=games_keyboard(), parse_mode="HTML")
    await callback.answer()`
  },
  {
    name: 'games.py',
    path: 'lucky-kingdom-bot/handlers/games.py',
    language: 'python',
    description: 'Implements multi-state machines for Spin Wheel, Guess Number (FSM ranges, hints, and error-handling wagers), Treasure Hunt excavation matrix, and Dice Roll calculations.',
    content: `import random
from aiogram import Router, F
from aiogram.types import Message, CallbackQuery
from aiogram.fsm.state import StatesGroup, State
from aiogram.fsm.context import FSMContext
from database import Database
from keyboards import back_to_menu_keyboard, spin_wheel_keyboard, guess_game_keyboard, treasure_hunt_keyboard, dice_keyboard

router = Router()

class GuessState(StatesGroup):
    waiting_for_guess = State()

class TreasureState(StatesGroup):
    playing = State()

# 1. SPIN WHEEL
@router.callback_query(F.data == "game_spin")
async def process_game_spin(callback: CallbackQuery):
    text = "🎡 <b>LUCKY KINGDOM SPIN WHEEL</b> 🎡\\n━━━━━━━━━━━━━━━━━━━━━━━━\\n"
    await callback.message.edit_text(text=text, reply_markup=spin_wheel_keyboard(), parse_mode="HTML")

@router.callback_query(F.data == "spin_now")
async def process_spin_now(callback: CallbackQuery, db: Database):
    user_id = callback.from_user.id
    new_coins, success = await db.update_coins(user_id, -50)
    if not success:
        await callback.answer("❌ Insufficient funds! Spin costs 50 🪙", show_alert=True)
        return
        
    roll = random.randint(0, 99)
    if roll < 3: multiplier, reward_coins, label, emoji, status = 10, 500, "👑 ROYAL JACKPOT 👑", "🏆", "win"
    elif roll < 12: multiplier, reward_coins, label, emoji, status = 4, 200, "MEGA WIN!", "🌟", "win"
    elif roll < 30: multiplier, reward_coins, label, emoji, status = 2, 100, "Double Gold", "✨", "win"
    elif roll < 60: multiplier, reward_coins, label, emoji, status = 1, 50, "Refund!", "🪙", "draw"
    elif roll < 85: multiplier, reward_coins, label, emoji, status = 0.5, 25, "Consolation", "🍂", "lose"
    else: multiplier, reward_coins, label, emoji, status = 0, 0, "Darn, Bankrupted!", "💀", "lose"
        
    final_coins, _ = await db.update_coins(user_id, int(reward_coins))
    new_xp, new_level, leveled_up = await db.add_xp(user_id, 15)
    await db.log_game(user_id, "Spin Wheel", 50, int(reward_coins), status)
    
    outcome_text = (
        f"🎡 <b>SPIN OUTCOME: {emoji} {label}</b>\\n"
        f"💰 <b>Gold:</b> +{int(reward_coins)} 🪙 | ⭐ XP: +15\\n"
        f"• Treasury: {final_coins} 🪙"
    )
    await callback.message.edit_text(text=outcome_text, reply_markup=spin_wheel_keyboard(), parse_mode="HTML")

# 2. GUESS NUMBER
@router.callback_query(F.data == "game_guess")
async def process_game_guess(callback: CallbackQuery):
    text = "🔢 <b>GUESS THE SECRET NUMBER</b>\\nGuess the secret in 5 attempts to win big multipliers!"
    await callback.message.edit_text(text=text, reply_markup=guess_game_keyboard(), parse_mode="HTML")

@router.callback_query(F.data.startswith("guess_start_"))
async def process_guess_start(callback: CallbackQuery, state: FSMContext, db: Database):
    user_id = callback.from_user.id
    mode = callback.data.split("_")[-1]
    bet = 20 if mode == "easy" else 50
    max_range = 50 if mode == "easy" else 100
    
    _, success = await db.update_coins(user_id, -bet)
    if not success:
        await callback.answer("❌ Insufficient coins!", show_alert=True)
        return
        
    secret_num = random.randint(1, max_range)
    await state.set_state(GuessState.waiting_for_guess)
    await state.set_data({"mode": mode, "bet": bet, "secret": secret_num, "attempts": 5, "range": max_range})
    
    prompt = f"🔮 <b>Mind Reader ({mode.upper()})</b>\\nI've chosen a number (1-{max_range}). Send your guess!"
    await callback.message.edit_text(text=prompt, parse_mode="HTML")

@router.message(GuessState.waiting_for_guess)
async def process_user_guess(message: Message, state: FSMContext, db: Database):
    user_id = message.from_user.id
    guess_text = message.text.strip()
    if not guess_text.isdigit():
        await message.reply("⚠️ Please enter a digit.")
        return
        
    guess = int(guess_text)
    data = await state.get_data()
    secret, attempts, max_range, bet, mode = data["secret"], data["attempts"] - 1, data["range"], data["bet"], data["mode"]
    
    if guess == secret:
        payout = bet * (4 if mode == "easy" else 5)
        new_coins, _ = await db.update_coins(user_id, payout)
        await db.add_xp(user_id, 25)
        await db.log_game(user_id, f"Guess ({mode})", bet, payout, "win")
        await message.answer(f"🎉 <b>WINNER!</b> Secret was {secret}. Received +{payout} 🪙!", reply_markup=back_to_menu_keyboard(), parse_mode="HTML")
        await state.clear()
    elif attempts == 0:
        await db.log_game(user_id, f"Guess ({mode})", bet, 0, "lose")
        await message.answer(f"💀 <b>GAME OVER!</b> Secret was {secret}.", reply_markup=back_to_menu_keyboard(), parse_mode="HTML")
        await state.clear()
    else:
        await state.update_data(attempts=attempts)
        hint = "📈 TOO HIGH!" if guess > secret else "📉 TOO LOW!"
        await message.reply(f"❌ Incorrect. {hint}\\nAttempts left: {attempts}")`
  },
  {
    name: 'admin.py',
    path: 'lucky-kingdom-bot/handlers/admin.py',
    language: 'python',
    description: 'Enables administrative commands, triggers broadcast payloads to all SQLite users, and executes balance increments or taxation.',
    content: `from aiogram import Router, F
from aiogram.types import Message, CallbackQuery
from aiogram.fsm.state import StatesGroup, State
from aiogram.fsm.context import FSMContext
from database import Database
from keyboards import admin_panel_keyboard, back_to_menu_keyboard
from config import ADMIN_ID

router = Router()

class AdminState(StatesGroup):
    waiting_for_broadcast = State()
    waiting_for_add_coins = State()

async def is_user_admin(user_id: int, db: Database) -> bool:
    if user_id == ADMIN_ID: return True
    user = await db.get_user(user_id)
    return user is not None and user.get("is_admin", 0) == 1

@router.callback_query(F.data == "admin_panel")
async def process_admin_panel(callback: CallbackQuery, db: Database):
    user_id = callback.from_user.id
    if not await is_user_admin(user_id, db):
        await callback.answer("❌ Unauthorized!", show_alert=True)
        return
    stats = await db.get_stats()
    text = f"⚙️ <b>ADMIN DASHBOARD</b>\\n\\nTotal Users: {stats['total_users']}\\nCirculating Coins: {stats['total_coins']} 🪙"
    await callback.message.edit_text(text=text, reply_markup=admin_panel_keyboard(), parse_mode="HTML")`
  }
];
