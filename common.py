from aiogram import Router, F
from aiogram.types import Message, CallbackQuery
from aiogram.filters import Command
from bot_code.database import Database
from bot_code.keyboards import main_menu_keyboard, back_to_menu_keyboard, games_keyboard
from bot_code.config import ADMIN_ID

router = Router()

@router.message(Command("start"))
async def cmd_start(message: Message, db: Database):
    """Handles the /start command. Registers the user and shows the main menu."""
    user_id = message.from_user.id
    username = message.from_user.username
    first_name = message.from_user.first_name
    
    # Check if this user is the configured admin
    is_admin = 1 if user_id == ADMIN_ID else 0
    
    # Register/retrieve user
    user = await db.create_user(user_id, username, first_name, is_admin)
    
    welcome_text = (
        f"🏰 <b>Welcome to the Lucky Kingdom, noble player {first_name}!</b> 🏰\n\n"
        f"Here, fortunes are made and legends are born. Spin the mythical wheel, "
        f"hunt for lost treasures, challenge the dice, and climb to the top of the leaderboard! 🏆\n\n"
        f"💰 <b>Your Starting Treasury:</b> {user['coins']} 🪙 Coins\n"
        f"⭐ <b>Your Rank:</b> Level {user['level']} (XP: {user['xp']})\n\n"
        f"Choose an adventure below to begin your quest! 👇"
    )
    
    await message.answer(
        text=welcome_text,
        reply_markup=main_menu_keyboard(is_admin=(user['is_admin'] == 1)),
        parse_mode="HTML"
    )

@router.message(Command("help"))
async def cmd_help(message: Message):
    """Handles the /help command."""
    help_text = (
        "📖 <b>Lucky Kingdom - Adventure Guide</b> 📖\n\n"
        "🎮 <b>Our Kingdom Games:</b>\n"
        "🎡 <b>Spin Wheel:</b> Cost: 50 🪙. Spin the wheel to win up to 500 🪙 and gain valuable XP!\n"
        "🔢 <b>Guess Number:</b> Bet 20 or 50 🪙. Guess the secret number in 5 attempts. Win up to 4x your bet!\n"
        "🗺️ <b>Treasure Hunt:</b> Bet 40 🪙. Dig up a 3x3 grid. Find gold chest multipliers (up to 8x) but beware of traps! Cash out at any time.\n"
        "🎲 <b>Dice Roll:</b> Bet 30 🪙. Bet on Under 3, Over 3, or exact 6. Easy play with great payouts!\n\n"
        "🎁 <b>Daily Reward:</b> Claim daily coins. Maintain a consecutive claim streak (up to 5 days) to supercharge your rewards!\n"
        "🏆 <b>Leaderboard:</b> Rank up by gaining XP and completing games. Show the kingdom who's the true ruler!"
    )
    await message.answer(text=help_text, reply_markup=back_to_menu_keyboard(), parse_mode="HTML")

@router.callback_query(F.data == "back_to_menu")
async def process_back_to_menu(callback: CallbackQuery, db: Database):
    """Returns the user to the main menu (edits current message)."""
    user_id = callback.from_user.id
    user = await db.get_user(user_id)
    
    if not user:
        # Fallback if user doesn't exist
        user = await db.create_user(user_id, callback.from_user.username, callback.from_user.first_name)
        
    menu_text = (
        f"🏰 <b>Lucky Kingdom Main Menu</b> 🏰\n\n"
        f"👑 <b>Lord/Lady:</b> {user['first_name']}\n"
        f"🪙 <b>Treasury:</b> {user['coins']} Coins\n"
        f"⭐ <b>Level:</b> {user['level']} (XP: {user['xp']})\n"
        f"🔥 <b>Daily Streak:</b> {user['consecutive_days']} Days\n\n"
        f"Select an option to start earning gold and prestige!"
    )
    
    is_admin = (user['is_admin'] == 1) or (user_id == ADMIN_ID)
    await callback.message.edit_text(
        text=menu_text,
        reply_markup=main_menu_keyboard(is_admin=is_admin),
        parse_mode="HTML"
    )
    await callback.answer()

@router.callback_query(F.data == "view_profile")
async def process_view_profile(callback: CallbackQuery, db: Database):
    """Displays the user profile with progress meters."""
    user_id = callback.from_user.id
    user = await db.get_user(user_id)
    
    if not user:
        await callback.answer("Registration required. Type /start", show_alert=True)
        return
        
    xp_needed = user['level'] * 100
    xp_percentage = min(int((user['xp'] / xp_needed) * 100), 100)
    
    # Progress bar representation
    filled_blocks = int(xp_percentage / 10)
    progress_bar = "🟩" * filled_blocks + "⬜" * (10 - filled_blocks)
    
    profile_text = (
        f"👤 <b>ROYAL PROFILE</b> 👤\n"
        f"━━━━━━━━━━━━━━━━━━━\n"
        f"⚜️ <b>Name:</b> {user['first_name']}\n"
        f"🆔 <b>User ID:</b> <code>{user['id']}</code>\n"
        f"👑 <b>Rank:</b> Level {user['level']}\n"
        f"📈 <b>XP Progress:</b> {user['xp']}/{xp_needed} XP\n"
        f"[{progress_bar}] {xp_percentage}%\n\n"
        f"🪙 <b>Gold Coins:</b> {user['coins']} 🪙\n"
        f"🔥 <b>Claim Streak:</b> {user['consecutive_days']} Days\n"
        f"📅 <b>Kingdom Citizen Since:</b> {user['created_at'][:10]}\n"
        f"━━━━━━━━━━━━━━━━━━━\n"
        f"Earn XP by spinning the wheel and playing treasury games!"
    )
    
    await callback.message.edit_text(
        text=profile_text,
        reply_markup=back_to_menu_keyboard(),
        parse_mode="HTML"
    )
    await callback.answer()

