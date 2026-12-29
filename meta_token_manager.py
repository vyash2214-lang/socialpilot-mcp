
"""
PostPilot MCP - Meta Token Manager

Exchanges a valid short-lived Facebook USER access token
for a long-lived token, retrieves the configured Facebook
Page access token, and updates the project's .env file.

IMPORTANT:
- This cannot revive an expired or revoked token.
- You must provide a fresh, valid USER access token.
- Never share your App Secret or access tokens.
"""

import os
import getpass
import tempfile
from pathlib import Path
from datetime import datetime, timezone

import httpx
from dotenv import dotenv_values


# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent
ENV_FILE = BASE_DIR / ".env"

config = dotenv_values(ENV_FILE)

APP_ID = config.get("META_APP_ID")
APP_SECRET = config.get("META_APP_SECRET")
PAGE_ID = config.get("FB_PAGE_ID")
GRAPH_VERSION = config.get("GRAPH_API_VERSION", "v27.0")

BASE_URL = f"https://graph.facebook.com/{GRAPH_VERSION}"


# --------------------------------------------------
# VALIDATE CONFIGURATION
# --------------------------------------------------

def validate_config():
    missing = []

    if not APP_ID:
        missing.append("META_APP_ID")

    if not APP_SECRET:
        missing.append("META_APP_SECRET")

    if not PAGE_ID:
        missing.append("FB_PAGE_ID")

    if missing:
        raise RuntimeError(
            "Missing .env configuration: " + ", ".join(missing)
        )


# --------------------------------------------------
# UPDATE .ENV SAFELY
# --------------------------------------------------

def update_env(updates):
    """
    Update selected .env keys while preserving other
    variables and comments.
    """

    if ENV_FILE.exists():
        lines = ENV_FILE.read_text(
            encoding="utf-8-sig"
        ).splitlines()
    else:
        lines = []

    updated_keys = set()

    for index, line in enumerate(lines):
        stripped = line.strip()

        if not stripped or stripped.startswith("#"):
            continue

        if "=" not in line:
            continue

        key = line.split("=", 1)[0].strip()

        if key in updates:
            lines[index] = f"{key}={updates[key]}"
            updated_keys.add(key)

    for key, value in updates.items():
        if key not in updated_keys:
            lines.append(f"{key}={value}")

    content = "\n".join(lines) + "\n"

    # Write to a temporary file, then replace the original.
    fd, temp_path = tempfile.mkstemp(
        dir=BASE_DIR,
        prefix=".env_tmp_",
        text=True
    )

    try:
        with os.fdopen(fd, "w", encoding="utf-8") as file:
            file.write(content)

        os.replace(temp_path, ENV_FILE)

        try:
            os.chmod(ENV_FILE, 0o600)
        except OSError:
            pass

    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)


# --------------------------------------------------
# EXCHANGE SHORT-LIVED TOKEN
# --------------------------------------------------

def exchange_user_token(short_token):
    print("\nExchanging Facebook user token...")

    url = f"{BASE_URL}/oauth/access_token"

    params = {
        "grant_type": "fb_exchange_token",
        "client_id": APP_ID,
        "client_secret": APP_SECRET,
        "fb_exchange_token": short_token,
    }

    response = httpx.get(
        url,
        params=params,
        timeout=30
    )

    data = response.json()

    if response.status_code != 200 or "access_token" not in data:
        error = data.get("error", {})
        raise RuntimeError(
            "Facebook token exchange failed: "
            + error.get("message", str(data))
        )

    print("Long-lived user token obtained successfully.")

    return data["access_token"], data.get("expires_in")


# --------------------------------------------------
# RETRIEVE FACEBOOK PAGE TOKEN
# --------------------------------------------------

def get_page_token(user_token):
    print("\nRetrieving Facebook Page access token...")

    url = f"{BASE_URL}/me/accounts"

    params = {
        "fields": "id,name,access_token,tasks",
        "access_token": user_token,
    }

    response = httpx.get(
        url,
        params=params,
        timeout=30
    )

    data = response.json()

    if response.status_code != 200:
        error = data.get("error", {})
        raise RuntimeError(
            "Could not retrieve Pages: "
            + error.get("message", str(data))
        )

    pages = data.get("data", [])

    for page in pages:
        if str(page.get("id")) == str(PAGE_ID):
            print(f"Found configured Page: {page.get('name')}")
            return page["access_token"]

    available = [
        f"{p.get('name')} ({p.get('id')})"
        for p in pages
    ]

    raise RuntimeError(
        f"Page ID {PAGE_ID} was not found in /me/accounts. "
        f"Available Pages: {available}"
    )


# --------------------------------------------------
# MAIN
# --------------------------------------------------

def main():
    print("=" * 55)
    print("POSTPILOT MCP - META TOKEN MANAGER")
    print("=" * 55)

    validate_config()

    print("\nConfiguration loaded.")
    print("App ID:", APP_ID)
    print("Page ID:", PAGE_ID)
    print("Graph API:", GRAPH_VERSION)

    print(
        "\nYou need a fresh, valid, short-lived "
        "Facebook USER access token."
    )

    short_token = getpass.getpass(
        "\nPaste your Facebook USER access token: "
    ).strip()

    if not short_token:
        raise RuntimeError("No access token provided.")

    # Exchange user token.
    long_token, expires_in = exchange_user_token(short_token)

    # Retrieve Page token.
    page_token = get_page_token(long_token)

    # Calculate expiry timestamp.
    expiry_timestamp = ""

    if expires_in:
        expiry_timestamp = str(
            int(datetime.now(timezone.utc).timestamp())
            + int(expires_in)
        )

    # Update environment variables.
    updates = {
        "FB_USER_ACCESS_TOKEN": long_token,
        "FB_PAGE_ACCESS_TOKEN": page_token,
        "FB_USER_TOKEN_EXPIRES_AT": expiry_timestamp,
    }

    update_env(updates)

    print("\n" + "=" * 55)
    print("SUCCESS!")
    print("=" * 55)

    print("Long-lived user token saved to .env.")
    print("Facebook Page token updated in .env.")

    if expires_in:
        days = int(expires_in) // 86400
        print(f"User token validity: approximately {days} days.")

    print("\nNo token values were displayed.")
    print("Restart Claude Desktop to reload environment variables.")


if __name__ == "__main__":
    try:
        main()

    except KeyboardInterrupt:
        print("\nOperation cancelled.")

    except Exception as error:
        print("\nERROR:", error)
