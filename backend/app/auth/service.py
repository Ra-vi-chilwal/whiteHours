from datetime import datetime, timedelta, timezone

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth.models import RefreshToken, User
from app.auth.schemas import ProfileIn, SignupIn
from app.core.config import settings
from app.core.exceptions import EmailAlreadyExists, InvalidCredentials, InvalidRefreshToken
from app.core.security import (
    create_access_token,
    generate_refresh_token,
    hash_password,
    hash_token,
    verify_password,
)

# user na mile tab bhi ek hash verify karo, taaki response time se pata na chale ki email exist karta hai
_DUMMY_HASH = hash_password("dummy-password-for-timing")

# Do tabs/requests ek hi refresh token ek saath bhej dein to doosra "reuse" lagta hai.
# Itne seconds ke andar dobara aaya token chori nahi maana jaata (bas 401), saare sessions band nahi hote.
_REUSE_GRACE = timedelta(seconds=30)


def _now() -> datetime:
    return datetime.now(timezone.utc)


def signup(db: Session, data: SignupIn) -> User:
    email = data.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise EmailAlreadyExists()

    user = User(
        name=data.name.strip(),
        email=email,
        hashed_password=hash_password(data.password),
        level=data.level,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:  # do log ek saath same email se signup karein
        db.rollback()
        raise EmailAlreadyExists()
    db.refresh(user)
    return user


def authenticate(db: Session, email: str, password: str) -> User:
    user = db.scalar(select(User).where(User.email == email.lower()))
    if user is None:
        verify_password(password, _DUMMY_HASH)
        raise InvalidCredentials()
    if not verify_password(password, user.hashed_password) or not user.is_active:
        raise InvalidCredentials()
    return user


def issue_tokens(db: Session, user: User, user_agent: str | None) -> tuple[str, str]:
    raw_refresh = generate_refresh_token()
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=hash_token(raw_refresh),
            expires_at=_now() + timedelta(days=settings.refresh_token_expire_days),
            user_agent=(user_agent or "")[:255] or None,
        )
    )
    db.commit()
    return create_access_token(user.id), raw_refresh


def rotate_refresh_token(
    db: Session, raw_refresh: str, user_agent: str | None
) -> tuple[User, str, str]:
    # FOR UPDATE: same token par do refresh ek saath aayein to ek-ek karke chalein
    token = db.scalar(
        select(RefreshToken)
        .where(RefreshToken.token_hash == hash_token(raw_refresh))
        .with_for_update()
    )
    if token is None:
        raise InvalidRefreshToken()

    if token.revoked_at is not None:
        if _now() - token.revoked_at < _REUSE_GRACE:
            db.rollback()
            raise InvalidRefreshToken()
        # purana (revoked) token dobara aaya = chori ka shak → is user ke saare tokens band
        db.execute(
            update(RefreshToken)
            .where(
                RefreshToken.user_id == token.user_id, RefreshToken.revoked_at.is_(None)
            )
            .values(revoked_at=_now())
        )
        db.commit()
        raise InvalidRefreshToken()

    if token.expires_at <= _now() or not token.user.is_active:
        db.rollback()
        raise InvalidRefreshToken()

    token.revoked_at = _now()  # rotation: purana band
    access, new_refresh = issue_tokens(
        db, token.user, user_agent
    )  # naya jaari (commit yahin hota hai)
    return token.user, access, new_refresh


def revoke_refresh_token(db: Session, raw_refresh: str) -> None:
    token = db.scalar(
        select(RefreshToken).where(RefreshToken.token_hash == hash_token(raw_refresh))
    )
    if token and token.revoked_at is None:
        token.revoked_at = _now()
        db.commit()


# ---------- Profile (/me) ----------


def update_profile(db: Session, user: User, data: ProfileIn) -> User:
    if data.email is not None:
        email = data.email.lower()
        if email != user.email and db.scalar(select(User).where(User.email == email)):
            raise EmailAlreadyExists()
        user.email = email
    if data.name is not None:
        user.name = data.name
    if "level" in data.model_fields_set:  # level: null bhejo to clear ho jaye
        user.level = data.level
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise EmailAlreadyExists()
    db.refresh(user)
    return user


def delete_user(db: Session, user: User) -> None:
    # Cascade se refresh tokens, interviews aur ask traces bhi delete ho jaate hain
    db.delete(user)
    db.commit()
