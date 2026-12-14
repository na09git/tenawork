from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_employer_match_endpoint_returns_matches():
    response = client.post(
        "/match/employer",
        json={
            "desired_profile": {
                "location": "Addis Ababa",
                "workType": "Full-time",
                "workMode": "On-site",
                "salaryOfferMin": 15000,
                "salaryOfferMax": 45000,
                "institutionType": "Public Hospital",
                "languages": ["Amharic", "English"],
                "culture": "Collaborative",
                "healthPriorities": ["Critical Care", "Mental Health"],
            },
            "candidates": [
                {
                    "id": 1,
                    "user_id": "employee-user-1",
                    "name": "Alem",
                    "location": "Addis Ababa",
                    "workType": "Full-time",
                    "workMode": "On-site",
                    "salaryExpectationMin": 15000,
                    "salaryExpectationMax": 40000,
                    "institutionType": "Public Hospital",
                    "languages": ["Amharic", "English"],
                    "culture": "Collaborative",
                    "healthPriorities": ["Critical Care", "Mental Health"],
                }
            ],
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert "matches" in payload
    assert len(payload["matches"]) >= 1
    assert payload["matches"][0]["score"] == 100.0


def test_employer_match_scores_salary_with_db_salary_keys():
    # Previously scored 0.0 when controller sent salary_min/salary_max instead of salary_offer_*/salary_expectation_*
    response = client.post(
        "/match/employer",
        json={
            "desired_profile": {
                "location": "Addis Ababa",
                "salary_min": 20000,
                "salary_max": 40000,
            },
            "candidates": [
                {
                    "id": 1,
                    "user_id": "employee-user-1",
                    "name": "Alem",
                    "location": "Addis Ababa",
                    "salary_min": 22000,
                    "salary_max": 35000,
                }
            ],
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert len(payload["matches"]) == 1
    assert payload["matches"][0]["breakdown"]["salary"] == 20.0
    assert payload["matches"][0]["score"] == 45.0
    assert payload["matches"][0]["candidateId"] == "employee-user-1"
    assert "jobId" not in payload["matches"][0]


def test_employee_match_endpoint_returns_matches():
    response = client.post(
        "/match/employee",
        json={
            "preferences": {
                "location": "Addis Ababa",
                "workType": "Full-time",
                "workMode": "On-site",
                "salaryMin": 15000,
                "salaryMax": 45000,
                "institutionType": "Public Hospital",
                "languages": ["Amharic", "English"],
                "culture": "Collaborative",
                "healthPriorities": ["Critical Care", "Mental Health"],
            },
            "jobs": [
                {
                    "id": 1,
                    "title": "Nurse",
                    "location": "Addis Ababa",
                    "workType": "Full-time",
                    "workMode": "On-site",
                    "salaryMin": 15000,
                    "salaryMax": 45000,
                    "institutionType": "Public Hospital",
                    "languages": ["Amharic", "English"],
                    "culture": "Collaborative",
                    "healthPriorities": ["Critical Care", "Mental Health"],
                }
            ],
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert "matches" in payload
    assert len(payload["matches"]) >= 1
    assert payload["matches"][0]["score"] == 100.0


def test_employer_match_scores_salary_with_db_salary_keys():
    # Previously scored 0.0 when controller sent salary_min/salary_max instead of salary_offer_*/salary_expectation_*
    response = client.post(
        "/match/employer",
        json={
            "desired_profile": {
                "location": "Addis Ababa",
                "salary_min": 20000,
                "salary_max": 40000,
            },
            "candidates": [
                {
                    "id": 1,
                    "user_id": "employee-user-1",
                    "name": "Alem",
                    "location": "Addis Ababa",
                    "salary_min": 22000,
                    "salary_max": 35000,
                }
            ],
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert len(payload["matches"]) == 1
    assert payload["matches"][0]["breakdown"]["salary"] == 20.0
    assert payload["matches"][0]["score"] == 45.0
