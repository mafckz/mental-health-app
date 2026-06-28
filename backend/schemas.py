"""
Mental Health App — Pydantic Schemas
"""
from pydantic import BaseModel, Field, field_validator
from typing import Optional, List, Dict
from datetime import datetime


# ─────────────────────────────── Auth ────────────────────────────────

class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=100)
    password: str = Field(min_length=4, max_length=100)
    display_name: str = Field(default="")

class UserLogin(BaseModel):
    username: str
    password: str

class UserResponse(BaseModel):
    id: str
    username: str
    display_name: str
    notification_enabled: bool
    notification_interval_hours: int
    notification_start_hour: int
    notification_end_hour: int
    created_at: datetime

    class Config:
        from_attributes = True

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class UserUpdate(BaseModel):
    display_name: Optional[str] = None
    notification_enabled: Optional[bool] = None
    notification_interval_hours: Optional[int] = Field(default=None, ge=1, le=12)
    notification_start_hour: Optional[int] = Field(default=None, ge=0, le=23)
    notification_end_hour: Optional[int] = Field(default=None, ge=0, le=23)


# ─────────────────────────────── BDI ────────────────────────────────

class BDIQuestion(BaseModel):
    """One BDI category with its 4-5 statements."""
    category: int               # 1-21
    statements: List[str]       # 4-5 statements, index = score 0-3

class BDITestQuestions(BaseModel):
    test_name: str = "Шкала депрессии Бека (Beck Depression Inventory)"
    instructions: str
    questions: List[BDIQuestion]

class BDISubmitRequest(BaseModel):
    """Submit answers for all 21 categories."""
    answers: Dict[str, int]                 # {"1": 0, "2": 2, ..., "21": 1}
    intentional_weight_loss: bool = False    # for question 19

    @field_validator("answers")
    @classmethod
    def validate_21_items(cls, v):
        for i in range(1, 22):
            key = str(i)
            if key not in v:
                raise ValueError(f"Missing answer for category {i}")
            if not 0 <= v[key] <= 3:
                raise ValueError(f"Category {i} score must be 0-3")
        return v

class BDITestResultResponse(BaseModel):
    id: str
    created_at: datetime
    total_score: int
    cognitive_affective: int
    somatic: int
    level: str
    level_label: str
    interpretation: str
    answers: Dict[str, int]
    intentional_weight_loss: Optional[bool] = False

    class Config:
        from_attributes = True

class BDIHistoryResponse(BaseModel):
    tests: List[BDITestResultResponse]
    total: int
    trend: Optional[str] = None   # improving / stable / worsening


# ─────────────────────────────── Emotions ────────────────────────────────

class EmotionEntryCreate(BaseModel):
    emotions: List[str]  # ["fear", "shame", ...]
    note: str = ""
    intensity: Optional[int] = Field(default=None, ge=1, le=5)
    felt_at: Optional[datetime] = None  # defaults to now

    @field_validator("emotions")
    @classmethod
    def validate_emotions(cls, v):
        allowed = {"fear", "shame", "guilt", "resentment", "loneliness", "sadness", "boredom", "anger"}
        for e in v:
            if e not in allowed:
                raise ValueError(f"Unknown emotion: {e}")
        return v

class EmotionEntryResponse(BaseModel):
    id: str
    created_at: datetime
    felt_at: datetime
    emotions: List[str]
    emotion_labels: Dict[str, str]
    note: str
    intensity: Optional[int] = None
    prompted: bool

    class Config:
        from_attributes = True

class EmotionEntriesResponse(BaseModel):
    entries: List[EmotionEntryResponse]
    total: int


# ─────────────────────────────── Analysis ────────────────────────────────

class EmotionStats(BaseModel):
    """Per-emotion statistics."""
    emotion: str
    label: str
    count: int
    percentage: float
    color: str

class EmotionTimeline(BaseModel):
    """Daily aggregated emotions for a period."""
    date: str                # "2026-06-28"
    emotions: List[str]
    count: int

class EmotionAnalysisResponse(BaseModel):
    period: str              # "week", "month", "year", "all"
    start_date: str
    end_date: str
    total_entries: int
    total_emotions: int
    emotion_stats: List[EmotionStats]
    dominant_emotion: Optional[str] = None
    dominant_label: Optional[str] = None
    trend: Optional[str] = None  # improving / stable / worsening
    timeline: List[EmotionTimeline] = []
    summary: str = ""

class WeeklyReportResponse(BaseModel):
    id: str
    created_at: datetime
    week_start: datetime
    week_end: datetime
    total_entries: int
    dominant_emotion: str
    emotion_counts: Dict[str, int]
    trend: str
    summary: str

    class Config:
        from_attributes = True


# ─────────────────────────────── Health ────────────────────────────────

class HealthResponse(BaseModel):
    status: str = "ok"
    version: str = "1.0.0"
