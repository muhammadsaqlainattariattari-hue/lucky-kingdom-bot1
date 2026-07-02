import random
from aiogram import Router, F
from aiogram.types import Message, CallbackQuery
from aiogram.fsm.state import StatesGroup, State
from aiogram.fsm.context import FSMContext
from bot_code.database import Database
from bot_code.keyboards import (
    back_to_menu_keyboard,
    spin_wheel_keyboard,
    guess_game_keyboard,
    treasure_hunt_keyboard,
    dice_keyboard,
    games_keyboard
)

router = Router()

# ==========================================
# STATE DEFINITIONS (FSM)
# ==========================================
class GuessState(StatesGroup):
    waiting_for_guess = State()  # State when user is in the middle of guessing

class TreasureState(StatesGroup):
    playing = State()  # State when user is clicking squares in Treasure Hunt

# ==========================================
# 1. SPIN WHEEL GAME
# ==========================================
@router.callback_query(F.data == "game_spin")
async def process_game_spin(callback: CallbackQuery):
    text = (
        "🎡 <b>LUCKY KINGDOM SPIN WHEEL</b> 🎡\n"
        "━━━━━━━━━━━━━━━━━━━━━━━━\n"
        "Step up to the grand wheel of destiny! Spin to win incredible multipliers:\n\n"
        "💥 <b>JACKPOT:</b> 10x Coins (500 🪙) | Prob: 3%\n"
        "🌟 <b>Mega Win:</b> 4x Coins (200 🪙) | Prob: 9%\n"
        "✨ <b>Double Win:</b> 2x Coins (100 🪙) | Prob: 18%\n"
        "🪙 <b>Refund:</b> 1x Coins (50 🪙) | Prob: 30%\n"
        "🍂 <b>Consolation:</b> 0.5x Coins (25 🪙) | Prob: 25%\n"
        "💀 <b>Bankrupt:</b> 0x Coins | Prob: 15%\n\n"
        "⚡ <b>Spin Cost:</b> 50 🪙 Coins\n"
        "⭐ <b>Guaranteed Reward:</b> +15 XP per spin!\n"
        "━━━━━━━━━━━━━━━━━━━━━━━━"
    )
    await callback.message.edit_text(
        text=text,
        reply_markup=spin_wheel_keyboard(),
        parse_mode="HTML"
    )
    await callback.answer()

@router.callback_query(F.data == "spin_now")
async def process_spin_now(callback: CallbackQuery, db: Database):
    user_id = callback.from_user.id
    
    # Check coins & deduct spin fee (50)
    new_coins, success = await db.update_coins(user_id, -50)
    if not success:
        await callback.answer("❌ Insufficient funds in your treasury! Play other games or claim your daily reward.", show_alert=True)
        return
        
    # Spin animation effect message
    await callback.message.edit_text(
        text="⚡ <i>The grand wheel begins to spin... 🎡</i>\n💫 <code>[  ★  ★  ★  ]</code>",
        parse_mode="HTML"
    )
    
    # Weighted probabilities logic
    # Out of 100: 0-2 Jackpot, 3-11 Mega, 12-29 Double, 30-59 Refund, 60-84 Consolation, 85-99 Bankrupt
    roll = random.randint(0, 99)
    if roll < 3:
        multiplier, reward_coins, label, emoji = 10, 500, "👑 ROYAL JACKPOT 👑", "🏆"
        status = "win"
    elif roll < 12:
        multiplier, reward_coins, label, emoji = 4, 200, "MEGA WIN!", "🌟"
        status = "win"
    elif roll < 30:
        multiplier, reward_coins, label, emoji = 2, 100, "Double Gold Win", "✨"
        status = "win"
    elif roll < 60:
        multiplier, reward_coins, label, emoji = 1, 50, "Refund!", "🪙"
        status = "draw"
    elif roll < 85:
        multiplier, reward_coins, label, emoji = 0.5, 25, "Consolation Prize", "🍂"
        status = "lose"
    else:
        multiplier, reward_coins, label, emoji = 0, 0, "Darn, Bankrupted!", "💀"
        status = "lose"
        
    # Credit the reward
    final_coins, _ = await db.update_coins(user_id, int(reward_coins))
    new_xp, new_level, leveled_up = await db.add_xp(user_id, 15) # 15 XP awarded
    
    # Log game history
    await db.log_game(user_id, "Spin Wheel", 50, int(reward_coins), status)
    
    # Format outcome message
    outcome_text = (
        f"🎡 <b>SPIN WHEEL OUTCOME</b> 🎡\n"
        f"━━━━━━━━━━━━━━━━━━━━━━━━\n"
        f"The wheel slows down... and lands on:\n\n"
        f"{emoji} <b>{label}</b> {emoji}\n"
        f"💰 <b>Gold Rewarded:</b> +{int(reward_coins)} 🪙\n"
        f"⭐ <b>Experience Earned:</b> +15 XP\n\n"
        f"👑 <b>Your Profile Status:</b>\n"
        f"• Treasury: {final_coins} 🪙\n"
        f"• level: {new_level} (XP: {new_xp})\n"
        f"━━━━━━━━━━━━━━━━━━━━━━━━\n"
    )
    
    if leveled_up:
        outcome_text += f"🎉 <b>LEVEL UP!</b> Congratulations, you advanced to <b>Level {new_level}</b>! 👑\n\n"
        
    outcome_text += "Would you like to spin again?"
    
    await callback.message.edit_text(
        text=outcome_text,
        reply_markup=spin_wheel_keyboard(),
        parse_mode="HTML"
    )
    await callback.answer(f"Result: {label}!")

