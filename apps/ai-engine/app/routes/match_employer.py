# pyrefly: ignore [missing-import]
from flask import Blueprint, request, jsonify
from app.engine.normalizer import normalize_mapping_keys
from app.engine.scorer import (
    ConfigValidationError,
    score_match,
    validate_scoring_config,
)
from app.engine.ranker import rank_matches

bp = Blueprint('match_employer', __name__)


@bp.route('/employer', methods=['POST'])
def match_employer():
    """
    Employer -> Employees match
    Takes desired_profile and list of candidates, returns top 10 matching candidates.
    """
    try:
        data = request.get_json()
        if not data:
            return jsonify({"error": "Missing JSON request body"}), 400

        desired_profile = data.get('desired_profile')
        candidates = data.get('candidates')

        if desired_profile is None or not isinstance(desired_profile, dict):
            return jsonify({"error": "Missing or invalid 'desired_profile' object"}), 400

        if candidates is None or not isinstance(candidates, list):
            return jsonify({"error": "Missing or invalid 'candidates' array"}), 400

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

        norm_desired = normalize_mapping_keys(desired_profile)

        matches = []
        for candidate in candidates:
            if not isinstance(candidate, dict):
                continue

            norm_candidate = normalize_mapping_keys(candidate)
            score, breakdown = score_match(
                norm_desired,
                norm_candidate,
                is_employee_matching=False,
                weights=validated_weights,
                model_key=resolved_model,
            )

            matches.append({
                "candidate_id": norm_candidate.get('user_id') or norm_candidate.get('id'),
                "name": norm_candidate.get('name'),
                "score": score,
                "breakdown": breakdown
            })

        top_matches = rank_matches(matches, top_n=10)

        return jsonify({"matches": top_matches}), 200

    except Exception as e:
        return jsonify({"error": f"Internal server error: {str(e)}"}), 500
