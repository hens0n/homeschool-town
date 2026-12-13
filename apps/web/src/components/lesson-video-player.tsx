"use client";

import { useState, useTransition } from "react";
import type { LessonVideoDto } from "@/server/video";
import { recordLessonVideoProgressAction } from "@/server/video-actions";

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function LessonVideoPlayer({
  initialVideo,
}: {
  initialVideo: LessonVideoDto;
}) {
  const [video, setVideo] = useState(initialVideo);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(initialVideo.lastPositionSeconds);
  const [playbackRate, setPlaybackRate] = useState("1");
  const [status, setStatus] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function stepBy(delta: number) {
    setPosition((prev) =>
      Math.max(0, Math.min(video.durationSeconds, prev + delta)),
    );
  }

  function saveProgress(targetPosition: number, watchedDelta: number) {
    setStatus(null);
    startTransition(async () => {
      const res = await recordLessonVideoProgressAction({
        courseId: video.courseId,
        lessonId: video.lessonId,
        positionSeconds: targetPosition,
        watchedDeltaSeconds: watchedDelta,
      });
      if (!res.ok) {
        setStatus(res.error);
        return;
      }
      setVideo(res.video);
      setPosition(res.video.lastPositionSeconds);
      setStatus("Watch progress saved.");
    });
  }

  return (
    <section
      aria-label="Video Player"
      className="mt-6 space-y-4 rounded-lg border border-black/10 p-5 text-sm dark:border-white/15"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{video.videoTitle}</h2>
        <span className="text-xs text-black/60 dark:text-white/60">
          {formatClock(position)} / {formatClock(video.durationSeconds)}
        </span>
      </div>

      <div className="flex h-44 flex-col items-center justify-center rounded-md bg-black/90 text-white">
        <p className="text-sm font-medium">{video.videoTitle}</p>
        <p className="mt-1 text-xs text-white/70">
          {playing ? `Playing at ${playbackRate}x` : "Paused"} ·{" "}
          {Math.round((position / Math.max(1, video.durationSeconds)) * 100)}%
        </p>
      </div>

      <div className="space-y-2">
        <label htmlFor="video-progress-slider" className="sr-only">
          Progress Bar
        </label>
        <input
          id="video-progress-slider"
          type="range"
          min={0}
          max={video.durationSeconds}
          value={position}
          onChange={(e) => setPosition(Number(e.target.value))}
          className="w-full"
        />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="rounded-md bg-foreground px-3 py-1.5 text-xs font-medium text-background"
          >
            {playing ? "Pause" : "Play"}
          </button>
          <button
            type="button"
            onClick={() => stepBy(-10)}
            className="rounded-md border border-black/15 px-2.5 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            -10s
          </button>
          <button
            type="button"
            onClick={() => stepBy(10)}
            className="rounded-md border border-black/15 px-2.5 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            +10s
          </button>
          <label className="ml-auto flex items-center gap-1.5 text-xs">
            <span>Speed</span>
            <select
              aria-label="Playback Rate"
              value={playbackRate}
              onChange={(e) => setPlaybackRate(e.target.value)}
              className="rounded border border-black/15 bg-transparent px-2 py-1 dark:border-white/20"
            >
              <option value="1">1x</option>
              <option value="1.25">1.25x</option>
              <option value="1.5">1.5x</option>
              <option value="2">2x</option>
            </select>
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/10 pt-4 dark:border-white/10">
        <div className="flex flex-wrap gap-4 text-xs text-black/70 dark:text-white/70">
          <span>Watch Count: {video.watchCount}</span>
          <span>Watch Time: {formatClock(video.watchSeconds)}</span>
          <span>Highest Completion: {video.highestCompletionPct}%</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isPending}
            onClick={() =>
              saveProgress(
                Math.max(position, 60),
                Math.max(60, Math.round(position)),
              )
            }
            className="rounded-md border border-black/15 px-3 py-1.5 text-xs font-medium hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10"
          >
            Save Progress
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() =>
              saveProgress(video.durationSeconds, video.durationSeconds)
            }
            className="rounded-md bg-foreground px-3 py-1.5 text-xs font-medium text-background disabled:opacity-50"
          >
            Mark Video Watched
          </button>
        </div>
      </div>

      {status ? (
        <p role="status" className="text-xs text-black/70 dark:text-white/70">
          {status}
        </p>
      ) : null}
    </section>
  );
}
