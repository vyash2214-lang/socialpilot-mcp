import json
import time
import os
import sys
import subprocess
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from dotenv import dotenv_values
try:
    import tkinter as tk
    from tkinter import filedialog
except ImportError:
    tk = None
    filedialog = None
from PIL import Image, ImageOps

from mcp.server.fastmcp import FastMCP

def require_desktop_file_picker():
    """
    Ensure Windows desktop file pickers are only used
    by the local desktop MCP server.
    """

    if os.name != "nt" or tk is None or filedialog is None:
        raise RuntimeError(
            "This file picker is available only in the "
            "Windows desktop MCP app. Upload media through "
            "the SocialPilot web app instead."
        )

from facebook import (
    get_page_info,
    create_post,
    get_recent_posts,
    create_photo_post,
    schedule_post,
    get_scheduled_posts,
    cancel_scheduled_post,
    delete_facebook_post,
    schedule_photo_post,
    get_post_comments,
    update_page_profile_picture,
    update_facebook_post
)

from linkedin import (
    get_linkedin_profile,
    create_linkedin_text_post,
    get_recent_linkedin_posts
)

from token_manager import (
    check_all_tokens,
    check_facebook,
    check_instagram,
    get_token_alerts
)

from cloudinary_upload import (
    upload_instagram_video,
    upload_instagram_image
)

from instagram import (
    create_instagram_reel,
    create_instagram_carousel,
    create_instagram_story,
    get_instagram_account,
    get_recent_instagram_posts,
    create_instagram_photo_post,
    get_instagram_media,
    delete_instagram_media
)

mcp = FastMCP("PostPilot MCP")

pending_instagram_post = None
pending_instagram_reel = None
pending_instagram_carousel = None
pending_instagram_story = None
instagram_playwright = None
instagram_browser_context = None
instagram_browser_page = None
pending_instagram_profile_picture = None


# ============================================================
# FACEBOOK OAUTH MANAGEMENT
# ============================================================

# ============================================================
# CENTRALIZED TOKEN MANAGER
# ============================================================

@mcp.tool()
def postpilot_check_all_tokens() -> str:
    """Check token health across all connected social platforms."""
    return json.dumps(check_all_tokens(), indent=2)


@mcp.tool()
def postpilot_check_facebook_token() -> str:
    """Check Facebook user and Page token health."""
    return json.dumps(check_facebook(), indent=2)


@mcp.tool()
def postpilot_check_instagram_token() -> str:
    """Check Instagram token health."""
    return json.dumps(check_instagram(), indent=2)


@mcp.tool()
def postpilot_get_token_alerts() -> str:
    """Get alerts for tokens requiring attention."""
    return json.dumps(get_token_alerts(), indent=2)


@mcp.tool()
def facebook_start_oauth_authorization() -> str:
    """Launch Facebook OAuth in the user's browser to renew authorization."""

    project_dir = os.path.dirname(os.path.abspath(__file__))
    oauth_script = os.path.join(project_dir, "oauth_server.py")
    log_path = os.path.join(project_dir, "oauth_server.log")

    if not os.path.isfile(oauth_script):
        return json.dumps({
            "success": False,
            "error": "oauth_server.py was not found.",
            "expected_path": oauth_script
        }, indent=2)

    try:
        creation_flags = (
            getattr(subprocess, "DETACHED_PROCESS", 0)
            | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
        )

        with open(log_path, "a", encoding="utf-8") as log_file:
            process = subprocess.Popen(
                [sys.executable, oauth_script],
                cwd=project_dir,
                stdin=subprocess.DEVNULL,
                stdout=log_file,
                stderr=subprocess.STDOUT,
                creationflags=creation_flags
            )

        return json.dumps({
            "success": True,
            "status": "oauth_process_started",
            "process_id": process.pid,
            "message": (
                "Facebook OAuth has started. Complete authorization in "
                "your browser. Updated credentials will be saved to .env."
            ),
            "log_file": log_path
        }, indent=2)

    except Exception as exc:
        return json.dumps({
            "success": False,
            "error": str(exc)
        }, indent=2)


