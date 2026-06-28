"""
Mental Health App — Emotion Analysis Service
Provides analytics: weekly, monthly, yearly, and custom period emotion tracking.
"""
from datetime import datetime, timedelta, timezone
from typing import List, Dict, Optional, Tuple
from collections import Counter
from sqlalchemy import func
from sqlalchemy.orm import Session
from models import EmotionEntry, WeeklyReport, EmotionType, EMOTION_LABELS_RU, EMOTION_COLORS


def _week_boundaries(reference_date: Optional[datetime] = None) -> Tuple[datetime, datetime]:
    """Get Monday 00:00 to Sunday 23:59:59 for the week containing reference_date."""
    if reference_date is None:
        reference_date = datetime.now(timezone.utc)
    monday = reference_date - timedelta(days=reference_date.weekday())
    monday = monday.replace(hour=0, minute=0, second=0, microsecond=0)
    sunday = monday + timedelta(days=6, hours=23, minutes=59, seconds=59)
    return monday, sunday


def _month_boundaries(year: int, month: int) -> Tuple[datetime, datetime]:
    """First day 00:00 to last day 23:59:59 of the month."""
    from calendar import monthrange
    start = datetime(year, month, 1, tzinfo=timezone.utc)
    _, last_day = monthrange(year, month)
    end = datetime(year, month, last_day, 23, 59, 59, tzinfo=timezone.utc)
    return start, end


def get_entries_in_period(
    db: Session,
    user_id: str,
    start: datetime,
    end: datetime,
) -> List[EmotionEntry]:
    """Get all emotion entries for a user in the given period."""
    return (
        db.query(EmotionEntry)
        .filter(
            EmotionEntry.user_id == user_id,
            EmotionEntry.felt_at >= start,
            EmotionEntry.felt_at <= end,
        )
        .order_by(EmotionEntry.felt_at.asc())
        .all()
    )


def analyze_emotions(entries: List[EmotionEntry]) -> dict:
    """Core analysis: compute stats from a list of emotion entries."""
    if not entries:
        return {
            "total_entries": 0,
            "total_emotions": 0,
            "emotion_counts": {},
            "dominant_emotion": None,
            "emotions_per_day": {},
        }

    # Flatten all emotions
    all_emotions = []
    for entry in entries:
        all_emotions.extend(entry.emotions)

    counts = Counter(all_emotions)
    total_emotions = len(all_emotions)

    # Per-emotion stats with percentages
    emotion_stats = []
    for emotion in EmotionType:
        count = counts.get(emotion.value, 0)
        pct = (count / total_emotions * 100) if total_emotions > 0 else 0
        emotion_stats.append({
            "emotion": emotion.value,
            "label": EMOTION_LABELS_RU[emotion],
            "count": count,
            "percentage": round(pct, 1),
            "color": EMOTION_COLORS[emotion],
        })

    # Sort by count descending
    emotion_stats.sort(key=lambda x: x["count"], reverse=True)

    # Dominant emotion
    dominant = counts.most_common(1)
    dominant_emotion = dominant[0][0] if dominant else None
    dominant_label = EMOTION_LABELS_RU.get(
        EmotionType(dominant_emotion), ""
    ) if dominant_emotion else None

    # Emotions per day (timeline)
    daily: Dict[str, list] = {}
    for entry in entries:
        day = entry.felt_at.strftime("%Y-%m-%d")
        if day not in daily:
            daily[day] = []
        daily[day].extend(entry.emotions)

    timeline = [
        {"date": day, "emotions": list(set(emos)), "count": len(emos)}
        for day, emos in sorted(daily.items())
    ]

    return {
        "total_entries": len(entries),
        "total_emotions": total_emotions,
        "emotion_stats": emotion_stats,
        "dominant_emotion": dominant_emotion,
        "dominant_label": dominant_label,
        "timeline": timeline,
    }


