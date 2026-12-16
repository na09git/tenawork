from fastapi import FastAPI, HTTPException
from app.engine.normalizer import normalize_mapping_keys
from app.engine.ranker import rank_matches
from app.engine.scorer import ConfigValidationError, score_match, validate_scoring_config

app = FastAPI(title="Tenawork AI Engine")


def _extract_validated_config(payload: dict):
    weights = payload.get("weights")
    model_key = payload.get("model_key")
    if weights is None and model_key is None:
        return None, None
    try:
        validated_weights, resolved_model = validate_scoring_config(
            weights=weights,
            model_key=model_key,
        )
        return validated_weights, resolved_model
    except ConfigValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/")
def read_root():
    return {"message": "AI Engine is running"}


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.post("/match/employee")
def match_employee(payload: dict):
    validated_weights, resolved_model = _extract_validated_config(payload or {})
    preferences = normalize_mapping_keys(payload.get("preferences") or {})
    jobs = payload.get("jobs") or []

    matches = []
    for job in jobs:
        if not isinstance(job, dict):
            continue
        job = normalize_mapping_keys(job)
        score, breakdown = score_match(
            preferences,
            job,
            is_employee_matching=True,
            weights=validated_weights,
            model_key=resolved_model,
        )
        matches.append({
            "jobId": job.get("id"),
            "title": job.get("title"),
            "score": score,
            "breakdown": breakdown,
        })

    return {"matches": rank_matches(matches, top_n=3)}


@app.post("/match/employer")
def match_employer(payload: dict):
    validated_weights, resolved_model = _extract_validated_config(payload or {})
    desired_profile = normalize_mapping_keys(payload.get("desired_profile") or {})
    candidates = payload.get("candidates") or []

    matches = []
    for candidate in candidates:
        if not isinstance(candidate, dict):
            continue
        candidate = normalize_mapping_keys(candidate)
        score, breakdown = score_match(
            desired_profile,
            candidate,
            is_employee_matching=False,
            weights=validated_weights,
            model_key=resolved_model,
        )
        matches.append({
            "candidateId": candidate.get("user_id") or candidate.get("id"),
            "name": candidate.get("name"),
            "score": score,
            "breakdown": breakdown,
        })

    return {"matches": rank_matches(matches, top_n=10)}
