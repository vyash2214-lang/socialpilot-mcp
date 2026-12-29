
"""
PostPilot MCP - Centralized Token Manager

Monitors OAuth token health for Facebook and Instagram.
Never returns or logs access tokens or app secrets.

LinkedIn support will be added when its OAuth integration exists.
"""

import os
import json
import urllib.parse
import urllib.request

from datetime import datetime, timezone
from pathlib import Path
from dotenv import dotenv_values


BASE_DIR = Path(__file__).resolve().parent
ENV_FILE = BASE_DIR / ".env"

WARNING_DAYS = 7
GRAPH_VERSION = "v27.0"

REQUIRED_FACEBOOK_SCOPES = [
    "pages_show_list",
    "pages_read_engagement",
    "pages_manage_posts",
]


def load_config():
    """
    Load credentials from .env and system environment variables.

    System environment variables take priority, supporting
    Render and other cloud deployment environments.
    """

    config = dotenv_values(ENV_FILE)

    for key, value in os.environ.items():
        if value:
            config[key] = value

    return config

def utc_now():
    return int(datetime.now(timezone.utc).timestamp())


def format_timestamp(timestamp):
    if not timestamp:
        return None

    return datetime.fromtimestamp(
        int(timestamp),
        timezone.utc
    ).isoformat()


def inspect_meta_token(token, app_id, app_secret):
    """Validate a Meta token without returning its value."""

    app_access_token = f"{app_id}|{app_secret}"

    params = urllib.parse.urlencode({
        "input_token": token,
        "access_token": app_access_token
    })

    url = (
        f"https://graph.facebook.com/{GRAPH_VERSION}"
        f"/debug_token?{params}"
    )

    request = urllib.request.Request(
        url,
        headers={"User-Agent": "PostPilot-MCP/1.0"}
    )

    with urllib.request.urlopen(request, timeout=30) as response:
        result = json.loads(response.read().decode("utf-8"))

    return result.get("data", {})


def assess_meta_token(token, app_id, app_secret):
    """Produce a safe, normalized token-health report."""

    if not token:
        return {
            "configured": False,
            "status": "missing",
            "valid": False,
            "message": "Token is not configured."
        }

    try:
        data = inspect_meta_token(
            token,
            app_id,
            app_secret
        )

        now = utc_now()

        valid = bool(data.get("is_valid", False))
        expires_at = int(data.get("expires_at") or 0)
        data_expires_at = int(
            data.get("data_access_expires_at") or 0
        )

        days_remaining = (
            (expires_at - now) // 86400
            if expires_at else None
        )

        if not valid:
            status = "invalid"

        elif expires_at and expires_at <= now:
            status = "expired"

        elif data_expires_at and data_expires_at <= now:
            status = "data_access_expired"

        elif days_remaining is not None and days_remaining <= WARNING_DAYS:
            status = "expiring_soon"

        else:
            status = "healthy"

        return {
            "configured": True,
            "valid": valid,
            "status": status,
            "expires_at": format_timestamp(expires_at),
            "days_remaining": (
                max(0, days_remaining)
                if days_remaining is not None else None
            ),
            "data_access_expires_at": format_timestamp(
                data_expires_at
            ),
            "scopes": data.get("scopes", []),
            "app_id_matches": (
                str(data.get("app_id", "")) == str(app_id)
            )
        }

    except Exception as exc:
        return {
            "configured": True,
            "valid": None,
            "status": "validation_failed",
            "message": str(exc)
        }