# ==========================================
# 2. GUESS NUMBER GAME
# ==========================================
@router.callback_query(F.data == "game_guess")
async def process_game_guess(callback: CallbackQuery):
    text = (
        "🔢 <b>GUESS THE SECRET NUMBER</b> 🔢\n"
        "━━━━━━━━━━━━━━━━━━━━━\n"
        "Can you read the wizard's mind? Guess the number in <b>5 attempts</b>!\n\n"
        "🟢 <b>Easy Mode (Bet 20 🪙):</b>\n"
        "• Secret number is between 1 and 50.\n"
        "• Payout: <b>4x your bet</b> (80 🪙)!\n"
        "• XP Earned: +20 XP\n\n"
        "🔴 <b>Hard Mode (Bet 50 🪙):</b>\n"
        "• Secret number is between 1 and 100.\n"
        "• Payout: <b>5x your bet</b> (250 🪙)!\n"
        "• XP Earned: +40 XP\n\n"
        "Select your betting challenge below:"
    )
    await callback.message.edit_text(
        text=text,
        reply_markup=guess_game_keyboard(),
        parse_mode="HTML"
    )
    await callback.answer()

@router.callback_query(F.data.startswith("guess_start_"))
async def process_guess_start(callback: CallbackQuery, state: FSMContext, db: Database):
    user_id = callback.from_user.id
    mode = callback.data.split("_")[-1] # "easy" or "hard"
    
    bet = 20 if mode == "easy" else 50
    max_range = 50 if mode == "easy" else 100
    
    # Deduct bet
    _, success = await db.update_coins(user_id, -bet)
    if not success:
        await callback.answer("❌ Insufficient coins to support this bet!", show_alert=True)
        return
        
    secret_num = random.randint(1, max_range)
    
    # Store game data in states
    await state.set_state(GuessState.waiting_for_guess)
    await state.set_data({
        "mode": mode,
        "bet": bet,
        "secret": secret_num,
        "attempts": 5,
        "range": max_range
    })
    
    prompt = (
        f"🔮 <b>Mind Reader Game Initiated! ({mode.upper()})</b>\n"
        f"━━━━━━━━━━━━━━━━━━━━━━━━━\n"
        f"💵 <b>Bet Placed:</b> {bet} 🪙\n"
        f"🎯 <b>Attempts Remaining:</b> 5\n\n"
        f"I have secretely selected a number between <b>1 and {max_range}</b>.\n"
        f"📝 <b>Type and send your guess in the chat box!</b>"
    )
    
    await callback.message.edit_text(text=prompt, parse_mode="HTML")
    await callback.answer("Game started! Send your first guess.")

