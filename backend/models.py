"""
Mental Health App — SQLAlchemy Models
"""
import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Integer, Float, Boolean, DateTime, ForeignKey,
    Text, JSON, Enum as SAEnum, UniqueConstraint
)
from sqlalchemy.orm import relationship
from database import Base
import enum


def gen_uuid():
    return str(uuid.uuid4())


def utcnow():
    return datetime.now(timezone.utc)


# ─────────────────────────────── Enums ────────────────────────────────

class EmotionType(str, enum.Enum):
    FEAR = "fear"              # Страх
    SHAME = "shame"            # Стыд
    GUILT = "guilt"            # Вина
    RESENTMENT = "resentment"  # Обида
    LONELINESS = "loneliness"  # Одиночество
    SADNESS = "sadness"        # Грусть
    BOREDOM = "boredom"        # Скука
    ANGER = "anger"            # Злость


EMOTION_LABELS_RU = {
    EmotionType.FEAR: "Страх — ощущение угрозы, небезопасности",
    EmotionType.SHAME: "Стыд — ощущение неполноценности, малой значимости",
    EmotionType.GUILT: "Вина — ощущение несправедливости по отношению к другим",
    EmotionType.RESENTMENT: "Обида — ощущение несправедливости по отношению ко мне",
    EmotionType.LONELINESS: "Одиночество — отсутствие значимых отношений",
    EmotionType.SADNESS: "Грусть — потеря ценной вещи или отношений",
    EmotionType.BOREDOM: "Скука — отсутствие значимых изменений в жизни",
    EmotionType.ANGER: "Злость — боль физическая/душевная, нарушение границ",
}

EMOTION_COLORS = {
    EmotionType.FEAR: "#8B0000",
    EmotionType.SHAME: "#4B0082",
    EmotionType.GUILT: "#2F4F4F",
    EmotionType.RESENTMENT: "#B8860B",
    EmotionType.LONELINESS: "#1E3A5F",
    EmotionType.SADNESS: "#2E5090",
    EmotionType.BOREDOM: "#696969",
    EmotionType.ANGER: "#B22222",
}


class BDIDepressionLevel(str, enum.Enum):
    NONE = "none"               # 0-9
    MILD = "mild"               # 10-15
    MODERATE = "moderate"       # 16-19
    SEVERE = "severe"           # 20-29
    EXTREME = "extreme"         # 30-63


# ─────────────────────────────── Models ────────────────────────────────

class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    username = Column(String(100), unique=True, nullable=False, index=True)
    hashed_password = Column(String(200), nullable=False)
    display_name = Column(String(200), default="")
    created_at = Column(DateTime(timezone=True), default=utcnow)
    notification_enabled = Column(Boolean, default=True)
    notification_interval_hours = Column(Integer, default=3)
    notification_start_hour = Column(Integer, default=6)
    notification_end_hour = Column(Integer, default=23)

    bdi_tests = relationship("BDITestResult", back_populates="user")
    emotion_entries = relationship("EmotionEntry", back_populates="user")


class BDITestResult(Base):
    """Beck Depression Inventory test result — one per test session."""
    __tablename__ = "bdi_tests"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    # Per-category scores (21 items, 0-3 each)
    scores = Column(JSON, nullable=False)  # {"1": 0, "2": 1, ..., "21": 2}

    total_score = Column(Integer, nullable=False)          # 0-63
    cognitive_affective = Column(Integer, nullable=False)  # items 1-13 (0-39)
    somatic = Column(Integer, nullable=False)              # items 14-21 (0-24)
    level = Column(String(20), nullable=False)             # BDIDepressionLevel

    # For question 19: intentional weight loss flag
    intentional_weight_loss = Column(Boolean, default=False)

    user = relationship("User", back_populates="bdi_tests")


class EmotionEntry(Base):
    """Single emotion diary entry."""
    __tablename__ = "emotion_entries"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    # The time the emotion was felt (may differ from created_at)
    felt_at = Column(DateTime(timezone=True), nullable=False, index=True)

    # List of emotions selected: ["fear", "shame", "guilt", ...]
    emotions = Column(JSON, nullable=False)

    # Optional free-text note
    note = Column(Text, default="")

    # Intensity 1-5 (optional)
    intensity = Column(Integer, default=None, nullable=True)

    # Whether this entry was prompted by a scheduled notification
    prompted = Column(Boolean, default=False)

    user = relationship("User", back_populates="emotion_entries")


class WeeklyReport(Base):
    """Auto-generated weekly analysis report."""
    __tablename__ = "weekly_reports"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    week_start = Column(DateTime(timezone=True), nullable=False)
    week_end = Column(DateTime(timezone=True), nullable=False)

    total_entries = Column(Integer, default=0)
    dominant_emotion = Column(String(50), default="")
    emotion_counts = Column(JSON, default=dict)

    # Trend: "improving", "stable", "worsening"
    trend = Column(String(20), default="stable")
    summary = Column(Text, default="")

    __table_args__ = (
        UniqueConstraint("user_id", "week_start", name="uq_user_week"),
    )
