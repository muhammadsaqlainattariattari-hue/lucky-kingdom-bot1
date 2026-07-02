import asyncio
import logging
import sys

from aiogram import Bot, Dispatcher
from aiogram.client.default import DefaultBotProperties
from aiogram.fsm.storage.memory import MemoryStorage

from bot_code.config import BOT_TOKEN, DATABASE_PATH
from bot_code.database import Database
from bot_code.handlers import get_main_router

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

    # Initialize bot and dispatcher
    # aiogram 3.x uses DefaultBotProperties for parse_mode setting
    bot = Bot(
        token=BOT_TOKEN,
        default=DefaultBotProperties(parse_mode="HTML")
    )
    
    # Use MemoryStorage for FSM state tracking
    dp = Dispatcher(storage=MemoryStorage())
    
    # Inject database dependency so it's available in handlers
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
        logger.info("Bot stopped by user.")
