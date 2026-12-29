
import os
import mimetypes
from pathlib import Path

import httpx
from dotenv import load_dotenv
from datetime import datetime, timezone

import json
from datetime import datetime, timezone

load_dotenv(encoding="utf-8-sig", override=True)

PAGE_ID = os.getenv("FB_PAGE_ID")
PAGE_TOKEN = os.getenv("FB_PAGE_ACCESS_TOKEN")
API_VERSION = os.getenv("GRAPH_API_VERSION", "v27.0")

BASE_URL = f"https://graph.facebook.com/{API_VERSION}"



def check_config():
    global PAGE_ID, PAGE_TOKEN, API_VERSION, BASE_URL

    # Reload .env whenever a Facebook API operation runs.
    load_dotenv(
        dotenv_path=Path(__file__).resolve().parent / ".env",
        encoding="utf-8-sig",
        override=True
    )

    PAGE_ID = os.getenv("FB_PAGE_ID")
    PAGE_TOKEN = os.getenv("FB_PAGE_ACCESS_TOKEN")
    API_VERSION = os.getenv("GRAPH_API_VERSION", "v27.0")

    BASE_URL = f"https://graph.facebook.com/{API_VERSION}"

    if not PAGE_ID:
        raise RuntimeError("FB_PAGE_ID is missing from .env")

    if not PAGE_TOKEN:
        raise RuntimeError("FB_PAGE_ACCESS_TOKEN is missing from .env")


def facebook_request(method: str, endpoint: str, data=None):
    check_config()

    url = f"{BASE_URL}/{endpoint.lstrip('/')}"

    headers = {
        "Authorization": f"Bearer {PAGE_TOKEN}"
    }

    try:
        with httpx.Client(timeout=30.0) as client:
            if method.upper() == "GET":
                response = client.get(
                    url,
                    headers=headers,
                    params=data
                )
            else:
                response = client.request(
                    method,
                    url,
                    headers=headers,
                    data=data
                )

        result = response.json()

        if response.is_error:
            error = result.get("error", {})
            message = error.get("message", response.text)
            raise RuntimeError(f"Facebook API error: {message}")

        return result

    except httpx.RequestError as exc:
        raise RuntimeError(f"Facebook connection error: {exc}")


def get_page_info():
    return facebook_request(
        "GET",
        PAGE_ID,
        {"fields": "id,name"}
    )


def create_post(message: str):
    if not message or not message.strip():
        raise ValueError("Post message cannot be empty.")

    return facebook_request(
        "POST",
        f"{PAGE_ID}/feed",
        {"message": message}
    )


def get_recent_posts(limit: int = 5):
    if not 1 <= limit <= 25:
        raise ValueError("Limit must be between 1 and 25.")

    return facebook_request(
        "GET",
        f"{PAGE_ID}/posts",
        {
            "fields": "id,message,created_time,permalink_url,full_picture,attachments{media,type,url,target}",
            "limit": limit
        }
    )


def create_photo_post(image_path: str, caption: str = ""):
    check_config()

    if not image_path or not image_path.strip():
        raise ValueError("Image path cannot be empty.")

    image = Path(image_path).expanduser().resolve()

    if not image.is_file():
        raise FileNotFoundError(f"Image not found: {image}")

    allowed_extensions = {".jpg", ".jpeg", ".png"}

    if image.suffix.lower() not in allowed_extensions:
        raise ValueError("Only JPG, JPEG and PNG images are supported.")

    mime_type = mimetypes.guess_type(image.name)[0]

    if mime_type not in {"image/jpeg", "image/png"}:
        raise ValueError("Unsupported image format.")

    url = f"{BASE_URL}/{PAGE_ID}/photos"

    headers = {
        "Authorization": f"Bearer {PAGE_TOKEN}"
    }

    try:
        with image.open("rb") as image_file:
            with httpx.Client(timeout=120.0) as client:
                response = client.post(
                    url,
                    headers=headers,
                    data={
                        "caption": caption,
                        "published": "true"
                    },
                    files={
                        "source": (
                            image.name,
                            image_file,
                            mime_type
                        )
                    }
                )

        result = response.json()

        if response.is_error:
            error = result.get("error", {})
            message = error.get("message", response.text)
            raise RuntimeError(
                f"Facebook photo publishing error: {message}"
            )

        return {
            "success": True,
            "message": "Photo published successfully",
            "photo_id": result.get("id"),
            "post_id": result.get("post_id"),
            "page_id": PAGE_ID
        }

    except httpx.RequestError as exc:
        raise RuntimeError(
            f"Could not connect to Facebook: {exc}"
        )