@router.message(GuessState.waiting_for_guess)
async def process_user_guess(message: Message, state: FSMContext, db: Database):
    user_id = message.from_user.id
    
    # Verify guess is a number
    guess_text = message.text.strip()
    if not guess_text.isdigit():
        await message.reply("⚠️ Please enter a valid positive integer!")
        return
        
    guess = int(guess_text)
    data = await state.get_data()
    
    secret = data["secret"]
    attempts = data["attempts"] - 1
    max_range = data["range"]
    bet = data["bet"]
    mode = data["mode"]
    
    if guess < 1 or guess > max_range:
        await message.reply(f"⚠️ Out of bounds! Enter a number between 1 and {max_range}.")
        return
        
    if guess == secret:
        # Win scenario!
        payout = bet * 4 if mode == "easy" else bet * 5
        xp_gain = 20 if mode == "easy" else 40
        
        new_coins, _ = await db.update_coins(user_id, payout)
        new_xp, new_level, leveled_up = await db.add_xp(user_id, xp_gain)
        
        await db.log_game(user_id, f"Guess ({mode})", bet, payout, "win")
        
        win_msg = (
            f"🎉 <b>CONGRATULATIONS! YOU WIN!</b> 🎉\n"
            f"━━━━━━━━━━━━━━━━━━━━━━\n"
            f"🎯 <b>Secret Number:</b> {secret}\n"
            f"⚡ <b>Guesses Taken:</b> {5 - attempts}\n\n"
            f"💰 <b>Royal Payout:</b> +{payout} 🪙 Coins\n"
            f"⭐ <b>Experience Gain:</b> +{xp_gain} XP\n\n"
            f"🛡️ <b>Updated Stats:</b>\n"
            f"• Treasury Balance: {new_coins} 🪙\n"
            f"• Rank: Level {new_level}\n"
        )
        
        if leveled_up:
            win_msg += f"\n🎊 <b>LEVEL UP!</b> You climbed to <b>Level {new_level}</b>! 👑"
            
        await message.answer(win_msg, reply_markup=back_to_menu_keyboard(), parse_mode="HTML")
        await state.clear()
        
    elif attempts == 0:
        # Lose scenario
        await db.log_game(user_id, f"Guess ({mode})", bet, 0, "lose")
        
        lose_msg = (
            f"💀 <b>OUT OF ATTEMPTS! GAME OVER!</b> 💀\n"
            f"━━━━━━━━━━━━━━━━━━━━━━\n"
            f"You were unable to read the wizard's mind.\n\n"
            f"🔮 <b>Actual Secret Number was:</b> {secret}\n"
            f"💸 <b>Loss:</b> -{bet} 🪙 Coins\n\n"
            f"Don't give up! Better fortune awaits you next time."
        )
        await message.answer(lose_msg, reply_markup=back_to_menu_keyboard(), parse_mode="HTML")
        await state.clear()
        
    else:
        # Continue guessing
        await state.update_data(attempts=attempts)
        hint = "<b>TOO HIGH!</b> 📈" if guess > secret else "<b>TOO LOW!</b> 📉"
        
        continue_msg = (
            f"🔢 <b>Incorrect Guess!</b>\n"
            f"🔮 <b>Hint:</b> {hint}\n"
            f"🎯 <b>Attempts Remaining:</b> {attempts}\n"
            f"📝 Send another guess:"
        )
        await message.reply(continue_msg, parse_mode="HTML")