def compute_trend(db: Session, user_id: str, current_week_start: datetime) -> str:
    """Compare current week with previous week to determine trend."""
    prev_start = current_week_start - timedelta(days=7)
    prev_end = current_week_start - timedelta(seconds=1)

    current_entries = get_entries_in_period(
        db, user_id,
        current_week_start,
        current_week_start + timedelta(days=7, seconds=-1)
    )
    prev_entries = get_entries_in_period(db, user_id, prev_start, prev_end)

    # Simple trend: compare "negative" emotion ratio
    negative_emotions = {"fear", "shame", "guilt", "resentment", "sadness", "anger", "loneliness"}

    def neg_ratio(entries_list):
        if not entries_list:
            return 0
        total = 0
        neg = 0
        for e in entries_list:
            total += len(e.emotions)
            neg += sum(1 for em in e.emotions if em in negative_emotions)
        return neg / total if total > 0 else 0

    curr_ratio = neg_ratio(current_entries)
    prev_ratio = neg_ratio(prev_entries) if prev_entries else None

    if prev_ratio is None:
        return "stable"
    diff = curr_ratio - prev_ratio
    if diff < -0.1:
        return "improving"
    elif diff > 0.1:
        return "worsening"
    return "stable"


def generate_weekly_summary(analysis: dict, trend: str) -> str:
    """Generate a human-readable weekly summary in Russian."""
    if analysis["total_entries"] == 0:
        return "За эту неделю не было сделано ни одной записи в дневнике эмоций."

    parts = []
    parts.append(f"За неделю сделано {analysis['total_entries']} записей, "
                 f"отмечено {analysis['total_emotions']} эмоций.")

    if analysis["dominant_emotion"]:
        parts.append(f"Преобладающая эмоция: {analysis['dominant_label']}.")

    # Top 3 emotions
    top3 = analysis["emotion_stats"][:3]
    if top3:
        top3_str = ", ".join(
            f"{s['label'].split(' — ')[0]} ({s['count']})"
            for s in top3 if s["count"] > 0
        )
        parts.append(f"Наиболее частые эмоции: {top3_str}.")

    trend_labels = {
        "improving": "📉 Положительная динамика — негативных эмоций стало меньше.",
        "stable": "➡️ Состояние стабильно.",
        "worsening": "📈 Отрицательная динамика — негативных эмоций стало больше. "
                     "Рекомендуется уделить внимание самочувствию.",
    }
    parts.append(trend_labels.get(trend, ""))

    return "\n".join(parts)


def create_or_update_weekly_report(
    db: Session,
    user_id: str,
    reference_date: Optional[datetime] = None,
) -> WeeklyReport:
    """Generate (or update) the weekly report for the week containing reference_date."""
    week_start, week_end = _week_boundaries(reference_date)
    entries = get_entries_in_period(db, user_id, week_start, week_end)
    analysis = analyze_emotions(entries)
    trend = compute_trend(db, user_id, week_start)
    summary = generate_weekly_summary(analysis, trend)

    # Build emotion counts dict
    emotion_counts = {
        s["emotion"]: s["count"]
        for s in analysis["emotion_stats"]
    }

    # Upsert
    report = (
        db.query(WeeklyReport)
        .filter(
            WeeklyReport.user_id == user_id,
            WeeklyReport.week_start == week_start,
        )
        .first()
    )

    if report:
        report.total_entries = analysis["total_entries"]
        report.dominant_emotion = analysis["dominant_emotion"] or ""
        report.emotion_counts = emotion_counts
        report.trend = trend
        report.summary = summary
    else:
        report = WeeklyReport(
            user_id=user_id,
            week_start=week_start,
            week_end=week_end,
            total_entries=analysis["total_entries"],
            dominant_emotion=analysis["dominant_emotion"] or "",
            emotion_counts=emotion_counts,
            trend=trend,
            summary=summary,
        )
        db.add(report)

    db.commit()
    db.refresh(report)
    return report
