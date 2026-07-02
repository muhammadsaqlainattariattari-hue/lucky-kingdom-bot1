import os
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

# Bot setup
BOT_TOKEN = os.getenv("BOT_TOKEN")
if not BOT_TOKEN:
    raise ValueError("BOT_TOKEN is not set in the environment or .env file!")

# Admin setup
try:
    ADMIN_ID = int(os.getenv("ADMIN_ID", "0"))
except ValueError:
    ADMIN_ID = 0

# Database setup
DATABASE_PATH = os.getenv("DATABASE_PATH", "lucky_kingdom.db")
