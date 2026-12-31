"use client";

import { Maximize, Minimize, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { VIDEO } from "@/features/landing/landing-content";
import { assetUrl } from "@/lib/assets";

export function LandingVideo() {
  const playerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const userPausedRef = useRef(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const updateFullscreen = () => {
      setIsFullscreen(document.fullscreenElement === playerRef.current);
    };

    document.addEventListener("fullscreenchange", updateFullscreen);
    return () => document.removeEventListener("fullscreenchange", updateFullscreen);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let lastScrollY = window.scrollY;
    let scrollingUp = false;
    let isInView = false;

    const play = (fromScroll = false) => {
      if (video.paused && (!fromScroll || !userPausedRef.current)) {
        void video.play().catch((error: unknown) => {
          console.error("Could not play the landing video:", error);
        });
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry) return;

      isInView = entry.isIntersecting;
      if (!isInView) {
        video.pause();
      } else if (scrollingUp) {
        play(true);
      }
    });

    const handleScroll = () => {
      const scrollY = window.scrollY;
      if (scrollY < lastScrollY) {
        scrollingUp = true;
        if (isInView) play(true);
      } else if (scrollY > lastScrollY) {
        scrollingUp = false;
      }
      lastScrollY = scrollY;
    };

    observer.observe(video);
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      userPausedRef.current = false;
      void video.play().catch((error: unknown) => {
        console.error("Could not play the landing video:", error);
      });
    } else {
      userPausedRef.current = true;
      video.pause();
    }
  };

  const toggleFullscreen = async () => {
    const player = playerRef.current;
    if (!player) return;

    try {
      if (document.fullscreenElement === player) {
        await document.exitFullscreen();
      } else {
        await player.requestFullscreen();
      }
    } catch (error) {
      console.error("Could not toggle fullscreen for the landing video:", error);
    }
  };

  return (
    <div ref={playerRef} className="l-video-player">
      <video
        ref={videoRef}
        className="l-video"
        playsInline
        muted={isMuted}
        loop
        preload="metadata"
        poster={assetUrl(VIDEO.poster)}
        aria-label="Video showing all eight Loop games"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      >
        <source src={assetUrl(VIDEO.src)} type="video/mp4" />
      </video>
      <div className="l-video-controls" role="group" aria-label="Video controls">
        <div className="l-video-control-group">
          <button
            className="l-video-control"
            type="button"
            onClick={togglePlayback}
            aria-label={isPlaying ? "Pause video" : "Play video"}
          >
            {isPlaying ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          </button>
          <button
            className="l-video-control"
            type="button"
            onClick={() => setIsMuted((muted) => !muted)}
            aria-label={isMuted ? "Unmute video" : "Mute video"}
          >
            {isMuted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
          </button>
        </div>
        <button
          className="l-video-control"
          type="button"
          onClick={() => void toggleFullscreen()}
          aria-label={isFullscreen ? "Exit full screen" : "Enter full screen"}
        >
          {isFullscreen ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}