def schedule_post(message: str, publish_at: str):
    """
    Schedule a text post.

    publish_at must be ISO 8601 with a timezone,
    for example: 2027-01-15T10:00:00+05:30
    """

    check_config()

    if not message or not message.strip():
        raise ValueError("Post message cannot be empty.")

    try:
        scheduled_datetime = datetime.fromisoformat(
            publish_at.replace("Z", "+00:00")
        )
    except ValueError:
        raise ValueError(
            "Invalid date. Use ISO 8601 with timezone, "
            "e.g. 2027-01-15T10:00:00+05:30"
        )

    if scheduled_datetime.tzinfo is None:
        raise ValueError(
            "A timezone is required. Example: +05:30 for India."
        )

    now = datetime.now(timezone.utc)
    scheduled_utc = scheduled_datetime.astimezone(timezone.utc)

    seconds_ahead = (scheduled_utc - now).total_seconds()

    if seconds_ahead < 600:
        raise ValueError(
            "Facebook requires scheduling at least 10 minutes ahead."
        )

    if seconds_ahead > 75 * 24 * 60 * 60:
        raise ValueError(
            "Facebook allows scheduling up to 75 days ahead."
        )

    timestamp = int(scheduled_utc.timestamp())

    result = facebook_request(
        "POST",
        f"{PAGE_ID}/feed",
        {
            "message": message,
            "published": "false",
            "scheduled_publish_time": timestamp
        }
    )

    return {
        "success": True,
        "message": "Facebook post scheduled successfully.",
        "post_id": result.get("id"),
        "scheduled_time": scheduled_datetime.isoformat()
    }


def get_scheduled_posts():
    """Retrieve posts scheduled on the connected Facebook Page."""

    return facebook_request(
        "GET",
        f"{PAGE_ID}/scheduled_posts",
        {
            "fields": "id,message,scheduled_publish_time,created_time"
        }
    )


def cancel_scheduled_post(post_id: str):
    """Delete a scheduled Facebook Page post."""

    check_config()

    if not post_id or not post_id.strip():
        raise ValueError("Post ID cannot be empty.")

    result = facebook_request(
        "DELETE",
        post_id
    )

    return {
        "success": result.get("success", False),
        "message": "Facebook post cancellation requested.",
        "post_id": post_id
    }



def delete_facebook_post(post_id: str):
    """
    Permanently delete a post belonging to the connected Page.
    """

    check_config()

    if not post_id or not post_id.strip():
        raise ValueError("Post ID cannot be empty.")

    post_id = post_id.strip()

    # Prevent accidentally deleting a post from another Page.
    if not post_id.startswith(f"{PAGE_ID}_"):
        raise ValueError(
            "This post ID does not appear to belong to "
            "the connected SocialPilot Facebook Page."
        )

    result = facebook_request(
        "DELETE",
        post_id
    )

    if not result.get("success"):
        raise RuntimeError(
            "Facebook did not confirm that the post was deleted."
        )

    return {
        "success": True,
        "message": "Facebook post deleted successfully.",
        "post_id": post_id
    }

def update_facebook_post(post_id: str, message: str):
    """
    Update the text of an existing Facebook Page post.
    """

    check_config()

    if not post_id or not post_id.strip():
        raise ValueError("Post ID cannot be empty.")

    if not message or not message.strip():
        raise ValueError("Post message cannot be empty.")

    post_id = post_id.strip()

    # Prevent updating posts from another Facebook Page.
    if not post_id.startswith(f"{PAGE_ID}_"):
        raise ValueError(
            "This post ID does not appear to belong to "
            "the connected SocialPilot Facebook Page."
        )

    result = facebook_request(
        "POST",
        post_id,
        {"message": message.strip()}
    )

    if not result.get("success"):
        raise RuntimeError(
            "Facebook did not confirm that the post was updated."
        )

    return {
        "success": True,
        "message": "Facebook post updated successfully.",
        "post_id": post_id
    }