@router.callback_query(F.data == "view_leaderboard")
async def process_leaderboard(callback: CallbackQuery, db: Database):
    """Displays top 10 players."""
    leaderboard = await db.get_leaderboard(10)
    
    text = "🏆 <b>LUCKY KINGDOM HALL OF FAME</b> 🏆\n"
    text += "━━━━━━━━━━━━━━━━━━━━━━━━\n"
    
    medals = ["🥇", "🥈", "🥉", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"]
    
    if not leaderboard:
        text += "\n<i>No explorers have entered the hall of fame yet. Be the first!</i>"
    else:
        for i, user in enumerate(leaderboard):
            medal = medals[i] if i < len(medals) else "🏅"
            username_display = f"@{user['username']}" if user['username'] else user['first_name']
            text += (
                f"{medal} <b>{user['first_name']}</b> ({username_display})\n"
                f"      👑 Level {user['level']} | 🪙 {user['coins']} Coins\n"
            )
            
    text += "━━━━━━━━━━━━━━━━━━━━━━━━\n"
    text += "Rank up by playing games and gaining royal levels!"
    
    await callback.message.edit_text(
        text=text,
        reply_markup=back_to_menu_keyboard(),
        parse_mode="HTML"
    )
    await callback.answer()

@router.callback_query(F.data == "claim_daily")
async def process_claim_daily(callback: CallbackQuery, db: Database):
    """Claims the daily reward."""
    user_id = callback.from_user.id
    success, result = await db.claim_daily_reward(user_id)
    
    if not success:
        await callback.answer(text=result["message"], show_alert=True)
        return
        
    consecutive = result["consecutive_days"]
    streak_bonus = "🔥" * consecutive
    
    congratulations_text = (
        f"🎁 <b>DAILY REWARD CLAIMED!</b> 🎁\n"
        f"━━━━━━━━━━━━━━━━━━━━━\n"
        f"The Royal Treasury has granted you gifts:\n\n"
        f"🪙 <b>Gold Recieved:</b> +{result['coins_reward']} 🪙 Coins\n"
        f"⭐ <b>Experience Recieved:</b> +{result['xp_reward']} XP\n"
        f"🔥 <b>Claim Streak:</b> {consecutive} Days {streak_bonus}\n\n"
        f"💰 <b>Total Treasury:</b> {result['new_coins']} 🪙\n"
    )
    
    if result["leveled_up"]:
        congratulations_text += f"\n🎉 <b>LEVEL UP!</b> You have advanced to <b>Level {result['new_level']}</b>! 👑"
        
    congratulations_text += "\n━━━━━━━━━━━━━━━━━━━━━\nCome back in 24 hours to claim your next reward!"
    
    await callback.message.edit_text(
        text=congratulations_text,
        reply_markup=back_to_menu_keyboard(),
        parse_mode="HTML"
    )
    await callback.answer("Daily reward claimed successfully!")

@router.callback_query(F.data == "play_games")
async def process_play_games(callback: CallbackQuery):
    """Displays the list of games."""
    text = (
        "🎮 <b>Lucky Kingdom Game Zone</b> 🎮\n\n"
        "Choose an exciting adventure from our selection below.\n"
        "Review rewards and bet carefully! Good luck, Explorer! 🍀\n\n"
        "🎡 <b>Spin Wheel:</b> Pure luck, huge cash wins!\n"
        "🔢 <b>Guess Number:</b> Strategy, high skill payouts!\n"
        "🗺️ <b>Treasure Hunt:</b> Risk-vs-Reward mining grid!\n"
        "🎲 <b>Dice Roll:</b> Classic casino betting simulator!"
    )
    await callback.message.edit_text(
        text=text,
        reply_markup=games_keyboard(),
        parse_mode="HTML"
    )
    await callback.answer()

@router.callback_query(F.data == "help_info")
async def process_help_info(callback: CallbackQuery):
    """Shows the guide (alias callback for main menu)."""
    help_text = (
        "📖 <b>Lucky Kingdom - Adventure Guide</b> 📖\n"
        "━━━━━━━━━━━━━━━━━━━━━━━━\n"
        "🎮 <b>Our Kingdom Games:</b>\n"
        "• 🎡 <b>Spin Wheel:</b> Cost: 50 🪙. Spin to win multipliers (up to 10x!) and earn royal XP!\n"
        "• 🔢 <b>Guess Number:</b> Bet 20 or 50 🪙. Guess a secret number (1-100) in 5 attempts. Payouts scale up to 4x!\n"
        "• 🗺️ <b>Treasure Hunt:</b> Bet 40 🪙. Dig up safe gold chests but watch out for traps! Cash out when satisfied, or risk it all!\n"
        "• 🎲 <b>Dice Roll:</b> Bet 30 🪙. Pick High/Low or bet on exact values (like 6) for massive payouts!\n\n"
        "🎁 <b>Daily Loyalty Reward:</b>\n"
        "Claim rewards daily. Daily payouts scale from 100 🪙 on Day 1, all the way to 500 🪙 + 50 XP on Day 5 and beyond! Missing a day resets the chain.\n"
    )
    await callback.message.edit_text(
        text=help_text,
        reply_markup=back_to_menu_keyboard(),
        parse_mode="HTML"
    )
    await callback.answer()