def check_facebook():
    """Check Facebook user and Page tokens."""

    config = load_config()

    app_id = config.get("META_APP_ID")
    app_secret = config.get("META_APP_SECRET")

    if not app_id or not app_secret:
        return {
            "platform": "facebook",
            "status": "configuration_incomplete",
            "message": "Meta App ID or App Secret is missing."
        }

    user = assess_meta_token(
        config.get("FB_USER_ACCESS_TOKEN"),
        app_id,
        app_secret
    )

    page = assess_meta_token(
        config.get("FB_PAGE_ACCESS_TOKEN"),
        app_id,
        app_secret
    )

    scopes = user.get("scopes", [])

    missing_scopes = [
        scope for scope in REQUIRED_FACEBOOK_SCOPES
        if scope not in scopes
    ]

    app_matches = user.get("app_id_matches")

    reauthorization_required = (
        user.get("valid") is False
        or user.get("status") in (
            "expired",
            "invalid",
            "data_access_expired"
        )
        or app_matches is False
    )

    reauthorization_recommended = (
        reauthorization_required
        or user.get("status") == "expiring_soon"
        or bool(missing_scopes)
        or page.get("valid") is False
    )

    healthy = (
        user.get("status") == "healthy"
        and page.get("valid") is True
        and app_matches is True
        and not missing_scopes
    )

    return {
        "platform": "facebook",
        "overall_status": "healthy" if healthy else "attention_required",
        "user_token": user,
        "page_token": page,
        "missing_required_scopes": missing_scopes,
        "reauthorization_required": reauthorization_required,
        "reauthorization_recommended": reauthorization_recommended
    }


def check_instagram():
    """
    Check the Instagram token configured in instagram.py.

    The current Instagram integration uses a Meta Page access token.
    This checks its validity; it does not assume Instagram has
    an independent refresh token.
    """

    config = load_config()

    app_id = config.get("META_APP_ID")
    app_secret = config.get("META_APP_SECRET")

    token = config.get("INSTAGRAM_PAGE_ACCESS_TOKEN")

    if not app_id or not app_secret:
        return {
            "platform": "instagram",
            "status": "configuration_incomplete",
            "message": "Meta App ID or App Secret is missing."
        }

    result = assess_meta_token(
        token,
        app_id,
        app_secret
    )

    healthy = result.get("status") == "healthy"

    return {
        "platform": "instagram",
        "overall_status": "healthy" if healthy else "attention_required",
        "token": result,
        "reauthorization_recommended": not healthy
    }


def check_linkedin():
    """Placeholder until LinkedIn OAuth is configured."""

    config = load_config()

    client_id = config.get("LINKEDIN_CLIENT_ID")
    access_token = config.get("LINKEDIN_ACCESS_TOKEN")

    if not client_id or not access_token:
        return {
            "platform": "linkedin",
            "status": "not_connected",
            "message": "LinkedIn OAuth has not been configured."
        }

    return {
        "platform": "linkedin",
        "status": "configured_but_not_validated",
        "message": (
            "LinkedIn token validation will be implemented "
            "with the LinkedIn OAuth module."
        )
    }


def check_all_tokens():
    """Return a unified report for all supported platforms."""

    results = {
        "facebook": check_facebook(),
        "instagram": check_instagram(),
        "linkedin": check_linkedin()
    }

    statuses = [
        result.get("overall_status", result.get("status"))
        for result in results.values()
    ]

    return {
        "success": True,
        "checked_at": datetime.now(timezone.utc).isoformat(),
        "manager": "PostPilot Centralized Token Manager",
        "platforms": results,
        "summary": {
            "healthy": statuses.count("healthy"),
            "attention_required": statuses.count("attention_required"),
            "not_connected": statuses.count("not_connected")
        }
    }


def get_token_alerts():
    """Return only platforms that require attention."""

    report = check_all_tokens()
    alerts = []

    for platform, result in report["platforms"].items():

        status = result.get(
            "overall_status",
            result.get("status")
        )

        if status not in ("healthy", "not_connected"):
            alerts.append({
                "platform": platform,
                "status": status,
                "message": (
                    "Check token validity, expiration, permissions, "
                    "and authorization."
                )
            })

    return {
        "success": True,
        "alert_count": len(alerts),
        "alerts": alerts
    }
