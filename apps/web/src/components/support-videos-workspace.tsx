"use client";

import { useState } from "react";
import {
  filterWalkthroughVideos,
  type WalkthroughVideo,
} from "@/domain/support";

export function SupportVideosWorkspace({
  videos,
}: {
  videos: WalkthroughVideo[];
}) {
  const [query, setQuery] = useState("");
  const [activeVideo, setActiveVideo] = useState<WalkthroughVideo | null>(null);
  const [playing, setPlaying] = useState(false);

  const visible = filterWalkthroughVideos(videos, query);

  return (
    <div className="mt-6 space-y-6">
      <label className="block max-w-md text-sm">
        <span className="sr-only">Search videos</span>
        <input
          type="search"
          placeholder="Search videos"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
        />
      </label>

      {visible.length === 0 ? (
        <p className="text-sm text-black/60 dark:text-white/60">
          No matching walkthrough videos found.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {visible.map((video) => (
            <article
              key={video.id}
              className="flex flex-col justify-between rounded-lg border border-black/10 p-4 dark:border-white/15"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold">{video.title}</h2>
                  <span className="rounded bg-black/5 px-2 py-0.5 text-xs text-black/60 dark:bg-white/10 dark:text-white/60">
                    {video.duration}
                  </span>
                </div>
                <p className="mt-2 text-sm text-black/70 dark:text-white/70">
                  {video.summary}
                </p>
              </div>
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => {
                    setActiveVideo(video);
                    setPlaying(true);
                  }}
                  className="rounded-md border border-black/15 px-3 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                >
                  Watch Video
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {activeVideo ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeVideo.title}
            className="w-full max-w-xl rounded-lg bg-background p-6 shadow-lg dark:border dark:border-white/15"
          >
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg font-semibold">{activeVideo.title}</h2>
              <span className="text-xs text-black/60 dark:text-white/60">
                {activeVideo.duration}
              </span>
            </div>
            <div
              aria-label="Walkthrough Video Player"
              className="mt-4 flex h-52 flex-col items-center justify-center rounded-lg bg-black/90 p-4 text-center text-white"
            >
              <p className="text-sm font-medium">
                {playing ? "Playing Walkthrough" : "Paused"} —{" "}
                {activeVideo.title}
              </p>
              <p className="mt-1 max-w-md text-xs text-white/70">
                {activeVideo.summary}
              </p>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="mt-4 rounded-md bg-white px-4 py-1.5 text-xs font-medium text-black"
              >
                {playing ? "Pause" : "Play"}
              </button>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setActiveVideo(null);
                  setPlaying(false);
                }}
                className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
