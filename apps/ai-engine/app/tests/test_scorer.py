import pytest
from app.engine.scorer import (
    ConfigValidationError,
    DEFAULT_WEIGHTS,
    score_location, score_work_type, score_work_mode, score_salary, 
    score_institution_type, score_languages, 
    score_culture, score_health_priorities, 
    score_free_text_bonus, score_match,
    validate_scoring_config,
)

def test_perfect_match():
    pref = {
        "location": "Addis Ababa",
        "work_type": "full-time",
        "work_mode": "on-site",
        "salary_min": 30000,
        "salary_max": 60000,
        "institution_type": "hospital",
        "languages": ["Amharic", "English"],
        "culture": "collaborative",
        "health_priorities": ["maternal health", "mental health"],
        "free_text": "I prefer morning shifts and a team-based environment"
    }
    job = {
        "location": "Addis Ababa",
        "work_type": "full-time",
        "work_mode": "On-site",
        "salary_min": 35000,
        "salary_max": 55000,
        "institution_type": "hospital",
        "languages": ["Amharic", "English"],
        "culture": "collaborative",
        "health_priorities": ["maternal health", "mental health"],
        "description": "morning shifts team-based environment"
    }
    score, breakdown = score_match(pref, job, is_employee_matching=True)
    assert breakdown['location'] == 25.0
    assert breakdown['work_type'] == 10.0
    assert breakdown['work_mode'] == 10.0
    assert breakdown['salary'] == 20.0
    assert breakdown['institution_type'] == 10.0
    assert breakdown['languages'] == 10.0
    assert breakdown['culture'] == 5.0
    assert breakdown['health_priorities'] == 10.0
    assert breakdown['free_text_bonus'] > 0
    assert score == 100.0

def test_zero_match():
    pref = {
        "location": "Addis Ababa",
        "work_type": "full-time",
        "work_mode": "on-site",
        "salary_min": 30000,
        "salary_max": 60000,
        "institution_type": "hospital",
        "languages": ["Amharic", "English"],
        "culture": "collaborative",
        "health_priorities": ["maternal health", "mental health"]
    }
    job = {
        "location": "Dire Dawa",
        "work_type": "part-time",
        "work_mode": "remote",
        "salary_min": 70000,
        "salary_max": 80000,
        "institution_type": "clinic",
        "languages": ["Oromo"],
        "culture": "independent",
        "health_priorities": ["dental care"]
    }
    score, breakdown = score_match(pref, job, is_employee_matching=True)
    assert breakdown['location'] == 0.0
    assert breakdown['work_type'] == 0.0
    assert breakdown['work_mode'] == 0.0
    assert breakdown['salary'] == 0.0
    assert breakdown['institution_type'] == 0.0
    assert breakdown['languages'] == 0.0
    assert breakdown['culture'] == 0.0
    assert breakdown['health_priorities'] == 0.0
    assert score == 0.0

def test_partial_salary_overlap():
    # p_min=30000, p_max=60000
    # a_min=50000, a_max=70000
    # overlap is from 50000 to 60000 (partial)
    assert score_salary(30000, 60000, 50000, 70000) == 10.0

@pytest.mark.parametrize("bounds", [
    (None, 60000, 30000, 50000),
    (30000, None, 30000, 50000),
    (30000, 60000, None, 50000),
    (30000, 60000, 30000, None),
])
def test_missing_salary_bounds_are_unknown(bounds):
    assert score_salary(*bounds) == 0.0

def test_language_shared():
    # 2 shared languages
    assert score_languages(["Amharic", "English"], ["Amharic", "English", "Oromo"]) == 10.0
    # 1 shared language
    assert score_languages(["Amharic", "English"], ["English", "Oromo"]) == 5.0

def test_health_priorities():
    # 4 total preferences, 2 matched
    assert score_health_priorities(["a", "b", "c", "d"], ["a", "c", "x", "y"]) == 5.0

def test_nullable_lists_do_not_crash_score_match():
    preferences = {"languages": None, "health_priorities": None}
    job = {
        "languages": None,
        "health_priorities": None,
        "salary_min": None,
        "salary_max": None,
        "description": "Nurse, ICU!",
    }

    score, breakdown = score_match(preferences, job)

    assert score == 0.0
    assert breakdown["languages"] == 0.0
    assert breakdown["health_priorities"] == 0.0
    assert breakdown["salary"] == 0.0
    assert breakdown["free_text_bonus"] == 0.0

