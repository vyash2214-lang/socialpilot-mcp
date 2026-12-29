
import os
import json
import mimetypes
from urllib.parse import quote
from datetime import datetime, timezone
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from dotenv import dotenv_values

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ENV_PATH = os.path.join(BASE_DIR, ".env")

API_BASE = "https://api.linkedin.com/rest"
API_VERSION = "202601"

def get_config():
    """
    Load credentials from environment variables and .env.

    Environment variables take priority, supporting Render
    while preserving local Windows development.
    """
    config = dotenv_values(ENV_PATH)

    for key, value in os.environ.items():
        if value:
            config[key] = value

    return config


def get_credentials():
    config = get_config()

    access_token = config.get("LINKEDIN_ACCESS_TOKEN")
    person_id = config.get("LINKEDIN_PERSON_ID")

    if not access_token:
        raise RuntimeError(
            "LinkedIn access token is missing from configuration."
        )

    if not person_id:
        raise RuntimeError(
            "LinkedIn member ID is missing from configuration."
        )

    return access_token, person_id


def linkedin_request(method, endpoint, payload=None, extra_headers=None):
    access_token, _ = get_credentials()

    headers = {
        "Authorization": f"Bearer {access_token}",
        "LinkedIn-Version": API_VERSION,
        "X-Restli-Protocol-Version": "2.0.0",
    }

    if extra_headers:
        headers.update(extra_headers)

    data = None

    if payload is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(payload).encode("utf-8")

    request = Request(
        f"{API_BASE}/{endpoint}",
        data=data,
        headers=headers,
        method=method
    )

    try:
        with urlopen(request, timeout=30) as response:
            body = response.read().decode("utf-8")

            return {
                "success": True,
                "status_code": response.status,
                "data": json.loads(body) if body else None,
                "post_id": response.headers.get("x-restli-id")
            }

    except HTTPError as error:
        details = error.read().decode("utf-8", errors="replace")

        return {
            "success": False,
            "status_code": error.code,
            "error": details
        }

def get_linkedin_profile():
    access_token, _ = get_credentials()

    request = Request(
        "https://api.linkedin.com/v2/userinfo",
        headers={
            "Authorization": f"Bearer {access_token}"
        },
        method="GET"
    )

    try:
        with urlopen(request, timeout=30) as response:
            profile = json.loads(response.read().decode("utf-8"))

        return {
            "success": True,
            "name": profile.get("name"),
            "given_name": profile.get("given_name"),
            "family_name": profile.get("family_name"),
            "person_id": profile.get("sub"),
            "picture": profile.get("picture")
        }

    except HTTPError as error:
        return {
            "success": False,
            "status_code": error.code,
            "error": error.read().decode("utf-8", errors="replace")
        }


def create_linkedin_text_post(text, visibility="PUBLIC"):
    if not text or not text.strip():
        raise ValueError("Post text cannot be empty.")

    if visibility not in ("PUBLIC", "CONNECTIONS"):
        raise ValueError("Visibility must be PUBLIC or CONNECTIONS.")

    _, person_id = get_credentials()

    payload = {
        "author": f"urn:li:person:{person_id}",
        "commentary": text,
        "visibility": visibility,
        "distribution": {
            "feedDistribution": "MAIN_FEED",
            "targetEntities": [],
            "thirdPartyDistributionChannels": []
        },
        "lifecycleState": "PUBLISHED",
        "isReshareDisabledByAuthor": False
    }

    result = linkedin_request(
        "POST",
        "posts",
        payload
    )

    if result.get("success"):
        result["message"] = "LinkedIn post published successfully."

    return result


def get_recent_linkedin_posts(count=5):
    if not 1 <= count <= 100:
        raise ValueError("Count must be between 1 and 100.")

    _, person_id = get_credentials()

    author = f"urn:li:person:{person_id}"

    from urllib.parse import urlencode

    query = urlencode({
        "author": author,
        "q": "author",
        "count": count,
        "sortBy": "LAST_MODIFIED"
    })

    return linkedin_request(
        "GET",
        f"posts?{query}"
    )



