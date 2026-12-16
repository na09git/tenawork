import math
import re

from app.engine.normalizer import normalize_string, normalize_list

BASE_WEIGHT_BOUNDS = {
    "location": (0.0, 45.0),
    "salary": (0.0, 40.0),
    "work_type": (0.0, 25.0),
    "work_mode": (0.0, 25.0),
    "institution_type": (0.0, 25.0),
    "languages": (0.0, 25.0),
    "health_priorities": (0.0, 25.0),
    "culture": (0.0, 20.0),
}

BONUS_WEIGHT_BOUNDS = {
    "free_text_bonus": (0.0, 15.0),
}

WEIGHT_BOUNDS = {**BASE_WEIGHT_BOUNDS, **BONUS_WEIGHT_BOUNDS}

DEFAULT_WEIGHTS = {
    "location": 25.0,
    "salary": 20.0,
    "work_type": 10.0,
    "work_mode": 10.0,
    "institution_type": 10.0,
    "languages": 10.0,
    "health_priorities": 10.0,
    "culture": 5.0,
    "free_text_bonus": 5.0,
}

PROTECTED_ATTRIBUTE_KEYS = frozenset({
    "gender",
    "sex",
    "age",
    "date_of_birth",
    "dob",
    "birth_date",
    "ethnicity",
    "race",
    "religion",
    "marital_status",
    "disability",
    "nationality",
    "national_id",
    "tin_number",
    "license_number",
    "religion_preference",
})

ALLOWED_MODEL_KEYS = frozenset({"weighted_rule_v1", "strict_location_v1"})
DEFAULT_MODEL_KEY = "weighted_rule_v1"


class ConfigValidationError(ValueError):
    """Raised when an AI engine weights or model payload violates governance rules."""


def validate_scoring_config(weights=None, model_key=None):
    resolved_model = DEFAULT_MODEL_KEY if model_key is None else str(model_key).strip()
    if resolved_model not in ALLOWED_MODEL_KEYS:
        raise ConfigValidationError(
            f"Unsupported model_key '{model_key}'. Allowed: {sorted(ALLOWED_MODEL_KEYS)}"
        )

    if weights is None:
        return dict(DEFAULT_WEIGHTS), resolved_model

    if not isinstance(weights, dict):
        raise ConfigValidationError("'weights' must be an object mapping factor names to numbers")

    normalized = {}
    for raw_key, raw_val in weights.items():
        key = str(raw_key).strip()
        if key.lower() in PROTECTED_ATTRIBUTE_KEYS:
            raise ConfigValidationError(
                f"Protected attribute '{key}' cannot be used as a scoring factor"
            )
        if key not in WEIGHT_BOUNDS:
            raise ConfigValidationError(
                f"Unknown weight factor '{key}'. Allowed keys: {list(WEIGHT_BOUNDS.keys())}"
            )
        if isinstance(raw_val, bool) or not isinstance(raw_val, (int, float)):
            raise ConfigValidationError(f"Weight '{key}' must be a finite number")
        num = float(raw_val)
        if not math.isfinite(num):
            raise ConfigValidationError(f"Weight '{key}' must be finite")
        low, high = WEIGHT_BOUNDS[key]
        if num < low or num > high:
            raise ConfigValidationError(
                f"Weight '{key}' must be between {low} and {high}"
            )
        normalized[key] = num

    missing = [k for k in WEIGHT_BOUNDS if k not in normalized]
    if missing:
        raise ConfigValidationError(f"Missing required weight keys: {missing}")

    base_total = sum(normalized[k] for k in BASE_WEIGHT_BOUNDS)
    if abs(base_total - 100.0) > 1e-6:
        raise ConfigValidationError(
            f"The 8 base factor weights must total 100 (got {base_total})"
        )

    return normalized, resolved_model

def score_location(pref, actual):
    """exact match = 25, same region = 10, else 0"""
    p = normalize_string(pref)
    a = normalize_string(actual)
    if not p or not a:
        return 0.0
    if p == a:
        return 25.0
    # Basic same region check: one is substring of another
    if p in a or a in p:
        return 10.0
    return 0.0

def score_work_type(pref, actual):
    """exact match = 10, else 0"""
    p = normalize_string(pref)
    if not p:
        return 0.0
    a_list = normalize_list(actual) if isinstance(actual, list) else [normalize_string(actual)]
    if p in a_list:
        return 10.0
    return 0.0

def score_work_mode(pref, actual):
    """exact match = 10, else 0; missing on either side never matches"""
    p = normalize_string(pref)
    if not p:
        return 0.0
    if isinstance(actual, list):
        a_list = [v for v in normalize_list(actual) if v]
        return 10.0 if p in a_list else 0.0
    a = normalize_string(actual)
    if not a:
        return 0.0
    return 10.0 if p == a else 0.0