def schedule_photo_post(
    image_path: str,
    caption: str,
    publish_at: str
):
    """
    Upload a temporary photo and schedule it as a Facebook
    Page post.

    Photo scheduling is limited to 23 hours ahead to leave
    a safety margin before temporary media expires.
    """

    check_config()

    if not image_path or not image_path.strip():
        raise ValueError("Image path cannot be empty.")

    image = Path(image_path).expanduser().resolve()

    if not image.is_file():
        raise FileNotFoundError(f"Image not found: {image}")

    allowed_extensions = {".jpg", ".jpeg", ".png"}

    if image.suffix.lower() not in allowed_extensions:
        raise ValueError("Only JPG, JPEG and PNG images are supported.")

    mime_type = mimetypes.guess_type(image.name)[0]

    if mime_type not in {"image/jpeg", "image/png"}:
        raise ValueError("Unsupported image format.")

    try:
        scheduled_datetime = datetime.fromisoformat(
            publish_at.replace("Z", "+00:00")
        )
    except ValueError:
        raise ValueError(
            "Use ISO 8601 with timezone, e.g. "
            "2026-12-19T10:00:00+05:30"
        )

    if scheduled_datetime.tzinfo is None:
        raise ValueError("A timezone is required, e.g. +05:30.")

    now = datetime.now(timezone.utc)
    scheduled_utc = scheduled_datetime.astimezone(timezone.utc)
    seconds_ahead = (scheduled_utc - now).total_seconds()

    if seconds_ahead < 600:
        raise ValueError("Schedule at least 10 minutes ahead.")

    if seconds_ahead > 23 * 60 * 60:
        raise ValueError(
            "Photo posts must be scheduled within the next 23 hours."
        )

    # Step 1: Upload the photo without publishing it.
    upload_url = f"{BASE_URL}/{PAGE_ID}/photos"

    headers = {
        "Authorization": f"Bearer {PAGE_TOKEN}"
    }

    try:
        with image.open("rb") as image_file:
            with httpx.Client(timeout=120.0) as client:
                upload_response = client.post(
                    upload_url,
                    headers=headers,
                    data={
                        "published": "false",
                        "temporary": "true"
                    },
                    files={
                        "source": (
                            image.name,
                            image_file,
                            mime_type
                        )
                    }
                )

        upload_result = upload_response.json()

        if upload_response.is_error:
            error = upload_result.get("error", {})
            raise RuntimeError(
                "Facebook photo upload error: "
                + error.get("message", upload_response.text)
            )

    except httpx.RequestError as exc:
        raise RuntimeError(f"Photo upload connection error: {exc}")

    photo_id = upload_result.get("id")

    if not photo_id:
        raise RuntimeError("Facebook did not return a photo ID.")

    # Step 2: Schedule a feed post containing the uploaded photo.
    timestamp = int(scheduled_utc.timestamp())

    result = facebook_request(
        "POST",
        f"{PAGE_ID}/feed",
        {
            "message": caption,
            "attached_media[0]": json.dumps({
                "media_fbid": photo_id
            }),
            "published": "false",
            "scheduled_publish_time": timestamp,
            "unpublished_content_type": "SCHEDULED"
        }
    )

    return {
        "success": True,
        "message": "Facebook photo post scheduled successfully.",
        "post_id": result.get("id"),
        "photo_id": photo_id,
        "scheduled_time": scheduled_datetime.isoformat()
    }



def get_post_comments(post_id: str, limit: int = 25):
    """
    Retrieve comments from a Facebook Page post.
    This is a read-only operation.
    """
    if not post_id or not post_id.strip():
        raise ValueError("Post ID cannot be empty.")

    if not isinstance(limit, int) or not 1 <= limit <= 100:
        raise ValueError("Limit must be between 1 and 100.")

    result = facebook_request(
        "GET",
        f"{post_id.strip()}/comments",
        data={
            "fields": "id,message,from,created_time,comment_count",
            "limit": limit,
            "filter": "stream"
        }
    )

    comments = result.get("data", [])

    return {
        "success": True,
        "post_id": post_id.strip(),
        "total_returned": len(comments),
        "comments": comments,
        "paging": result.get("paging", {})
    }


from pathlib import Path
import mimetypes



def update_page_profile_picture(image_path: str):
    """
    Upload an unpublished photo and set it as the Facebook Page
    profile picture using its returned Facebook photo ID.
    """
    check_config()

    image = Path(image_path).expanduser().resolve()

    if not image.is_file():
        raise FileNotFoundError(f"Image not found: {image}")

    if image.suffix.lower() not in {".jpg", ".jpeg", ".png"}:
        raise ValueError("Only JPG, JPEG and PNG images are supported.")

    mime_type = mimetypes.guess_type(image.name)[0]

    if mime_type not in {"image/jpeg", "image/png"}:
        raise ValueError("Unsupported image format.")

    headers = {
        "Authorization": f"Bearer {PAGE_TOKEN}"
    }

    upload_url = f"{BASE_URL}/{PAGE_ID}/photos"
    picture_url = f"{BASE_URL}/{PAGE_ID}/picture"

    try:
        # STEP 1: Upload image without publishing a feed post.
        with httpx.Client(timeout=120.0) as client:
            with image.open("rb") as image_file:
                upload_response = client.post(
                    upload_url,
                    headers=headers,
                    data={
                        "published": "false"
                    },
                    files={
                        "source": (
                            image.name,
                            image_file,
                            mime_type
                        )
                    }
                )

            upload_result = upload_response.json()

            if upload_response.is_error:
                error = upload_result.get("error", {})
                raise RuntimeError(
                    f"Facebook image upload error: "
                    f"{error.get('message', upload_response.text)}"
                )

            photo_id = upload_result.get("id")

            if not photo_id:
                raise RuntimeError(
                    f"Facebook did not return a photo ID: {upload_result}"
                )

            # STEP 2: Set the uploaded photo as the Page profile picture.
            picture_response = client.post(
                picture_url,
                headers=headers,
                data={
                    "photo": photo_id
                }
            )

            picture_result = picture_response.json()

            if picture_response.is_error:
                error = picture_result.get("error", {})
                raise RuntimeError(
                    f"Facebook profile picture error: "
                    f"{error.get('message', picture_response.text)}"
                )

            if picture_result.get("success") is not True:
                raise RuntimeError(
                    f"Facebook did not confirm the profile picture update: "
                    f"{picture_result}"
                )

        return {
            "success": True,
            "message": "Facebook Page profile picture updated successfully.",
            "page_id": PAGE_ID,
            "photo_id": photo_id
        }

    except httpx.RequestError as exc:
        raise RuntimeError(f"Facebook connection error: {exc}")