# ==========================================
# 3. TREASURE HUNT GAME
# ==========================================
@router.callback_query(F.data == "game_treasure")
async def process_game_treasure(callback: CallbackQuery, state: FSMContext, db: Database):
    user_id = callback.from_user.id
    
    # Check balance and deduct bet 40 🪙
    _, success = await db.update_coins(user_id, -40)
    if not success:
        await callback.answer("❌ Insufficient coins! Treasure hunt requires a 40 🪙 stake.", show_alert=True)
        return
        
    # Generate 3x3 Grid
    # Elements: 1 trap, 1 artifact (royal 3x multi), 5 gold chests (+0.5x multiplier), 2 empty bags (+0.2x multiplier)
    grid = ["trap", "artifact", "chest", "chest", "chest", "gold", "gold", "empty", "empty"]
    random.shuffle(grid)
    
    await state.set_state(TreasureState.playing)
    await state.set_data({
        "grid": grid,
        "revealed": [],
        "multiplier": 1.0,
        "bet": 40
    })
    
    intro_text = (
        f"🗺️ <b>TREASURE HUNT INITIATED!</b> 🗺️\n"
        f"━━━━━━━━━━━━━━━━━━━━━━━\n"
        f"Stake: <b>40 🪙 Coins</b>\n"
        f"Current Multiplier: <b>1.0x</b>\n\n"
        f"Below lies a 3x3 digging site. Tap blocks to extract wealth!\n"
        f"💎 <b>Artifacts:</b> +2.0x Multiplier!\n"
        f"🪙 <b>Gold Chests:</b> +0.5x Multiplier!\n"
        f"🎒 <b>Supplies:</b> +0.2x Multiplier!\n"
        f"💀 <b>Traps:</b> Detonates your items! Game ends with 0 🪙 payout!\n\n"
        f"💰 <i>You can cashout at any time to claim accumulated rewards!</i>"
    )
    
    await callback.message.edit_text(
        text=intro_text,
        reply_markup=treasure_hunt_keyboard(revealed_indices=[]),
        parse_mode="HTML"
    )
    await callback.answer("Excavation site ready!")

@router.callback_query(TreasureState.playing, F.data.startswith("treasure_dig_"))
async def process_treasure_dig(callback: CallbackQuery, state: FSMContext, db: Database):
    user_id = callback.from_user.id
    cell_idx = int(callback.data.split("_")[-1])
    
    data = await state.get_data()
    grid = data["grid"]
    revealed = data["revealed"]
    multiplier = data["multiplier"]
    bet = data["bet"]
    
    if cell_idx in revealed:
        await callback.answer("⚠️ This area has already been excavated!")
        return
        
    item = grid[cell_idx]
    revealed.append(cell_idx)
    
    if item == "trap":
        # Lost Game
        await db.log_game(user_id, "Treasure Hunt", bet, 0, "lose")
        
        # Grid layout reveal on loss
        # Convert items to emojis for visual summary
        emoji_grid = []
        for val in grid:
            if val == "trap": emoji_grid.append("💥")
            elif val == "artifact": emoji_grid.append("👑")
            elif val == "chest": emoji_grid.append("📦")
            elif val == "gold": emoji_grid.append("🪙")
            else: emoji_grid.append("🎒")
            
        grid_vis = (
            f" {emoji_grid[0]} | {emoji_grid[1]} | {emoji_grid[2]} \n"
            f" {emoji_grid[3]} | {emoji_grid[4]} | {emoji_grid[5]} \n"
            f" {emoji_grid[6]} | {emoji_grid[7]} | {emoji_grid[8]} \n"
        )
        
        lose_text = (
            f"💥 <b>BOOM! TRAP DETONATED!</b> 💥\n"
            f"━━━━━━━━━━━━━━━━━━━━━━\n"
            f"You dug into a hidden Royal Explosive! All treasure is lost.\n\n"
            f"🧾 <b>Actual Grid Layout:</b>\n<code>{grid_vis}</code>\n"
            f"💸 <b>Losses:</b> -{bet} 🪙 Coins"
        )
        
        await callback.message.edit_text(
            text=lose_text,
            reply_markup=treasure_hunt_keyboard(revealed_indices=revealed, over=True),
            parse_mode="HTML"
    )
        await state.clear()
        await callback.answer("Boom! Trap detonated!")
        
    else:
        # Earn Multiplier
        item_label = "unknown"
        mult_add = 0.0
        if item == "artifact":
            item_label = "👑 ROYAL CROWN (+2.0x)"
            mult_add = 2.0
        elif item == "chest":
            item_label = "💎 GOLD CHEST (+0.5x)"
            mult_add = 0.5
        elif item == "gold":
            item_label = "🪙 GOLD SACKS (+0.3x)"
            mult_add = 0.3
        elif item == "empty":
            item_label = "🎒 RATION PACKS (+0.1x)"
            mult_add = 0.1
            
        new_multiplier = round(multiplier + mult_add, 2)
        potential_win = int(bet * new_multiplier)
        
        await state.update_data(revealed=revealed, multiplier=new_multiplier)
        
        # Grid graphic representation
        emoji_grid = []
        for idx, val in enumerate(grid):
            if idx in revealed:
                if val == "artifact": emoji_grid.append("👑")
                elif val == "chest": emoji_grid.append("💎")
                elif val == "gold": emoji_grid.append("🪙")
                elif val == "empty": emoji_grid.append("🎒")
            else:
                emoji_grid.append("📦")
                
        grid_vis = (
            f" {emoji_grid[0]} | {emoji_grid[1]} | {emoji_grid[2]} \n"
            f" {emoji_grid[3]} | {emoji_grid[4]} | {emoji_grid[5]} \n"
            f" {emoji_grid[6]} | {emoji_grid[7]} | {emoji_grid[8]} \n"
        )
        
        # Check if all safe cells are found (maximum 8 safe cells)
        if len(revealed) == 8:
            # Auto cashout
            await process_treasure_cashout(callback, state, db)
            return
            
        dig_text = (
            f"🗺️ <b>TREASURE DIG SUCCESSFUL!</b> 🗺️\n"
            f"━━━━━━━━━━━━━━━━━━━━━━━\n"
            f"🎉 <b>You Discovered:</b> {item_label}!\n\n"
            f"<code>{grid_vis}</code>\n"
            f"⭐ <b>Current Multiplier:</b> {new_multiplier}x\n"
            f"💰 <b>Accumulated Coins:</b> {potential_win} 🪙\n\n"
            f"<i>Dig another slot for more riches, or cashout safely!</i>"
        )
        
        await callback.message.edit_text(
            text=dig_text,
            reply_markup=treasure_hunt_keyboard(revealed_indices=revealed),
            parse_mode="HTML"
        )
        await callback.answer("Successfully excavated!")