def score_salary(pref_min, pref_max, actual_min, actual_max):
    """ranges overlap = 20, partial overlap = 10, else 0"""
    if any(value is None for value in (pref_min, pref_max, actual_min, actual_max)):
        return 0.0
    try:
        p_min = float(pref_min)
        p_max = float(pref_max)
        a_min = float(actual_min)
        a_max = float(actual_max)
    except (ValueError, TypeError):
        return 0.0
    
    if p_min <= a_max and a_min <= p_max:
        if (p_min >= a_min and p_max <= a_max) or (a_min >= p_min and a_max <= p_max):
            return 20.0
        else:
            return 10.0
    return 0.0

def score_institution_type(pref, actual):
    """exact match = 10, else 0"""
    p = normalize_string(pref)
    if not p:
        return 0.0
    a_list = normalize_list(actual) if isinstance(actual, list) else [normalize_string(actual)]
    if p in a_list:
        return 10.0
    return 0.0

def score_languages(pref, actual):
    """5 pts per shared language, max 10"""
    p_list = normalize_list(pref)
    a_list = normalize_list(actual)
    shared = set(p_list).intersection(set(a_list))
    score = len(shared) * 5.0
    return min(score, 10.0)

def score_culture(pref, actual):
    """exact match = 5, else 0"""
    p = normalize_string(pref)
    a = normalize_string(actual)
    if not p or not a:
        return 0.0
    if p == a:
        return 5.0
    return 0.0

def score_health_priorities(pref, actual):
    """(matched / total_required) * 10"""
    p_list = normalize_list(pref)
    a_list = normalize_list(actual)
    if not p_list:
        return 0.0
    shared = set(p_list).intersection(set(a_list))
    return (len(shared) / len(p_list)) * 10.0

def score_free_text_bonus(pref_text, actual_text, actual_fields):
    """keyword overlap between free_text/bio and other fields/description, scaled 0-5"""
    p = normalize_string(pref_text)
    a_text = normalize_string(actual_text)
    
    combined_actual = a_text + " " + " ".join([normalize_string(v) for v in actual_fields if v])
    combined_actual_words = set(re.findall(r"\b\w+\b", combined_actual.lower()))
    
    if not p or not combined_actual_words:
        return 0.0
        
    p_words = set(re.findall(r"\b\w+\b", p.lower()))
    overlap = len(p_words.intersection(combined_actual_words))
    
    score = overlap * 1.0
    return min(score, 5.0)

def _first_present(mapping, *keys):
    for key in keys:
        value = mapping.get(key)
        if value is not None:
            return value
    return None


def score_match(
    preferences,
    item,
    is_employee_matching=True,
    weights=None,
    model_key=None,
):
    """Calculate the match score and return total score + breakdown."""
    if weights is None and model_key is None:
        return _score_match_baseline(preferences, item, is_employee_matching=is_employee_matching)

    resolved_weights, resolved_model = validate_scoring_config(
        weights=weights,
        model_key=model_key,
    )

    breakdown = {}
    pref_loc = (
        preferences.get('city')
        if normalize_string(preferences.get('city'))
        else preferences.get('location')
    )
    item_loc = (
        item.get('city')
        if normalize_string(item.get('city'))
        else item.get('location')
    )

    loc_ratio = score_location(pref_loc, item_loc) / 25.0
    work_type_ratio = score_work_type(preferences.get('work_type'), item.get('work_type')) / 10.0
    work_mode_ratio = score_work_mode(preferences.get('work_mode'), item.get('work_mode')) / 10.0

    if is_employee_matching:
        salary_ratio = score_salary(
            preferences.get('salary_min'), preferences.get('salary_max'),
            item.get('salary_min'), item.get('salary_max')
        ) / 20.0
    else:
        salary_ratio = score_salary(
            _first_present(item, 'salary_expectation_min', 'salary_min'),
            _first_present(item, 'salary_expectation_max', 'salary_max'),
            _first_present(preferences, 'salary_offer_min', 'salary_min'),
            _first_present(preferences, 'salary_offer_max', 'salary_max'),
        ) / 20.0

    inst_ratio = score_institution_type(preferences.get('institution_type'), item.get('institution_type')) / 10.0
    lang_ratio = score_languages(preferences.get('languages'), item.get('languages')) / 10.0
    culture_ratio = score_culture(preferences.get('culture'), item.get('culture')) / 5.0
    priorities_ratio = score_health_priorities(preferences.get('health_priorities'), item.get('health_priorities')) / 10.0

    breakdown['location'] = round(loc_ratio * resolved_weights['location'], 4)
    breakdown['work_type'] = round(work_type_ratio * resolved_weights['work_type'], 4)
    breakdown['work_mode'] = round(work_mode_ratio * resolved_weights['work_mode'], 4)
    breakdown['salary'] = round(salary_ratio * resolved_weights['salary'], 4)
    breakdown['institution_type'] = round(inst_ratio * resolved_weights['institution_type'], 4)
    breakdown['languages'] = round(lang_ratio * resolved_weights['languages'], 4)
    breakdown['culture'] = round(culture_ratio * resolved_weights['culture'], 4)
    breakdown['health_priorities'] = round(priorities_ratio * resolved_weights['health_priorities'], 4)

    if is_employee_matching:
        other_fields = [
            item.get('city'), item.get('location'), item.get('work_type'), item.get('work_mode'), item.get('institution_type'),
            *(item.get('languages') or []), item.get('culture'), *(item.get('health_priorities') or [])
        ]
        raw_bonus = score_free_text_bonus(
            preferences.get('free_text'),
            item.get('description'),
            other_fields
        )
    else:
        other_fields = [
            item.get('location'),
            *(item.get('work_type', []) if isinstance(item.get('work_type'), list) else [item.get('work_type')]),
            *(item.get('work_mode', []) if isinstance(item.get('work_mode'), list) else [item.get('work_mode')]),
            *(item.get('institution_type', []) if isinstance(item.get('institution_type'), list) else [item.get('institution_type')]),
            *(item.get('languages') or []), item.get('culture'), *(item.get('health_priorities') or [])
        ]
        raw_bonus = score_free_text_bonus(
            preferences.get('free_text'),
            item.get('bio'),
            other_fields
        )

    bonus_weight = resolved_weights['free_text_bonus']
    breakdown['free_text_bonus'] = round(min((raw_bonus / 5.0) * bonus_weight, bonus_weight), 4)

    is_remote = (
        normalize_string(preferences.get('work_mode')) == 'remote'
        or normalize_string(item.get('work_mode')) == 'remote'
    )
    if resolved_model == 'strict_location_v1' and not is_remote and loc_ratio == 0.0:
        return 0.0, breakdown

    total = min(sum(breakdown.values()), 100.0)
    return round(total, 4), breakdown


