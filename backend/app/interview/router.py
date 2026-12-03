from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.auth.models import User
from app.db.session import get_db
from app.interview import service
from app.interview.schemas import AnswerIn, StartIn

router = APIRouter(tags=["interview"])


@router.post("/interview/start")
def start(data: StartIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    s, question = service.start(db, user.id, data)
    return {"session_id": s.id, "question": question}


@router.get("/interview/{session_id}")
def get_session(session_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    s = service.get_owned(db, user.id, session_id)
    return service.session_out(s, service.load_bank(db))


@router.post("/interview/{session_id}/answer")
def answer(session_id: str, data: AnswerIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.answer(db, user.id, session_id, data)


@router.post("/interview/{session_id}/end")
def end(session_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    service.end(db, user.id, session_id)
    return {"ok": True}


@router.get("/interview/{session_id}/report")
def report(session_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.report(db, user.id, session_id)


@router.get("/interviews")
def interviews(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.history(db, user.id)
