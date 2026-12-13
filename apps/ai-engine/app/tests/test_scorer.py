import pytest
from app.engine.scorer import (
    score_location, score_work_type, score_work_mode, score_salary, 
    score_institution_type, score_languages, 
    score_culture, score_health_priorities, 
    score_free_text_bonus, score_match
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
