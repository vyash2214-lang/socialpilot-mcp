import asyncio
import os
import sys
import uuid
import json

from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from dotenv import load_dotenv

from auth import router as auth_router

from cloudinary_upload import (
    upload_instagram_image,
    upload_instagram_video,
    upload_instagram_story_image,
    upload_instagram_story_video,
    upload_socialpilot_image,
    upload_socialpilot_video,
)


from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from assistant_ai import router as assistant_router


load_dotenv(encoding="utf-8-sig")


# ============================================================
# PROJECT CONFIGURATION
# ============================================================

PROJECT_DIR = Path(__file__).resolve().parent
SERVER_PATH = PROJECT_DIR / "server.py"

UPLOAD_DIR = Path(
    os.getenv(
        "SOCIALPILOT_UPLOAD_DIR",
        str(PROJECT_DIR / "uploads"),
    )
)

UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
MAX_FILE_SIZE = 10 * 1024 * 1024
MAX_VIDEO_SIZE = 100 * 1024 * 1024

ALLOWED_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}


# ============================================================
# FASTAPI LIFESPAN
# ============================================================

@asynccontextmanager
async def lifespan(app: FastAPI):
    if not SERVER_PATH.exists():
        raise RuntimeError(f"MCP server not found: {SERVER_PATH}")

    server_params = StdioServerParameters(
        command=sys.executable,
        args=[str(SERVER_PATH)],
        env=os.environ.copy(),
    )

    async with stdio_client(server_params) as (read_stream, write_stream):
        async with ClientSession(read_stream, write_stream) as session:
            await session.initialize()

            app.state.mcp_session = session
            app.state.mcp_lock = asyncio.Lock()
            app.state.pending_actions = {}

            print("SocialPilot MCP connection established.")

            try:
                yield
            finally:
                print("SocialPilot API shutting down.")


# ============================================================
# FASTAPI APPLICATION
# ============================================================

app = FastAPI(
    title="SocialPilot API",
    description="FastAPI bridge for the SocialPilot MCP server",
    version="1.4.0",
    lifespan=lifespan,
)


# ============================================================
# CORS CONFIGURATION
# ============================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================
# ROUTERS
# ============================================================

app.include_router(assistant_router)
app.include_router(auth_router)


# ============================================================
# REQUEST MODELS
# ============================================================

class ToolCallRequest(BaseModel):
    name: str
    arguments: dict[str, Any] = Field(default_factory=dict)


# ============================================================
# ROOT / HEALTH
# ============================================================

@app.get("/")
async def root():
    return {
        "app": "SocialPilot API",
        "status": "running",
    }


@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "mcp_connected": hasattr(app.state, "mcp_session"),
    }


# ============================================================
# GENERAL IMAGE UPLOAD
# ============================================================

@app.post("/api/upload")
async def upload_image(file: UploadFile = File(...)):
    extension = ALLOWED_TYPES.get(file.content_type)

    if not extension:
        raise HTTPException(
            status_code=400,
            detail="Only JPEG, PNG and WebP images are allowed.",
        )

    filename = f"{uuid.uuid4().hex}{extension}"
    destination = UPLOAD_DIR / filename

    try:
        contents = await file.read(MAX_FILE_SIZE + 1)

        if not contents:
            raise HTTPException(
                status_code=400,
                detail="The file is empty.",
            )

        if len(contents) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="Image must be 10 MB or smaller.",
            )

        destination.write_bytes(contents)
        uploaded = upload_socialpilot_image(str(destination.resolve()))

        return {
            "success": True,
            "filename": filename,
            "image_path": uploaded["secure_url"],
            "image_url": uploaded["secure_url"],
            "public_id": uploaded["public_id"],
            "size": len(contents),
            "content_type": file.content_type,
        }

    finally:
        await file.close()
        if destination.exists():
            destination.unlink(missing_ok=True)


# ============================================================
# GENERAL VIDEO UPLOAD
# ============================================================

