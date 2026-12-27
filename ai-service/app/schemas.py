from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, Field

Text = Annotated[str, Field(min_length=3, max_length=5000)]


class Fingerprint(BaseModel):
    phash: str | None = Field(None, pattern=r"^[0-9a-f]{16}$")
    embedding: list[float] | None = Field(None, max_length=2048)


class Report(BaseModel):
    id: str = "new"
    description: str = Field(max_length=5000)
    category: str
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    created_at: datetime
    images: list[Fingerprint] = Field(default_factory=list, max_length=10)


class DuplicateRequest(BaseModel):
    report: Report
    candidates: list[Report] = Field(max_length=200)
    radius_m: float = Field(150, gt=0, le=5000)
    window_days: int = Field(60, gt=0, le=730)
    threshold: float = Field(0.65, gt=0, le=1)


class PriorityRequest(BaseModel):
    severity: float = Field(ge=0, le=1)
    report_count: int = Field(1, ge=1)
    location_impact: float = Field(0.4, ge=0, le=1)
    safety_flags: list[str] = Field(default_factory=list, max_length=20)
    hours_unresolved: float = Field(0, ge=0)


class SummariseRequest(BaseModel):
    title: str = Field("", max_length=200)
    description: Text
