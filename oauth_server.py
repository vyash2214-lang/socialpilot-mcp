
"""
PostPilot MCP - Facebook OAuth Authorization Server

Opens Facebook Login in a browser, receives the OAuth
callback locally, exchanges the authorization code,
obtains a long-lived user token, retrieves the Page token,
and updates .env.

Local development only.
"""

import os
import secrets
import threading
import webbrowser
import urllib.parse
import urllib.request
import json


from http.server import HTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from datetime import datetime, timezone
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

REDIRECT_URI = "http://localhost:8765/callback"
PORT = 8765

BASE_URL = f"https://graph.facebook.com/{GRAPH_VERSION}"
AUTH_URL = f"https://www.facebook.com/{GRAPH_VERSION}/dialog/oauth"

SCOPES = [
    "pages_show_list",
    "pages_read_engagement",
    "pages_manage_posts",
]

OAUTH_STATE = secrets.token_urlsafe(32)

callback_event = threading.Event()
callback_result = {}


# --------------------------------------------------
# ENVIRONMENT VALIDATION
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
            "Missing .env values: " + ", ".join(missing)
        )


# --------------------------------------------------
# UPDATE .ENV
# --------------------------------------------------

def update_env(updates):
    lines = []

    if ENV_FILE.exists():
        lines = ENV_FILE.read_text(
            encoding="utf-8-sig"
        ).splitlines()

    updated = set()

    for index, line in enumerate(lines):
        stripped = line.strip()

        if not stripped or stripped.startswith("#"):
            continue

        if "=" not in line:
            continue

        key = line.split("=", 1)[0].strip()

        if key in updates:
            lines[index] = f"{key}={updates[key]}"
            updated.add(key)

    for key, value in updates.items():
        if key not in updated:
            lines.append(f"{key}={value}")

    content = "\n".join(lines) + "\n"

    temp_file = ENV_FILE.with_name(".env.oauth.tmp")

    try:
        with open(temp_file, "w", encoding="utf-8") as file:
            file.write(content)

        os.replace(temp_file, ENV_FILE)

        try:
            os.chmod(ENV_FILE, 0o600)
        except OSError:
            pass

    finally:
        if temp_file.exists():
            temp_file.unlink()


# --------------------------------------------------
# HTTP REQUEST HELPER
# --------------------------------------------------

def graph_get(endpoint, params):
    url = f"{BASE_URL}/{endpoint}"

    query = urllib.parse.urlencode(params)

    request = urllib.request.Request(
        f"{url}?{query}",
        headers={"User-Agent": "PostPilot-MCP/1.0"}
    )

    try:
        with urllib.request.urlopen(
            request,
            timeout=30
        ) as response:
            return json.loads(response.read().decode())

    except Exception as error:
        # Avoid printing URLs because they can contain tokens.
        if hasattr(error, "read"):
            try:
                details = json.loads(error.read().decode())
                message = details.get("error", {}).get(
                    "message", "Meta API request failed."
                )
                raise RuntimeError(message)

            except (ValueError, TypeError):
                pass

        raise RuntimeError(
            "Meta API request failed. Check your app settings "
            "and OAuth configuration."
        ) from error


# --------------------------------------------------
# OAUTH CALLBACK SERVER
# --------------------------------------------------

