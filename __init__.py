# Handlers package init
# This facilitates importing and chaining routers easily in main.py
from aiogram import Router
from .common import router as common_router
from .games import router as games_router
from .admin import router as admin_router

def get_main_router() -> Router:
    main_router = Router()
    main_router.include_router(common_router)
    main_router.include_router(games_router)
    main_router.include_router(admin_router)
    return main_router
