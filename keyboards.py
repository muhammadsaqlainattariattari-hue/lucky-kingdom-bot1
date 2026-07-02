from aiogram.utils.keyboard import InlineKeyboardBuilder
from aiogram.types import InlineKeyboardMarkup, InlineKeyboardButton

def main_menu_keyboard(is_admin: bool = False) -> InlineKeyboardMarkup:
    """Creates the main menu inline keyboard."""
    builder = InlineKeyboardBuilder()
    
    # First row: Profile & Leaderboard
    builder.row(
        InlineKeyboardButton(text="👤 My Profile", callback_data="view_profile"),
        InlineKeyboardButton(text="🏆 Leaderboard", callback_data="view_leaderboard")
    )
    
    # Second row: Daily Reward & Game Zone
    builder.row(
        InlineKeyboardButton(text="🎁 Daily Reward", callback_data="claim_daily"),
        InlineKeyboardButton(text="🎮 Play Games", callback_data="play_games")
    )
    
    # Third row: Help & Support info
    builder.row(
        InlineKeyboardButton(text="ℹ️ How to Play", callback_data="help_info")
    )
    
    # Fourth row: Admin button if user is an admin
    if is_admin:
        builder.row(
            InlineKeyboardButton(text="⚙️ Admin Panel", callback_data="admin_panel")
        )
        
    return builder.as_markup()

def games_keyboard() -> InlineKeyboardMarkup:
    """Creates the game selection keyboard."""
    builder = InlineKeyboardBuilder()
    
    # Two columns for games
    builder.row(
        InlineKeyboardButton(text="🎡 Spin Wheel", callback_data="game_spin"),
        InlineKeyboardButton(text="🔢 Guess Number", callback_data="game_guess")
    )
    builder.row(
        InlineKeyboardButton(text="🗺️ Treasure Hunt", callback_data="game_treasure"),
        InlineKeyboardButton(text="🎲 Dice Roll", callback_data="game_dice")
    )
    
    # Back to main menu
    builder.row(
        InlineKeyboardButton(text="⬅️ Back to Menu", callback_data="back_to_menu")
    )
    
    return builder.as_markup()

def spin_wheel_keyboard() -> InlineKeyboardMarkup:
    """Inline buttons for Spin Wheel."""
    builder = InlineKeyboardBuilder()
    builder.row(
        InlineKeyboardButton(text="🪙 Spin (Cost: 50 🪙)", callback_data="spin_now")
    )
    builder.row(
        InlineKeyboardButton(text="⬅️ Back to Games", callback_data="play_games")
    )
    return builder.as_markup()

def guess_game_keyboard() -> InlineKeyboardMarkup:
    """Inline buttons for initiating Guess Number game."""
    builder = InlineKeyboardBuilder()
    builder.row(
        InlineKeyboardButton(text="💵 Easy (Bet 20 🪙)", callback_data="guess_start_easy"),
        InlineKeyboardButton(text="💵 Hard (Bet 50 🪙)", callback_data="guess_start_hard")
    )
    builder.row(
        InlineKeyboardButton(text="⬅️ Back to Games", callback_data="play_games")
    )
    return builder.as_markup()

def treasure_hunt_keyboard(revealed_indices: list = None, over: bool = False, won: bool = False) -> InlineKeyboardMarkup:
    """Creates a 3x3 grid for the Treasure Hunt game.
    revealed_indices: list of ints (0-8) that have been clicked
    over: True if game has finished
    won: True if user won (claimed and cashed out)
    """
    if revealed_indices is None:
        revealed_indices = []
        
    builder = InlineKeyboardBuilder()
    
    # 3x3 Grid (9 buttons)
    buttons = []
    for i in range(9):
        if i in revealed_indices:
            # If revealed, we show the emoji (passed in or determined elsewhere, here we simplify button text)
            # In actual implementation, we will update the text dynamically using state
            text = "✨"
        else:
            text = "📦" if not over else "💨"
            
        callback = "ignored" if over else f"treasure_dig_{i}"
        buttons.append(InlineKeyboardButton(text=text, callback_data=callback))
        
    # Add buttons in rows of 3
    for i in range(0, 9, 3):
        builder.row(*buttons[i:i+3])
        
    # Action buttons
    if not over:
        # Cashout button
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
    """Inline buttons for Dice roll bet selection."""
    builder = InlineKeyboardBuilder()
    builder.row(
        InlineKeyboardButton(text="🔴 Bet Under 3 (1-3)", callback_data="dice_bet_under"),
        InlineKeyboardButton(text="🔵 Bet Over 3 (4-6)", callback_data="dice_bet_over")
    )
    builder.row(
        InlineKeyboardButton(text="🎯 Bet Exact 6 (Payout 5x!)", callback_data="dice_bet_exact6")
    )
    builder.row(
        InlineKeyboardButton(text="⬅️ Back to Games", callback_data="play_games")
    )
    return builder.as_markup()

def admin_panel_keyboard() -> InlineKeyboardMarkup:
    """Keyboard for Admin Panel options."""
    builder = InlineKeyboardBuilder()
    builder.row(
        InlineKeyboardButton(text="📢 Broadcast Message", callback_data="admin_broadcast"),
        InlineKeyboardButton(text="📊 Bot Statistics", callback_data="admin_stats")
    )
    builder.row(
        InlineKeyboardButton(text="➕ Add Coins", callback_data="admin_add_coins"),
        InlineKeyboardButton(text="➖ Deduct Coins", callback_data="admin_deduct_coins")
    )
    builder.row(
        InlineKeyboardButton(text="⬅️ Back to Menu", callback_data="back_to_menu")
    )
    return builder.as_markup()

def back_to_menu_keyboard() -> InlineKeyboardMarkup:
    """Generic back button to return to the main menu."""
    builder = InlineKeyboardBuilder()
    builder.row(
        InlineKeyboardButton(text="⬅️ Back to Menu", callback_data="back_to_menu")
    )
    return builder.as_markup()
