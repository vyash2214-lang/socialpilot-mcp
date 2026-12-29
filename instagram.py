
import os
import httpx
import time
from dotenv import load_dotenv

load_dotenv(encoding="utf-8-sig", override=True)

BASE_URL = "https://graph.facebook.com/v27.0"

INSTAGRAM_ACCOUNT_ID = os.getenv("INSTAGRAM_ACCOUNT_ID")
INSTAGRAM_PAGE_ACCESS_TOKEN = os.getenv(
    "INSTAGRAM_PAGE_ACCESS_TOKEN"
)


def check_instagram_config():
    if not INSTAGRAM_ACCOUNT_ID:
        raise ValueError("Missing INSTAGRAM_ACCOUNT_ID")

    if not INSTAGRAM_PAGE_ACCESS_TOKEN:
        raise ValueError("Missing INSTAGRAM_PAGE_ACCESS_TOKEN")


def instagram_request(method: str, endpoint: str, data=None):
    check_instagram_config()

    url = f"{BASE_URL}/{endpoint}"

    headers = {
        "Authorization": f"Bearer {INSTAGRAM_PAGE_ACCESS_TOKEN}"
    }

    method = method.upper()

    response = httpx.request(
        method,
        url,
        headers=headers,
      params=data if method in ("GET", "DELETE") else None,
data=data if method not in ("GET", "DELETE") else None,
        timeout=60
    )

    result = response.json()

    if response.is_error:
        raise RuntimeError(result)

    return result


def get_instagram_account():
    return instagram_request(
        "GET",
        INSTAGRAM_ACCOUNT_ID,
        {
            "fields": (
                "id,username,name,profile_picture_url,"
                "followers_count,media_count"
            )
        }
    )


def get_recent_instagram_posts(limit: int = 5):
    if not 1 <= limit <= 25:
        raise ValueError("Limit must be between 1 and 25.")

    return instagram_request(
        "GET",
        f"{INSTAGRAM_ACCOUNT_ID}/media",
        {
            "fields": (
                "id,caption,media_type,media_url,"
                "permalink,timestamp"
            ),
            "limit": limit
        }
    )



def create_instagram_photo_post(
    image_url: str,
    caption: str = ""
):
    if not image_url or not image_url.startswith("https://"):
        raise ValueError("A public HTTPS image URL is required.")

    if len(caption) > 2200:
        raise ValueError("Caption cannot exceed 2200 characters.")

    # Step 1: Create Instagram media container
    container = instagram_request(
        "POST",
        f"{INSTAGRAM_ACCOUNT_ID}/media",
        {
            "image_url": image_url,
            "caption": caption
        }
    )

    creation_id = container.get("id")

    if not creation_id:
        raise RuntimeError("Instagram media container creation failed.")

    # Step 2: Wait until Instagram finishes processing the image
    status = None

    for attempt in range(10):
        status = instagram_request(
            "GET",
            creation_id,
            {"fields": "status_code"}
        )

        status_code = status.get("status_code")

        if status_code == "FINISHED":
            break

        if status_code in ("ERROR", "EXPIRED"):
            raise RuntimeError(
                f"Instagram image processing failed: {status}"
            )

        time.sleep(3)
    else:
        raise TimeoutError(
            "Instagram image processing did not finish in time."
        )

    # Step 3: Publish the image
    published = instagram_request(
        "POST",
        f"{INSTAGRAM_ACCOUNT_ID}/media_publish",
        {"creation_id": creation_id}
    )

    media_id = published.get("id")

    if not media_id:
        raise RuntimeError(
            "Instagram did not return a published media ID."
        )

    # Step 4: Retrieve the published post permalink
    media_details = instagram_request(
        "GET",
        media_id,
        {"fields": "id,permalink,media_type,timestamp"}
    )

    return {
        "success": True,
        "container_id": creation_id,
        "published_media_id": media_id,
        "permalink": media_details.get("permalink"),
        "media_type": media_details.get("media_type"),
        "timestamp": media_details.get("timestamp"),
        "message": "Instagram photo published successfully."
    }


def create_instagram_reel(video_url: str, caption: str = ""):
    if not video_url or not video_url.startswith("https://"):
        raise ValueError("A public HTTPS video URL is required.")

    if len(caption) > 2200:
        raise ValueError("Caption cannot exceed 2200 characters.")

    # Step 1: Create Reel media container
    container = instagram_request(
        "POST",
        f"{INSTAGRAM_ACCOUNT_ID}/media",
        {
            "media_type": "REELS",
            "video_url": video_url,
            "caption": caption,
            "share_to_feed": "true"
        }
    )

    creation_id = container.get("id")

    if not creation_id:
        raise RuntimeError("Instagram Reel container creation failed.")

    # Step 2: Wait for Instagram video processing
    import time

    for attempt in range(40):
        status = instagram_request(
            "GET",
            creation_id,
            {"fields": "status_code"}
        )

        status_code = status.get("status_code")

        if status_code == "FINISHED":
            break

        if status_code in ("ERROR", "EXPIRED"):
            raise RuntimeError(
                f"Instagram Reel processing failed: {status}"
            )

        time.sleep(5)
    else:
        raise TimeoutError(
            "Instagram Reel processing timed out."
        )

    # Step 3: Publish Reel
    published = instagram_request(
        "POST",
        f"{INSTAGRAM_ACCOUNT_ID}/media_publish",
        {"creation_id": creation_id}
    )

    media_id = published.get("id")

    if not media_id:
        raise RuntimeError("Instagram did not return a Reel media ID.")

    # Step 4: Retrieve permalink
    details = instagram_request(
        "GET",
        media_id,
        {"fields": "id,permalink,media_type,timestamp"}
    )

    return {
        "success": True,
        "media_id": media_id,
        "permalink": details.get("permalink"),
        "media_type": details.get("media_type"),
        "message": "Instagram Reel published successfully."
    }



