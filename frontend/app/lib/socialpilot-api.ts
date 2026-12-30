const API_BASE = "";

// ============================================================
// TYPES
// ============================================================

export type ToolResult = {
  success: boolean;
  data: unknown;
  message: string;
};

export type UploadedImage = {
  success: boolean;
  filename: string;
  image_path: string;
  size: number;
  content_type: string;
};

export type UploadedVideo = {
  success: boolean;
  video_url: string;
  filename: string;
  size: number;
  duration?: number;
  width?: number;
  height?: number;
  message: string;
};

export type UploadedStory = {
  success: boolean;
  media_url: string;
  media_type: "IMAGE" | "VIDEO";
  filename: string;
  size: number;
  duration?: number;
  width?: number;
  height?: number;
  message: string;
};

// ============================================================
// AUTHENTICATION TYPES
// ============================================================

export type SocialPilotUser = {
  id: number;
  name: string;
  email: string;
  created_at: string;
};

export type AuthResponse = {
  success: boolean;
  message: string;
  user: SocialPilotUser;
};

export type CurrentUserResponse = {
  success: boolean;
  user: SocialPilotUser;
};

// ============================================================
// API RESPONSE HELPER
// ============================================================

async function parseApiResponse<T>(
  response: Response
): Promise<T> {
  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.detail ||
        result.message ||
        `API request failed (${response.status})`
    );
  }

  return result as T;
}

// ============================================================
// AUTHENTICATION
// ============================================================

// REGISTER
export async function registerSocialPilotUser(
  name: string,
  email: string,
  password: string,
  signupKey: string
): Promise<AuthResponse> {
  const response = await fetch(
    `${API_BASE}/api/auth/register`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name,
        email,
        password,
        signup_key: signupKey,
      }),
    }
  );

  return parseApiResponse<AuthResponse>(response);
}

// LOGIN
export async function loginSocialPilotUser(
  email: string,
  password: string
): Promise<AuthResponse> {
  const response = await fetch(
    `${API_BASE}/api/auth/login`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email,
        password,
      }),
    }
  );

  return parseApiResponse<AuthResponse>(response);
}

// GET CURRENT LOGGED-IN USER
export async function getSocialPilotCurrentUser(): Promise<SocialPilotUser> {
  const response = await fetch(
    `${API_BASE}/api/auth/me`,
    {
      method: "GET",
      credentials: "include",
      cache: "no-store",
    }
  );

  const result =
    await parseApiResponse<CurrentUserResponse>(response);

  return result.user;
}

// LOGOUT
export async function logoutSocialPilotUser(): Promise<void> {
  const response = await fetch(
    `${API_BASE}/api/auth/logout`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
    }
  );

  await parseApiResponse<{
    success: boolean;
    message: string;
  }>(response);
}

// ============================================================
// MCP TOOL DATA PARSER
// ============================================================

function parseToolData(value: unknown): unknown {
  let data = value;

  if (
    data &&
    typeof data === "object" &&
    "result" in data
  ) {
    data = (data as { result: unknown }).result;
  }

  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      return data;
    }
  }

  return data;
}

// ============================================================
// MCP TOOL EXECUTION
// ============================================================

export async function callSocialPilotTool(
  name: string,
  arguments_: Record<string, unknown> = {}
): Promise<ToolResult> {
  try {
    const response = await fetch(
      `${API_BASE}/api/tools/call`,
      {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          arguments: arguments_,
        }),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.detail ||
          `API request failed (${response.status})`
      );
    }

    if (!result.success) {
      throw new Error(
        "The MCP tool reported an error."
      );
    }

    const rawData =
      result.structured_content?.result ??
      result.structured_content ??
      result.content?.find(
        (item: { type: string; text?: string }) =>
          item.type === "text"
      )?.text ??
      null;

    const data = parseToolData(rawData);

    if (
      data &&
      typeof data === "object" &&
      "success" in data &&
      (data as { success: boolean }).success === false
    ) {
      const failure = data as {
        message?: string;
        error?: string;
      };

      throw new Error(
        failure.message ||
          failure.error ||
          "Operation failed."
      );
    }

    return {
      success: true,
      data,
      message: "Operation completed successfully.",
    };
  } catch (error) {
    return {
      success: false,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : "An unexpected error occurred.",
    };
  }
}

// ============================================================
// GENERAL IMAGE UPLOAD
// ============================================================

export async function uploadSocialPilotImage(
  file: File
): Promise<UploadedImage> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(
    `${API_BASE}/api/upload`,
    {
      method: "POST",
      credentials: "include",
      body: formData,
    }
  );

  const result =
    await parseApiResponse<UploadedImage>(response);

  if (!result.success || !result.image_path) {
    throw new Error(
      "The server did not return a valid image path."
    );
  }

  return result;
}

// ============================================================
// GENERAL VIDEO / INSTAGRAM REEL UPLOAD
// ============================================================

export async function uploadSocialPilotVideo(
  file: File
): Promise<UploadedVideo> {
  if (!file.name.toLowerCase().endsWith(".mp4")) {
    throw new Error("Please select an MP4 video.");
  }

  if (file.type !== "video/mp4") {
    throw new Error("Only MP4 videos are supported.");
  }

  if (file.size > 100 * 1024 * 1024) {
    throw new Error(
      "Video must be 100 MB or smaller."
    );
  }

  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(
    `${API_BASE}/api/upload/instagram-reel`,
    {
      method: "POST",
      credentials: "include",
      body: formData,
    }
  );

  const result =
    await parseApiResponse<UploadedVideo>(response);

  if (!result.success || !result.video_url) {
    throw new Error(
      "The server did not return a valid video URL."
    );
  }

  return result;
}

// ============================================================
// INSTAGRAM STORY IMAGE AND VIDEO UPLOAD
// ============================================================

export async function uploadSocialPilotStory(
  file: File
): Promise<UploadedStory> {
  const isImage =
    file.type === "image/jpeg" ||
    file.type === "image/jpg";

  const isVideo = file.type === "video/mp4";

  if (!isImage && !isVideo) {
    throw new Error(
      "Instagram Stories support JPEG images and MP4 videos only."
    );
  }

  if (isImage && file.size > 10 * 1024 * 1024) {
    throw new Error(
      "Story image must be 10 MB or smaller."
    );
  }

  if (isVideo && file.size > 100 * 1024 * 1024) {
    throw new Error(
      "Story video must be 100 MB or smaller."
    );
  }

  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(
    `${API_BASE}/api/upload/instagram-story`,
    {
      method: "POST",
      credentials: "include",
      body: formData,
    }
  );

  const result =
    await parseApiResponse<UploadedStory>(response);

  if (!result.success || !result.media_url) {
    throw new Error(
      "The server did not return a valid Story media URL."
    );
  }

  return result;
}