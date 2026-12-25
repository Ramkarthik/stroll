import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import type { Advisor, Reply } from "./store/advisor";
import type { Storefront } from "./store/catalog";
import { spokenReply } from "./store/spokenReply";

type Phase =
  | "idle"
  | "starting"
  | "listening"
  | "transcribing"
  | "waiting"
  | "loading"
  | "playing";
type Capture = {
  context: AudioContext;
  recorder?: MediaRecorder;
  timer?: number;
  submitted?: boolean;
};

function releaseMic(capture: Capture) {
  clearTimeout(capture.timer);
  const recorder = capture.recorder;
  if (recorder && recorder.state !== "inactive") recorder.stop();
  recorder?.stream.getTracks().forEach((track) => track.stop());
}

const unavailable = "Voice unavailable. You can still type.";
const noSpeech = "I didn’t catch that. Please try again.";
const noPlayback = "Couldn’t play audio. Your reply is in the chat.";

export function useVoice(
  voice: Storefront["voice"],
  advisor: Advisor,
  ask: (question: string) => Promise<Reply | undefined>,
) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const active = useRef<Capture | null>(null);
  const press = useRef<{ id: number; start: number } | null>(null);

  // A new turn invalidates any late permission, transcript or playback result.
  const cancel = useCallback((message = "") => {
    const capture = active.current;
    active.current = null;
    press.current = null;
    if (capture) {
      releaseMic(capture);
      void capture.context.close();
    }
    setPhase("idle");
    setError(message);
  }, []);

  useEffect(() => {
    function onVisibility() {
      if (document.hidden) cancel();
    }
    function onBlur() {
      if (active.current?.recorder?.state === "recording") cancel();
    }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      cancel();
    };
  }, [cancel]);

  async function processAudio(capture: Capture, clip: Blob) {
    if (!voice || active.current !== capture) return;
    if (!clip.size) return cancel(noSpeech);
    const format = clip.type.split(";")[0].split("/")[1];
    if (format !== "webm" && format !== "ogg" && format !== "mp4")
      return cancel(unavailable);
    let failure = unavailable;
    try {
      const audio = await clip.arrayBuffer();
      if (active.current !== capture) return;
      const question = await voice.transcribe({ audio, format });
      if (active.current !== capture) return;
      if (question === null) return cancel(unavailable);
      if (!question.trim()) return cancel(noSpeech);
      if (question.length > 240)
        return cancel("Please try a shorter question, up to 240 characters.");
      setPhase("waiting");
      const reply = await ask(question);
      if (active.current !== capture) return;
      if (!reply) return cancel();
      failure = noPlayback;
      setPhase("loading");
      const bytes = await voice.synthesize({
        advisor,
        text: spokenReply(reply),
      });
      if (active.current !== capture) return;
      if (!bytes) return cancel(noPlayback);
      const { context } = capture;
      const buffer = await context.decodeAudioData(bytes);
      if (active.current !== capture) return;
      if (context.state !== "running") return cancel(noPlayback);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.onended = () => {
        if (active.current === capture) cancel();
      };
      source.start();
      setPhase("playing");
    } catch {
      if (active.current === capture) cancel(failure);
    }
  }

  function finish() {
    const capture = active.current;
    if (!capture?.recorder) return cancel();
    capture.submitted = true;
    setPhase("transcribing");
    releaseMic(capture);
  }

  async function start() {
    cancel();
    if (
      !navigator.mediaDevices?.getUserMedia ||
      !window.MediaRecorder ||
      !window.AudioContext
    )
      return cancel(
        "Microphone unavailable. Use HTTPS and a supported browser, or type.",
      );
    // Unlock playback during the gesture, before awaiting microphone permission.
    const capture: Capture = { context: new AudioContext() };
    active.current = capture;
    void capture.context.resume().catch(() => {});
    setPhase("starting");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (active.current !== capture) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const mimeType = ["audio/webm", "audio/mp4", "audio/ogg"].find((type) =>
        MediaRecorder.isTypeSupported(type),
      );
      const recorder = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond: 48000,
      });
      capture.recorder = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = ({ data }) => chunks.push(data);
      recorder.onerror = () => {
        if (active.current === capture) cancel(unavailable);
      };
      recorder.onstop = () => {
        if (active.current !== capture) return;
        // A disconnected or revoked mic must not submit a partial question.
        if (!capture.submitted) return cancel(unavailable);
        void processAudio(
          capture,
          new Blob(chunks, { type: recorder.mimeType }),
        );
      };
      recorder.start();
      setPhase("listening");
      capture.timer = window.setTimeout(finish, 30000);
    } catch (reason) {
      stream?.getTracks().forEach((track) => track.stop());
      if (active.current === capture)
        cancel(
          reason instanceof DOMException && reason.name === "NotAllowedError"
            ? "Allow microphone access to talk, or type a message."
            : unavailable,
        );
    }
  }

  const recording = phase === "starting" || phase === "listening";
  const speaking = phase === "loading" || phase === "playing";
  function toggle() {
    if (recording) finish();
    else void start().catch(() => cancel(unavailable));
  }
  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0 || !event.isPrimary) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    toggle();
    if (!recording)
      press.current = { id: event.pointerId, start: event.timeStamp };
  }
  function onPointerUp(event: PointerEvent<HTMLButtonElement>) {
    const held = press.current;
    if (held?.id !== event.pointerId) return;
    press.current = null;
    if (event.timeStamp - held.start >= 350) finish();
  }
  const labels = {
    idle: error,
    starting: "Opening microphone…",
    listening: "Listening…",
    transcribing: "Transcribing…",
    waiting: "",
    loading: "Preparing audio…",
    playing: advisor + " is speaking",
  };
  return {
    recording,
    speaking,
    label: labels[phase],
    cancel,
    mic: {
      onPointerDown,
      onPointerUp,
      onLostPointerCapture: () => {
        if (press.current) cancel();
      },
      onPointerCancel: () => cancel(),
      onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
      onClick: (event: React.MouseEvent) => {
        if (event.detail === 0) toggle(); // Keyboard and assistive technology.
      },
      disabled: phase === "transcribing" || phase === "waiting",
    },
  };
}
