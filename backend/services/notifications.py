"""
Mental Health App — Notification Service & Scheduler
Handles scheduling of emotion diary reminders and weekly report generation.
"""
from datetime import datetime, timezone
from apscheduler.schedulers.background import BackgroundScheduler
from services.emotion_service import create_or_update_weekly_report
from database import SessionLocal
from models import User

scheduler = BackgroundScheduler()


def start_scheduler():
    """Start the background scheduler."""
    # Weekly report generation: every Monday at 08:00 UTC
    scheduler.add_job(
        generate_all_weekly_reports,
        trigger="cron",
        day_of_week="mon",
        hour=8,
        minute=0,
        id="weekly_reports",
        name="Generate weekly emotion reports",
    )
    scheduler.start()
    print("✅ Scheduler started — weekly reports: Monday 08:00 UTC")


def stop_scheduler():
    """Stop the scheduler gracefully."""
    if scheduler.running:
        scheduler.shutdown(wait=False)


def generate_all_weekly_reports():
    """Generate weekly reports for all users."""
    db = SessionLocal()
    try:
        users = db.query(User).all()
        for user in users:
            try:
                create_or_update_weekly_report(db, user.id)
            except Exception as e:
                print(f"⚠️ Failed to generate report for user {user.id}: {e}")
        print(f"✅ Weekly reports generated for {len(users)} users")
    finally:
        db.close()


def get_notification_schedule(user: User) -> dict:
    """
    Calculate notification times for a user's emotion diary reminders.
    Returns list of hours (0-23) when notifications should fire.
    """
    interval = user.notification_interval_hours or 3
    start = user.notification_start_hour or 6
    end = user.notification_end_hour or 23

    hours = []
    h = start
    while h <= end:
        hours.append(h)
        h += interval

    return {
        "interval_hours": interval,
        "start_hour": start,
        "end_hour": end,
        "times": [f"{h:02d}:00" for h in hours],
        "total_per_day": len(hours),
    }
