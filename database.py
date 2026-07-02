import aiosqlite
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
            # Check if user already exists
            user = await self.get_user(user_id)
            if user:
                # Update username/first_name in case they changed
                await db.execute(
                    "UPDATE users SET username = ?, first_name = ? WHERE id = ?",
                    (username, first_name, user_id)
                )
                await db.commit()
                return await self.get_user(user_id)

            # Insert new user with initial 500 coins and 0 XP (level 1)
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
        """Adds XP to the user. Calculates level ups (each level requires current_level * 100 XP).
        Returns (new_xp, new_level, level_up_occurred)."""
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
                
                # Check for level up (each level requires level * 100 XP to level up)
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
        """Claims the daily reward.
        Returns (success_boolean, result_data_dict)
        Daily reward scales with consecutive days:
        Day 1: 100 coins, 10 XP
        Day 2: 200 coins, 20 XP
        Day 3: 300 coins, 30 XP
        Day 4: 400 coins, 40 XP
        Day 5+: 500 coins, 50 XP
        """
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
                    # Already claimed today
                    # Calculate remaining hours
                    last_daily_dt = datetime.datetime.strptime(last_daily_str, "%Y-%m-%d")
                    next_claim = last_daily_dt + datetime.timedelta(days=1)
                    # For Telegram, a simplified 24h constraint, but based on calendar day.
                    # Let's check time delta if last_daily was exactly today.
                    return False, {"message": "You have already claimed your daily reward today! Come back tomorrow."}
                
                # Check if they missed a day to reset streak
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
                
                # Reward formula
                coins_reward = new_consecutive * 100
                xp_reward = new_consecutive * 10
                
                # Apply updates
                await db.execute(
                    "UPDATE users SET last_daily = ?, consecutive_days = ? WHERE id = ?",
                    (today_str, new_consecutive, user_id)
                )
                await db.commit()
                
                # Add coins and XP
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
        """Logs a game session in the game history."""
        async with aiosqlite.connect(self.db_path) as db:
            await db.execute(
                "INSERT INTO game_history (user_id, game_name, bet_amount, reward, status) VALUES (?, ?, ?, ?, ?)",
                (user_id, game_name, bet_amount, reward, status)
            )
            await db.commit()

    async def get_leaderboard(self, limit: int = 10) -> List[Dict[str, Any]]:
        """Gets top players sorted by level and XP, then coins."""
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute(
                "SELECT id, username, first_name, level, xp, coins FROM users ORDER BY level DESC, xp DESC, coins DESC LIMIT ?",
                (limit,)
            ) as cursor:
                rows = await cursor.fetchall()
                return [dict(row) for row in rows]

    async def get_all_users(self) -> List[Dict[str, Any]]:
        """Gets all users (useful for broadcasting)."""
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute("SELECT * FROM users") as cursor:
                rows = await cursor.fetchall()
                return [dict(row) for row in rows]

    async def get_stats(self) -> Dict[str, Any]:
        """Gets overall statistics for the admin panel."""
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            
            # Total Users
            async with db.execute("SELECT COUNT(*) as count FROM users") as cursor:
                row = await cursor.fetchone()
                total_users = row['count'] if row else 0
            
            # Total Coins in Circulation
            async with db.execute("SELECT SUM(coins) as sum FROM users") as cursor:
                row = await cursor.fetchone()
                total_coins = row['sum'] if row else 0
            
            # Total Games Played
            async with db.execute("SELECT COUNT(*) as count FROM game_history") as cursor:
                row = await cursor.fetchone()
                total_games = row['count'] if row else 0
                
            return {
                "total_users": total_users,
                "total_coins": total_coins or 0,
                "total_games": total_games
            }
