from aiogram import Router, F
from aiogram.types import Message, CallbackQuery
from aiogram.fsm.state import StatesGroup, State
from aiogram.fsm.context import FSMContext
from bot_code.database import Database
from bot_code.keyboards import admin_panel_keyboard, back_to_menu_keyboard
from bot_code.config import ADMIN_ID

router = Router()

# ==========================================
# ADMIN STATE DEFINITIONS (FSM)
# ==========================================
class AdminState(StatesGroup):
    waiting_for_broadcast = State()
    waiting_for_add_coins = State()
    waiting_for_deduct_coins = State()

# ==========================================
# HELPER: ADMIN CHECK
# ==========================================
async def is_user_admin(user_id: int, db: Database) -> bool:
    """Verifies if a user is an admin in the database or config file."""
    if user_id == ADMIN_ID:
        return True
    user = await db.get_user(user_id)
    return user is not None and user.get("is_admin", 0) == 1

# ==========================================
# ADMIN COMMANDS & CALLBACKS
# ==========================================
@router.callback_query(F.data == "admin_panel")
async def process_admin_panel(callback: CallbackQuery, db: Database):
    """Opens the Admin Panel dashboard."""
    user_id = callback.from_user.id
    
    if not await is_user_admin(user_id, db):
        await callback.answer("❌ You are not authorized to access the royal admin chamber!", show_alert=True)
        return
        
    stats = await db.get_stats()
    
    text = (
        f"⚙️ <b>ROYAL CHAMBER - ADMIN PANEL</b> ⚙️\n"
        f"━━━━━━━━━━━━━━━━━━━━━━━━\n"
        f"Welcome, Commander {callback.from_user.first_name}!\n\n"
        f"📊 <b>Quick Stats Summary:</b>\n"
        f"• 👥 Total Registered Citizens: <b>{stats['total_users']}</b>\n"
        f"• 🪙 Coins in Circulation: <b>{stats['total_coins']} 🪙</b>\n"
        f"• 🎮 Total Games Played: <b>{stats['total_games']} matches</b>\n\n"
        f"Select an admin action below:"
    )
    
    await callback.message.edit_text(
        text=text,
        reply_markup=admin_panel_keyboard(),
        parse_mode="HTML"
    )
    await callback.answer()

@router.callback_query(F.data == "admin_stats")
async def process_admin_stats(callback: CallbackQuery, db: Database):
    """Detailed DB stats report."""
    user_id = callback.from_user.id
    if not await is_user_admin(user_id, db):
        await callback.answer("❌ Unauthorized!", show_alert=True)
        return
        
    stats = await db.get_stats()
    
    report = (
        f"📊 <b>DETAILED KINGDOM AUDIT REPORT</b> 📊\n"
        f"━━━━━━━━━━━━━━━━━━━━━━━━\n"
        f"👥 <b>Kingdom Population:</b> {stats['total_users']} registered players\n"
        f"💰 <b>Total Circulating Gold:</b> {stats['total_coins']} 🪙 Coins\n"
        f"🎮 <b>Excavations/Spins/Rolls Logged:</b> {stats['total_games']} sessions\n"
        f"⏱️ <b>Audit Time:</b> Real-time database lookup\n"
        f"━━━━━━━━━━━━━━━━━━━━━━━━\n"
        f"All systems are green and functioning optimally! 🛡️"
    )
    
    await callback.message.edit_text(
        text=report,
        reply_markup=back_to_menu_keyboard(),
        parse_mode="HTML"
    )
    await callback.answer()

# ==========================================
# 1. BROADCAST MESSAGE
# ==========================================
@router.callback_query(F.data == "admin_broadcast")
async def process_admin_broadcast_start(callback: CallbackQuery, state: FSMContext, db: Database):
    """Prompts for broadcast message text."""
    user_id = callback.from_user.id
    if not await is_user_admin(user_id, db):
        await callback.answer("❌ Unauthorized!", show_alert=True)
        return
        
    await state.set_state(AdminState.waiting_for_broadcast)
    
    prompt = (
        "📢 <b>ADMIN BROADCAST ENGINE</b> 📢\n"
        "━━━━━━━━━━━━━━━━━━━━━━━━\n"
        "Your message will be delivered to <b>ALL registered citizens</b> in real-time.\n\n"
        "📝 <b>Type and send your announcement in the chat box!</b>\n"
        "<i>(Supports HTML formatting. Send /cancel to abort)</i>"
    )
    await callback.message.edit_text(text=prompt, parse_mode="HTML")
    await callback.answer()

