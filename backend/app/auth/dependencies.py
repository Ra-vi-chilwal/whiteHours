from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.exceptions import NotAuthenticated
from app.auth.models import User
from app.core.security import decode_access_token
from app.db.session import get_db

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if creds is None:
        raise NotAuthenticated()
    user_id = decode_access_token(creds.credentials)
    if user_id is None:
        raise NotAuthenticated()
    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise NotAuthenticated()
    return user