def _score_match_baseline(preferences, item, is_employee_matching=True):
    """Original baseline scoring path kept intact for regression verification."""
    breakdown = {}
    
    breakdown['location'] = score_location(
        preferences.get('city') if normalize_string(preferences.get('city')) else preferences.get('location'),
        item.get('city') if normalize_string(item.get('city')) else item.get('location'),
    )
    breakdown['work_type'] = score_work_type(preferences.get('work_type'), item.get('work_type'))
    breakdown['work_mode'] = score_work_mode(preferences.get('work_mode'), item.get('work_mode'))
    
    if is_employee_matching:
        breakdown['salary'] = score_salary(
            preferences.get('salary_min'), preferences.get('salary_max'),
            item.get('salary_min'), item.get('salary_max')
        )
    else:
        breakdown['salary'] = score_salary(
            _first_present(item, 'salary_expectation_min', 'salary_min'),
            _first_present(item, 'salary_expectation_max', 'salary_max'),
            _first_present(preferences, 'salary_offer_min', 'salary_min'),
            _first_present(preferences, 'salary_offer_max', 'salary_max'),
        )
        
    breakdown['institution_type'] = score_institution_type(preferences.get('institution_type'), item.get('institution_type'))
    breakdown['languages'] = score_languages(preferences.get('languages'), item.get('languages'))
    breakdown['culture'] = score_culture(preferences.get('culture'), item.get('culture'))
    breakdown['health_priorities'] = score_health_priorities(preferences.get('health_priorities'), item.get('health_priorities'))
    
    if is_employee_matching:
        other_fields = [
            item.get('city'), item.get('location'), item.get('work_type'), item.get('work_mode'), item.get('institution_type'),
            *(item.get('languages') or []), item.get('culture'), *(item.get('health_priorities') or [])
        ]
        breakdown['free_text_bonus'] = score_free_text_bonus(
            preferences.get('free_text'),
            item.get('description'),
            other_fields
        )
    else:
        other_fields = [
            item.get('location'), 
            *(item.get('work_type', []) if isinstance(item.get('work_type'), list) else [item.get('work_type')]),
            *(item.get('work_mode', []) if isinstance(item.get('work_mode'), list) else [item.get('work_mode')]),
            *(item.get('institution_type', []) if isinstance(item.get('institution_type'), list) else [item.get('institution_type')]),
            *(item.get('languages') or []), item.get('culture'), *(item.get('health_priorities') or [])
        ]
        breakdown['free_text_bonus'] = score_free_text_bonus(
            preferences.get('free_text'),
            item.get('bio'),
            other_fields
        )
        
    total = sum(breakdown.values())
    total = min(total, 100.0)
    
    return total, breakdown
