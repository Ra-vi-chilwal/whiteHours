"""Auth + profile routes. Sirf request lo -> service bulao -> response do (Express routes jaisa).

URLs:
  POST   /auth/signup   POST /auth/login   POST /auth/refresh   POST /auth/logout
  GET    /auth/me       PUT  /me           DELETE /me
"""

from fastapi import APIRouter, Cookie, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.auth import service
from app.auth.dependencies import get_current_user
from app.auth.models import User
from app.auth.schemas import LoginIn, ProfileIn, SignupIn, TokenOut, UserOut
from app.core.config import settings
from app.core.exceptions import InvalidRefreshToken
from app.db.session import get_db

router = APIRouter(tags=["auth"])

REFRESH_COOKIE = "refresh_token"


def _set_refresh_cookie(response: Response, raw_refresh: str) -> None:
    response.set_cookie(
        key=REFRESH_COOKIE,
        value=raw_refresh,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        max_age=settings.refresh_token_expire_days * 24 * 60 * 60,
        path="/auth",
    )


def _clear_refresh_cookie(response: Response) -> None:
    # Delete bhi same attributes ke saath, warna SameSite=None wala cookie browser se nahi hatta
    response.delete_cookie(
        REFRESH_COOKIE,
        path="/auth",
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
    )


def _user_agent(request: Request) -> str | None:
    return request.headers.get("user-agent")


# ---------- Auth ----------


@router.post("/auth/signup", response_model=TokenOut, status_code=status.HTTP_201_CREATED)
def signup(data: SignupIn, request: Request, response: Response, db: Session = Depends(get_db)):
    user = service.signup(db, data)
    access, refresh = service.issue_tokens(db, user, _user_agent(request))
    _set_refresh_cookie(response, refresh)
    return TokenOut(access_token=access, user=UserOut.model_validate(user))


@router.post("/auth/login", response_model=TokenOut)
def login(data: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    user = service.authenticate(db, data.email, data.password)
    access, refresh = service.issue_tokens(db, user, _user_agent(request))
    _set_refresh_cookie(response, refresh)
    return TokenOut(access_token=access, user=UserOut.model_validate(user))


@router.post("/auth/refresh", response_model=TokenOut)
def refresh(
    request: Request,
    response: Response,
    refresh_token: str | None = Cookie(default=None, alias=REFRESH_COOKIE),  # = req.cookies.refresh_token
    db: Session = Depends(get_db),
):
    if not refresh_token:
        raise InvalidRefreshToken()
    user, access, new_refresh = service.rotate_refresh_token(db, refresh_token, _user_agent(request))
    _set_refresh_cookie(response, new_refresh)
    return TokenOut(access_token=access, user=UserOut.model_validate(user))


@router.post("/auth/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    response: Response,
    refresh_token: str | None = Cookie(default=None, alias=REFRESH_COOKIE),
    db: Session = Depends(get_db),
):
    if refresh_token:
        service.revoke_refresh_token(db, refresh_token)
    _clear_refresh_cookie(response)


# ---------- Profile (logged-in user) ----------


@router.get("/auth/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@router.put("/me", response_model=UserOut)
def update_me(data: ProfileIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.update_profile(db, user, data)


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_me(response: Response, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    service.delete_user(db, user)
    _clear_refresh_cookie(response)