@router.message(AdminState.waiting_for_broadcast)
async def process_admin_broadcast_message(message: Message, state: FSMContext, db: Database):
    """Broadcasts message to all users in database."""
    user_id = message.from_user.id
    if not await is_user_admin(user_id, db):
        await message.reply("❌ Unauthorized!")
        await state.clear()
        return
        
    text = message.text
    if text.strip() == "/cancel":
        await message.reply("📢 Broadcast canceled.", reply_markup=back_to_menu_keyboard())
        await state.clear()
        return
        
    users = await db.get_all_users()
    success_count = 0
    fail_count = 0
    
    progress_msg = await message.answer(f"📢 <i>Broadcasting to {len(users)} users...</i>", parse_mode="HTML")
    
    for u in users:
        # Avoid sending to self if broadcast format says so, but usually yes
        try:
            # We reference the bot inside handler from message.bot
            await message.bot.send_message(
                chat_id=u["id"],
                text=f"📢 <b>ROYAL KINGDOM ANNOUNCEMENT</b> 📢\n━━━━━━━━━━━━━━━━━━━━━━\n\n{text}\n\n━━━━━━━━━━━━━━━━━━━━━━",
                parse_mode="HTML"
            )
            success_count += 1
        except Exception:
            fail_count += 1
            
    summary = (
        f"📢 <b>BROADCAST DISPATCH COMPLETED</b>\n"
        f"━━━━━━━━━━━━━━━━━━━━━━━━\n"
        f"✅ <b>Successful Deliveries:</b> {success_count}\n"
        f"❌ <b>Failed Deliveries:</b> {fail_count} (Blocked/Inactive)\n"
        f"📊 <b>Total Targeted:</b> {len(users)}"
    )
    
    await progress_msg.edit_text(text=summary, reply_markup=back_to_menu_keyboard(), parse_mode="HTML")
    await state.clear()

# ==========================================
# 2. MODIFY COINS (ADD/REMOVE)
# ==========================================
@router.callback_query(F.data == "admin_add_coins")
async def process_admin_add_coins_start(callback: CallbackQuery, state: FSMContext, db: Database):
    user_id = callback.from_user.id
    if not await is_user_admin(user_id, db):
        await callback.answer("❌ Unauthorized!", show_alert=True)
        return
        
    await state.set_state(AdminState.waiting_for_add_coins)
    
    prompt = (
        "🪙 <b>ROYAL COIN DISPENSER</b> 🪙\n"
        "━━━━━━━━━━━━━━━━━━━━━━━━\n"
        "Grant gold coins to a specific citizen's treasury.\n\n"
        "📝 <b>Send the USER_ID and AMOUNT separated by space:</b>\n"
        "👉 Example: <code>542918230 1000</code>\n\n"
        "<i>Send /cancel to abort.</i>"
    )
    await callback.message.edit_text(text=prompt, parse_mode="HTML")
    await callback.answer()

@router.message(AdminState.waiting_for_add_coins)
async def process_admin_add_coins(message: Message, state: FSMContext, db: Database):
    user_id = message.from_user.id
    if not await is_user_admin(user_id, db):
        await message.reply("❌ Unauthorized!")
        await state.clear()
        return
        
    text = message.text.strip()
    if text == "/cancel":
        await message.reply("🪙 Dispenser operation aborted.", reply_markup=back_to_menu_keyboard())
        await state.clear()
        return
        
    parts = text.split()
    if len(parts) != 2 or not parts[0].isdigit() or not parts[1].isdigit():
        await message.reply("⚠️ Invalid format! Please send <code>USER_ID AMOUNT</code> (e.g. 123456789 500).", parse_mode="HTML")
        return
        
    target_id = int(parts[0])
    amount = int(parts[1])
    
    target_user = await db.get_user(target_id)
    if not target_user:
        await message.reply(f"❌ User with ID <code>{target_id}</code> is not registered in the database!", parse_mode="HTML")
        return
        
    new_coins, success = await db.update_coins(target_id, amount)
    
    if success:
        # Notify the target user of their windfalls if possible
        try:
            await message.bot.send_message(
                chat_id=target_id,
                text=f"👑 <b>ROYAL GIFT RECEIVE!</b> 👑\n━━━━━━━━━━━━━━━━━━━━━\n\nThe King's Administration has granted your treasury:\n➕ <b>+{amount} 🪙 Coins!</b>\n\n💰 <b>New balance:</b> {new_coins} 🪙",
                parse_mode="HTML"
            )
        except Exception:
            pass # Target might have blocked bot, but balance was updated
            
        summary = (
            f"🪙 <b>TREASURY TRANSACTION RECORDED</b>\n"
            f"━━━━━━━━━━━━━━━━━━━━━━━━\n"
            f"✅ <b>Granted:</b> +{amount} 🪙 Coins\n"
            f"👤 <b>To Player:</b> {target_user['first_name']} (ID: {target_id})\n"
            f"💰 <b>Updated balance:</b> {new_coins} 🪙"
        )
        await message.answer(summary, reply_markup=back_to_menu_keyboard(), parse_mode="HTML")
    else:
        await message.reply("❌ Transaction failed. Insufficient funds or database error.")
        
    await state.clear()