@app.post("/api/upload/video")
async def upload_video(file: UploadFile = File(...)):
    if file.content_type != "video/mp4":
        raise HTTPException(
            status_code=400,
            detail="Only MP4 videos are allowed.",
        )

    filename = f"{uuid.uuid4().hex}.mp4"
    destination = UPLOAD_DIR / filename

    try:
        contents = await file.read(MAX_VIDEO_SIZE + 1)

        if not contents:
            raise HTTPException(
                status_code=400,
                detail="The video file is empty.",
            )

        if len(contents) > MAX_VIDEO_SIZE:
            raise HTTPException(
                status_code=413,
                detail="Video must be 100 MB or smaller.",
            )

        destination.write_bytes(contents)
        uploaded = upload_socialpilot_video(str(destination.resolve()))

        return {
            "success": True,
            "filename": filename,
            "video_path": uploaded["secure_url"],
            "video_url": uploaded["secure_url"],
            "public_id": uploaded["public_id"],
            "size": len(contents),
            "content_type": file.content_type,
        }

    finally:
        await file.close()
        if destination.exists():
            destination.unlink(missing_ok=True)

# ============================================================
# GENERAL VIDEO UPLOAD
# ============================================================

@app.post("/api/upload/video")
async def upload_video(file: UploadFile = File(...)):
    if file.content_type != "video/mp4":
        raise HTTPException(
            status_code=400,
            detail="Only MP4 videos are allowed.",
        )

    try:
        contents = await file.read(MAX_VIDEO_SIZE + 1)

        if not contents:
            raise HTTPException(
                status_code=400,
                detail="The video file is empty.",
            )

        if len(contents) > MAX_VIDEO_SIZE:
            raise HTTPException(
                status_code=413,
                detail="Video must be 100 MB or smaller.",
            )

        filename = f"{uuid.uuid4().hex}.mp4"
        destination = UPLOAD_DIR / filename

        destination.write_bytes(contents)

        return {
            "success": True,
            "filename": filename,
            "video_path": str(destination.resolve()),
            "size": len(contents),
            "content_type": file.content_type,
        }

    finally:
        await file.close()


# ============================================================
# INSTAGRAM REEL UPLOAD
# ============================================================

@app.post("/api/upload/instagram-reel")
async def upload_instagram_reel(file: UploadFile = File(...)):
    if file.content_type != "video/mp4":
        raise HTTPException(
            status_code=400,
            detail="Only MP4 videos are allowed.",
        )

    destination = None

    try:
        contents = await file.read(MAX_VIDEO_SIZE + 1)

        if not contents:
            raise HTTPException(
                status_code=400,
                detail="The video file is empty.",
            )

        if len(contents) > MAX_VIDEO_SIZE:
            raise HTTPException(
                status_code=413,
                detail="Video must be 100 MB or smaller.",
            )

        filename = f"{uuid.uuid4().hex}.mp4"
        destination = UPLOAD_DIR / filename
        destination.write_bytes(contents)

        result = upload_instagram_video(str(destination))

        return {
            "success": True,
            "video_url": result["secure_url"],
            "filename": filename,
            "size": len(contents),
            "duration": result.get("duration"),
            "width": result.get("width"),
            "height": result.get("height"),
            "message": "Instagram Reel uploaded successfully.",
        }

    finally:
        if destination and destination.exists():
            destination.unlink()

        await file.close()


# ============================================================
# INSTAGRAM STORY UPLOAD
# ============================================================

@app.post("/api/upload/instagram-story")
async def upload_instagram_story(file: UploadFile = File(...)):
    content_type = (file.content_type or "").lower()

    is_image = content_type in ("image/jpeg", "image/jpg")
    is_video = content_type == "video/mp4"

    if not is_image and not is_video:
        raise HTTPException(
            status_code=400,
            detail="Instagram Stories support JPEG images and MP4 videos only.",
        )

    destination = None

    try:
        max_size = MAX_FILE_SIZE if is_image else MAX_VIDEO_SIZE
        contents = await file.read(max_size + 1)

        if not contents:
            raise HTTPException(
                status_code=400,
                detail="The Story media file is empty.",
            )

        if len(contents) > max_size:
            raise HTTPException(
                status_code=413,
                detail=(
                    "Story image must be 10 MB or smaller."
                    if is_image
                    else "Story video must be 100 MB or smaller."
                ),
            )

        extension = ".jpg" if is_image else ".mp4"
        filename = f"{uuid.uuid4().hex}{extension}"

        destination = UPLOAD_DIR / filename
        destination.write_bytes(contents)

        if is_image:
            result = upload_instagram_story_image(str(destination))
            media_type = "IMAGE"
        else:
            result = upload_instagram_story_video(str(destination))
            media_type = "VIDEO"

        return {
            "success": True,
            "media_url": result["secure_url"],
            "media_type": media_type,
            "filename": filename,
            "size": len(contents),
            "duration": result.get("duration"),
            "width": result.get("width"),
            "height": result.get("height"),
            "message": "Instagram Story media uploaded successfully.",
        }

    finally:
        if destination and destination.exists():
            destination.unlink()

        await file.close()