class OAuthHandler(BaseHTTPRequestHandler):

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)

        if parsed.path != "/callback":
            self.send_error(404)
            return

        params = urllib.parse.parse_qs(parsed.query)

        received_state = params.get("state", [""])[0]

        if not secrets.compare_digest(
            received_state,
            OAUTH_STATE
        ):
            callback_result["error"] = "OAuth state mismatch."
            self.send_response(400)
            self.end_headers()
            self.wfile.write(b"OAuth state validation failed.")
            callback_event.set()
            return

        if "error" in params:
            callback_result["error"] = params.get(
                "error_description",
                params.get("error", ["Authorization denied."])
            )[0]

            self.send_response(400)
            self.end_headers()
            self.wfile.write(
                b"Facebook authorization was not completed."
            )
            callback_event.set()
            return

        code = params.get("code", [""])[0]

        if not code:
            callback_result["error"] = (
                "No authorization code received."
            )

            self.send_response(400)
            self.end_headers()
            self.wfile.write(b"Missing authorization code.")
            callback_event.set()
            return

        callback_result["code"] = code

        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.end_headers()

        self.wfile.write(
            b"""
            <html>
            <body style="font-family:Arial;text-align:center;
            padding:60px">
            <h2>PostPilot OAuth Authorization Received!</h2>
            <p>You can close this browser tab and return to PowerShell.</p>
            </body>
            </html>
            """
        )

        callback_event.set()

    def log_message(self, format, *args):
        # Do not log callback URLs or authorization codes.
        return


# --------------------------------------------------
# EXCHANGE AUTHORIZATION CODE
# --------------------------------------------------

def exchange_authorization_code(code):
    print("\nExchanging authorization code...")

    data = graph_get(
        "oauth/access_token",
        {
            "client_id": APP_ID,
            "client_secret": APP_SECRET,
            "redirect_uri": REDIRECT_URI,
            "code": code,
        }
    )

    if "access_token" not in data:
        raise RuntimeError(
            "Facebook did not return an access token."
        )

    return data["access_token"]


# --------------------------------------------------
# EXCHANGE FOR LONG-LIVED USER TOKEN
# --------------------------------------------------

def exchange_long_lived_token(short_token):
    print("Obtaining long-lived user token...")

    data = graph_get(
        "oauth/access_token",
        {
            "grant_type": "fb_exchange_token",
            "client_id": APP_ID,
            "client_secret": APP_SECRET,
            "fb_exchange_token": short_token,
        }
    )

    if "access_token" not in data:
        raise RuntimeError(
            "Could not obtain long-lived user token."
        )

    return data["access_token"], data.get("expires_in")


# --------------------------------------------------
# GET PAGE ACCESS TOKEN
# --------------------------------------------------

def retrieve_page_token(user_token):
    print("Retrieving configured Facebook Page...")

    data = graph_get(
        "me/accounts",
        {
            "fields": "id,name,access_token,tasks",
            "access_token": user_token,
        }
    )

    for page in data.get("data", []):
        if str(page.get("id")) == str(PAGE_ID):
            print("Found Page:", page.get("name"))
            return page["access_token"]

    raise RuntimeError(
        "Configured Facebook Page was not found. "
        "Check Page access and permissions."
    )


# --------------------------------------------------
# MAIN OAUTH WORKFLOW
# --------------------------------------------------

def main():
    validate_config()

    print("=" * 55)
    print("POSTPILOT MCP - FACEBOOK OAUTH")
    print("=" * 55)

    print("\nStarting local OAuth callback server...")

    server = HTTPServer(
        ("127.0.0.1", PORT),
        OAuthHandler
    )

    server.timeout = 1

    auth_params = {
        "client_id": APP_ID,
        "redirect_uri": REDIRECT_URI,
        "state": OAUTH_STATE,
        "scope": ",".join(SCOPES),
        "response_type": "code",
    }

    authorization_url = (
        AUTH_URL + "?" +
        urllib.parse.urlencode(auth_params)
    )

    print("\nOpening Facebook authorization in your browser.")
    print("Approve the requested permissions.")

    webbrowser.open(authorization_url)

    print("\nWaiting for Facebook callback...")

    try:
        while not callback_event.is_set():
            server.handle_request()

    finally:
        server.server_close()

    if callback_result.get("error"):
        raise RuntimeError(callback_result["error"])

    code = callback_result["code"]

    # Exchange authorization code.
    short_token = exchange_authorization_code(code)

    # Exchange short-lived token.
    long_token, expires_in = exchange_long_lived_token(
        short_token
    )

    # Retrieve Page token.
    page_token = retrieve_page_token(long_token)

    expiry_timestamp = ""

    if expires_in:
        expiry_timestamp = str(
            int(datetime.now(timezone.utc).timestamp())
            + int(expires_in)
        )

    # Update .env.
    update_env({
        "FB_USER_ACCESS_TOKEN": long_token,
        "FB_PAGE_ACCESS_TOKEN": page_token,
        "FB_USER_TOKEN_EXPIRES_AT": expiry_timestamp,
    })

    print("\n" + "=" * 55)
    print("FACEBOOK OAUTH SUCCESSFUL")
    print("=" * 55)

    print("Long-lived user token saved.")
    print("Page access token updated.")
    print("Environment file updated.")

    if expires_in:
        print(
            "User token validity:",
            f"approximately {int(expires_in) // 86400} days."
        )

    print("\nRestart Claude Desktop to reload credentials.")


