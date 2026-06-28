"""
Mental Health App — BDI (Beck Depression Inventory) Routes
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from database import get_db
from models import User, BDITestResult
from schemas import (
    BDITestQuestions, BDIQuestion, BDISubmitRequest,
    BDITestResultResponse, BDIHistoryResponse,
)
from services.bdi_service import (
    get_bdi_questions, get_bdi_instructions,
    calculate_bdi_score, calculate_trend,
)
from auth import require_user
from typing import List

router = APIRouter(prefix="/api/bdi", tags=["bdi"])


@router.get("/questions", response_model=BDITestQuestions)
def get_questions():
    """Get all 21 BDI categories with statements."""
    categories = get_bdi_questions()
    return BDITestQuestions(
        test_name="Шкала депрессии Бека (Beck Depression Inventory: BDI)",
        instructions=get_bdi_instructions(),
        questions=[
            BDIQuestion(
                category=cat["category"],
                statements=cat["statements"],
            )
            for cat in categories
        ],
    )


@router.post("/submit", response_model=BDITestResultResponse, status_code=201)
def submit_test(
    data: BDISubmitRequest,
    current_user: User = Depends(require_user),
    db: Session = Depends(get_db),
):
    """Submit BDI test answers and get scored result."""
    result = calculate_bdi_score(data.answers)

    test = BDITestResult(
        user_id=current_user.id,
        scores=data.answers,
        total_score=result["total_score"],
        cognitive_affective=result["cognitive_affective"],
        somatic=result["somatic"],
        level=result["level"],
        intentional_weight_loss=data.intentional_weight_loss,
    )
    db.add(test)
    db.commit()
    db.refresh(test)

    return BDITestResultResponse(
        id=test.id,
        created_at=test.created_at,
        total_score=test.total_score,
        cognitive_affective=test.cognitive_affective,
        somatic=test.somatic,
        level=test.level,
        level_label=result["level_label"],
        interpretation=result["interpretation"],
        answers=data.answers,
        intentional_weight_loss=data.intentional_weight_loss,
    )


@router.get("/history", response_model=BDIHistoryResponse)
def get_history(
    limit: int = 20,
    current_user: User = Depends(require_user),
    db: Session = Depends(get_db),
):
    """Get user's BDI test history."""
    tests = (
        db.query(BDITestResult)
        .filter(BDITestResult.user_id == current_user.id)
        .order_by(BDITestResult.created_at.desc())
        .limit(limit)
        .all()
    )

    results = []
    for t in tests:
        # Recalculate interpretation for display
        calc = calculate_bdi_score(t.scores)
        results.append(BDITestResultResponse(
            id=t.id,
            created_at=t.created_at,
            total_score=t.total_score,
            cognitive_affective=t.cognitive_affective,
            somatic=t.somatic,
            level=t.level,
            level_label=calc["level_label"],
            interpretation=calc["interpretation"],
            answers=t.scores,
            intentional_weight_loss=t.intentional_weight_loss,
        ))

    # Trend between last two tests
    trend = None
    if len(results) >= 2:
        trend = calculate_trend(results[1].total_score, results[0].total_score)

    return BDIHistoryResponse(
        tests=results,
        total=len(results),
        trend=trend,
    )


@router.get("/results/{test_id}", response_model=BDITestResultResponse)
def get_result(
    test_id: str,
    current_user: User = Depends(require_user),
    db: Session = Depends(get_db),
):
    """Get a specific BDI test result."""
    test = (
        db.query(BDITestResult)
        .filter(BDITestResult.id == test_id, BDITestResult.user_id == current_user.id)
        .first()
    )
    if not test:
        raise HTTPException(status_code=404, detail="Результат теста не найден")

    calc = calculate_bdi_score(test.scores)
    return BDITestResultResponse(
        id=test.id,
        created_at=test.created_at,
        total_score=test.total_score,
        cognitive_affective=test.cognitive_affective,
        somatic=test.somatic,
        level=test.level,
        level_label=calc["level_label"],
        interpretation=calc["interpretation"],
        answers=test.scores,
        intentional_weight_loss=test.intentional_weight_loss,
    )