@mcp.tool()
def facebook_check_oauth_status() -> str:
    """Check Facebook user and Page token validity without exposing tokens."""

    project_dir = os.path.dirname(os.path.abspath(__file__))
    env_file = os.path.join(project_dir, ".env")
    config = dotenv_values(env_file)

    app_id = config.get("META_APP_ID")
    app_secret = config.get("META_APP_SECRET")
    user_token = config.get("FB_USER_ACCESS_TOKEN")
    page_token = config.get("FB_PAGE_ACCESS_TOKEN")
    graph_version = (
        config.get("GRAPH_API_VERSION") or "v27.0"
    ).strip()

    if not all([app_id, app_secret, user_token, page_token]):
        return json.dumps({
            "success": False,
            "status": "configuration_incomplete",
            "message": "Required Facebook OAuth settings are missing from .env."
        }, indent=2)

    app_access_token = f"{app_id}|{app_secret}"
    base_url = f"https://graph.facebook.com/{graph_version}"

    def inspect_token(token: str) -> dict:
        query = urllib.parse.urlencode({
            "input_token": token,
            "access_token": app_access_token
        })

        request = urllib.request.Request(
            f"{base_url}/debug_token?{query}",
            headers={"User-Agent": "PostPilot-MCP/1.0"}
        )

        with urllib.request.urlopen(request, timeout=30) as response:
            payload = json.loads(response.read().decode("utf-8"))

        return payload.get("data", {})

    def expiry_text(timestamp) -> str:
        if not timestamp:
            return "No expiry reported"

        return datetime.fromtimestamp(
            int(timestamp), timezone.utc
        ).isoformat()

    try:
        user_data = inspect_token(user_token)
        page_data = inspect_token(page_token)

        now = int(datetime.now(timezone.utc).timestamp())

        user_valid = bool(user_data.get("is_valid", False))
        page_valid = bool(page_data.get("is_valid", False))

        user_expiry = int(user_data.get("expires_at") or 0)
        data_expiry = int(
            user_data.get("data_access_expires_at") or 0
        )

        days_left = (
            max(0, (user_expiry - now) // 86400)
            if user_expiry else None
        )

        scopes = user_data.get("scopes") or []

        required_scopes = [
            "pages_show_list",
            "pages_read_engagement",
            "pages_manage_posts"
        ]

        missing_scopes = [
            scope for scope in required_scopes
            if scope not in scopes
        ]

        app_matches = (
            str(user_data.get("app_id", "")) == str(app_id)
        )

        reauth_required = (
            not user_valid
            or (bool(user_expiry) and user_expiry <= now)
        )

        reauth_recommended = (
            reauth_required
            or (days_left is not None and days_left <= 7)
            or bool(data_expiry and data_expiry <= now)
        )

        healthy = (
            user_valid
            and page_valid
            and app_matches
            and not missing_scopes
        )

        return json.dumps({
            "success": True,
            "overall_status": (
                "healthy" if healthy else "attention_required"
            ),
            "facebook_user_token": {
                "valid": user_valid,
                "expires_at": expiry_text(user_expiry),
                "days_remaining": days_left,
                "data_access_expires_at": expiry_text(data_expiry),
                "scopes": scopes,
                "missing_required_scopes": missing_scopes,
                "belongs_to_configured_app": app_matches
            },
            "facebook_page_token": {
                "valid": page_valid,
                "expires_at": expiry_text(
                    page_data.get("expires_at")
                )
            },
            "reauthorization_required": reauth_required,
            "reauthorization_recommended": reauth_recommended,
            "message": (
                "Facebook credentials are valid."
                if healthy else
                "Review token validity, app association, expiry, and permissions."
            )
        }, indent=2)

    except Exception:
        return json.dumps({
            "success": False,
            "status": "validation_failed",
            "message": (
                "Could not validate Facebook credentials. Check the Meta app "
                "configuration, Graph API version, network, and token permissions. "
                "No token values were returned."
            )
        }, indent=2)


# ============================================================
# FACEBOOK TOOLS
# ============================================================

@mcp.tool()
def facebook_get_page_info() -> str:
    """Retrieve the connected Facebook Page's name and ID."""
    return json.dumps(get_page_info(), indent=2)


@mcp.tool()
def facebook_get_recent_posts(limit: int = 5) -> str:
    """Retrieve recent posts from the connected Facebook Page."""
    return json.dumps(get_recent_posts(limit), indent=2)


@mcp.tool()
def facebook_create_post(message: str) -> str:
    """Publish a text post after explicit user confirmation."""

    if not message or not message.strip():
        raise ValueError("Post message cannot be empty.")

    return json.dumps(create_post(message), indent=2)


@mcp.tool()
def facebook_select_photo() -> str:
    """Open a Windows file picker to select a Facebook post image."""
    require_desktop_file_picker()
    root = tk.Tk()
    root.withdraw()
    root.attributes("-topmost", True)

    try:
        selected = filedialog.askopenfilename(
            title="Select an image for your Facebook Page",
            filetypes=[
                ("Supported images", "*.jpg *.jpeg *.png"),
                ("JPEG images", "*.jpg *.jpeg"),
                ("PNG images", "*.png"),
                ("All files", "*.*")
            ]
        )
    finally:
        root.destroy()

    if not selected:
        return json.dumps({
            "success": False,
            "cancelled": True,
            "message": "No image selected."
        })

    return json.dumps({
        "success": True,
        "image_path": selected,
        "message": "Image selected. Ready for caption and confirmation."
    }, indent=2)


@mcp.tool()
def linkedin_select_image() -> str:
    """Open a Windows file picker to select a LinkedIn post image."""
    require_desktop_file_picker()
    root = tk.Tk()
    root.withdraw()
    root.attributes("-topmost", True)

    try:
        selected = filedialog.askopenfilename(
            title="Select an image for your LinkedIn post",
            filetypes=[
                ("Supported images", "*.jpg *.jpeg *.png *.gif"),
                ("JPEG images", "*.jpg *.jpeg"),
                ("PNG images", "*.png"),
                ("GIF images", "*.gif"),
                ("All files", "*.*")
            ]
        )
    finally:
        root.destroy()

    if not selected:
        return json.dumps({
            "success": False,
            "cancelled": True,
            "message": "No image selected."
        })

    return json.dumps({
        "success": True,
        "image_path": selected,
        "message": "LinkedIn image selected successfully."
    }, indent=2)


@mcp.tool()
def facebook_create_photo_post(
    image_path: str,
    caption: str = ""
) -> str:
    """Publish a selected Facebook image."""

    if not image_path:
        raise ValueError("Image path is required.")

    result = create_photo_post(
        image_path=image_path,
        caption=caption
    )

    return json.dumps(result, indent=2)


@mcp.tool()
def facebook_schedule_post(
    message: str,
    publish_at: str
) -> str:
    """Schedule a Facebook text post."""

    result = schedule_post(message, publish_at)

    return json.dumps(result, indent=2)


@mcp.tool()
def facebook_get_scheduled_posts() -> str:
    """Retrieve all scheduled Facebook posts."""

    result = get_scheduled_posts()

    return json.dumps(result, indent=2)


@mcp.tool()
def facebook_cancel_scheduled_post(post_id: str) -> str:
    """Cancel a scheduled Facebook post."""

    result = cancel_scheduled_post(post_id)

    return json.dumps(result, indent=2)


@mcp.tool()
def facebook_delete_post(post_id: str) -> str:
    """Delete a published Facebook Page post."""

    if not post_id:
        raise ValueError("Post ID is required.")

    result = delete_facebook_post(post_id)

    return json.dumps(result, indent=2)


@mcp.tool()
def facebook_update_post(
    post_id: str,
    new_text: str,
    confirm: bool = False
) -> str:
    """Update an existing Facebook Page post after explicit confirmation."""

    if not post_id:
        raise ValueError("Post ID is required.")

    if not new_text or not new_text.strip():
        raise ValueError("Updated post text cannot be empty.")

    if not confirm:
        return json.dumps({
            "success": False,
            "confirmation_required": True,
            "message": "Facebook post update requires explicit confirmation.",
            "post_id": post_id,
            "new_text": new_text
        }, indent=2)

    result = update_facebook_post(
        post_id=post_id,
        message=new_text
    )

    return json.dumps(result, indent=2)


@mcp.tool()
def facebook_schedule_photo_post(
    image_path: str,
    caption: str,
    publish_at: str
) -> str:
    """Schedule a Facebook Page photo post."""

    if not image_path:
        raise ValueError("Image path is required.")

    result = schedule_photo_post(
        image_path=image_path,
        caption=caption,
        publish_at=publish_at
    )

    return json.dumps(result, indent=2)


@mcp.tool()
def facebook_get_post_comments(
    post_id: str,
    limit: int = 25
) -> dict:
    """Retrieve comments from a Facebook Page post."""

    return get_post_comments(post_id, limit)


@mcp.tool()
def facebook_update_profile_picture(
    image_path: str,
    confirm: bool = False
) -> dict:
    """Update the Facebook Page profile picture after confirmation."""

    if not confirm:
        return {
            "success": False,
            "confirmation_required": True,
            "message": (
                "Profile picture update requires explicit user confirmation. "
                "Review the selected image before confirming."
            ),
            "image_path": image_path
        }

    return update_page_profile_picture(image_path)


# ============================================================
# INSTAGRAM ACCOUNT TOOLS
# ============================================================

@mcp.tool()
def instagram_get_account_info() -> str:
    """Retrieve connected Instagram Creator account information."""

    return json.dumps(
        get_instagram_account(),
        indent=2
    )


@mcp.tool()
def instagram_get_recent_posts(limit: int = 5) -> str:
    """Retrieve recent posts from the connected Instagram account."""

    return json.dumps(
        get_recent_instagram_posts(limit),
        indent=2
    )


@mcp.tool()
def instagram_create_photo_post(
    image_url: str,
    caption: str = "",
    confirm: bool = False
) -> str:
    """Publish a JPEG photo to Instagram after confirmation."""

    if not confirm:
        return json.dumps({
            "success": False,
            "confirmation_required": True,
            "image_url": image_url,
            "caption": caption,
            "message": "Confirm the image and caption before publishing."
        }, indent=2)

    result = create_instagram_photo_post(
        image_url=image_url,
        caption=caption
    )

    return json.dumps(result, indent=2)


@mcp.tool()
def instagram_select_photo() -> str:
    """Select a JPEG image and upload it to Cloudinary."""
    require_desktop_file_picker()
    file_path = filedialog.askopenfilename(
        title="Select an Instagram JPEG image",
        filetypes=[
            ("JPEG Images", "*.jpg *.jpeg"),
            ("All Files", "*.*")
        ]
    )

    if not file_path:
        return json.dumps({
            "success": False,
            "message": "No image selected."
        }, indent=2)

    try:
        result = upload_instagram_image(file_path)
        return json.dumps(result, indent=2)

    except Exception as exc:
        return json.dumps({
            "success": False,
            "error": str(exc)
        }, indent=2)




@mcp.tool()
def instagram_prepare_photo_post(caption: str, image_path: str) -> str:
    """Prepare an Instagram JPEG image for approval."""

    global pending_instagram_post

    if len(caption) > 2200:
        raise ValueError("Caption cannot exceed 2200 characters.")

    if not image_path:
        raise ValueError("An image path or Cloudinary URL is required.")

    image_url = None

    # Case 1: Gemini passes an image already uploaded to Cloudinary.
    if image_path.startswith(("https://", "http://")):
        parsed = urllib.parse.urlparse(image_path)
        cloud_name = os.getenv("CLOUDINARY_CLOUD_NAME")

        if (
            parsed.scheme != "https"
            or parsed.hostname != "res.cloudinary.com"
            or not cloud_name
        ):
            raise ValueError("Invalid or unsupported Cloudinary image URL.")

        path_parts = parsed.path.strip("/").split("/")

        if (
            len(path_parts) < 5
            or path_parts[0] != cloud_name
            or path_parts[1:3] != ["image", "upload"]
            or not parsed.path.lower().endswith((".jpg", ".jpeg"))
        ):
            raise ValueError(
                "The URL must be a JPEG image hosted in your configured "
                "Cloudinary account."
            )

        image_url = image_path

    # Case 2: A local image path was supplied.
    else:
        if not os.path.isfile(image_path):
            raise FileNotFoundError(
                f"Instagram image file not found: {image_path}"
            )

        result = upload_instagram_image(image_path)
        image_url = result["secure_url"]

    pending_instagram_post = {
        "image_url": image_url,
        "caption": caption,
        "created_at": time.time()
    }

    return json.dumps({
        "success": True,
        "status": "awaiting_confirmation",
        "image_url": image_url,
        "caption": caption,
        "message": (
            "Image is ready. Review the image and caption. "
            "Nothing has been published."
        )
    }, indent=2)


@mcp.tool()
def instagram_confirm_publish_photo(confirm: bool) -> str:
    """Publish the prepared Instagram photo after approval."""

    global pending_instagram_post

    if pending_instagram_post is None:
        return json.dumps({
            "success": False,
            "message": "No prepared Instagram post exists."
        }, indent=2)

    if time.time() - pending_instagram_post["created_at"] > 1800:
        pending_instagram_post = None

        return json.dumps({
            "success": False,
            "message": "Prepared post expired. Please prepare it again."
        }, indent=2)

    if not confirm:
        pending_instagram_post = None

        return json.dumps({
            "success": False,
            "cancelled": True,
            "message": "Instagram publishing cancelled."
        }, indent=2)

    post = pending_instagram_post
    pending_instagram_post = None

    result = create_instagram_photo_post(
        image_url=post["image_url"],
        caption=post["caption"]
    )

    return json.dumps(result, indent=2)


# ============================================================
# INSTAGRAM REELS
# ============================================================
@mcp.tool()
def instagram_select_reel() -> str:
    """Open a Windows file picker and upload an MP4 Reel to Cloudinary."""
    require_desktop_file_picker()
    root = tk.Tk()
    root.withdraw()
    root.attributes("-topmost", True)

    try:
        file_path = filedialog.askopenfilename(
            title="Select an Instagram Reel Video",
            filetypes=[
                ("MP4 Videos", "*.mp4"),
                ("All Files", "*.*")
            ]
        )
    finally:
        root.destroy()

    if not file_path:
        return json.dumps({
            "success": False,
            "message": "No Reel video selected."
        }, indent=2)

    try:
        result = upload_instagram_video(file_path)
        return json.dumps(result, indent=2)

    except Exception as exc:
        return json.dumps({
            "success": False,
            "error": str(exc)
        }, indent=2)

@mcp.tool()
def instagram_prepare_reel(video_url: str, caption: str) -> str:
    """Prepare an uploaded Instagram Reel for approval."""
    require_desktop_file_picker()
    global pending_instagram_reel

    if len(caption) > 2200:
        raise ValueError("Caption cannot exceed 2200 characters.")

    if not video_url.startswith("https://res.cloudinary.com/"):
        raise ValueError("Invalid Cloudinary video URL.")

    if not video_url.lower().endswith(".mp4"):
        raise ValueError("Instagram Reels require an MP4 video.")

    pending_instagram_reel = {
        "video_url": video_url,
        "caption": caption,
        "created_at": time.time()
    }

    return json.dumps({
        "success": True,
        "status": "awaiting_confirmation",
        "video_url": video_url,
        "caption": caption,
        "message": "Reel uploaded. Review before publishing."
    }, indent=2)



@mcp.tool()
def instagram_confirm_publish_reel(confirm: bool) -> str:
    """Publish the prepared Instagram Reel after approval."""

    global pending_instagram_reel

    if pending_instagram_reel is None:
        return json.dumps({
            "success": False,
            "message": "No prepared Reel exists."
        }, indent=2)

    if time.time() - pending_instagram_reel["created_at"] > 1800:
        pending_instagram_reel = None

        return json.dumps({
            "success": False,
            "message": "Prepared Reel expired. Prepare it again."
        }, indent=2)

    if not confirm:
        pending_instagram_reel = None

        return json.dumps({
            "success": False,
            "cancelled": True,
            "message": "Reel publishing cancelled."
        }, indent=2)

    reel = pending_instagram_reel
    pending_instagram_reel = None

    result = create_instagram_reel(
        video_url=reel["video_url"],
        caption=reel["caption"]
    )

    return json.dumps(result, indent=2)


# ============================================================
# INSTAGRAM CAROUSELS
# ============================================================

@mcp.tool()
def instagram_prepare_carousel(caption: str) -> str:
    """Prepare an Instagram carousel containing 2-10 images."""
    require_desktop_file_picker()
    global pending_instagram_carousel

    if len(caption) > 2200:
        raise ValueError("Caption cannot exceed 2200 characters.")

    root = tk.Tk()
    root.withdraw()

    try:
        file_paths = filedialog.askopenfilenames(
            title="Select 2-10 Instagram Carousel Photos",
            filetypes=[
                ("JPEG Images", "*.jpg *.jpeg")
            ]
        )
    finally:
        root.destroy()

    if not file_paths:
        return json.dumps({
            "success": False,
            "message": "No images selected."
        }, indent=2)

    if not 2 <= len(file_paths) <= 10:
        return json.dumps({
            "success": False,
            "message": "Select between 2 and 10 images."
        }, indent=2)

    uploaded_images = []

    for file_path in file_paths:
        result = upload_instagram_image(file_path)

        uploaded_images.append({
            "image_url": result["secure_url"],
            "public_id": result["public_id"]
        })

    pending_instagram_carousel = {
        "images": uploaded_images,
        "caption": caption,
        "created_at": time.time()
    }

    return json.dumps({
        "success": True,
        "status": "awaiting_confirmation",
        "image_count": len(uploaded_images),
        "images": uploaded_images,
        "caption": caption,
        "message": "Carousel prepared. Nothing has been published."
    }, indent=2)


@mcp.tool()
def instagram_confirm_publish_carousel(confirm: bool) -> str:
    """Publish the prepared Instagram carousel after approval."""

    global pending_instagram_carousel

    if pending_instagram_carousel is None:
        return json.dumps({
            "success": False,
            "message": "No prepared carousel exists."
        }, indent=2)

    if time.time() - pending_instagram_carousel["created_at"] > 1800:
        pending_instagram_carousel = None

        return json.dumps({
            "success": False,
            "message": "Prepared carousel expired. Prepare it again."
        }, indent=2)

    if not confirm:
        pending_instagram_carousel = None

        return json.dumps({
            "success": False,
            "cancelled": True,
            "message": "Carousel publishing cancelled."
        }, indent=2)

    carousel = pending_instagram_carousel
    pending_instagram_carousel = None

    image_urls = [
        image["image_url"]
        for image in carousel["images"]
    ]

    result = create_instagram_carousel(
        image_urls=image_urls,
        caption=carousel["caption"]
    )

    return json.dumps(result, indent=2)


# ============================================================
# INSTAGRAM STORIES
# ============================================================

@mcp.tool()
def instagram_prepare_story() -> str:
    """Prepare an Instagram Story photo or video for approval."""
    require_desktop_file_picker()
    global pending_instagram_story

    root = tk.Tk()
    root.withdraw()

    try:
        file_path = filedialog.askopenfilename(
            title="Select Instagram Story Photo or Video",
            filetypes=[
                ("Instagram Story Media", "*.jpg *.jpeg *.mp4"),
                ("JPEG Images", "*.jpg *.jpeg"),
                ("MP4 Videos", "*.mp4")
            ]
        )
    finally:
        root.destroy()

    if not file_path:
        return json.dumps({
            "success": False,
            "message": "No media selected."
        }, indent=2)

    extension = os.path.splitext(file_path)[1].lower()

    if extension in (".jpg", ".jpeg"):
        result = upload_instagram_image(file_path)
        media_type = "IMAGE"

    elif extension == ".mp4":
        result = upload_instagram_video(file_path)
        media_type = "VIDEO"

    else:
        return json.dumps({
            "success": False,
            "message": "Unsupported file format."
        }, indent=2)

    pending_instagram_story = {
        "media_url": result["secure_url"],
        "media_type": media_type,
        "created_at": time.time()
    }

    return json.dumps({
        "success": True,
        "status": "awaiting_confirmation",
        "media_type": media_type,
        "media_url": result["secure_url"],
        "duration": result.get("duration"),
        "width": result.get("width"),
        "height": result.get("height"),
        "message": "Story prepared successfully. Nothing has been published."
    }, indent=2)

@mcp.tool()
def instagram_prepare_story_from_url(
    media_url: str,
    media_type: str
) -> str:
    """Prepare an uploaded Cloudinary image or video for Instagram Story approval."""

    global pending_instagram_story

    media_type = media_type.upper().strip()
    media_url = media_url.strip()

    if media_type not in ("IMAGE", "VIDEO"):
        return json.dumps({
            "success": False,
            "message": "Media type must be IMAGE or VIDEO."
        }, indent=2)

    if not media_url.startswith("https://res.cloudinary.com/"):
        return json.dumps({
            "success": False,
            "message": "Only HTTPS Cloudinary media URLs are accepted."
        }, indent=2)

    if media_type == "IMAGE" and not media_url.lower().split("?")[0].endswith(
        (".jpg", ".jpeg")
    ):
        return json.dumps({
            "success": False,
            "message": "Story images must be JPEG files."
        }, indent=2)

    if media_type == "VIDEO" and not media_url.lower().split("?")[0].endswith(
        ".mp4"
    ):
        return json.dumps({
            "success": False,
            "message": "Story videos must be MP4 files."
        }, indent=2)

    pending_instagram_story = {
        "media_url": media_url,
        "media_type": media_type,
        "created_at": time.time()
    }

    return json.dumps({
        "success": True,
        "status": "awaiting_confirmation",
        "media_type": media_type,
        "media_url": media_url,
        "message": "Instagram Story prepared successfully. Nothing has been published."
    }, indent=2)




@mcp.tool()
def instagram_confirm_publish_story(confirm: bool) -> str:
    """Publish the prepared Instagram Story after approval."""

    global pending_instagram_story

    if pending_instagram_story is None:
        return json.dumps({
            "success": False,
            "message": "No prepared Instagram Story exists."
        }, indent=2)

    if time.time() - pending_instagram_story["created_at"] > 1800:
        pending_instagram_story = None

        return json.dumps({
            "success": False,
            "message": "Prepared Story expired. Please prepare it again."
        }, indent=2)

    if not confirm:
        pending_instagram_story = None

        return json.dumps({
            "success": False,
            "cancelled": True,
            "message": "Story publishing cancelled."
        }, indent=2)

    story = pending_instagram_story
    pending_instagram_story = None

    result = create_instagram_story(
        media_url=story["media_url"],
        media_type=story["media_type"]
    )

    return json.dumps(result, indent=2)


# ============================================================
# INSTAGRAM MEDIA MANAGEMENT
# ============================================================

@mcp.tool()
def instagram_get_media_details(media_id: str) -> str:
    """Retrieve Instagram media details before deletion."""

    result = get_instagram_media(media_id)

    return json.dumps(result, indent=2)


@mcp.tool()
def instagram_delete_media(
    media_id: str,
    confirm: bool = False
) -> str:
    """Delete a specific Instagram media item after confirmation."""

    if not confirm:
        return json.dumps({
            "success": False,
            "message": (
                "Deletion not performed. Explicit confirmation is required."
            ),
            "media_id": media_id
        }, indent=2)

    result = delete_instagram_media(media_id)

    return json.dumps({
        "success": True,
        "media_id": media_id,
        "result": result
    }, indent=2)


# ============================================================
# INSTAGRAM PROFILE PICTURE PREPARATION
# ============================================================

@mcp.tool()
def instagram_prepare_profile_picture() -> str:
    """Select and prepare a square Instagram profile picture."""
    require_desktop_file_picker()
    root = tk.Tk()
    root.withdraw()
    root.attributes("-topmost", True)

    try:
        image_path = filedialog.askopenfilename(
            title="Select Instagram Profile Picture",
            filetypes=[
                ("Image files", "*.jpg *.jpeg *.png"),
                ("All files", "*.*")
            ]
        )
    finally:
        root.destroy()

    if not image_path:
        return json.dumps({
            "success": False,
            "message": "No image selected."
        }, indent=2)

    try:
        with Image.open(image_path) as original:
            original = ImageOps.exif_transpose(original)
            original = original.convert("RGB")

            width, height = original.size
            side = min(width, height)

            left = (width - side) // 2
            top = (height - side) // 2

            cropped = original.crop((
                left,
                top,
                left + side,
                top + side
            ))

            prepared = cropped.resize(
                (1080, 1080),
                Image.Resampling.LANCZOS
            )

            output_dir = os.path.join(
                os.path.dirname(image_path),
                "SocialPilot_Prepared"
            )

            os.makedirs(output_dir, exist_ok=True)

            output_path = os.path.join(
                output_dir,
                "instagram_profile_picture.jpg"
            )

            prepared.save(
                output_path,
                "JPEG",
                quality=95,
                optimize=True
            )

        return json.dumps({
            "success": True,
            "message": "Instagram profile picture prepared successfully.",
            "original_dimensions": f"{width}x{height}",
            "prepared_dimensions": "1080x1080",
            "format": "JPEG",
            "output_path": output_path,
            "next_step": (
                "Upload this image manually through Instagram Edit Profile."
            )
        }, indent=2)

    except Exception as exc:
        return json.dumps({
            "success": False,
            "error": str(exc)
        }, indent=2)


# ============================================================
# INSTAGRAM BROWSER PROFILE EDITOR
# ============================================================

@mcp.tool()
async def instagram_open_profile_editor() -> str:
    """Open Instagram in a persistent Chromium browser."""

    global instagram_playwright
    global instagram_browser_context
    global instagram_browser_page

    # This feature requires a visible Windows desktop.
    if os.name != "nt":
        return json.dumps({
            "success": False,
            "status": "desktop_required",
            "message": (
                "The Instagram profile editor requires the "
                "local Windows desktop MCP application. "
                "Use your local SocialPilot MCP server to "
                "open Instagram and edit your profile picture."
            )
        }, indent=2)

    try:
        from playwright.async_api import async_playwright

        if (
            instagram_browser_context is None
            or instagram_browser_page is None
            or instagram_browser_page.is_closed()
        ):
            instagram_playwright = await async_playwright().start()

            profile_dir = os.path.join(
                os.path.dirname(os.path.abspath(__file__)),
                ".instagram_browser_profile"
            )

            instagram_browser_context = (
                await instagram_playwright.chromium.launch_persistent_context(
                    user_data_dir=profile_dir,
                    headless=False,
                    no_viewport=True
                )
            )

            pages = instagram_browser_context.pages

            instagram_browser_page = (
                pages[0]
                if pages
                else await instagram_browser_context.new_page()
            )

        page = instagram_browser_page

        await page.goto(
            "https://www.instagram.com/accounts/edit/",
            wait_until="domcontentloaded",
            timeout=60000
        )

        await page.wait_for_timeout(3000)

        if "accounts/login" in page.url or "/login" in page.url:
            return json.dumps({
                "success": True,
                "status": "login_required",
                "message": (
                    "Instagram opened. Please log in manually in Chromium. "
                    "Complete any security checks yourself, then call "
                    "instagram_open_profile_editor again."
                )
            }, indent=2)

        return json.dumps({
            "success": True,
            "status": "profile_editor_opened",
            "url": page.url,
            "message": (
                "Instagram browser session is ready. "
                "Check that you are logged into the correct account."
            )
        }, indent=2)

    except Exception as exc:
        return json.dumps({
            "success": False,
            "error": str(exc)
        }, indent=2)

@mcp.tool()
async def instagram_upload_profile_picture() -> str:
    """Upload an image into Instagram's profile-picture editor."""

    global instagram_browser_page
    global pending_instagram_profile_picture

    try:
        if (
            instagram_browser_page is None
            or instagram_browser_page.is_closed()
        ):
            return json.dumps({
                "success": False,
                "message": (
                    "Instagram browser is not open. "
                    "Run instagram_open_profile_editor first."
                )
            }, indent=2)

        root = tk.Tk()
        root.withdraw()
        root.attributes("-topmost", True)

        try:
            image_path = filedialog.askopenfilename(
                title="Choose your new Instagram profile picture",
                filetypes=[
                    ("Image files", "*.jpg *.jpeg *.png"),
                    ("All files", "*.*")
                ]
            )
        finally:
            root.destroy()

        if not image_path:
            return json.dumps({
                "success": False,
                "cancelled": True,
                "message": "No image selected."
            }, indent=2)

        with Image.open(image_path) as original:
            original = ImageOps.exif_transpose(original).convert("RGB")

            width, height = original.size
            side = min(width, height)
            left = (width - side) // 2
            top = (height - side) // 2

            prepared = original.crop((
                left, top, left + side, top + side
            )).resize(
                (1080, 1080),
                Image.Resampling.LANCZOS
            )

            output_dir = os.path.join(
                os.path.dirname(image_path),
                "SocialPilot_Prepared"
            )

            os.makedirs(output_dir, exist_ok=True)

            output_path = os.path.join(
                output_dir,
                "instagram_profile_picture.jpg"
            )

            prepared.save(
                output_path,
                "JPEG",
                quality=95,
                optimize=True
            )

        page = instagram_browser_page

        change_photo = page.get_by_text(
            "Change photo",
            exact=False
        ).first

        await change_photo.click(timeout=15000)
        await page.wait_for_timeout(1500)

        upload_option = page.get_by_text(
            "Upload Photo",
            exact=False
        ).first

        await upload_option.click(timeout=15000)
        await page.wait_for_timeout(1000)

        file_input = page.locator("input[type='file']").last

        await file_input.set_input_files(
            output_path,
            timeout=15000
        )

        await page.wait_for_timeout(4000)

        pending_instagram_profile_picture = {
            "path": output_path,
            "created_at": time.time()
        }

        return json.dumps({
            "success": True,
            "status": "awaiting_final_confirmation",
            "prepared_image": output_path,
            "dimensions": "1080x1080",
            "message": (
                "Image uploaded into Instagram's profile-picture editor. "
                "Review the preview in Chromium. Nothing has been saved yet. "
                "Call instagram_confirm_profile_picture with confirm=True "
                "only after the user approves."
            )
        }, indent=2)

    except Exception as exc:
        return json.dumps({
            "success": False,
            "error": str(exc),
            "message": (
                "The upload could not be completed. "
                "Check the Instagram browser window."
            )
        }, indent=2)


@mcp.tool()
async def instagram_confirm_profile_picture(confirm: bool) -> str:
    """Save the uploaded Instagram profile picture after approval."""

    global instagram_browser_page
    global pending_instagram_profile_picture

    if pending_instagram_profile_picture is None:
        return json.dumps({
            "success": False,
            "message": (
                "No uploaded profile picture is awaiting confirmation."
            )
        }, indent=2)

    if time.time() - pending_instagram_profile_picture["created_at"] > 1800:
        pending_instagram_profile_picture = None

        return json.dumps({
            "success": False,
            "message": (
                "The pending profile-picture upload expired. Please try again."
            )
        }, indent=2)

    if not confirm:
        pending_instagram_profile_picture = None

        return json.dumps({
            "success": False,
            "cancelled": True,
            "message": "Profile-picture update cancelled."
        }, indent=2)

    try:
        import re

        if (
            instagram_browser_page is None
            or instagram_browser_page.is_closed()
        ):
            return json.dumps({
                "success": False,
                "message": "Instagram browser is not open."
            }, indent=2)

        page = instagram_browser_page

        save_button = page.get_by_role(
            "button",
            name=re.compile(r"^(save|done)$", re.IGNORECASE)
        )

        if await save_button.count() == 0:
            return json.dumps({
                "success": False,
                "message": (
                    "No Save or Done button was found. "
                    "The image remains in the editor. "
                    "Please inspect the Chromium window."
                )
            }, indent=2)

        await save_button.last.click(timeout=15000)
        await page.wait_for_timeout(5000)

        pending_instagram_profile_picture = None

        return json.dumps({
            "success": True,
            "status": "save_action_completed",
            "message": (
                "Instagram's Save or Done control was clicked. "
                "Please inspect your Instagram profile to verify "
                "that the new picture is displayed."
            )
        }, indent=2)

    except Exception as exc:
        return json.dumps({
            "success": False,
            "error": str(exc),
            "message": (
                "Instagram did not confirm the save action. "
                "Check the browser window before retrying."
            )
        }, indent=2)


# =========================
# LINKEDIN TOOLS
# =========================

@mcp.tool()
def linkedin_get_profile() -> str:
    """Get the connected LinkedIn personal profile."""
    return json.dumps(get_linkedin_profile(), indent=2)


@mcp.tool()
def linkedin_get_recent_posts(count: int = 5) -> str:
    """Get recent LinkedIn posts."""
    return json.dumps(get_recent_linkedin_posts(count), indent=2)


@mcp.tool()
def linkedin_create_text_post(
    text: str,
    visibility: str = "PUBLIC",
    confirm: bool = False
) -> str:
    """Publish a text post to LinkedIn after explicit confirmation."""

    if not confirm:
        return json.dumps({
            "success": False,
            "confirmation_required": True,
            "text": text,
            "visibility": visibility,
            "message": "Review the post. Call again with confirm=True to publish."
        }, indent=2)

    return json.dumps(
        create_linkedin_text_post(text, visibility),
        indent=2
    )


@mcp.tool()
def linkedin_upload_image(image_path: str) -> str:
    """Upload an image to LinkedIn without publishing it."""
    from linkedin import upload_linkedin_image

    return json.dumps(
        upload_linkedin_image(image_path),
        indent=2
    )


@mcp.tool()
def linkedin_create_image_post(
    text: str,
    image_path: str,
    visibility: str = "PUBLIC",
    alt_text: str = "",
    confirm: bool = False
) -> str:
    """Publish a LinkedIn image post after explicit confirmation."""

    if not confirm:
        return json.dumps({
            "success": False,
            "confirmation_required": True,
            "text": text,
            "image_path": image_path,
            "visibility": visibility,
            "message": "Review the post and call again with confirm=True to publish."
        }, indent=2)

    from linkedin import create_linkedin_image_post

    return json.dumps(
        create_linkedin_image_post(
            text,
            image_path,
            visibility,
            alt_text
        ),
        indent=2
    )

@mcp.tool()
def linkedin_update_post(
    post_id: str,
    new_text: str,
    confirm: bool = False
) -> str:
    """Update the text of an existing LinkedIn post after confirmation."""

    if not confirm:
        return json.dumps({
            "success": False,
            "confirmation_required": True,
            "post_id": post_id,
            "new_text": new_text,
            "message": "Review the changes. Call again with confirm=True to update."
        }, indent=2)

    from linkedin import update_linkedin_post

    return json.dumps(
        update_linkedin_post(post_id, new_text),
        indent=2
    )


@mcp.tool()
def linkedin_delete_post(
    post_id: str,
    confirm: bool = False
) -> str:
    """Delete an existing LinkedIn post after confirmation."""

    if not confirm:
        return json.dumps({
            "success": False,
            "confirmation_required": True,
            "post_id": post_id,
            "message": "Confirm deletion by calling again with confirm=True."
        }, indent=2)

    from linkedin import delete_linkedin_post

    return json.dumps(
        delete_linkedin_post(post_id),
        indent=2
    )


@mcp.tool()
def linkedin_upload_video(video_path: str) -> str:
    """Upload an MP4 video to LinkedIn without publishing it."""

    from linkedin import upload_linkedin_video

    return json.dumps(
        upload_linkedin_video(video_path),
        indent=2
    )


@mcp.tool()
def linkedin_upload_document(document_path: str) -> str:
    """Upload a PDF, Word or PowerPoint document to LinkedIn."""

    from linkedin import upload_linkedin_document

    return json.dumps(
        upload_linkedin_document(document_path),
        indent=2
    )


# ============================================================
# START MCP SERVER
# ============================================================

if __name__ == "__main__":
    mcp.run(transport="stdio")