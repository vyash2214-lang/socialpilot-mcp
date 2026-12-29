
import copy
import json
import os
import uuid
import traceback
from typing import Any

import httpx

from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException, Request

load_dotenv(encoding="utf-8-sig")
from pydantic import BaseModel, Field


router = APIRouter()

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

GEMINI_URL = (
    "https://generativelanguage.googleapis.com/v1beta/models/"
    f"{GEMINI_MODEL}:generateContent"
)


READ_ONLY_TOOLS = {
    "postpilot_check_all_tokens",
    "postpilot_check_facebook_token",
    "postpilot_check_instagram_token",
    "postpilot_get_token_alerts",
    "facebook_get_page_info",
    "facebook_get_recent_posts",
    "facebook_get_scheduled_posts",
    "facebook_get_post_comments",
    "facebook_check_oauth_status",
    "instagram_get_account_info",
    "instagram_get_recent_posts",
    "instagram_get_media_details",
    "linkedin_get_profile",
    "linkedin_get_recent_posts",
}

AUTO_EXECUTE_TOOLS = READ_ONLY_TOOLS | {
    "instagram_select_reel",
    "instagram_select_photo",
    "instagram_prepare_reel",
    "instagram_prepare_photo_post",
    "facebook_select_photo",
    "linkedin_select_image"
}


# These tools require confirm=True after the user approves.
CONFIRM_ARGUMENT_TOOLS = {
    "linkedin_create_text_post",
    "linkedin_create_image_post",
    "linkedin_update_post",
    "linkedin_delete_post",
    "facebook_update_post",
    "facebook_update_profile_picture",
    "instagram_confirm_publish_photo",
    "instagram_confirm_publish_reel",
    "instagram_confirm_publish_carousel",
    "instagram_confirm_publish_story",
    "instagram_confirm_profile_picture",
}


SYSTEM_INSTRUCTION = """
You are SocialPilot AI, an intelligent social media management assistant.

Help users manage their connected social media accounts using the tools
provided by the SocialPilot application.

GENERAL RULES:
1. Use actual tools to retrieve account information and existing posts.
2. Never invent account information, analytics, posts, or publishing results.
3. You may write captions, content ideas, and marketing copy yourself.
4. Use available tools when the user asks you to perform an operation.
5. Never claim an operation succeeded unless its tool confirms success.
6. All publishing, scheduling, editing, deleting, profile changes, and other
   non-read-only operations require explicit user approval.
7. The application enforces approval separately. Never try to bypass it.
8. Do not claim a platform supports a feature unless an available tool does.
9. If information is missing, ask the user for it.
10. Be concise, useful, and conversational.

INSTAGRAM REELS WORKFLOW:
When a user wants to create or publish an Instagram Reel:

1. First obtain the caption. If the user hasn't provided one,
   ask them for it BEFORE opening the file picker.
2. Once the caption is available, call instagram_select_reel
   exactly once.
3. If the user cancels or the upload fails, explain the result.
   Do not continue.
4. Take the secure_url returned by instagram_select_reel and pass it
   as video_url to instagram_prepare_reel.
5. Never call instagram_select_reel again during the same Reel
   preparation workflow.
6. Present the prepared Reel and caption for review.
7. Publishing must only happen after explicit user approval.
8. Use instagram_confirm_publish_reel with confirm=true only
   after approval has been granted.
9. Never ask the user to manually paste a Cloudinary URL.
10. Never invent or reuse an old video URL.

INSTAGRAM PHOTO WORKFLOW:
When a user wants to create an Instagram photo post:

1. Ask the user for the caption BEFORE opening the image picker.
2. Once the caption is available, call instagram_select_photo exactly once.
3. If the user cancels or image selection fails, stop the workflow.
4. Take the secure_url returned by instagram_select_photo.
5. Pass that exact secure_url and the caption to instagram_prepare_photo_post.
6. Do not ask the user to approve the preparation step. It runs automatically.
7. After preparation succeeds, call instagram_confirm_publish_photo with confirm=true.
8. This final publishing action MUST require explicit user approval.
9. Never publish without the user's approval.
10. Never reuse an old Cloudinary URL or invent a URL.
11. Never ask the user to manually paste a Cloudinary URL.

FACEBOOK PHOTO WORKFLOW:
When a user wants to create a Facebook photo post:

1. Ask for the caption BEFORE opening the image picker.
2. Once the caption is available, call facebook_select_photo exactly once.
3. Read the image_path from its returned JSON.
4. If success is false or cancelled is true, stop the workflow.
5. Pass the exact returned image_path and caption to facebook_create_photo_post.
6. Never convert the local image_path into a URL.
7. Never call facebook_select_photo again for the same post.
8. facebook_create_photo_post requires explicit user approval.
9. Never publish without approval.

LINKEDIN IMAGE WORKFLOW:
When a user wants to create a LinkedIn image post:

1. Ask for the caption before opening the image picker if it is missing.
2. Call linkedin_select_image exactly once.
3. Read the exact image_path from its returned JSON.
4. If success is false or cancelled is true, stop the workflow.
5. Pass the exact image_path, caption, visibility and alt_text to linkedin_create_image_post.
6. Never call linkedin_upload_image separately.
7. linkedin_create_image_post requires explicit user approval.
8. Never publish without approval.
"""


