# 🏰 Lucky Kingdom Telegram Game Bot 🏰

Lucky Kingdom is a complete, feature-rich Telegram game bot designed with the latest async Python standards. Players can register to become citizens of the kingdom, claim daily gold rewards, earn experience points (XP) to climb royal levels, play immersive games, compete on a global leaderboard, and interact via beautiful inline buttons.

---

## 🛠️ Features Included

1. **🏰 User Registration:** Automatically registers users on first interaction (`/start`) in a local SQLite database.
2. **🪙 Treasury Coins System:** Tracks player wealth used for wagering, buying spins, or receiving taxation.
3. **⭐ Royal Level & XP System:** Grants experience points for activity. Levels automatically scale (e.g. Level 1 needs 100 XP, Level 2 needs 200 XP).
4. **🎁 Daily loyalty Bonus:** Claim coins & XP every 24 hours. Consecutive claims build a streak (up to 5 days) which dramatically boosts rewards!
5. **🎡 Spin Wheel Game:** Spin the wheel with real weighted possibilities for multipliers (Consolation 0.5x, Refund 1x, Double 2x, Mega 4x, JACKPOT 10x!).
6. **🔢 Guess Number Game:** High-risk strategy game. Play on Easy (1-50) or Hard (1-100) mode. Guess the secret number in 5 attempts to win up to 5x multipliers.
7. **🗺️ Treasure Hunt Game:** Dig into a 3x3 excavation site. Unearth Crown multipliers (+2.0x), Gold sacks (+0.3x) or Chests (+0.5x). Cash out at any time or risk exploding on hidden royal mines!
8. **🎲 Classic Dice Roll:** Fast wagers. Bet on Under 3 (1-3), Over 3 (4-6) or exact value 6 for high payouts.
9. **🏆 Hall of Fame Leaderboard:** Lists top 10 players based on royal level, XP, and treasury balances.
10. **👤 Player Profile card:** Generates a visually stunning breakdown with levels, balance, active streak, and an animated XP progress meter!
11. **⚙️ Admin Control Panel:** Allows administrators to view live statistics, broadcast rich HTML news announcements to all users, and grant/deduct coins securely.

---

## 🏗️ Folder Structure

```
lucky-kingdom-bot/
├── .env.example            # Environment variables template
├── config.py               # Application configuration loader
├── database.py             # Asynchronous SQLite database layer (aiosqlite)
├── keyboards.py            # Inline keyboards & interactive layouts
├── main.py                 # Bot bootstrap & event polling loop
├── requirements.txt        # Package dependencies list
├── README.md               # Setup & deployment manual
└── handlers/
    ├── __init__.py         # Handlers registration helper
    ├── common.py           # Registration, profile, streak claims & help commands
    ├── games.py            # Spin wheel, Guess number, Treasure hunt, and Dice roll
    └── admin.py            # Admin panel, broadcast scheduler, coin adjustment
```

---

## 🚀 Quick Local Installation Guide

### Prerequisites
- Python 3.9, 3.10, or 3.11 installed.
- A Telegram Account.

### Step 1: Create a Bot on Telegram
1. Open Telegram and search for [@BotFather](https://t.me/BotFather).
2. Send `/newbot` and follow the instructions to name your bot and choose a username.
3. **Copy your Bot Token** (e.g., `123456789:ABCdefGhIJKlmNoPQRS_TUVwxyZ`).

### Step 2: Extract Code & Setup Environment
1. Clone or download these python files into a directory on your machine.
2. In the root folder, rename `.env.example` to `.env`:
   ```bash
   mv .env.example .env
   ```
3. Open `.env` and fill in your details:
   - `BOT_TOKEN`: The API token you got from BotFather.
   - `ADMIN_ID`: Your personal Telegram User ID (get it from [@userinfobot](https://t.me/userinfobot) or similar) to unlock admin panel commands!
   - `DATABASE_PATH`: Keep `lucky_kingdom.db` or customize it.

### Step 3: Install Dependencies
Create a virtual environment and install the required packages:
```bash
# On Windows
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt

# On Mac/Linux
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

### Step 4: Launch the Bot
Run the main script:
```bash
python main.py
```
You should see logging logs in the terminal:
```text
2026-07-02 12:00:00 - LuckyKingdomBot - INFO - Initializing database...
2026-07-02 12:00:01 - LuckyKingdomBot - INFO - Database initialized successfully.
2026-07-02 12:00:01 - LuckyKingdomBot - INFO - Lucky Kingdom Telegram Bot is starting polling...
```

Open Telegram, go to your bot, and send `/start` to begin playing!

---

## ☁️ Deployment Instructions

This bot is fully configured to be deployed on modern cloud hosting providers like **Railway** or **Render** with persistent SQLite volumes.

### Option A: Deploying on Railway (Recommended)
1. Commit the code to a GitHub Repository.
2. Go to [Railway.app](https://railway.app/) and create a new project.
3. Select **Deploy from GitHub repo** and connect your repository.
4. Go to the project **Settings** -> **Variables** and add:
   - `BOT_TOKEN` = (Your token)
   - `ADMIN_ID` = (Your ID)
   - `DATABASE_PATH` = `/data/lucky_kingdom.db` (We'll mount a persistent folder)
5. To prevent database loss on rebuilds, go to **Settings** -> **Volumes** -> **New Volume**:
   - Mount path: `/data`
6. Railway will automatically detect the Python environment and run `python main.py` using its buildpacks.

### Option B: Deploying on Render (Free Tier)
1. Create a Render account at [Render.com](https://render.com/).
2. Click **New +** and select **Private Service** (since a bot is a background worker that doesn't need open HTTP ports, selecting **Background Worker** is best).
3. Connect your GitHub repository.
4. Under **Environment**, add your `.env` variables (`BOT_TOKEN`, `ADMIN_ID`, etc.).
5. Under **Disk** (Render persistent disks require paid tiers, but Render's free background workers can run temporarily. For production persistence, connect a hosted Postgres or mount a disk).
6. Set the start command to:
   ```bash
   python main.py
   ```
7. Click deploy!