def get_facebook_oauth_status():
    """Validate Facebook user and Page tokens without exposing them."""

    config = dotenv_values(ENV_FILE)

    app_id = config.get("META_APP_ID")
    app_secret = config.get("META_APP_SECRET")
    user_token = config.get("FB_USER_ACCESS_TOKEN")
    page_token = config.get("FB_PAGE_ACCESS_TOKEN")
    saved_expiry = config.get("FB_USER_TOKEN_EXPIRES_AT")

    if not all([app_id, app_secret, user_token, page_token]):
        return {
            "success": False,
            "status": "configuration_incomplete",
            "message": "Required Facebook OAuth credentials are missing."
        }

    app_access_token = f"{app_id}|{app_secret}"

    def debug_token(token):
        params = urllib.parse.urlencode({
            "input_token": token,
            "access_token": app_access_token
        })

        request = urllib.request.Request(
            f"{BASE_URL}/debug_token?{params}",
            headers={"User-Agent": "PostPilot-MCP/1.0"}
        )

        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                result = json.loads(response.read().decode())

            return result.get("data", {})

        except Exception:
            raise RuntimeError(
                "Meta token validation failed. Check app configuration."
            )

    def format_expiry(timestamp):
        if not timestamp:
            return "No expiry reported"

        return datetime.fromtimestamp(
            int(timestamp), timezone.utc
        ).isoformat()

    try:
        user_data = debug_token(user_token)
        page_data = debug_token(page_token)

        now = int(datetime.now(timezone.utc).timestamp())

        user_valid = user_data.get("is_valid", False)
        page_valid = page_data.get("is_valid", False)

        expiry = user_data.get("expires_at", 0)

        if expiry:
            days_remaining = max(0, (int(expiry) - now) // 86400)
            expiry_status = (
                "expired" if int(expiry) <= now else "valid"
            )
        else:
            days_remaining = None
            expiry_status = "no_expiry_reported"

        saved_expiry_timestamp = (
            int(saved_expiry) if saved_expiry else None
        )

        return {
            "success": True,
            "facebook_user_token": {
                "valid": user_valid,
                "expiry_status": expiry_status,
                "expires_at": format_expiry(expiry),
                "days_remaining": days_remaining,
                "data_access_expires_at": format_expiry(
                    user_data.get("data_access_expires_at")
                ),
                "scopes": user_data.get("scopes", [])
            },
            "facebook_page_token": {
                "valid": page_valid,
                "expires_at": format_expiry(
                    page_data.get("expires_at")
                )
            },
            "saved_expiry_matches_debug_token": (
                saved_expiry_timestamp == int(expiry)
                if saved_expiry_timestamp and expiry else None
            ),
            "reauthorization_required": not user_valid,
            "overall_status": (
                "healthy" if user_valid and page_valid
                else "attention_required"
            )
        }

    except Exception:
        return {
            "success": False,
            "status": "validation_failed",
            "message": (
                "Could not validate Facebook credentials. "
                "Check Meta app configuration and token permissions."
            )
        }


if __name__ == "__main__":
    try:
        main()

    except KeyboardInterrupt:
        print("\nOAuth process cancelled.")

    except Exception as error:
        print("\nOAUTH ERROR:", error)