class AssistantChatRequest(BaseModel):
    message: str
    history: list[dict[str, str]] = Field(default_factory=list)


class AssistantConfirmRequest(BaseModel):
    action_id: str
    approved: bool


def clean_schema(schema: Any) -> dict:
    if not isinstance(schema, dict):
        return {"type": "STRING"}

    result = {}

    for key in ("type", "description", "enum", "required", "format"):
        if key in schema:
            value = schema[key]

            if key == "type" and isinstance(value, str):
                value = value.upper()

            result[key] = value

    if isinstance(schema.get("properties"), dict):
        result["properties"] = {
            name: clean_schema(value)
            for name, value in schema["properties"].items()
        }

    if isinstance(schema.get("items"), dict):
        result["items"] = clean_schema(schema["items"])

    return result


def serialize_result(result: Any) -> str:
    structured = getattr(result, "structuredContent", None)

    if structured is None:
        structured = getattr(result, "structured_content", None)

    if structured is not None:
        return json.dumps(structured, default=str)

    content = getattr(result, "content", [])
    output = []

    for item in content:
        item_text = getattr(item, "text", None)

        if item_text is not None:
            output.append(item_text)
        else:
            output.append(str(item))

    return "\n".join(output) or "The tool returned no content."


async def get_mcp_tools(session):
    result = await session.list_tools()
    tools = []

    for tool in result.tools:
        schema = (
            getattr(tool, "inputSchema", None)
            or getattr(tool, "input_schema", None)
            or {"type": "object", "properties": {}}
        )

        tools.append({
            "name": tool.name,
            "description": tool.description or tool.name,
            "schema": schema,
        })

    return tools


async def call_mcp_tool(app, name: str, arguments: dict):
    # Only force confirmation after the user has approved this action.
    if name in CONFIRM_ARGUMENT_TOOLS:
        arguments = {**arguments, "confirm": True}

    async with app.state.mcp_lock:
        result = await app.state.mcp_session.call_tool(
            name,
            arguments=arguments,
        )

    if getattr(result, "isError", False):
        raise RuntimeError(serialize_result(result))

    return serialize_result(result)


async def call_gemini(contents: list, declarations: list):
    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise HTTPException(
            status_code=500,
            detail="Gemini API key is not configured.",
        )

    payload = {
        "system_instruction": {
            "parts": [{"text": SYSTEM_INSTRUCTION}]
        },
        "contents": contents,
        "tools": [{
            "function_declarations": declarations
        }],
        "tool_config": {
            "function_calling_config": {
                "mode": "AUTO"
            }
        },
        "generationConfig": {
            "temperature": 0.7,
            "maxOutputTokens": 2048,
        },
    }

    async with httpx.AsyncClient(timeout=90) as client:
        response = await client.post(
            GEMINI_URL,
            headers={"x-goog-api-key": api_key},
            json=payload,
        )

    if response.is_error:
        raise HTTPException(
            status_code=502,
            detail=(
                f"Gemini API error ({response.status_code}): "
                f"{response.text[:1500]}"
            ),
        )

    return response.json()


def append_function_response(contents, name: str, result: str):
    contents.append({
        "role": "user",
        "parts": [{
            "functionResponse": {
                "name": name,
                "response": {
                    "result": result[:12000]
                },
            }
        }],
    })


def make_pending_action(
    app,
    name: str,
    arguments: dict,
    contents: list,
    declarations: list,
    remaining_calls: list,
):
    action_id = str(uuid.uuid4())

    app.state.pending_actions[action_id] = {
        "name": name,
        "arguments": copy.deepcopy(arguments),
        "contents": copy.deepcopy(contents),
        "declarations": copy.deepcopy(declarations),
        "remaining_calls": copy.deepcopy(remaining_calls),
    }

    return {
        "success": True,
        "message": (
            "I have prepared an action that requires "
            "your approval before execution."
        ),
        "pending_action": {
            "action_id": action_id,
            "tool": name,
            "arguments": arguments,
        },
    }


