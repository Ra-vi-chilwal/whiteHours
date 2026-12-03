from typing import Annotated, Literal

from pydantic import BaseModel, StringConstraints


class AskIn(BaseModel):
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
    company: str | None = None


class FeedbackIn(BaseModel):
    trace_id: str
    value: Literal[1, -1]
