from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.auth.models import User
from app.db.session import get_db
from app.evals.runner import latest

router = APIRouter(tags=["evals"])


@router.get("/evals/latest")
def evals_latest(_: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return latest(db)
