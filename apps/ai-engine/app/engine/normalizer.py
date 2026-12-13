import re


def normalize_string(val):
    """Lowercase and strip all string fields."""
    if val is None:
        return ""
    return str(val).lower().strip()

def normalize_list(val):
    """Convert all string lists to lowercase stripped lists."""
    if val is None:
        return []
    if isinstance(val, list):
        return [normalize_string(v) for v in val if v is not None]
    return [normalize_string(val)]


def normalize_mapping_keys(values):
    """Convert camelCase mapping keys to snake_case, preserving snake_case values."""
    normalized = {}
    for key, value in values.items():
        snake_key = re.sub(r"(?<!^)(?=[A-Z])", "_", key).lower() if isinstance(key, str) else key
        if snake_key not in normalized or key == snake_key:
            normalized[snake_key] = value
    return normalized