@router.callback_query(F.data == "admin_deduct_coins")
async def process_admin_deduct_coins_start(callback: CallbackQuery, state: FSMContext, db: Database):
    user_id = callback.from_user.id
    if not await is_user_admin(user_id, db):
        await callback.answer("❌ Unauthorized!", show_alert=True)
        return
        
    await state.set_state(AdminState.waiting_for_deduct_coins)
    
    prompt = (
        "🪙 <b>ROYAL TAX COLLECTOR</b> 🪙\n"
        "━━━━━━━━━━━━━━━━━━━━━━━━\n"
        "Deduct coins from a citizen's treasury balance.\n\n"
        "📝 <b>Send the USER_ID and AMOUNT separated by space:</b>\n"
        "👉 Example: <code>542918230 250</code>\n\n"
        "<i>Send /cancel to abort.</i>"
    )
    await callback.message.edit_text(text=prompt, parse_mode="HTML")
    await callback.answer()

@router.message(AdminState.waiting_for_deduct_coins)
async def process_admin_deduct_coins(message: Message, state: FSMContext, db: Database):
    user_id = message.from_user.id
    if not await is_user_admin(user_id, db):
        await message.reply("❌ Unauthorized!")
        await state.clear()
        return
        
    text = message.text.strip()
    if text == "/cancel":
        await message.reply("🪙 Tax collection canceled.", reply_markup=back_to_menu_keyboard())
        await state.clear()
        return
        
    parts = text.split()
    if len(parts) != 2 or not parts[0].isdigit() or not parts[1].isdigit():
        await message.reply("⚠️ Invalid format! Please send <code>USER_ID AMOUNT</code> (e.g. 123456789 200).", parse_mode="HTML")
        return
        
    target_id = int(parts[0])
    amount = int(parts[1])
    
    target_user = await db.get_user(target_id)
    if not target_user:
        await message.reply(f"❌ User with ID <code>{target_id}</code> is not registered in the database!", parse_mode="HTML")
        return
        
    new_coins, success = await db.update_coins(target_id, -amount)
    
    if success:
        # Notify user
        try:
            await message.bot.send_message(
                chat_id=target_id,
                text=f"🏛️ <b>ROYAL TAXATION RECORDED!</b> 🏛️\n━━━━━━━━━━━━━━━━━━━━━\n\nThe King's Taxes department has deducted from your treasury:\n➖ <b>-{amount} 🪙 Coins!</b>\n\n💰 <b>New balance:</b> {new_coins} 🪙",
                parse_mode="HTML"
            )
        except Exception:
            pass
            
        summary = (
            f"🏛️ <b>TAXATION AUDIT LOGGED</b>\n"
            f"━━━━━━━━━━━━━━━━━━━━━━━━\n"
            f"✅ <b>Deducted:</b> -{amount} 🪙 Coins\n"
            f"👤 <b>From Player:</b> {target_user['first_name']} (ID: {target_id})\n"
            f"💰 <b>Updated balance:</b> {new_coins} 🪙"
        )
        await message.answer(summary, reply_markup=back_to_menu_keyboard(), parse_mode="HTML")
    else:
        # Failed due to insufficient balance
        summary = (
            f"❌ <b>TAX COLLECTION FAILURE</b>\n"
            f"━━━━━━━━━━━━━━━━━━━━━━━━\n"
            f"👤 <b>Player:</b> {target_user['first_name']} (ID: {target_id})\n"
            f"🪙 <b>Current Balance:</b> {target_user['coins']} 🪙\n"
            f"⚠️ Player has insufficient gold coins to cover the taxation of {amount} 🪙!"
        )
        await message.answer(summary, reply_markup=back_to_menu_keyboard(), parse_mode="HTML")
        
    await state.clear()
