"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  callSocialPilotTool,
  uploadSocialPilotImage,
  uploadSocialPilotVideo,
  uploadSocialPilotStory,
  type UploadedImage,
  type UploadedVideo,
  type UploadedStory,
} from "../lib/socialpilot-api";

const platforms = [
  { id: "Facebook", label: "Facebook", short: "f" },
  { id: "Instagram", label: "Instagram", short: "◎" },
  { id: "LinkedIn", label: "LinkedIn", short: "in" },
];

type PublishResult = {
  platform: string;
  success: boolean;
  message: string;
  postId?: string;
};

type ToolData = Record<string, unknown>;

function getToolData(value: unknown): ToolData | null {
  if (value && typeof value === "object") {
    return value as ToolData;
  }

  return null;
}

function getPostId(data: ToolData | null): string | undefined {
  const id = data?.id ?? data?.post_id;
  return typeof id === "string" && id ? id : undefined;
}

export default function PublishingStudio() {
  const router = useRouter();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const storyInputRef = useRef<HTMLInputElement>(null);

  const [publishingMode, setPublishingMode] = useState<
    "publish" | "schedule" | null
  >(null);

  const [contentFormat, setContentFormat] = useState<
    "post" | "reel" | "story"
  >("post");

  const [content, setContent] = useState("");

  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([
    "Facebook",
    "Instagram",
    "LinkedIn",
  ]);

  const [image, setImage] = useState<string | null>(null);
  const [imageName, setImageName] = useState("");
  const [uploadedImage, setUploadedImage] =
    useState<UploadedImage | null>(null);

  const [video, setVideo] = useState<string | null>(null);
  const [videoName, setVideoName] = useState("");
  const [uploadedVideo, setUploadedVideo] =
    useState<UploadedVideo | null>(null);

  const [storyMedia, setStoryMedia] = useState<string | null>(null);
  const [storyMediaName, setStoryMediaName] = useState("");
  const [uploadedStory, setUploadedStory] =
    useState<UploadedStory | null>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [isVideoUploading, setIsVideoUploading] = useState(false);
  const [isStoryUploading, setIsStoryUploading] = useState(false);

  const [showPreview, setShowPreview] = useState(true);
  const [showConfirmation, setShowConfirmation] = useState(false);

  const [isPublishing, setIsPublishing] = useState(false);

  const [publishResults, setPublishResults] = useState<PublishResult[]>([]);
  const [publishMessage, setPublishMessage] = useState("");

  const uploadInProgress =
    isUploading || isVideoUploading || isStoryUploading;

  const currentFormatLabel =
    contentFormat === "story"
      ? "Instagram Story"
      : contentFormat === "reel"
        ? "Instagram Reel"
        : "Post";

  const togglePlatform = (platform: string) => {
    if (contentFormat === "reel" || contentFormat === "story") {
      return;
    }

    setSelectedPlatforms((current) =>
      current.includes(platform)
        ? current.filter((item) => item !== platform)
        : [...current, platform]
    );
  };

  const removeImage = () => {
    if (image) URL.revokeObjectURL(image);

    setImage(null);
    setImageName("");
    setUploadedImage(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const removeVideo = () => {
    if (video) URL.revokeObjectURL(video);

    setVideo(null);
    setVideoName("");
    setUploadedVideo(null);

    if (videoInputRef.current) {
      videoInputRef.current.value = "";
    }
  };

  const removeStoryMedia = () => {
    if (storyMedia) URL.revokeObjectURL(storyMedia);

    setStoryMedia(null);
    setStoryMediaName("");
    setUploadedStory(null);

    if (storyInputRef.current) {
      storyInputRef.current.value = "";
    }
  };

  const handleFormatChange = (
    format: "post" | "reel" | "story"
  ) => {
    if (
      isPublishing ||
      isUploading ||
      isVideoUploading ||
      isStoryUploading
    ) {
      return;
    }

    setContentFormat(format);
    setPublishResults([]);
    setPublishMessage("");

    if (format === "reel") {
      setSelectedPlatforms(["Instagram"]);
      removeImage();
      removeStoryMedia();
    } else if (format === "story") {
      setSelectedPlatforms(["Instagram"]);
      removeImage();
      removeVideo();
    } else {
      setSelectedPlatforms(["Facebook", "Instagram", "LinkedIn"]);
      removeVideo();
      removeStoryMedia();
    }
  };

  const handleImageUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      alert("Please select a JPEG, PNG or WebP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert("Please choose an image smaller than 10 MB.");
      event.target.value = "";
      return;
    }

    if (image) URL.revokeObjectURL(image);

    const previewUrl = URL.createObjectURL(file);

    setImage(previewUrl);
    setImageName(file.name);
    setUploadedImage(null);
    setPublishResults([]);
    setPublishMessage("");
    setIsUploading(true);

    try {
      const uploaded = await uploadSocialPilotImage(file);
      setUploadedImage(uploaded);
    } catch (error) {
      URL.revokeObjectURL(previewUrl);

      setImage(null);
      setImageName("");
      setUploadedImage(null);

      alert(
        error instanceof Error
          ? error.message
          : "Image upload failed."
      );

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleVideoUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (
      file.type !== "video/mp4" ||
      !file.name.toLowerCase().endsWith(".mp4")
    ) {
      alert("Please select an MP4 video.");
      event.target.value = "";
      return;
    }

    if (file.size > 100 * 1024 * 1024) {
      alert("Video size cannot exceed 100 MB.");
      event.target.value = "";
      return;
    }

    if (video) URL.revokeObjectURL(video);

    const previewUrl = URL.createObjectURL(file);

    setVideo(previewUrl);
    setVideoName(file.name);
    setUploadedVideo(null);
    setIsVideoUploading(true);
    setPublishResults([]);
    setPublishMessage("");

    try {
      const result = await uploadSocialPilotVideo(file);
      setUploadedVideo(result);
    } catch (error) {
      URL.revokeObjectURL(previewUrl);

      setVideo(null);
      setVideoName("");
      setUploadedVideo(null);

      alert(
        error instanceof Error
          ? error.message
          : "Video upload failed."
      );

      if (videoInputRef.current) {
        videoInputRef.current.value = "";
      }
    } finally {
      setIsVideoUploading(false);
    }
  };

  const handleStoryUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const isImage =
      file.type === "image/jpeg" || file.type === "image/jpg";

    const isVideo = file.type === "video/mp4";

    if (!isImage && !isVideo) {
      alert("Instagram Stories support JPEG images and MP4 videos only.");
      event.target.value = "";
      return;
    }

    if (isImage && file.size > 10 * 1024 * 1024) {
      alert("Story images must be 10 MB or smaller.");
      event.target.value = "";
      return;
    }

    if (isVideo && file.size > 100 * 1024 * 1024) {
      alert("Story videos must be 100 MB or smaller.");
      event.target.value = "";
      return;
    }

    if (storyMedia) URL.revokeObjectURL(storyMedia);

    const previewUrl = URL.createObjectURL(file);

    setStoryMedia(previewUrl);
    setStoryMediaName(file.name);
    setUploadedStory(null);
    setIsStoryUploading(true);
    setPublishResults([]);
    setPublishMessage("");

    try {
      const result = await uploadSocialPilotStory(file);

      setUploadedStory(result);
      setPublishMessage("Story media uploaded successfully.");
    } catch (error) {
      URL.revokeObjectURL(previewUrl);

      setStoryMedia(null);
      setStoryMediaName("");
      setUploadedStory(null);

      setPublishMessage(
        error instanceof Error
          ? error.message
          : "Story media upload failed."
      );

      if (storyInputRef.current) {
        storyInputRef.current.value = "";
      }
    } finally {
      setIsStoryUploading(false);
    }
  };

  const handleAction = (action: string) => {
    if (action === "Schedule") {
      if (publishingMode !== "schedule") return;

      alert(
        "Scheduling is not connected yet. Your content has not been scheduled."
      );
      return;
    }

    if (action !== "Publish") {
      alert(
        "Draft storage is not connected yet. Your draft has not been saved."
      );
      return;
    }

    if (publishingMode !== "publish") {
      alert("Please choose Publish Now mode first.");
      return;
    }

    if (selectedPlatforms.length === 0) {
      alert("Please select a platform.");
      return;
    }

    if (
      isUploading ||
      isVideoUploading ||
      isStoryUploading
    ) {
      alert("Please wait for your media upload to finish.");
      return;
    }

    if (contentFormat === "story") {
      if (
        selectedPlatforms.length !== 1 ||
        selectedPlatforms[0] !== "Instagram"
      ) {
        alert("Instagram Stories can only be published to Instagram.");
        return;
      }

      if (!storyMedia || !uploadedStory?.media_url) {
        alert("Please upload an Instagram Story image or video.");
        return;
      }

      setPublishResults([]);
      setPublishMessage("");
      setShowConfirmation(true);
      return;
    }

    if (!content.trim()) {
      alert("Please write some content before publishing.");
      return;
    }

    if (contentFormat === "reel") {
      if (
        selectedPlatforms.length !== 1 ||
        selectedPlatforms[0] !== "Instagram"
      ) {
        alert("Instagram Reels can only be published to Instagram.");
        return;
      }

      if (!video || !uploadedVideo?.video_url) {
        alert("Please upload an MP4 video before publishing your Reel.");
        return;
      }

      setPublishResults([]);
      setPublishMessage("");
      setShowConfirmation(true);
      return;
    }

    if (image && !uploadedImage) {
      alert("Your image has not uploaded successfully. Please try again.");
      return;
    }

    if (
      selectedPlatforms.includes("Instagram") &&
      !uploadedImage
    ) {
      alert(
        "Instagram text-only publishing is not supported. Please attach a JPEG image or deselect Instagram."
      );
      return;
    }

    if (
      selectedPlatforms.includes("Instagram") &&
      uploadedImage?.content_type !== "image/jpeg"
    ) {
      alert(
        "Instagram currently requires a JPEG image. Please upload a JPEG file or deselect Instagram."
      );
      return;
    }

    const supportedPlatforms = ["Facebook", "Instagram", "LinkedIn"];

    const unsupported = selectedPlatforms.filter(
      (platform) => !supportedPlatforms.includes(platform)
    );

    if (unsupported.length > 0) {
      alert("One or more selected platforms are not supported yet.");
      return;
    }

    setPublishResults([]);
    setPublishMessage("");
    setShowConfirmation(true);
  };

  const confirmPublish = async () => {
    if (
      publishingMode !== "publish" ||
      isPublishing ||
      isUploading ||
      isVideoUploading ||
      isStoryUploading
    ) {
      return;
    }

    const postContent = content.trim();
    const destinations = [...selectedPlatforms];

    const media = uploadedImage;
    const reelMedia = uploadedVideo;
    const story = uploadedStory;

    setIsPublishing(true);
    setPublishResults([]);
    setPublishMessage("");

    const results: PublishResult[] = [];

    for (const platform of destinations) {
      try {
        if (platform === "Facebook") {
          const result = media
            ? await callSocialPilotTool(
                "facebook_create_photo_post",
                {
                  image_path: media.image_path,
                  caption: postContent,
                }
              )
            : await callSocialPilotTool(
                "facebook_create_post",
                {
                  message: postContent,
                }
              );

          if (!result.success) {
            throw new Error(result.message);
          }

          const data = getToolData(result.data);
          const postId = getPostId(data);

          if (!postId) {
            throw new Error(
              "Facebook did not return a post ID. Please verify the post in Facebook before trying again."
            );
          }

          results.push({
            platform,
            success: true,
            message: media
              ? "Image post published successfully."
              : "Text post published successfully.",
            postId,
          });
        }

        if (platform === "Instagram") {
          if (contentFormat === "story") {
            if (!story?.media_url || !story.media_type) {
              throw new Error(
                "No uploaded Story media was found. Please upload it again."
              );
            }

            const prepareResult = await callSocialPilotTool(
              "instagram_prepare_story_from_url",
              {
                media_url: story.media_url,
                media_type: story.media_type,
              }
            );

            if (!prepareResult.success) {
              throw new Error(prepareResult.message);
            }

            const preparedData = getToolData(prepareResult.data);

            if (
              !preparedData ||
              preparedData.success !== true ||
              preparedData.status !== "awaiting_confirmation"
            ) {
              throw new Error(
                String(
                  preparedData?.message ||
                    preparedData?.error ||
                    "Instagram could not prepare the Story."
                )
              );
            }

            const publishResult = await callSocialPilotTool(
              "instagram_confirm_publish_story",
              {
                confirm: true,
              }
            );

            if (!publishResult.success) {
              throw new Error(publishResult.message);
            }

            const publishData = getToolData(publishResult.data);

            if (!publishData || publishData.success !== true) {
              throw new Error(
                String(
                  publishData?.message ||
                    publishData?.error ||
                    "Instagram did not confirm successful Story publishing."
                )
              );
            }

            results.push({
              platform: "Instagram",
              success: true,
              message: "Instagram Story published successfully.",
              postId: getPostId(publishData),
            });
          } else if (contentFormat === "reel") {
            if (!reelMedia?.video_url) {
              throw new Error(
                "No uploaded Reel video was found. Please upload your video again."
              );
            }

            const prepareResult = await callSocialPilotTool(
              "instagram_prepare_reel",
              {
                video_url: reelMedia.video_url,
                caption: postContent,
              }
            );

            if (!prepareResult.success) {
              throw new Error(prepareResult.message);
            }

            const preparedData = getToolData(prepareResult.data);

            if (
              !preparedData ||
              preparedData.success !== true ||
              preparedData.status !== "awaiting_confirmation"
            ) {
              throw new Error(
                String(
                  preparedData?.message ||
                    preparedData?.error ||
                    "Instagram could not prepare the Reel."
                )
              );
            }

            const publishResult = await callSocialPilotTool(
              "instagram_confirm_publish_reel",
              {
                confirm: true,
              }
            );

            if (!publishResult.success) {
              throw new Error(publishResult.message);
            }

            const publishData = getToolData(publishResult.data);

            if (!publishData || publishData.success !== true) {
              throw new Error(
                String(
                  publishData?.message ||
                    publishData?.error ||
                    "Instagram did not confirm successful Reel publishing."
                )
              );
            }

            results.push({
              platform: "Instagram",
              success: true,
              message: "Instagram Reel published successfully.",
              postId: getPostId(publishData),
            });
          } else {
            if (!media) {
              throw new Error(
                "Instagram requires an uploaded JPEG image."
              );
            }

            const prepareResult = await callSocialPilotTool(
              "instagram_prepare_photo_post",
              {
                caption: postContent,
                image_path: media.image_path,
              }
            );

            if (!prepareResult.success) {
              throw new Error(prepareResult.message);
            }

            const preparedData = getToolData(prepareResult.data);

            if (
              !preparedData ||
              preparedData.success !== true ||
              preparedData.status !== "awaiting_confirmation"
            ) {
              throw new Error(
                String(
                  preparedData?.message ||
                    preparedData?.error ||
                    "Instagram could not prepare the image post."
                )
              );
            }

            const publishResult = await callSocialPilotTool(
              "instagram_confirm_publish_photo",
              {
                confirm: true,
              }
            );

            if (!publishResult.success) {
              throw new Error(publishResult.message);
            }

            const publishData = getToolData(publishResult.data);

            if (!publishData || publishData.success !== true) {
              throw new Error(
                String(
                  publishData?.message ||
                    publishData?.error ||
                    "Instagram did not confirm successful publishing."
                )
              );
            }

            results.push({
              platform,
              success: true,
              message: "Instagram image post published successfully.",
              postId: getPostId(publishData),
            });
          }
        }

        if (platform === "LinkedIn") {
          const result = media
            ? await callSocialPilotTool(
                "linkedin_create_image_post",
                {
                  text: postContent,
                  image_path: media.image_path,
                  visibility: "PUBLIC",
                  alt_text: "",
                  confirm: true,
                }
              )
            : await callSocialPilotTool(
                "linkedin_create_text_post",
                {
                  text: postContent,
                  visibility: "PUBLIC",
                  confirm: true,
                }
              );

          if (!result.success) {
            throw new Error(result.message);
          }

          const data = getToolData(result.data);

          if (!data || data.success !== true) {
            throw new Error(
              String(
                data?.error ||
                  data?.message ||
                  "LinkedIn did not confirm successful publishing."
              )
            );
          }

          results.push({
            platform,
            success: true,
            message: media
              ? "LinkedIn image post published successfully."
              : "LinkedIn text post published successfully.",
            postId: getPostId(data),
          });
        }
      } catch (error) {
        results.push({
          platform,
          success: false,
          message:
            error instanceof Error
              ? error.message
              : "An unexpected error occurred.",
        });
      }

      setPublishResults([...results]);
    }

    const successful = results.filter((result) => result.success).length;
    const failed = results.length - successful;

    if (successful === results.length) {
      setPublishMessage("Publishing completed successfully.");
    } else if (successful > 0) {
      setPublishMessage(
        `${successful} platform(s) published successfully. ${failed} platform(s) failed.`
      );
    } else {
      setPublishMessage(
        "Publishing failed. Check the platform results below."
      );
    }

    setIsPublishing(false);
  };

  return (
    <main className="sp-studio-page min-h-screen bg-[#0B0B0B] text-[#F2F0ED]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0B0B]/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between px-5 py-4 lg:px-10">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push("/")}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-lg text-gray-400 transition hover:border-[#FF641F] hover:text-[#FF641F]"
              aria-label="Back to dashboard"
            >
              ←
            </button>

            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#FF641F]">
                SOCIALPILOT
              </p>
              <h1 className="text-lg font-semibold tracking-tight">
                Publishing Studio
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-gray-500 sm:block">
              Content workspace
            </span>
            <div className="h-2 w-2 rounded-full bg-[#FF641F] shadow-[0_0_12px_#FF641F]" />
          </div>
        </div>
      </header>

      {/* Main */}
      <div className="mx-auto max-w-[1600px] px-5 py-8 lg:px-10 lg:py-10">
        <div className="mb-9 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <p className="sp-studio-intro-label mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-[#FF641F]">
              CREATE / COMPOSE / PUBLISH
            </p>

            <h2 className="sp-studio-intro-heading text-3xl font-bold tracking-tight md:text-5xl">
              Your next post,
              <br />
              <span className="text-[#FF641F]">starts here.</span>
            </h2>

            <p className="sp-studio-intro-description mt-4 max-w-xl text-sm leading-6 text-gray-500">
              Create content, select your platforms, add media, and prepare
              everything for publishing from one workspace.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full border border-white/10 px-3 py-2 text-[11px] text-gray-500">
              {contentFormat === "story"
                ? "NEW STORY"
                : contentFormat === "reel"
                  ? "NEW REEL"
                  : "NEW POST"}
            </span>
            <span className="rounded-full border border-[#FF641F]/30 bg-[#FF641F]/[0.08] px-3 py-2 text-[11px] font-medium text-[#FF8547]">
              WORKSPACE 01
            </span>
          </div>
        </div>

        {/* FIRST STEP: PUBLISHING MODE */}
        {!publishingMode ? (
          <section className="rounded-2xl border border-white/[0.08] bg-[#171717] p-6 md:p-9">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#FF641F]">
              01 / PUBLISHING MODE
            </p>

            <h3 className="mt-3 text-2xl font-bold">
              How would you like to publish?
            </h3>

            <p className="mt-2 max-w-xl text-sm leading-6 text-gray-500">
              Choose your publishing mode before creating your content.
            </p>

            <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-2">
              <button
                type="button"
                onClick={() => setPublishingMode("publish")}
                className="group rounded-2xl border border-[#FF641F]/40 bg-[#FF641F]/[0.06] p-6 text-left transition hover:border-[#FF641F] hover:bg-[#FF641F]/[0.10]"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FF641F] text-xl text-black">
                  ↗
                </span>

                <h4 className="mt-5 text-lg font-semibold">Publish Now</h4>

                <p className="mt-2 text-sm leading-6 text-gray-500">
                  Create your content, choose platforms, review your post,
                  and publish after confirmation.
                </p>

                <span className="mt-6 inline-block text-xs font-bold text-[#FF8547]">
                  Continue to publishing →
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPublishingMode("schedule")}
                className="group rounded-2xl border border-white/10 bg-[#111111] p-6 text-left transition hover:border-[#FF641F]/60 hover:bg-[#FF641F]/[0.03]"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#262626] text-xl text-[#FF8547]">
                  ◷
                </span>

                <h4 className="mt-5 text-lg font-semibold">Schedule</h4>

                <p className="mt-2 text-sm leading-6 text-gray-500">
                  Prepare content for a future publishing time. Actual
                  scheduling is not connected yet.
                </p>

                <span className="mt-6 inline-block text-xs font-bold text-[#FF8547]">
                  Continue to scheduler workspace →
                </span>
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* Selected mode */}
            <div className="mb-6 flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#171717] p-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gray-500">
                  SELECTED PUBLISHING MODE
                </p>
                <p className="mt-1 text-sm font-semibold text-[#FF8547]">
                  {publishingMode === "publish" ? "Publish Now" : "Schedule"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setPublishingMode(null)}
                disabled={isPublishing || uploadInProgress}
                className="rounded-lg border border-white/10 px-4 py-2 text-xs font-semibold text-gray-300 transition hover:border-[#FF641F] hover:text-[#FF8547] disabled:opacity-50"
              >
                Change mode
              </button>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_390px]">
              {/* Editor */}
              <section className="space-y-6">
                {/* Platform selection */}
                <div className="rounded-2xl border border-white/[0.08] bg-[#171717] p-5 md:p-7">
                  <div className="mb-6 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">
                        02 / DISTRIBUTION
                      </p>
                      <h3 className="mt-2 text-lg font-semibold">
                        Choose your platforms
                      </h3>
                    </div>

                    <span className="text-xs text-gray-500">
                      {selectedPlatforms.length} selected
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {platforms.map((platform) => {
                      const active = selectedPlatforms.includes(platform.id);

                      const disabled =
                        isPublishing ||
                        uploadInProgress ||
                        ((contentFormat === "reel" ||
                          contentFormat === "story") &&
                          platform.id !== "Instagram");

                      return (
                        <button
                          key={platform.id}
                          onClick={() => togglePlatform(platform.id)}
                          disabled={disabled}
                          className={`flex items-center justify-between rounded-xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${
                            active
                              ? "border-[#FF641F]/60 bg-[#FF641F]/[0.08]"
                              : "border-white/[0.08] bg-[#111111] hover:border-white/20"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={`flex h-10 w-10 items-center justify-center rounded-lg text-lg font-bold ${
                                active
                                  ? "bg-[#FF641F] text-black"
                                  : "bg-[#262626] text-gray-400"
                              }`}
                            >
                              {platform.short}
                            </div>

                            <span className="text-sm font-medium">
                              {platform.label}
                            </span>
                          </div>

                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-full border text-xs ${
                              active
                                ? "border-[#FF641F] bg-[#FF641F] text-black"
                                : "border-white/20 text-transparent"
                            }`}
                          >
                            ✓
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <p className="mt-4 text-xs leading-5 text-gray-500">
                    {contentFormat === "story"
                      ? "Instagram Stories can only be published to Instagram."
                      : contentFormat === "reel"
                        ? "Instagram Reels can only be published to Instagram."
                        : "Facebook and LinkedIn support text and image posts. Instagram image publishing requires a JPEG image."}
                  </p>
                </div>

                {/* Content format */}
                <div className="rounded-2xl border border-white/[0.08] bg-[#171717] p-5 md:p-7">
                  <div className="mb-6">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">
                      03 / CONTENT FORMAT
                    </p>
                    <h3 className="mt-2 text-lg font-semibold">
                      Choose your content format
                    </h3>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    {(["post", "reel", "story"] as const).map((format) => {
                      const active = contentFormat === format;

                      return (
                        <button
                          key={format}
                          type="button"
                          onClick={() => handleFormatChange(format)}
                          disabled={isPublishing || uploadInProgress}
                          className={`sp-studio-format-button ${
                            active ? "sp-studio-format-button-active" : ""
                          } rounded-xl border px-5 py-3 text-sm font-semibold capitalize transition disabled:opacity-50`}
                        >
                          {format === "story" ? "Story" : format}
                        </button>
                      );
                    })}
                  </div>

                  {contentFormat === "reel" && (
                    <p className="mt-3 text-xs text-white/40">
                      Instagram Reels support MP4 video uploads only.
                      Maximum upload size: 100 MB.
                    </p>
                  )}

                  {contentFormat === "story" && (
                    <p className="mt-3 text-xs leading-5 text-white/40">
                      Upload a JPEG image or MP4 video. Stories do not use a
                      caption in this publishing workflow. Maximum image
                      size: 10 MB. Maximum video size: 100 MB.
                    </p>
                  )}
                </div>

                {/* MEDIA ATTACHMENT */}
                <div className="rounded-2xl border border-white/[0.08] bg-[#171717] p-5 md:p-7">
                  <div className="mb-6">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">
                      04 / MEDIA ATTACHMENT
                    </p>
                    <h3 className="mt-2 text-lg font-semibold">
                      Add your media
                    </h3>
                    <p className="mt-2 text-xs leading-5 text-gray-500">
                      Attach an image or video to your content before writing
                      your caption.
                    </p>
                  </div>

                  {/* Image upload */}
                  {contentFormat === "post" && (
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <p className="text-xs font-semibold uppercase tracking-[0.15em] text-gray-400">
                          Post image
                        </p>
                        <span className="text-[10px] text-gray-600">
                          JPEG / PNG / WEBP · MAX 10 MB
                        </span>
                      </div>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleImageUpload}
                        disabled={isPublishing || isUploading}
                        className="hidden"
                      />

                      {image ? (
                        <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#101010] p-3">
                          <img
                            src={image}
                            alt="Selected upload preview"
                            className="max-h-[280px] w-full rounded-lg object-contain"
                          />

                          <div className="mt-3 flex items-center justify-between gap-3">
                            <p className="truncate text-xs text-gray-400">
                              {imageName}
                            </p>

                            <button
                              onClick={removeImage}
                              disabled={isPublishing || isUploading}
                              className="shrink-0 rounded-lg border border-red-500/20 px-3 py-2 text-xs text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
                            >
                              Remove image
                            </button>
                          </div>

                          {isUploading ? (
                            <p className="mt-3 flex items-center gap-2 text-xs text-amber-400">
                              <span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" />
                              Uploading image to SocialPilot...
                            </p>
                          ) : uploadedImage ? (
                            <p className="mt-3 flex items-center gap-2 text-xs text-green-400">
                              <span className="h-2 w-2 rounded-full bg-green-400" />
                              Image uploaded successfully and ready to publish.
                            </p>
                          ) : (
                            <p className="mt-3 text-xs text-red-400">
                              Image upload failed. Please select the image
                              again.
                            </p>
                          )}
                        </div>
                      ) : (
                        <button
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isPublishing || isUploading}
                          className="flex min-h-[150px] w-full flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#101010] p-5 transition hover:border-[#FF641F]/60 hover:bg-[#FF641F]/[0.03] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#222222] text-xl text-[#FF641F]">
                            +
                          </span>
                          <span className="text-sm font-medium text-gray-300">
                            Add an image
                          </span>
                          <span className="mt-1 text-xs text-gray-600">
                            JPEG, PNG or WebP · Click to browse
                          </span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Reel video upload */}
                  {contentFormat === "reel" && (
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <p className="text-xs font-semibold uppercase tracking-[0.15em] text-gray-400">
                          Reel video
                        </p>
                        <span className="text-[10px] text-gray-600">
                          MP4 · MAX 100 MB
                        </span>
                      </div>

                      <input
                        ref={videoInputRef}
                        type="file"
                        accept="video/mp4,.mp4"
                        onChange={handleVideoUpload}
                        disabled={isPublishing || isVideoUploading}
                        className="hidden"
                      />

                      {video ? (
                        <div className="overflow-hidden rounded-xl border border-white/10 bg-[#101010] p-3">
                          <video
                            src={video}
                            controls
                            playsInline
                            className="max-h-[420px] w-full rounded-lg bg-black object-contain"
                          />

                          <div className="mt-3 flex items-center justify-between gap-3">
                            <p className="truncate text-xs text-gray-400">
                              {videoName}
                            </p>

                            <button
                              onClick={removeVideo}
                              disabled={isPublishing || isVideoUploading}
                              className="shrink-0 rounded-lg border border-red-500/20 px-3 py-2 text-xs text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
                            >
                              Remove video
                            </button>
                          </div>

                          {isVideoUploading ? (
                            <p className="mt-3 flex items-center gap-2 text-xs text-amber-400">
                              <span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" />
                              Uploading Reel video to Cloudinary...
                            </p>
                          ) : uploadedVideo ? (
                            <p className="mt-3 flex items-center gap-2 text-xs text-green-400">
                              <span className="h-2 w-2 rounded-full bg-green-400" />
                              Video uploaded successfully and ready to publish.
                            </p>
                          ) : (
                            <p className="mt-3 text-xs text-red-400">
                              Video upload failed. Please select the video
                              again.
                            </p>
                          )}
                        </div>
                      ) : (
                        <button
                          onClick={() => videoInputRef.current?.click()}
                          disabled={isPublishing || isVideoUploading}
                          className="flex min-h-[160px] w-full flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#101010] p-5 transition hover:border-[#FF641F]/60 hover:bg-[#FF641F]/[0.03] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#222222] text-xl text-[#FF641F]">
                            ▶
                          </span>
                          <span className="text-sm font-medium text-gray-300">
                            Upload an Instagram Reel
                          </span>
                          <span className="mt-1 text-xs text-gray-600">
                            Choose an MP4 video from your computer
                          </span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Story media upload */}
                  {contentFormat === "story" && (
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <p className="text-xs font-semibold uppercase tracking-[0.15em] text-gray-400">
                          Story media
                        </p>
                        <span className="text-[10px] text-gray-600">
                          JPEG / MP4
                        </span>
                      </div>

                      <input
                        ref={storyInputRef}
                        type="file"
                        accept="image/jpeg,image/jpg,video/mp4,.jpg,.jpeg,.mp4"
                        onChange={handleStoryUpload}
                        disabled={isPublishing || isStoryUploading}
                        className="hidden"
                      />

                      {storyMedia ? (
                        <div className="overflow-hidden rounded-xl border border-white/10 bg-[#101010] p-3">
                          {uploadedStory?.media_type === "VIDEO" ? (
                            <video
                              src={storyMedia}
                              controls
                              playsInline
                              className="mx-auto max-h-[520px] w-full rounded-lg bg-black object-contain"
                            />
                          ) : (
                            <img
                              src={storyMedia}
                              alt="Instagram Story preview"
                              className="mx-auto max-h-[520px] w-full rounded-lg object-contain"
                            />
                          )}

                          <div className="mt-3 flex items-center justify-between gap-3">
                            <p className="truncate text-xs text-gray-400">
                              {storyMediaName}
                            </p>

                            <button
                              onClick={removeStoryMedia}
                              disabled={isPublishing || isStoryUploading}
                              className="shrink-0 rounded-lg border border-red-500/20 px-3 py-2 text-xs text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
                            >
                              Remove media
                            </button>
                          </div>

                          {isStoryUploading ? (
                            <p className="mt-3 flex items-center gap-2 text-xs text-amber-400">
                              <span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" />
                              Uploading Story media to Cloudinary...
                            </p>
                          ) : uploadedStory ? (
                            <p className="mt-3 flex items-center gap-2 text-xs text-green-400">
                              <span className="h-2 w-2 rounded-full bg-green-400" />
                              Story media uploaded successfully and ready to publish.
                            </p>
                          ) : (
                            <p className="mt-3 text-xs text-red-400">
                              Story upload failed. Please select the media
                              again.
                            </p>
                          )}
                        </div>
                      ) : (
                        <button
                          onClick={() => storyInputRef.current?.click()}
                          disabled={isPublishing || isStoryUploading}
                          className="flex min-h-[180px] w-full flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#101010] p-5 transition hover:border-[#FF641F]/60 hover:bg-[#FF641F]/[0.03] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#222222] text-xl text-[#FF641F]">
                            ◎
                          </span>
                          <span className="text-sm font-medium text-gray-300">
                            Upload an Instagram Story
                          </span>
                          <span className="mt-1 text-center text-xs text-gray-600">
                            Choose a JPEG image or MP4 video
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* CAPTION EDITOR */}
                <div className="rounded-2xl border border-white/[0.08] bg-[#171717] p-5 md:p-7">
                  <div className="mb-6">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">
                      05 / CAPTION
                    </p>
                    <h3 className="mt-2 text-lg font-semibold">
                      Compose your{" "}
                      {contentFormat === "story"
                        ? "Story"
                        : contentFormat === "reel"
                          ? "Reel"
                          : "post"}
                    </h3>
                  </div>

                  {contentFormat !== "story" ? (
                    <div className="overflow-hidden rounded-xl border border-white/10 bg-[#101010] transition focus-within:border-[#FF641F]/60">
                      <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                        <span className="text-xs font-medium text-gray-400">
                          {contentFormat === "reel"
                            ? "Reel caption"
                            : "Post caption"}
                        </span>
                        <span className="text-[10px] uppercase tracking-wider text-gray-600">
                          Plain text
                        </span>
                      </div>

                      <textarea
                        value={content}
                        onChange={(event) => {
                          setContent(event.target.value);
                          setPublishResults([]);
                          setPublishMessage("");
                        }}
                        placeholder={
                          "What would you like to share with your audience?\n\nStart writing your post here..."
                        }
                        disabled={isPublishing}
                        className="min-h-[240px] w-full resize-y bg-transparent p-5 text-sm leading-7 text-[#F2F0ED] outline-none placeholder:text-gray-700"
                      />

                      <div className="flex items-center justify-between border-t border-white/[0.07] px-4 py-3">
                        <span className="text-xs text-gray-600">
                          Write something worth sharing.
                        </span>
                        <span className="text-xs tabular-nums text-gray-500">
                          {content.length} characters
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-[#FF641F]/20 bg-[#FF641F]/[0.05] p-4">
                      <p className="text-sm font-medium text-[#FF8547]">
                        Instagram Story
                      </p>
                      <p className="mt-2 text-xs leading-5 text-gray-400">
                        Your uploaded image or video will be published as the
                        Story media. This workflow does not currently add
                        text, stickers, music, or interactive elements.
                      </p>
                    </div>
                  )}
                </div>

                {/* Publishing results */}
                {publishResults.length > 0 && (
                  <div className="rounded-2xl border border-white/[0.08] bg-[#171717] p-5 md:p-7">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">
                      06 / PUBLISHING RESULTS
                    </p>

                    <h3 className="mt-2 text-lg font-semibold">
                      {publishMessage || "Publishing progress"}
                    </h3>

                    <div className="mt-5 space-y-3">
                      {publishResults.map((result) => (
                        <div
                          key={result.platform}
                          className="rounded-xl border border-white/[0.08] bg-[#101010] p-4"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-semibold">
                              {result.platform}
                            </span>
                            <span
                              className={`text-xs font-semibold ${
                                result.success
                                  ? "text-green-400"
                                  : "text-red-400"
                              }`}
                            >
                              {result.success ? "Published" : "Failed"}
                            </span>
                          </div>

                          <p className="mt-2 break-words text-xs leading-5 text-gray-400">
                            {result.message}
                          </p>

                          {result.postId && (
                            <p className="mt-2 break-all text-[10px] text-gray-600">
                              Post ID: {result.postId}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#171717] p-5 sm:flex-row sm:items-center md:p-6">
                  <div>
                    <p className="text-sm font-semibold">
                      Ready to move forward?
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      Review your content before continuing.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleAction("Save Draft")}
                      disabled={isPublishing || uploadInProgress}
                      className="sp-studio-draft-button rounded-xl border border-white/10 px-4 py-3 text-xs font-semibold text-gray-300 transition hover:border-white/30 hover:bg-white/[0.04] disabled:opacity-50"
                    >
                      Save draft
                    </button>

                    {publishingMode === "schedule" ? (
                      <button
                        onClick={() => handleAction("Schedule")}
                        disabled={isPublishing || uploadInProgress}
                        className="rounded-xl border border-[#FF641F]/40 px-5 py-3 text-xs font-semibold text-[#FF8547] transition hover:bg-[#FF641F]/10 disabled:opacity-50"
                      >
                        Schedule
                      </button>
                    ) : (
                      <button
                        onClick={() => handleAction("Publish")}
                        disabled={isPublishing || uploadInProgress}
                        className="sp-studio-publish-button rounded-xl px-5 py-3 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {uploadInProgress
                          ? "Uploading..."
                          : "Publish now →"}
                      </button>
                    )}
                  </div>
                </div>
              </section>

              {/* Preview panel */}
              <aside className="space-y-6">
                <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#171717]">
                  <div className="flex items-center justify-between border-b border-white/[0.08] p-5">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">
                        06 / PREVIEW
                      </p>
                      <h3 className="mt-2 font-semibold">
                        {contentFormat === "story"
                          ? "Story preview"
                          : contentFormat === "reel"
                            ? "Reel preview"
                            : "Post preview"}
                      </h3>
                    </div>

                    <button
                      onClick={() => setShowPreview(!showPreview)}
                      className="text-xs text-[#FF8547] transition hover:text-[#FF641F]"
                    >
                      {showPreview ? "Hide" : "Show"}
                    </button>
                  </div>

                  {showPreview && (
                    <div className="p-5">
                      <div className="mb-4 flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FF641F] text-sm font-black text-black">
                          S
                        </div>

                        <div>
                          <p className="text-sm font-semibold">SocialPilot</p>
                          <p className="text-[10px] text-gray-600">
                            Instagram · Preview · Just now
                          </p>
                        </div>
                      </div>

                      {contentFormat === "story" ? (
                        <div className="mx-auto max-w-[280px] overflow-hidden rounded-2xl border border-white/10 bg-black">
                          {storyMedia ? (
                            uploadedStory?.media_type === "VIDEO" ? (
                              <video
                                src={storyMedia}
                                controls
                                playsInline
                                className="aspect-[9/16] w-full object-contain"
                              />
                            ) : (
                              <img
                                src={storyMedia}
                                alt="Instagram Story preview"
                                className="aspect-[9/16] w-full object-contain"
                              />
                            )
                          ) : (
                            <div className="flex aspect-[9/16] items-center justify-center p-5 text-center text-xs text-gray-600">
                              Your Instagram Story preview will appear here.
                            </div>
                          )}
                        </div>
                      ) : (
                        <>
                          <div className="min-h-[100px] whitespace-pre-wrap break-words text-sm leading-6 text-gray-300">
                            {content || (
                              <span className="text-gray-700">
                                Your content will appear here as you write...
                              </span>
                            )}
                          </div>

                          {contentFormat === "reel" && video && (
                            <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-black">
                              <video
                                src={video}
                                controls
                                playsInline
                                className="max-h-[420px] w-full object-contain"
                              />
                            </div>
                          )}

                          {contentFormat === "post" && image && (
                            <div className="mt-4 overflow-hidden rounded-xl border border-white/10">
                              <img
                                src={image}
                                alt="Post media preview"
                                className="max-h-[280px] w-full object-cover"
                              />
                            </div>
                          )}
                        </>
                      )}

                      <div className="mt-5 border-t border-white/[0.08] pt-4">
                        <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.15em] text-gray-500">
                          Selected destinations
                        </p>

                        <div className="flex flex-wrap gap-2">
                          {selectedPlatforms.length > 0 ? (
                            selectedPlatforms.map((platform) => (
                              <span
                                key={platform}
                                className="rounded-lg border border-[#FF641F]/20 bg-[#FF641F]/[0.06] px-3 py-2 text-[10px] text-[#FF8547]"
                              >
                                {platform}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-gray-600">
                              No platforms selected
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Workspace information */}
                <div className="rounded-2xl border border-white/[0.08] bg-[#171717] p-5">
                  <div className="mb-4 flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#FF641F]" />
                    <p className="text-xs font-semibold uppercase tracking-[0.15em] text-gray-400">
                      Workspace information
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-500">Mode</span>
                      <span className="text-xs font-medium">
                        {publishingMode === "publish"
                          ? "Publish Now"
                          : "Schedule"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-500">Format</span>
                      <span className="text-xs font-medium">
                        {currentFormatLabel}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-500">Platforms</span>
                      <span className="text-xs font-medium">
                        {selectedPlatforms.length}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-500">Characters</span>
                      <span className="text-xs font-medium tabular-nums">
                        {contentFormat === "story" ? "N/A" : content.length}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-500">Media</span>
                      <span className="text-xs font-medium">
                        {contentFormat === "story"
                          ? storyMedia
                            ? `1 ${uploadedStory?.media_type === "VIDEO" ? "video" : "image"}`
                            : "None"
                          : contentFormat === "reel"
                            ? video
                              ? "1 video"
                              : "None"
                            : image
                              ? "1 image"
                              : "None"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-500">
                        Upload status
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          uploadInProgress
                            ? "text-amber-400"
                            : contentFormat === "story"
                              ? uploadedStory
                                ? "text-green-400"
                                : "text-gray-500"
                              : contentFormat === "reel"
                                ? uploadedVideo
                                  ? "text-green-400"
                                  : "text-gray-500"
                                : uploadedImage
                                  ? "text-green-400"
                                  : "text-gray-500"
                        }`}
                      >
                        {uploadInProgress
                          ? "Uploading"
                          : contentFormat === "story"
                            ? uploadedStory
                              ? "Ready"
                              : "No upload"
                            : contentFormat === "reel"
                              ? uploadedVideo
                                ? "Ready"
                                : "No upload"
                              : uploadedImage
                                ? "Ready"
                                : "No upload"}
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 rounded-xl border border-[#FF641F]/15 bg-[#FF641F]/[0.05] p-4">
                    <p className="text-xs font-semibold text-[#FF8547]">
                      Publishing workflows
                    </p>
                    <p className="mt-2 text-xs leading-5 text-gray-500">
                      Facebook, Instagram and LinkedIn post workflows are
                      connected. Instagram Reels and Story upload/preparation
                      workflows are integrated. Story publishing still
                      requires verification against the live Instagram API.
                      Scheduling and draft storage are not connected yet.
                    </p>
                  </div>
                </div>
              </aside>
            </div>
          </>
        )}
      </div>

      {/* Publish confirmation modal */}
      {showConfirmation && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="publish-confirmation-title"
            className="my-auto w-full max-w-xl rounded-2xl border border-white/10 bg-[#171717] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] p-5 md:p-6">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#FF641F]">
                  FINAL REVIEW
                </p>
                <h3
                  id="publish-confirmation-title"
                  className="mt-2 text-xl font-bold"
                >
                  Confirm your{" "}
                  {contentFormat === "story"
                    ? "Story"
                    : contentFormat === "reel"
                      ? "Reel"
                      : "post"}
                </h3>
              </div>

              {!isPublishing && (
                <button
                  onClick={() => setShowConfirmation(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-gray-400 transition hover:border-white/30 hover:text-white"
                  aria-label="Close confirmation"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="space-y-5 p-5 md:p-6">
              {contentFormat === "story" ? (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Story media
                  </p>

                  {storyMedia && (
                    <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#101010] p-2">
                      {uploadedStory?.media_type === "VIDEO" ? (
                        <video
                          src={storyMedia}
                          controls
                          playsInline
                          className="mx-auto max-h-80 w-full rounded-lg bg-black object-contain"
                        />
                      ) : (
                        <img
                          src={storyMedia}
                          alt="Story media attached"
                          className="mx-auto max-h-80 w-full rounded-lg bg-black object-contain"
                        />
                      )}

                      <p className="mt-2 truncate px-1 text-xs text-gray-500">
                        {storyMediaName}
                      </p>
                    </div>
                  )}

                  <p className="mt-3 text-xs text-gray-500">
                    No caption will be attached to this Story.
                  </p>
                </div>
              ) : (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
                    {contentFormat === "reel"
                      ? "Reel caption"
                      : "Post content"}
                  </p>
                  <div className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-white/[0.08] bg-[#101010] p-4 text-sm leading-6 text-gray-300">
                    {content}
                  </div>
                </div>
              )}

              {contentFormat === "reel" && video && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Attached Reel video
                  </p>
                  <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#101010] p-2">
                    <video
                      src={video}
                      controls
                      playsInline
                      className="max-h-64 w-full rounded-lg bg-black object-contain"
                    />
                    <p className="mt-2 truncate px-1 text-xs text-gray-500">
                      {videoName}
                    </p>
                  </div>
                </div>
              )}

              {contentFormat === "post" && image && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Attached image
                  </p>
                  <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#101010] p-2">
                    <img
                      src={image}
                      alt="Image attached to the post"
                      className="max-h-52 w-full rounded-lg object-contain"
                    />
                    <p className="mt-2 truncate px-1 text-xs text-gray-500">
                      {imageName}
                    </p>
                  </div>
                </div>
              )}

              <div>
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Publishing destinations
                </p>

                <div className="flex flex-wrap gap-2">
                  {selectedPlatforms.map((platform) => (
                    <span
                      key={platform}
                      className="rounded-lg border border-[#FF641F]/30 bg-[#FF641F]/[0.08] px-3 py-2 text-xs font-medium text-[#FF8547]"
                    >
                      {platform}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.05] p-4">
                <p className="text-xs leading-5 text-amber-300">
                  This action will publish your{" "}
                  {contentFormat === "story"
                    ? "Story"
                    : contentFormat === "reel"
                      ? "Reel"
                      : "post"}{" "}
                  to the selected account. Once published, content cannot
                  be automatically recalled from this screen. If publishing
                  fails, verify the content in Instagram before retrying.
                </p>
              </div>

              {publishResults.length > 0 && (
                <div className="space-y-2">
                  {publishResults.map((result) => (
                    <div
                      key={result.platform}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <span className="text-gray-300">
                        {result.platform}
                      </span>
                      <span
                        className={
                          result.success ? "text-green-400" : "text-red-400"
                        }
                      >
                        {result.success ? "Published" : "Failed"}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {publishMessage && (
                <p className="text-sm font-medium text-gray-300">
                  {publishMessage}
                </p>
              )}

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                {!isPublishing && (
                  <button
                    onClick={() => setShowConfirmation(false)}
                    className="rounded-xl border border-white/10 px-5 py-3 text-xs font-semibold text-gray-300 transition hover:bg-white/[0.05]"
                  >
                    {publishResults.length > 0 ? "Close" : "Go back"}
                  </button>
                )}

                {publishResults.length === 0 && (
                  <button
                    onClick={confirmPublish}
                    disabled={
                      publishingMode !== "publish" ||
                      isPublishing ||
                      uploadInProgress
                    }
                    className="rounded-xl bg-[#FF641F] px-6 py-3 text-xs font-bold text-black transition hover:bg-[#FF8547] disabled:cursor-wait disabled:opacity-60"
                  >
                    {isPublishing
                      ? "Publishing..."
                      : "Confirm & publish →"}
                  </button>
                )}
              </div>

              {isPublishing && (
                <p className="text-center text-xs text-gray-500">
                  Publishing your content. Please keep this window open.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