def upload_linkedin_image(image_path):
    """Upload an image to LinkedIn under the authenticated member."""

    if not os.path.isfile(image_path):
        raise FileNotFoundError(f"Image not found: {image_path}")

    access_token, person_id = get_credentials()

    content_type, _ = mimetypes.guess_type(image_path)
    if content_type not in ("image/jpeg", "image/png", "image/gif"):
        raise ValueError("Only JPG, PNG and GIF images are supported.")

    # Initialize the image upload.
    payload = {
        "initializeUploadRequest": {
            "owner": f"urn:li:person:{person_id}"
        }
    }

    result = linkedin_request(
        "POST",
        "images?action=initializeUpload",
        payload
    )

    if not result.get("success"):
        return result

    upload_data = result.get("data", {}).get("value", {})
    upload_url = upload_data.get("uploadUrl")
    image_urn = upload_data.get("image")

    if not upload_url or not image_urn:
        return {
            "success": False,
            "error": "LinkedIn did not return an upload URL or image URN."
        }

    # Upload the actual image bytes.
    try:
        with open(image_path, "rb") as image_file:
            image_bytes = image_file.read()

        upload_request = Request(
            upload_url,
            data=image_bytes,
            headers={
                "Authorization": f"Bearer {access_token}",
                "Content-Type": content_type
            },
            method="PUT"
        )

        with urlopen(upload_request, timeout=120) as response:
            return {
                "success": True,
                "image_urn": image_urn,
                "status_code": response.status,
                "message": "Image uploaded successfully."
            }

    except HTTPError as error:
        return {
            "success": False,
            "status_code": error.code,
            "error": error.read().decode("utf-8", errors="replace")
        }


def create_linkedin_image_post(
    text,
    image_path,
    visibility="PUBLIC",
    alt_text=""
):
    """Upload an image and publish it with a LinkedIn caption."""

    if not text or not text.strip():
        raise ValueError("Post text cannot be empty.")

    if visibility not in ("PUBLIC", "CONNECTIONS"):
        raise ValueError("Visibility must be PUBLIC or CONNECTIONS.")

    upload_result = upload_linkedin_image(image_path)

    if not upload_result.get("success"):
        return upload_result

    _, person_id = get_credentials()

    payload = {
        "author": f"urn:li:person:{person_id}",
        "commentary": text,
        "visibility": visibility,
        "distribution": {
            "feedDistribution": "MAIN_FEED",
            "targetEntities": [],
            "thirdPartyDistributionChannels": []
        },
        "content": {
            "media": {
                "id": upload_result["image_urn"],
                "altText": alt_text
            }
        },
        "lifecycleState": "PUBLISHED",
        "isReshareDisabledByAuthor": False
    }

    result = linkedin_request("POST", "posts", payload)

    if result.get("success"):
        result["message"] = "LinkedIn image post published successfully."

    return result


def update_linkedin_post(post_id, new_text):
    """Update the text of an existing LinkedIn post."""

    if not post_id or not post_id.strip():
        raise ValueError("Post ID cannot be empty.")

    if not new_text or not new_text.strip():
        raise ValueError("New post text cannot be empty.")

    encoded_post_id = quote(post_id.strip(), safe="")

    result = linkedin_request(
        "POST",
        f"posts/{encoded_post_id}",
        {
            "patch": {
                "$set": {
                    "commentary": new_text
                }
            }
        },
        extra_headers={
            "X-RestLi-Method": "PARTIAL_UPDATE"
        }
    )

    if result.get("success"):
        result["message"] = "LinkedIn post updated successfully."

    return result


def delete_linkedin_post(post_id):
    """Delete an existing LinkedIn post."""

    if not post_id or not post_id.strip():
        raise ValueError("Post ID cannot be empty.")

    encoded_post_id = quote(post_id.strip(), safe="")

    result = linkedin_request(
        "DELETE",
        f"posts/{encoded_post_id}"
    )

    if result.get("success"):
        result["message"] = "LinkedIn post deleted successfully."

    return result



