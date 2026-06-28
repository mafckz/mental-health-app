"""
Mental Health App — Emotion Diary Routes
CRUD for emotion entries + analysis endpoints.
"""
from datetime import datetime, timedelta, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from database import get_db
from models import (
    User, EmotionEntry, WeeklyReport,
    EmotionType, EMOTION_LABELS_RU, EMOTION_COLORS,
)
from schemas import (
    EmotionEntryCreate, EmotionEntryResponse,
    EmotionEntriesResponse, EmotionAnalysisResponse,
    EmotionStats, EmotionTimeline, WeeklyReportResponse,
)
from services.emotion_service import (
    get_entries_in_period, analyze_emotions,
    compute_trend, generate_weekly_summary,
    create_or_update_weekly_report, _week_boundaries, _month_boundaries,
)
from auth import require_user

router = APIRouter(prefix="/api/emotions", tags=["emotions"])


# ──────────────────────── CRUD ────────────────────────────

@router.post("/", response_model=EmotionEntryResponse, status_code=201)
def create_entry(
    data: EmotionEntryCreate,
    current_user: User = Depends(require_user),
    db: Session = Depends(get_db),
):
    """Log an emotion diary entry."""
    entry = EmotionEntry(
        user_id=current_user.id,
        emotions=data.emotions,
        note=data.note,
        intensity=data.intensity,
        felt_at=data.felt_at or datetime.now(timezone.utc),
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return _entry_to_response(entry)


@router.get("/", response_model=EmotionEntriesResponse)
def list_entries(
    limit: int = Query(default=50, le=200),
    offset: int = Query(default=0),
    start_date: Optional[str] = Query(default=None, description="YYYY-MM-DD"),
    end_date: Optional[str] = Query(default=None, description="YYYY-MM-DD"),
    current_user: User = Depends(require_user),
    db: Session = Depends(get_db),
):
    """List emotion entries with optional date filtering."""
    query = db.query(EmotionEntry).filter(
        EmotionEntry.user_id == current_user.id
    ).order_by(EmotionEntry.felt_at.desc())

    if start_date:
        start = datetime.fromisoformat(start_date).replace(tzinfo=timezone.utc)
        query = query.filter(EmotionEntry.felt_at >= start)
    if end_date:
        end = datetime.fromisoformat(end_date).replace(
            hour=23, minute=59, second=59, tzinfo=timezone.utc
        )
        query = query.filter(EmotionEntry.felt_at <= end)

    total = query.count()
    entries = query.offset(offset).limit(limit).all()

    return EmotionEntriesResponse(
        entries=[_entry_to_response(e) for e in entries],
        total=total,
    )


# ──────────────────────── Emotions Catalog ────────────────────────────

@router.get("/catalog")
def emotions_catalog():
    """Get the list of all 8 emotions with labels and colors."""
    return [
        {
            "id": e.value,
            "label": EMOTION_LABELS_RU[e],
            "color": EMOTION_COLORS[e],
        }
        for e in EmotionType
    ]


@router.get("/{entry_id}", response_model=EmotionEntryResponse)
def get_entry(
    entry_id: str,
    current_user: User = Depends(require_user),
    db: Session = Depends(get_db),
):
    """Get a single emotion entry."""
    entry = (
        db.query(EmotionEntry)
        .filter(EmotionEntry.id == entry_id, EmotionEntry.user_id == current_user.id)
        .first()
    )
    if not entry:
        raise HTTPException(status_code=404, detail="Запись не найдена")
    return _entry_to_response(entry)


@router.delete("/{entry_id}", status_code=204)
def delete_entry(
    entry_id: str,
    current_user: User = Depends(require_user),
    db: Session = Depends(get_db),
):
    """Delete an emotion entry."""
    entry = (
        db.query(EmotionEntry)
        .filter(EmotionEntry.id == entry_id, EmotionEntry.user_id == current_user.id)
        .first()
    )
    if not entry:
        raise HTTPException(status_code=404, detail="Запись не найдена")
    db.delete(entry)
    db.commit()


# ──────────────────────── Analysis ────────────────────────────

@router.get("/analysis/week", response_model=EmotionAnalysisResponse)
def analysis_week(
    date: Optional[str] = Query(default=None, description="YYYY-MM-DD within the week"),
    current_user: User = Depends(require_user),
    db: Session = Depends(get_db),
):
    """Get emotion analysis for the current (or specified) week."""
    ref = datetime.fromisoformat(date) if date else datetime.now(timezone.utc)
    start, end = _week_boundaries(ref)
    return _build_analysis_response(db, current_user.id, "week", start, end)


@router.get("/analysis/month", response_model=EmotionAnalysisResponse)
def analysis_month(
    year: Optional[int] = Query(default=None),
    month: Optional[int] = Query(default=None, ge=1, le=12),
    current_user: User = Depends(require_user),
    db: Session = Depends(get_db),
):
    """Get emotion analysis for the specified (or current) month."""
    now = datetime.now(timezone.utc)
    y = year or now.year
    m = month or now.month
    start, end = _month_boundaries(y, m)
    return _build_analysis_response(db, current_user.id, "month", start, end)


@router.get("/analysis/year", response_model=EmotionAnalysisResponse)
def analysis_year(
    year: Optional[int] = Query(default=None),
    current_user: User = Depends(require_user),
    db: Session = Depends(get_db),
):
    """Get emotion analysis for the specified (or current) year."""
    now = datetime.now(timezone.utc)
    y = year or now.year
    start = datetime(y, 1, 1, tzinfo=timezone.utc)
    end = datetime(y, 12, 31, 23, 59, 59, tzinfo=timezone.utc)
    return _build_analysis_response(db, current_user.id, "year", start, end)


@router.get("/analysis/all", response_model=EmotionAnalysisResponse)
def analysis_all(
    current_user: User = Depends(require_user),
    db: Session = Depends(get_db),
):
    """Get emotion analysis for all time."""
    start = datetime(2000, 1, 1, tzinfo=timezone.utc)
    end = datetime(2100, 1, 1, tzinfo=timezone.utc)
    return _build_analysis_response(db, current_user.id, "all", start, end)


@router.get("/analysis/custom", response_model=EmotionAnalysisResponse)
def analysis_custom(
    start_date: str = Query(..., description="YYYY-MM-DD"),
    end_date: str = Query(..., description="YYYY-MM-DD"),
    current_user: User = Depends(require_user),
    db: Session = Depends(get_db),
):
    """Get emotion analysis for a custom date range."""
    start = datetime.fromisoformat(start_date).replace(tzinfo=timezone.utc)
    end = datetime.fromisoformat(end_date).replace(
        hour=23, minute=59, second=59, tzinfo=timezone.utc
    )
    if start > end:
        raise HTTPException(400, "start_date must be before end_date")
    return _build_analysis_response(db, current_user.id, "custom", start, end)


# ──────────────────────── Weekly Report ────────────────────────────

@router.get("/report/weekly", response_model=WeeklyReportResponse)
def get_weekly_report(
    current_user: User = Depends(require_user),
    db: Session = Depends(get_db),
):
    """Get or generate the current weekly report."""
    report = create_or_update_weekly_report(db, current_user.id)
    return WeeklyReportResponse.model_validate(report)


@router.get("/reports", response_model=list[WeeklyReportResponse])
def list_weekly_reports(
    limit: int = Query(default=12, le=52),
    current_user: User = Depends(require_user),
    db: Session = Depends(get_db),
):
    """List past weekly reports."""
    reports = (
        db.query(WeeklyReport)
        .filter(WeeklyReport.user_id == current_user.id)
        .order_by(WeeklyReport.week_start.desc())
        .limit(limit)
        .all()
    )
    return [WeeklyReportResponse.model_validate(r) for r in reports]


# ──────────────────────── Helpers ────────────────────────────

def _entry_to_response(entry: EmotionEntry) -> EmotionEntryResponse:
    labels = {}
    for em in entry.emotions:
        try:
            labels[em] = EMOTION_LABELS_RU[EmotionType(em)]
        except ValueError:
            labels[em] = em
    return EmotionEntryResponse(
        id=entry.id,
        created_at=entry.created_at,
        felt_at=entry.felt_at,
        emotions=entry.emotions,
        emotion_labels=labels,
        note=entry.note,
        intensity=entry.intensity,
        prompted=entry.prompted,
    )


def _build_analysis_response(
    db: Session, user_id: str, period: str, start: datetime, end: datetime,
) -> EmotionAnalysisResponse:
    entries = get_entries_in_period(db, user_id, start, end)
    analysis = analyze_emotions(entries)

    trend = None
    if period == "week":
        trend = compute_trend(db, user_id, start)
    elif period == "month":
        # Compare with previous month
        prev_start = (start.replace(day=1) - timedelta(days=1)).replace(day=1)
        prev_entries = get_entries_in_period(db, user_id, prev_start, start - timedelta(seconds=1))
        # Simple trend based on entry count ratio
        if prev_entries and len(prev_entries) > 0:
            curr_avg = analysis["total_emotions"] / max(len(entries), 1)
            prev_avg = sum(len(e.emotions) for e in prev_entries) / len(prev_entries)
            if curr_avg < prev_avg * 0.8:
                trend = "improving"
            elif curr_avg > prev_avg * 1.2:
                trend = "worsening"
            else:
                trend = "stable"

    summary = generate_weekly_summary(analysis, trend or "stable") if period == "week" else ""

    return EmotionAnalysisResponse(
        period=period,
        start_date=start.strftime("%Y-%m-%d"),
        end_date=end.strftime("%Y-%m-%d"),
        total_entries=analysis["total_entries"],
        total_emotions=analysis["total_emotions"],
        emotion_stats=[
            EmotionStats(**s) for s in analysis["emotion_stats"]
        ],
        dominant_emotion=analysis["dominant_emotion"],
        dominant_label=analysis["dominant_label"],
        trend=trend,
        timeline=[
            EmotionTimeline(**t) for t in analysis["timeline"]
        ],
        summary=summary,
    )
