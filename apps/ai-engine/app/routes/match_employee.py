# pyrefly: ignore [missing-import]
from flask import Blueprint, request, jsonify
from app.engine.normalizer import normalize_mapping_keys
from app.engine.scorer import (
    ConfigValidationError,
    score_match,
    validate_scoring_config,
)
from app.engine.ranker import rank_matches

bp = Blueprint('match_employee', __name__)


@bp.route('/employee', methods=['POST'])
def match_employee():
    """
    Employee -> Jobs match
    Takes preferences and list of jobs, returns top 3 matching jobs.
    """
    try:
        data = request.get_json()
        if not data:
            return jsonify({"error": "Missing JSON request body"}), 400

        preferences = data.get('preferences')
        jobs = data.get('jobs')

        if preferences is None or not isinstance(preferences, dict):
            return jsonify({"error": "Missing or invalid 'preferences' object"}), 400

        if jobs is None or not isinstance(jobs, list):
            return jsonify({"error": "Missing or invalid 'jobs' array"}), 400

        raw_weights = data.get('weights')
        raw_model_key = data.get('model_key')
        validated_weights = None
        resolved_model = None
        if raw_weights is not None or raw_model_key is not None:
            try:
                validated_weights, resolved_model = validate_scoring_config(
                    weights=raw_weights,
                    model_key=raw_model_key,
                )
            except ConfigValidationError as exc:
                return jsonify({"error": str(exc)}), 422

        norm_preferences = normalize_mapping_keys(preferences)

        matches = []
        for job in jobs:
            if not isinstance(job, dict):
                continue

            norm_job = normalize_mapping_keys(job)
            score, breakdown = score_match(
                norm_preferences,
                norm_job,
                is_employee_matching=True,
                weights=validated_weights,
                model_key=resolved_model,
            )

            matches.append({
                "job_id": norm_job.get('id'),
                "title": norm_job.get('title'),
                "score": score,
                "breakdown": breakdown
            })

        top_matches = rank_matches(matches, top_n=3)

        return jsonify({"matches": top_matches}), 200

    except Exception as e:
        return jsonify({"error": f"Internal server error: {str(e)}"}), 500