# ============================================================
# MCP TOOL LIST
# ============================================================

@app.get("/api/tools")
async def get_tools():
    session = app.state.mcp_session

    try:
        async with app.state.mcp_lock:
            result = await session.list_tools()

        return {
            "tools": [
                {
                    "name": tool.name,
                    "description": tool.description,
                    "input_schema": tool.inputSchema,
                }
                for tool in result.tools
            ]
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error),
        )


# ============================================================
# MCP TOOL EXECUTION
# ============================================================

@app.post("/api/tools/call")
async def call_tool(request: ToolCallRequest):
    session = app.state.mcp_session

    try:
        async with app.state.mcp_lock:
            result = await session.call_tool(
                request.name,
                arguments=request.arguments,
            )

        content = []

        for item in result.content:
            if hasattr(item, "text"):
                content.append({
                    "type": "text",
                    "text": item.text,
                })
            else:
                content.append({
                    "type": item.type,
                })

        return {
            "success": not result.isError,
            "content": content,
            "structured_content": result.structuredContent,
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error),
        )


# ============================================================
# DASHBOARD SUMMARY
# ============================================================

@app.get("/api/dashboard/summary")
async def dashboard_summary():
    session = app.state.mcp_session

    async def fetch_account(tool_name: str):
        try:
            async with app.state.mcp_lock:
                result = await session.call_tool(
                    tool_name,
                    arguments={},
                )

            if result.isError:
                raise RuntimeError("Platform request failed.")

            structured = result.structuredContent or {}
            raw = structured.get("result")

            if raw is None:
                for item in result.content:
                    if hasattr(item, "text"):
                        raw = item.text
                        break

            if isinstance(raw, str):
                return json.loads(raw)

            if isinstance(raw, dict):
                return raw

            raise ValueError("Unexpected platform response.")

        except Exception as error:
            return {
                "success": False,
                "error": str(error),
            }

    facebook, instagram, linkedin = await asyncio.gather(
        fetch_account("facebook_get_page_info"),
        fetch_account("instagram_get_account_info"),
        fetch_account("linkedin_get_profile"),
    )

    facebook_connected = bool(
        facebook.get("id") and facebook.get("name")
    )

    instagram_connected = bool(
        instagram.get("id")
        and instagram.get("username")
        and instagram.get("success", True)
    )

    linkedin_connected = bool(
        linkedin.get("success")
        and linkedin.get("person_id")
    )

    return {
        "success": True,
        "platforms": {
            "facebook": {
                "connected": facebook_connected,
                "name": facebook.get("name"),
                "id": facebook.get("id"),
                "error": facebook.get("error"),
            },
            "instagram": {
                "connected": instagram_connected,
                "name": instagram.get("name"),
                "username": instagram.get("username"),
                "profile_picture": instagram.get(
                    "profile_picture_url"
                ),
                "followers": instagram.get("followers_count"),
                "media_count": instagram.get("media_count"),
                "error": instagram.get("error"),
            },
            "linkedin": {
                "connected": linkedin_connected,
                "name": linkedin.get("name"),
                "person_id": linkedin.get("person_id"),
                "picture": linkedin.get("picture"),
                "error": linkedin.get("error"),
            },
        },
        "metrics": {
            "connected_platforms": sum([
                facebook_connected,
                instagram_connected,
                linkedin_connected,
            ]),
            "instagram_media_count": (
                instagram.get("media_count")
                if instagram_connected else None
            ),
            "instagram_followers": (
                instagram.get("followers_count")
                if instagram_connected else None
            ),
            "facebook_total_posts": None,
            "linkedin_total_posts": None,
            "engagement": None,
            "reach": None,
        },
    }