def test_free_text_bonus_strips_punctuation():
    assert score_free_text_bonus("nurse, ICU!", "Nurse ICU", []) == 2.0

def test_cap_final_score():
    pref = {
        "location": "Addis Ababa",
        "work_type": "full-time",
        "work_mode": "on-site",
        "salary_min": 30000,
        "salary_max": 60000,
        "institution_type": "hospital",
        "languages": ["Amharic", "English"],
        "culture": "collaborative",
        "health_priorities": ["maternal health", "mental health"],
        "free_text": "nurse team morning"
    }
    job = {
        "location": "Addis Ababa",
        "work_type": "full-time",
        "work_mode": "on-site",
        "salary_min": 35000,
        "salary_max": 55000,
        "institution_type": "hospital",
        "languages": ["Amharic", "English"],
        "culture": "collaborative",
        "health_priorities": ["maternal health", "mental health"],
        "description": "nurse team morning"
    }
    score, breakdown = score_match(pref, job, is_employee_matching=True)
    # Total base match = 100, free_text adds more
    assert sum(breakdown.values()) > 100
    assert score == 100.0


def test_work_mode_missing_never_matches():
    assert score_work_mode("On-site", "on-site") == 10.0
    assert score_work_mode("On-site", None) == 0.0
    assert score_work_mode("On-site", "") == 0.0
    assert score_work_mode(None, "On-site") == 0.0
    assert score_work_mode("", "On-site") == 0.0
    assert score_work_mode(None, None) == 0.0
    assert score_work_mode("", "") == 0.0


def test_institution_type_ignores_case():
    assert score_institution_type("Hospital", "HOSPITAL") == 10.0
    assert score_institution_type("hospital", "Hospital") == 10.0


def test_location_prefers_city_with_location_fallback():
    pref = {"location": "Addis Ababa"}
    # Matches city even when neighborhood is in location
    _, b1 = score_match(pref, {"city": "Addis Ababa", "location": "Bole"}, is_employee_matching=True)
    assert b1["location"] == 25.0

    # Falls back to location when city is empty or None
    _, b2 = score_match(pref, {"city": "", "location": "Addis Ababa"}, is_employee_matching=True)
    assert b2["location"] == 25.0
    _, b3 = score_match(pref, {"city": None, "location": "Addis Ababa"}, is_employee_matching=True)
    assert b3["location"] == 25.0

    # Employer matching: job city overrides job location
    _, b4 = score_match({"city": "Addis Ababa", "location": "Bole"}, {"location": "Addis Ababa"}, is_employee_matching=False)
    assert b4["location"] == 25.0
    _, b5 = score_match({"city": "", "location": "Addis Ababa"}, {"location": "Addis Ababa"}, is_employee_matching=False)
    assert b5["location"] == 25.0


def test_v1_config_regression_matches_baseline_path():
    sample_pairs = [
        (
            {
                "location": "Addis Ababa",
                "work_type": "Full-time",
                "work_mode": "On-site",
                "salary_min": 20000,
                "salary_max": 35000,
                "institution_type": "Hospital",
                "languages": ["Amharic", "English"],
                "culture": "Collaborative",
                "health_priorities": ["Primary Care", "Maternal Health"],
                "free_text": "Experienced emergency nurse in Addis",
            },
            {
                "city": "Addis Ababa",
                "work_type": "Full-time",
                "work_mode": "On-site",
                "salary_min": 25000,
                "salary_max": 30000,
                "institution_type": "Hospital",
                "languages": ["Amharic"],
                "culture": "Collaborative",
                "health_priorities": ["Primary Care"],
                "description": "Emergency nurse needed in Addis",
            },
        ),
        (
            {"location": "Adama", "salary_min": 15000, "salary_max": 25000, "languages": ["Oromo"]},
            {"city": "Dire Dawa", "salary_min": 18000, "salary_max": 28000, "languages": ["Oromo", "Amharic"]},
        ),
    ]

    for pref, job in sample_pairs:
        s_old, b_old = score_match(pref, job, is_employee_matching=True)
        s_v1, b_v1 = score_match(
            pref,
            job,
            is_employee_matching=True,
            weights=DEFAULT_WEIGHTS,
            model_key="weighted_rule_v1",
        )
        assert s_v1 == s_old
        assert b_v1 == b_old


