"""Saare module routers yahan jud'te hain. Express mein `app.use(authRoutes)` jaisa.

Har module ka router apne poore URL khud likhta hai (/auth/..., /interview/...),
isliye yahan koi prefix nahi lagta: kisi route ka URL uski apni file mein hi dikh jaata hai.
"""

from fastapi import APIRouter

from app.auth.router import router as auth_router
from app.dashboard.router import router as dashboard_router
from app.evals.router import router as evals_router
from app.health.router import router as health_router
from app.interview.router import router as interview_router
from app.rag.router import router as rag_router

api_router = APIRouter()
api_router.include_router(health_router)
api_router.include_router(auth_router)
api_router.include_router(dashboard_router)
api_router.include_router(rag_router)
api_router.include_router(interview_router)
api_router.include_router(evals_router)
