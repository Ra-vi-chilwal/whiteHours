from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

Level = Literal["junior", "mid", "senior", "staff"]
Mode = Literal["text", "voice"]


class StartIn(BaseModel):
    level: Level
    topics: list[str] = Field(default_factory=list, max_length=5)
    mode: Mode = "text"
    length: int = Field(default=4, ge=1, le=8)


class VoiceStats(BaseModel):
    wpm: float = Field(ge=0)
    fillers: int = Field(ge=0)
    duration_sec: float = Field(ge=0)


class AnswerIn(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20000)]
    mode: Mode = "text"
    # The id of the question being answered; when sent, a mismatch is rejected with 409
    question_id: str | None = None
    duration_sec: float | None = None
    voice: VoiceStats | None = None