def test_custom_weights_and_strict_location_mode():
    pref = {
        "location": "Hawassa",
        "work_type": "Full-time",
        "work_mode": "On-site",
        "salary_min": 20000,
        "salary_max": 40000,
        "institution_type": "Clinic",
        "languages": ["Amharic"],
        "culture": "Mission-driven",
        "health_priorities": ["Primary Care"],
    }
    job_different_city = {
        "city": "Bahir Dar",
        "work_type": "Full-time",
        "work_mode": "On-site",
        "salary_min": 22000,
        "salary_max": 38000,
        "institution_type": "Clinic",
        "languages": ["Amharic"],
        "culture": "Mission-driven",
        "health_priorities": ["Primary Care"],
    }
    custom_weights = {
        "location": 40,
        "salary": 10,
        "work_type": 10,
        "work_mode": 10,
        "institution_type": 5,
        "languages": 10,
        "health_priorities": 10,
        "culture": 5,
        "free_text_bonus": 0,
    }
    score_weighted, b_weighted = score_match(
        pref, job_different_city, weights=custom_weights, model_key="weighted_rule_v1"
    )
    assert score_weighted == 55.0
    assert b_weighted["salary"] == 10.0

    # strict_location_v1 zeroes non-remote matches with 0 location overlap
    score_strict, _ = score_match(
        pref, job_different_city, weights=custom_weights, model_key="strict_location_v1"
    )
    assert score_strict == 0.0

    # Remote roles are NOT zeroed out by strict_location_v1
    job_remote = {**job_different_city, "work_mode": "Remote"}
    score_strict_remote, _ = score_match(
        pref, job_remote, weights=custom_weights, model_key="strict_location_v1"
    )
    assert score_strict_remote > 0.0


def test_scorer_validation_rejects_bad_bounds_protected_and_non100_base():
    # Base sum != 100
    bad_sum = {**DEFAULT_WEIGHTS, "location": 30}
    with pytest.raises(ConfigValidationError):
        validate_scoring_config(bad_sum, "weighted_rule_v1")

    # Out of bounds
    bad_bounds = {**DEFAULT_WEIGHTS, "location": 46, "salary": 0, "culture": 4}
    with pytest.raises(ConfigValidationError):
        validate_scoring_config(bad_bounds, "weighted_rule_v1")

    # Protected attribute or unknown key
    with pytest.raises(ConfigValidationError):
        validate_scoring_config({**DEFAULT_WEIGHTS, "gender": 5}, "weighted_rule_v1")
    with pytest.raises(ConfigValidationError):
        validate_scoring_config({**DEFAULT_WEIGHTS, "unknown_key": 5}, "weighted_rule_v1")

    # FastAPI endpoint returns 422 on invalid payload
    from fastapi import HTTPException
    from app.main import match_employee
    with pytest.raises(HTTPException) as exc_info:
        match_employee({"preferences": {}, "jobs": [], "weights": bad_sum})
    assert exc_info.value.status_code == 422


def test_flask_match_employer_and_employee_honor_weights_and_return_422():
    import os
    import sys
    ai_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    if ai_root not in sys.path:
        sys.path.insert(0, ai_root)

    from main import create_app

    client = create_app().test_client()
    custom_weights = {
        **DEFAULT_WEIGHTS,
        "location": 40,
        "salary": 5,
    }

    # Employer matching with custom weights (location boosted to 40)
    res = client.post(
        "/match/employer",
        json={
            "desired_profile": {"location": "Addis Ababa", "work_mode": "On-site"},
            "candidates": [{"id": "c1", "name": "Abebe", "location": "Addis Ababa", "work_mode": "On-site"}],
            "weights": custom_weights,
            "model_key": "weighted_rule_v1",
        },
    )
    assert res.status_code == 200
    body = res.get_json()
    assert body["matches"][0]["breakdown"]["location"] == 40.0
    assert body["matches"][0]["score"] == 50.0

    # strict_location_v1 zeroes non-remote mismatch
    res_strict = client.post(
        "/match/employer",
        json={
            "desired_profile": {"location": "Addis Ababa", "work_mode": "On-site", "work_type": "Full-time"},
            "candidates": [{"id": "c2", "name": "Hanna", "location": "Hawassa", "work_mode": "On-site", "work_type": "Full-time"}],
            "weights": custom_weights,
            "model_key": "strict_location_v1",
        },
    )
    assert res_strict.status_code == 200
    assert res_strict.get_json()["matches"][0]["score"] == 0.0

    # Invalid weights rejected with 422
    bad_res = client.post(
        "/match/employer",
        json={
            "desired_profile": {"location": "Addis Ababa"},
            "candidates": [],
            "weights": {**DEFAULT_WEIGHTS, "location": 30},
        },
    )
    assert bad_res.status_code == 422
