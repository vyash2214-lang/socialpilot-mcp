
import json
from datetime import datetime, timezone
from pathlib import Path

from token_manager import check_all_tokens

BASE_DIR = Path(__file__).resolve().parent
LOG_DIR = BASE_DIR / "token_logs"

WARNING_DAYS = 14


def parse_date(value):
    if not value:
        return None

    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))

        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)

        return parsed
    except (ValueError, TypeError):
        return None


def inspect_tokens(report):
    alerts = []
    now = datetime.now(timezone.utc)

    platforms = report.get("platforms", {})

    for platform_name, platform_data in platforms.items():

        if platform_data.get("status") == "not_connected":
            continue

        token_objects = []

        # Facebook has separate user and Page tokens.
        for key in ("user_token", "page_token", "token"):
            token = platform_data.get(key)

            if isinstance(token, dict):
                token_objects.append((key, token))

        for token_name, token in token_objects:

            if not token.get("configured", True):
                continue

            if token.get("valid") is False:
                alerts.append({
                    "platform": platform_name,
                    "token": token_name,
                    "severity": "critical",
                    "message": "Token is invalid or expired."
                })
                continue

            for date_field in (
                "expires_at",
                "data_access_expires_at"
            ):
                expiry = parse_date(token.get(date_field))

                if expiry is None:
                    continue

                days_left = (expiry - now).total_seconds() / 86400

                if days_left <= 0:
                    alerts.append({
                        "platform": platform_name,
                        "token": token_name,
                        "severity": "critical",
                        "message": f"{date_field} has expired."
                    })

                elif days_left <= WARNING_DAYS:
                    alerts.append({
                        "platform": platform_name,
                        "token": token_name,
                        "severity": "warning",
                        "days_remaining": round(days_left, 1),
                        "message": f"{date_field} expires soon."
                    })

    return alerts


def run_monitor():
    LOG_DIR.mkdir(exist_ok=True)

    checked_at = datetime.now(timezone.utc).isoformat()

    try:
        report = check_all_tokens()
        alerts = inspect_tokens(report)

        result = {
            "checked_at": checked_at,
            "success": report.get("success", False),
            "summary": report.get("summary", {}),
            "alerts": alerts
        }

    except Exception as error:
        result = {
            "checked_at": checked_at,
            "success": False,
            "alerts": [{
                "severity": "critical",
                "message": f"Token monitoring failed: {error}"
            }]
        }

    date_stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    log_file = LOG_DIR / f"monitor-{date_stamp}.json"
    alert_file = LOG_DIR / "LATEST_ALERTS.json"

    # Append each check to the daily log.
    existing = []

    if log_file.exists():
        try:
            existing = json.loads(log_file.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            existing = []

    existing.append(result)

    log_file.write_text(
        json.dumps(existing, indent=2),
        encoding="utf-8"
    )

    # Keep the latest alerts separately.
    alert_file.write_text(
        json.dumps(alerts if result.get("success") else result["alerts"], indent=2),
        encoding="utf-8"
    )

    print(json.dumps(result, indent=2))

    return result


if __name__ == "__main__":
    run_monitor()

