from fastapi import FastAPI
from app.engine.normalizer import normalize_mapping_keys
from app.engine.ranker import rank_matches
from app.engine.scorer import score_match

app = FastAPI(title="Tenawork AI Engine")


@app.get("/")
def read_root():
    return {"message": "AI Engine is running"}


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.post("/match/employee")
def match_employee(payload: dict):
    preferences = normalize_mapping_keys(payload.get("preferences") or {})
    jobs = payload.get("jobs") or []

    matches = []
    for job in jobs:
        if not isinstance(job, dict):
            continue
        job = normalize_mapping_keys(job)
        score, breakdown = score_match(preferences, job, is_employee_matching=True)
        matches.append({
            "jobId": job.get("id"),
            "title": job.get("title"),
            "score": score,
            "breakdown": breakdown,
        })

    return {"matches": rank_matches(matches, top_n=3)}


@app.post("/match/employer")
def match_employer(payload: dict):
    desired_profile = normalize_mapping_keys(payload.get("desired_profile") or {})
    candidates = payload.get("candidates") or []

    matches = []
    for candidate in candidates:
        if not isinstance(candidate, dict):
            continue
        candidate = normalize_mapping_keys(candidate)
        score, breakdown = score_match(desired_profile, candidate, is_employee_matching=False)
        matches.append({
            "candidateId": candidate.get("user_id") or candidate.get("id"),
            "name": candidate.get("name"),
            "score": score,
            "breakdown": breakdown,
        })

    return {"matches": rank_matches(matches, top_n=10)}