def create_instagram_carousel(image_urls: list[str], caption: str = ""):
    import time

    if not isinstance(image_urls, list) or not 2 <= len(image_urls) <= 10:
        raise ValueError("A carousel must contain between 2 and 10 images.")

    if any(not isinstance(url, str) or not url.startswith("https://") for url in image_urls):
        raise ValueError("Every carousel image must have a public HTTPS URL.")

    if len(caption) > 2200:
        raise ValueError("Caption cannot exceed 2200 characters.")

    # Create one Instagram container for each image.
    child_ids = []

    for image_url in image_urls:
        child = instagram_request(
            "POST",
            f"{INSTAGRAM_ACCOUNT_ID}/media",
            {
                "image_url": image_url,
                "is_carousel_item": "true"
            }
        )

        child_id = child.get("id")
        if not child_id:
            raise RuntimeError("Instagram did not return a carousel image container ID.")

        child_ids.append(child_id)

    # Create the parent carousel container.
    carousel = instagram_request(
        "POST",
        f"{INSTAGRAM_ACCOUNT_ID}/media",
        {
            "media_type": "CAROUSEL",
            "children": ",".join(child_ids),
            "caption": caption
        }
    )

    creation_id = carousel.get("id")
    if not creation_id:
        raise RuntimeError("Instagram did not return a carousel container ID.")

    # Wait until the carousel is ready.
    for attempt in range(40):
        status = instagram_request(
            "GET",
            creation_id,
            {"fields": "status_code"}
        )

        status_code = status.get("status_code")

        if status_code == "FINISHED":
            break

        if status_code in ("ERROR", "EXPIRED"):
            raise RuntimeError(f"Instagram carousel processing failed: {status_code}")

        time.sleep(5)
    else:
        raise TimeoutError("Instagram carousel processing timed out.")

    # Publish the carousel.
    published = instagram_request(
        "POST",
        f"{INSTAGRAM_ACCOUNT_ID}/media_publish",
        {"creation_id": creation_id}
    )

    media_id = published.get("id")
    if not media_id:
        raise RuntimeError("Instagram did not return a published carousel ID.")

    details = instagram_request(
        "GET",
        media_id,
        {"fields": "id,permalink,media_type,timestamp"}
    )

    return {
        "success": True,
        "media_id": media_id,
        "permalink": details.get("permalink"),
        "media_type": details.get("media_type"),
        "timestamp": details.get("timestamp"),
        "image_count": len(child_ids),
        "message": "Instagram carousel published successfully."
    }


def create_instagram_story(media_url: str, media_type: str):
    import time

    if not media_url or not media_url.startswith("https://"):
        raise ValueError("A public HTTPS media URL is required.")

    media_type = media_type.upper()

    if media_type not in ("IMAGE", "VIDEO"):
        raise ValueError("Media type must be IMAGE or VIDEO.")

    media_parameter = (
        {"image_url": media_url}
        if media_type == "IMAGE"
        else {"video_url": media_url}
    )

    container_data = {
        "media_type": "STORIES",
        **media_parameter
    }

    container = instagram_request(
        "POST",
        f"{INSTAGRAM_ACCOUNT_ID}/media",
        container_data
    )

    creation_id = container.get("id")

    if not creation_id:
        raise RuntimeError("Instagram did not return a Story container ID.")

    # Video Stories need processing before publication.
    if media_type == "VIDEO":
        for attempt in range(60):
            status = instagram_request(
                "GET",
                creation_id,
                {"fields": "status_code"}
            )

            status_code = status.get("status_code")

            if status_code == "FINISHED":
                break

            if status_code in ("ERROR", "EXPIRED"):
                raise RuntimeError(
                    f"Instagram Story processing failed: {status_code}"
                )

            time.sleep(5)
        else:
            raise TimeoutError("Instagram Story processing timed out.")

    published = instagram_request(
        "POST",
        f"{INSTAGRAM_ACCOUNT_ID}/media_publish",
        {"creation_id": creation_id}
    )

    media_id = published.get("id")

    if not media_id:
        raise RuntimeError("Instagram did not return a published Story ID.")

    return {
        "success": True,
        "media_id": media_id,
        "media_type": media_type,
        "message": "Instagram Story published successfully."
    }


def get_instagram_media(media_id: str):
    if not media_id or not media_id.isdigit():
        raise ValueError("A valid Instagram media ID is required.")

    return instagram_request(
        "GET",
        media_id,
        {
            "fields": "id,caption,media_type,permalink,timestamp"
        }
    )


def delete_instagram_media(media_id: str):
    if not media_id or not media_id.isdigit():
        raise ValueError("A valid Instagram media ID is required.")

    return instagram_request(
        "DELETE",
        media_id
    )