async def run_agent_loop(
    app,
    contents: list,
    declarations: list,
    tool_lookup: dict,
    initial_function_calls: list | None = None,
):
    queued_calls = initial_function_calls or []

    for _ in range(5):
        if queued_calls:
            function_calls = queued_calls
            queued_calls = []
        else:
            result = await call_gemini(contents, declarations)

            candidates = result.get("candidates", [])

            if not candidates:
                raise HTTPException(
                    status_code=502,
                    detail="Gemini returned no response.",
                )

            candidate = candidates[0]
            content = candidate.get("content", {})
            parts = content.get("parts", [])

            function_calls = [
                part["functionCall"]
                for part in parts
                if "functionCall" in part
            ]

            if not function_calls:
                answer = "\n".join(
                    part.get("text", "")
                    for part in parts
                    if part.get("text")
                )

                return {
                    "success": True,
                    "message": answer or "I couldn't generate a response.",
                    "pending_action": None,
                }

            # Preserve Gemini's original function-call message.
            contents.append(content)

        for index, function_call in enumerate(function_calls):
            name = function_call.get("name")
            arguments = function_call.get("args", {})

            if name not in tool_lookup:
                raise HTTPException(
                    status_code=400,
                    detail="Gemini requested an unavailable tool.",
                )

            if not isinstance(arguments, dict):
                raise HTTPException(
                    status_code=400,
                    detail="Invalid tool arguments.",
                )

            if name not in AUTO_EXECUTE_TOOLS:
                return make_pending_action(
                    app=app,
                    name=name,
                    arguments=arguments,
                    contents=contents,
                    declarations=declarations,
                    remaining_calls=function_calls[index + 1:],
                )

            try:
                tool_result = await call_mcp_tool(
                    app,
                    name,
                    arguments,
                )
            except Exception as exc:
                tool_result = f"Tool execution failed: {str(exc)}"

            append_function_response(contents, name, tool_result)

    return {
        "success": True,
        "message": (
            "I've reached the tool-call limit for this request. "
            "Please ask me to continue."
        ),
        "pending_action": None,
    }


@router.post("/api/assistant/chat")
async def assistant_chat(
    request: AssistantChatRequest,
    http_request: Request,
):
    app = http_request.app

    if not hasattr(app.state, "mcp_session"):
        raise HTTPException(
            status_code=503,
            detail="SocialPilot MCP is not connected.",
        )

    available_tools = await get_mcp_tools(app.state.mcp_session)

    declarations = []

    for tool in available_tools:
        declarations.append({
            "name": tool["name"],
            "description": tool["description"][:1000],
            "parameters": clean_schema(tool["schema"]),
        })

    contents = []

    for item in request.history[-20:]:
        role = item.get("role")
        message = item.get("content", "")

        if role not in ("user", "model") or not message:
            continue

        contents.append({
            "role": role,
            "parts": [{"text": message[:10000]}],
        })

    contents.append({
        "role": "user",
        "parts": [{"text": request.message[:10000]}],
    })

    tool_lookup = {
        tool["name"]: tool
        for tool in available_tools
    }

    return await run_agent_loop(
        app=app,
        contents=contents,
        declarations=declarations,
        tool_lookup=tool_lookup,
    )


@router.post("/api/assistant/confirm")
async def assistant_confirm(
    request: AssistantConfirmRequest,
    http_request: Request,
):
    app = http_request.app

    pending = app.state.pending_actions.get(request.action_id)

    if not pending:
        raise HTTPException(
            status_code=404,
            detail="This action has expired or does not exist.",
        )

    # Remove before processing to prevent replaying the same approval.
    del app.state.pending_actions[request.action_id]

    name = pending["name"]
    arguments = pending["arguments"]
    contents = pending["contents"]
    declarations = pending["declarations"]
    remaining_calls = pending.get("remaining_calls", [])

    if not request.approved:
        result_text = (
            "The user declined this action. It was not executed."
        )

        append_function_response(contents, name, result_text)

        # Do not execute other calls from the same model response
        # after the user declines an action.
        for remaining in remaining_calls:
            remaining_name = remaining.get("name", "unknown_tool")
            append_function_response(
                contents,
                remaining_name,
                "Not executed because the user declined the previous action.",
            )

        available_tools = await get_mcp_tools(app.state.mcp_session)
        tool_lookup = {
            tool["name"]: tool
            for tool in available_tools
        }

        return await run_agent_loop(
            app,
            contents,
            declarations,
            tool_lookup,
        )

    try:
        result = await call_mcp_tool(
            app,
            name,
            arguments,
        )

        append_function_response(contents, name, result)

        available_tools = await get_mcp_tools(app.state.mcp_session)
        tool_lookup = {
            tool["name"]: tool
            for tool in available_tools
        }

        # Resume any additional function calls from the same Gemini turn,
        # then continue the conversation with Gemini.
        return await run_agent_loop(
            app=app,
            contents=contents,
            declarations=declarations,
            tool_lookup=tool_lookup,
            initial_function_calls=remaining_calls,
        )

    except Exception as exc:
        print("\n========== SOCIALPILOT APPROVAL ERROR ==========")
        print(f"Tool: {name}")
        print(f"Arguments: {arguments}")
        traceback.print_exc()
        print("================================================\n")

        raise HTTPException(
            status_code=500,
            detail=f"Action execution failed: {str(exc)}",
        ) from exc
