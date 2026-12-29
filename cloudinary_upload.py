import os
import cloudinary
import cloudinary.uploader
from dotenv import load_dotenv

# Load local .env values without overriding deployment environment variables.
load_dotenv(encoding="utf-8-sig", override=False)


def check_cloudinary_config():
    required = [
        "CLOUDINARY_CLOUD_NAME",
        "CLOUDINARY_API_KEY",
        "CLOUDINARY_API_SECRET",
    ]

    missing = [key for key in required if not os.getenv(key)]

    if missing:
        raise ValueError(
            "Missing Cloudinary settings: " + ", ".join(missing)
        )

    cloudinary.config(
        cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME"),
        api_key=os.getenv("CLOUDINARY_API_KEY"),
        api_secret=os.getenv("CLOUDINARY_API_SECRET"),
        secure=True,
    )


def upload_instagram_image(image_path: str):
    check_cloudinary_config()

    if not os.path.isfile(image_path):
        raise FileNotFoundError(
            f"Image file not found: {image_path}"
        )

    extension = os.path.splitext(image_path)[1].lower()

    if extension not in [".jpg", ".jpeg"]:
        raise ValueError(
            "Instagram photo publishing currently requires a JPEG image. "
            "Please select a .jpg or .jpeg file."
        )

    result = cloudinary.uploader.upload(
        image_path,
        resource_type="image",
        format="jpg",
        folder="socialpilot/instagram",
        use_filename=True,
        unique_filename=True,
        overwrite=False,
    )

    return {
        "success": True,
        "public_id": result["public_id"],
        "secure_url": result["secure_url"],
        "format": result["format"],
        "message": "Image uploaded successfully."
    }


def upload_instagram_video(video_path: str):
    check_cloudinary_config()

    if not os.path.isfile(video_path):
        raise FileNotFoundError(
            f"Video file not found: {video_path}"
        )

    extension = os.path.splitext(video_path)[1].lower()

    if extension != ".mp4":
        raise ValueError(
            "Instagram Reels currently require an MP4 video."
        )

    result = cloudinary.uploader.upload(
        video_path,
        resource_type="video",
        folder="socialpilot/instagram/reels",
        use_filename=True,
        unique_filename=True,
        overwrite=False,
    )

    return {
        "success": True,
        "public_id": result["public_id"],
        "secure_url": result["secure_url"],
        "format": result["format"],
        "duration": result.get("duration"),
        "width": result.get("width"),
        "height": result.get("height"),
        "message": "Instagram Reel video uploaded successfully."
    }


def upload_instagram_story_image(image_path: str):
    check_cloudinary_config()

    if not os.path.isfile(image_path):
        raise FileNotFoundError(f"Image file not found: {image_path}")

    extension = os.path.splitext(image_path)[1].lower()

    if extension not in [".jpg", ".jpeg"]:
        raise ValueError("Instagram Story images must be JPEG files.")

    result = cloudinary.uploader.upload(
        image_path,
        resource_type="image",
        format="jpg",
        folder="socialpilot/instagram/stories",
        use_filename=True,
        unique_filename=True,
        overwrite=False,
    )

    return {
        "success": True,
        "public_id": result["public_id"],
        "secure_url": result["secure_url"],
        "format": result["format"],
        "message": "Instagram Story image uploaded successfully."
    }


def upload_instagram_story_video(video_path: str):
    check_cloudinary_config()

    if not os.path.isfile(video_path):
        raise FileNotFoundError(f"Video file not found: {video_path}")

    extension = os.path.splitext(video_path)[1].lower()

    if extension != ".mp4":
        raise ValueError("Instagram Story videos must be MP4 files.")

    result = cloudinary.uploader.upload(
        video_path,
        resource_type="video",
        folder="socialpilot/instagram/stories",
        use_filename=True,
        unique_filename=True,
        overwrite=False,
    )

    return {
        "success": True,
        "public_id": result["public_id"],
        "secure_url": result["secure_url"],
        "format": result["format"],
        "duration": result.get("duration"),
        "width": result.get("width"),
        "height": result.get("height"),
        "message": "Instagram Story video uploaded successfully."
    }


    # ============================================================
# GENERAL SOCIALPILOT UPLOADS (FACEBOOK / LINKEDIN)
# ============================================================

def upload_socialpilot_image(image_path: str):
    check_cloudinary_config()

    if not os.path.isfile(image_path):
        raise FileNotFoundError(f"Image file not found: {image_path}")

    extension = os.path.splitext(image_path)[1].lower()
    if extension not in [".jpg", ".jpeg", ".png", ".webp"]:
        raise ValueError("Only JPEG, PNG, and WebP images are allowed.")

    result = cloudinary.uploader.upload(
        image_path,
        resource_type="image",
        folder="socialpilot/general/images",
        use_filename=True,
        unique_filename=True,
        overwrite=False,
    )

    return {
        "success": True,
        "public_id": result["public_id"],
        "secure_url": result["secure_url"],
        "format": result["format"],
        "message": "Image uploaded successfully.",
    }


def upload_socialpilot_video(video_path: str):
    check_cloudinary_config()

    if not os.path.isfile(video_path):
        raise FileNotFoundError(f"Video file not found: {video_path}")

    extension = os.path.splitext(video_path)[1].lower()
    if extension != ".mp4":
        raise ValueError("Only MP4 videos are allowed.")

    result = cloudinary.uploader.upload(
        video_path,
        resource_type="video",
        folder="socialpilot/general/videos",
        use_filename=True,
        unique_filename=True,
        overwrite=False,
    )

    return {
        "success": True,
        "public_id": result["public_id"],
        "secure_url": result["secure_url"],
        "format": result["format"],
        "duration": result.get("duration"),
        "width": result.get("width"),
        "height": result.get("height"),
        "message": "Video uploaded successfully.",
    }
