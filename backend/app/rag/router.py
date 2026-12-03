from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.auth.models import User
from app.db.session import get_db
from app.rag import service
from app.rag.schemas import AskIn, FeedbackIn

router = APIRouter(tags=["ask"])


@router.post("/ask")
def ask(data: AskIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # Search abhi karo, jab tak request ka DB session khula hai; answer baad mein stream hota hai
    hits = service.search(db, data.question, data.company)
    return StreamingResponse(
        service.ask_stream(user.id, data.question, data.company, hits),
        media_type="application/x-ndjson",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.post("/feedback")
def feedback(data: FeedbackIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    service.save_feedback(db, user.id, data.trace_id, data.value)
    return {"ok": True}