@router.callback_query(TreasureState.playing, F.data == "treasure_cashout")
async def process_treasure_cashout(callback: CallbackQuery, state: FSMContext, db: Database):
    user_id = callback.from_user.id
    
    data = await state.get_data()
    revealed = data["revealed"]
    multiplier = data["multiplier"]
    bet = data["bet"]
    
    payout = int(bet * multiplier)
    
    new_coins, _ = await db.update_coins(user_id, payout)
    
    # Award XP based on number of successful digs
    xp_gain = len(revealed) * 8
    new_xp, new_level, leveled_up = await db.add_xp(user_id, xp_gain)
    
    await db.log_game(user_id, "Treasure Hunt", bet, payout, "win")
    
    cashout_text = (
        f"💰 <b>TREASURE HUNT SECURED!</b> 💰\n"
        f"━━━━━━━━━━━━━━━━━━━━━━━\n"
        f"You chose to cashout and escape the dungeon safely!\n\n"
        f"🗺️ <b>Total Digs Completed:</b> {len(revealed)} slots\n"
        f"⭐ <b>Final Multiplier:</b> {multiplier}x\n"
        f"💰 <b>Gold Cashed Out:</b> +{payout} 🪙 Coins\n"
        f"⭐ <b>Experience Earned:</b> +{xp_gain} XP\n\n"
        f"👑 <b>Current Balance:</b> {new_coins} 🪙 (Level {new_level})\n"
    )
    
    if leveled_up:
        cashout_text += f"\n🎉 <b>LEVEL UP!</b> Advanced to <b>Level {new_level}</b>! 👑"
        
    cashout_text += "\n━━━━━━━━━━━━━━━━━━━━━━━\nOutstanding work, Royal Explorer!"
    
    await callback.message.edit_text(
        text=cashout_text,
        reply_markup=treasure_hunt_keyboard(revealed_indices=revealed, over=True, won=True),
        parse_mode="HTML"
    )
    await state.clear()
    await callback.answer("Cashed out successfully!")

