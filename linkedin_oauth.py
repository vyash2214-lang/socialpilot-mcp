import os
import json
import secrets
import webbrowser
from datetime import datetime, timedelta, timezone
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlencode, urlparse, parse_qs
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from dotenv import load_dotenv, set_key

# Load project environment
ENV_PATH = os.path.join(os.path.dirname(__file__), ".env")
load_dotenv(ENV_PATH, override=True)

CLIENT_ID = os.getenv("LINKEDIN_CLIENT_ID")
CLIENT_SECRET = os.getenv("LINKEDIN_CLIENT_SECRET")
REDIRECT_URI = os.getenv("LINKEDIN_REDIRECT_URI")

AUTH_URL = "https://www.linkedin.com/oauth/v2/authorization"
TOKEN_URL = "https://www.linkedin.com/oauth/v2/accessToken"
USERINFO_URL = "https://api.linkedin.com/v2/userinfo"

SCOPES = "openid profile w_member_social"
OAUTH_STATE = secrets.token_urlsafe(32)

authorization_code = None
callback_error = None


def save_env(key, value):
    set_key(ENV_PATH, key, str(value))


class OAuthCallbackHandler(BaseHTTPRequestHandler):

    def do_GET(self):
        global authorization_code, callback_error

        parsed = urlparse(self.path)

        if parsed.path != "/callback":
            self.send_response(404)
            self.end_headers()
            self.wfile.write(b"Invalid callback path.")
            return

        params = parse_qs(parsed.query)

        if "error" in params:
            callback_error = params.get("error_description", params["error"])[0]
            self.send_response(400)
            self.end_headers()
            self.wfile.write(b"LinkedIn authorization failed. Check your terminal.")
            return

        returned_state = params.get("state", [None])[0]

        if returned_state != OAUTH_STATE:
            callback_error = "OAuth state validation failed."
            self.send_response(400)
            self.end_headers()
            self.wfile.write(b"OAuth state validation failed.")
            return

        authorization_code = params.get("code", [None])[0]

        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.end_headers()
        self.wfile.write(
            b"<h2>LinkedIn authorization received!</h2>"
            b"<p>You can return to your PowerShell terminal.</p>"
        )

    def log_message(self, format, *args):
        return


def exchange_code(code):
    data = urlencode({
        "grant_type": "authorization_code",
        "code": code,
        "redirect_uri": REDIRECT_URI,
        "client_id": CLIENT_ID,
        "client_secret": CLIENT_SECRET
    }).encode()

    request = Request(
        TOKEN_URL,
        data=data,
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST"
    )

    try:
        with urlopen(request, timeout=30) as response:
            return json.loads(response.read().decode())
    except HTTPError as error:
        details = error.read().decode(errors="replace")
        raise RuntimeError(
            f"LinkedIn token exchange failed ({error.code}): {details}"
        )


def get_linkedin_profile(access_token):
    request = Request(
        USERINFO_URL,
        headers={"Authorization": f"Bearer {access_token}"},
        method="GET"
    )

    try:
        with urlopen(request, timeout=30) as response:
            return json.loads(response.read().decode())
    except HTTPError as error:
        details = error.read().decode(errors="replace")
        raise RuntimeError(
            f"LinkedIn profile lookup failed ({error.code}): {details}"
        )


def main():
    if not CLIENT_ID or not CLIENT_SECRET or not REDIRECT_URI:
        raise RuntimeError(
            "Missing LINKEDIN_CLIENT_ID, LINKEDIN_CLIENT_SECRET, "
            "or LINKEDIN_REDIRECT_URI in .env"
        )

    parsed_redirect = urlparse(REDIRECT_URI)

    if parsed_redirect.scheme != "https" or not parsed_redirect.netloc:
        raise RuntimeError("LINKEDIN_REDIRECT_URI must be your registered HTTPS URL.")

    if parsed_redirect.path != "/callback":
        raise RuntimeError("The redirect URI must end in /callback.")

    query = urlencode({
        "response_type": "code",
        "client_id": CLIENT_ID,
        "redirect_uri": REDIRECT_URI,
        "scope": SCOPES,
        "state": OAUTH_STATE
    })

    authorization_url = f"{AUTH_URL}?{query}"

    print("\nStarting LinkedIn Standard OAuth...")
    print("Opening LinkedIn authorization in your browser.\n")

    server = HTTPServer(("127.0.0.1", 8080), OAuthCallbackHandler)

    try:
        webbrowser.open(authorization_url)

        print("Waiting for LinkedIn authorization...")
        print("Complete the login and permission approval in your browser.\n")

        while authorization_code is None and callback_error is None:
            server.handle_request()

    finally:
        server.server_close()

    if callback_error:
        raise RuntimeError(callback_error)

    print("Authorization received. Exchanging code for access token...")

    token_data = exchange_code(authorization_code)

    access_token = token_data.get("access_token")
    expires_in = token_data.get("expires_in")

    if not access_token:
        raise RuntimeError("LinkedIn did not return an access token.")

    save_env("LINKEDIN_ACCESS_TOKEN", access_token)

    if expires_in:
        expiry = datetime.now(timezone.utc) + timedelta(seconds=int(expires_in))
        save_env("LINKEDIN_TOKEN_EXPIRES_AT", expiry.isoformat())

    refresh_token = token_data.get("refresh_token")
    if refresh_token:
        save_env("LINKEDIN_REFRESH_TOKEN", refresh_token)

    print("Access token received. Retrieving LinkedIn profile...")

    profile = get_linkedin_profile(access_token)
    person_id = profile.get("sub")

    if not person_id:
        raise RuntimeError(
            "LinkedIn authorization succeeded, but no member ID was returned."
        )

    save_env("LINKEDIN_PERSON_ID", person_id)
    save_env("LINKEDIN_MEMBER_URN", f"urn:li:person:{person_id}")

    print("\nSUCCESS: LinkedIn OAuth completed.")
    print(f"LinkedIn name: {profile.get('name', 'Not provided')}")
    print("Access token saved to .env.")
    print("LinkedIn member ID saved to .env.")
    print("Your existing Meta credentials were not changed.")

    if refresh_token:
        print("A refresh token was also returned and saved.")
    else:
        print("No refresh token was returned by LinkedIn.")

    print("\nYou can now close this terminal.")


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(f"\nERROR: {error}")