def upload_linkedin_video(video_path):
    """Upload an MP4 video to LinkedIn and return its video URN."""

    if not os.path.isfile(video_path):
        raise FileNotFoundError(f"Video not found: {video_path}")

    file_size = os.path.getsize(video_path)

    if file_size < 75 * 1024 or file_size > 500 * 1024 * 1024:
        raise ValueError("Video must be between 75 KB and 500 MB.")

    if not video_path.lower().endswith(".mp4"):
        raise ValueError("LinkedIn video uploads require an MP4 file.")

    access_token, person_id = get_credentials()

    # 1. Initialize upload
    init_result = linkedin_request(
        "POST",
        "videos?action=initializeUpload",
        {
            "initializeUploadRequest": {
                "owner": f"urn:li:person:{person_id}",
                "fileSizeBytes": file_size,
                "uploadCaptions": False,
                "uploadThumbnail": False
            }
        }
    )

    if not init_result.get("success"):
        return init_result

    upload_data = init_result.get("data", {}).get("value", {})

    video_urn = upload_data.get("video")
    upload_token = upload_data.get("uploadToken", "")
    instructions = upload_data.get("uploadInstructions", [])

    if not video_urn or not instructions:
        return {
            "success": False,
            "error": "LinkedIn did not return valid video upload instructions."
        }

    uploaded_part_ids = []

    # 2. Upload each instructed video chunk
    try:
        with open(video_path, "rb") as video_file:

            for part in instructions:
                first_byte = part["firstByte"]
                last_byte = part["lastByte"]
                upload_url = part["uploadUrl"]

                video_file.seek(first_byte)
                chunk = video_file.read(last_byte - first_byte + 1)

                upload_request = Request(
                    upload_url,
                    data=chunk,
                    headers={
                        "Content-Type": "application/octet-stream"
                    },
                    method="PUT"
                )

                with urlopen(upload_request, timeout=180) as response:
                    etag = response.headers.get("ETag")

                    if not etag:
                        return {
                            "success": False,
                            "error": "LinkedIn did not return an ETag for an uploaded video part.",
                            "video_urn": video_urn
                        }

                    uploaded_part_ids.append(etag.strip('"'))

    except HTTPError as error:
        return {
            "success": False,
            "status_code": error.code,
            "error": error.read().decode("utf-8", errors="replace"),
            "video_urn": video_urn
        }

    # 3. Finalize upload
    finalize_result = linkedin_request(
        "POST",
        "videos?action=finalizeUpload",
        {
            "finalizeUploadRequest": {
                "video": video_urn,
                "uploadToken": upload_token,
                "uploadedPartIds": uploaded_part_ids
            }
        }
    )

    if finalize_result.get("success"):
        finalize_result["video_urn"] = video_urn
        finalize_result["message"] = (
            "Video uploaded and finalized successfully. "
            "LinkedIn may still need time to process it."
        )

    return finalize_result


def upload_linkedin_document(document_path):
    """Upload a PDF, Word or PowerPoint document to LinkedIn."""

    if not os.path.isfile(document_path):
        raise FileNotFoundError(f"Document not found: {document_path}")

    file_size = os.path.getsize(document_path)

    if file_size > 100 * 1024 * 1024:
        raise ValueError("Document cannot exceed 100 MB.")

    allowed_extensions = {
        ".pdf", ".doc", ".docx", ".ppt", ".pptx"
    }

    extension = os.path.splitext(document_path)[1].lower()

    if extension not in allowed_extensions:
        raise ValueError(
            "Supported formats: PDF, DOC, DOCX, PPT and PPTX."
        )

    access_token, person_id = get_credentials()

    # 1. Initialize document upload
    init_result = linkedin_request(
        "POST",
        "documents?action=initializeUpload",
        {
            "initializeUploadRequest": {
                "owner": f"urn:li:person:{person_id}"
            }
        }
    )

    if not init_result.get("success"):
        return init_result

    upload_data = init_result.get("data", {}).get("value", {})

    upload_url = upload_data.get("uploadUrl")
    document_urn = upload_data.get("document")

    if not upload_url or not document_urn:
        return {
            "success": False,
            "error": "LinkedIn did not return a document upload URL or URN."
        }

    # 2. Upload document bytes
    content_type, _ = mimetypes.guess_type(document_path)

    try:
        with open(document_path, "rb") as document_file:
            document_bytes = document_file.read()

        upload_request = Request(
            upload_url,
            data=document_bytes,
            headers={
                "Authorization": f"Bearer {access_token}",
                "Content-Type": content_type or "application/octet-stream"
            },
            method="PUT"
        )

        with urlopen(upload_request, timeout=180) as response:
            status_code = response.status

        return {
            "success": True,
            "status_code": status_code,
            "document_urn": document_urn,
            "file_name": os.path.basename(document_path),
            "message": "Document uploaded successfully."
        }

    except HTTPError as error:
        return {
            "success": False,
            "status_code": error.code,
            "error": error.read().decode("utf-8", errors="replace"),
            "document_urn": document_urn
        }