# ==========================================
# 4. DICE ROLL GAME
# ==========================================
@router.callback_query(F.data == "game_dice")
async def process_game_dice(callback: CallbackQuery):
    text = (
        "🎲 <b>LUCKY KINGDOM DICE ROLL</b> 🎲\n"
        "━━━━━━━━━━━━━━━━━━━━━\n"
        "Cast the golden bones! Predict the dice roll and multiply your wealth:\n\n"
        "🔴 <b>Under 3 Bet (1, 2, 3):</b>\n"
        "• Payout: <b>1.8x your bet</b> (54 🪙) | Win Prob: 50%\n\n"
        "🔵 <b>Over 3 Bet (4, 5, 6):</b>\n"
        "• Payout: <b>1.8x your bet</b> (54 🪙) | Win Prob: 50%\n\n"
        "🎯 <b>Exact 6 Bet:</b>\n"
        "• Payout: <b>5.0x your bet</b> (150 🪙) | Win Prob: 16.7%\n\n"
        "⚡ <b>Roll Cost:</b> 30 🪙 Coins\n"
        "⭐ <b>Experience Reward:</b> +10 XP\n"
        "━━━━━━━━━━━━━━━━━━━━━\n"
        "Select your predictive dice bet below:"
    )
    await callback.message.edit_text(
        text=text,
        reply_markup=dice_keyboard(),
        parse_mode="HTML"
    )
    await callback.answer()

@router.callback_query(F.data.startswith("dice_bet_"))
async def process_dice_roll(callback: CallbackQuery, db: Database):
    user_id = callback.from_user.id
    bet_type = callback.data.split("_")[-1] # "under", "over", "exact6"
    
    # Deduct 30 coins
    _, success = await db.update_coins(user_id, -30)
    if not success:
        await callback.answer("❌ Insufficient treasury funds! Dice roll costs 30 🪙.", show_alert=True)
        return
        
    await callback.message.edit_text(
        text="🎲 <i>Rolling the golden dice on the royal table... 🎲</i>",
        parse_mode="HTML"
    )
    
    # Roll dice 1-6
    roll = random.randint(1, 6)
    dice_emojis = {1: "⚀", 2: "⚁", 3: "⚂", 4: "⚃", 5: "⚄", 6: "⚅"}
    
    # Determine result
    is_win = False
    payout = 0
    
    if bet_type == "under" and roll <= 3:
        is_win = True
        payout = int(30 * 1.8)
    elif bet_type == "over" and roll >= 4:
        is_win = True
        payout = int(30 * 1.8)
    elif bet_type == "exact6" and roll == 6:
        is_win = True
        payout = int(30 * 5.0)
        
    status = "win" if is_win else "lose"
    
    # Settle balance
    final_coins, _ = await db.update_coins(user_id, payout)
    new_xp, new_level, leveled_up = await db.add_xp(user_id, 10)
    
    await db.log_game(user_id, "Dice Roll", 30, payout, status)
    
    bet_label = {
        "under": "Under 3 (1-3)",
        "over": "Over 3 (4-6)",
        "exact6": "Exact 6"
    }[bet_type]
    
    result_text = (
        f"🎲 <b>DICE ROLL RESULT</b> 🎲\n"
        f"━━━━━━━━━━━━━━━━━━━━━\n"
        f"The dice comes to a halt on:\n\n"
        f"<span style='font-size: 40px;'>{dice_emojis[roll]}</span> <b>(Rolled: {roll})</b>\n\n"
        f"📋 <b>Your Prediction:</b> {bet_label}\n"
        f"🏆 <b>Game Outcome:</b> {'<b>WON!</b> 🎉' if is_win else '<b>LOST</b> 💀'}\n"
        f"💰 <b>Gold Settlement:</b> +{payout} 🪙 Coins\n"
        f"⭐ <b>Experience Earned:</b> +10 XP\n\n"
        f"🛡️ <b>Updated Stats:</b>\n"
        f"• Coins: {final_coins} 🪙\n"
        f"• level: {new_level} (XP: {new_xp})\n"
        f"━━━━━━━━━━━━━━━━━━━━━\n"
    )
    
    if leveled_up:
        result_text += f"🎉 <b>LEVEL UP!</b> Advanced to <b>Level {new_level}</b>! 👑\n\n"
        
    result_text += "Test your fortunes once more?"
    
    await callback.message.edit_text(
        text=result_text,
        reply_markup=dice_keyboard(),
        parse_mode="HTML"
    )
    await callback.answer(f"Rolled: {roll}! {'You Win!' if is_win else 'You Lost!'}")
