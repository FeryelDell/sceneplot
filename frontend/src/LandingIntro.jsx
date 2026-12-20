import { useCallback, useEffect, useRef, useState } from "react";
import { markIntroSeen, prefersReducedMotion } from "./motionUtils";

const WORDMARK_LETTERS = [..."SCENEPLOT"];

const INTRO_STARS = [
  { x: 96, y: 112, r: 1.2, fill: "#E6EEFF", o: 0.45 },
  { x: 214, y: 84, r: 1.0, fill: "#F6F3EC", o: 0.35 },
  { x: 340, y: 196, r: 1.5, fill: "#F0B94B", o: 0.5 },
  { x: 472, y: 92, r: 1.0, fill: "#C8DCFF", o: 0.38 },
  { x: 618, y: 148, r: 1.3, fill: "#F6F3EC", o: 0.32 },
  { x: 786, y: 108, r: 1.1, fill: "#C8DCFF", o: 0.42 },
  { x: 932, y: 174, r: 1.6, fill: "#F0B94B", o: 0.48 },
  { x: 1098, y: 96, r: 1.2, fill: "#E6EEFF", o: 0.44 },
  { x: 1264, y: 154, r: 1.4, fill: "#F6F3EC", o: 0.4 },
  { x: 1368, y: 244, r: 1.0, fill: "#C8DCFF", o: 0.36 },
  { x: 148, y: 318, r: 1.4, fill: "#C8DCFF", o: 0.42 },
  { x: 286, y: 412, r: 1.1, fill: "#F6F3EC", o: 0.34 },
  { x: 1164, y: 342, r: 1.3, fill: "#C8DCFF", o: 0.4 },
  { x: 1312, y: 468, r: 1.5, fill: "#F0B94B", o: 0.46 },
  { x: 118, y: 612, r: 1.5, fill: "#F0B94B", o: 0.44 },
  { x: 254, y: 738, r: 1.2, fill: "#E6EEFF", o: 0.38 },
  { x: 428, y: 682, r: 1.0, fill: "#C8DCFF", o: 0.34 },
  { x: 584, y: 794, r: 1.3, fill: "#F6F3EC", o: 0.36 },
  { x: 842, y: 752, r: 1.2, fill: "#C8DCFF", o: 0.4 },
  { x: 1018, y: 696, r: 1.4, fill: "#F0B94B", o: 0.45 },
  { x: 1196, y: 786, r: 1.1, fill: "#E6EEFF", o: 0.38 },
  { x: 1344, y: 672, r: 1.3, fill: "#F6F3EC", o: 0.42 },
];

/**
 * Statement Preloader (~3.3s total):
 * 0.00s–0.45s: Director's Slate fades/scales in centered with amber clapper angled OPEN (-24deg)
 * 0.45s–1.05s: Crisp anticipation (-28deg) -> snappy clapper close (0deg) + tactile impact pop,
 *              luminous golden seam flash + 4 glint sparks, immediately kicking off sliced SCENEPLOT reveal
 * 1.05s–2.35s: Unhurried hold at full clarity while progress hairline completes & soft sheen sweeps wordmark
 * 2.35s–3.30s: Smooth upward curtain lift (cubic-bezier(0.76, 0, 0.24, 1)) + blur-to-sharp hero settle
 */
export default function LandingIntro({ active, runId = 0, onSettleStart, onComplete }) {
  const [phase, setPhase] = useState("enter"); // "enter" | "hold" | "lifting"
  const progressBarRef = useRef(null);
  const settledRef = useRef(false);
  const completedRef = useRef(false);

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    markIntroSeen();
    if (!settledRef.current) {
      settledRef.current = true;
      onSettleStart?.();
    }
    onComplete?.();
  }, [onComplete, onSettleStart]);

  useEffect(() => {
    if (!active) return;

    settledRef.current = false;
    completedRef.current = false;

    if (prefersReducedMotion()) {
      const immediateTimer = setTimeout(() => {
        finishIntro();
      }, 0);
      return () => clearTimeout(immediateTimer);
    }

    // Drive the #F0B94B progress hairline smoothly over 0.0s -> 2.15s
    let rafId = null;
    const startTime = performance.now();
    const fillDuration = 2150;

    function tick(now) {
      const linear = Math.min(1, (now - startTime) / fillDuration);
      const eased = 1 - Math.pow(1 - linear, 2.35);
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${eased.toFixed(4)})`;
      }
      if (linear < 1) {
        rafId = requestAnimationFrame(tick);
      } else if (progressBarRef.current) {
        progressBarRef.current.style.transform = "scaleX(1)";
      }
    }

    rafId = requestAnimationFrame(tick);

    const tHold = setTimeout(() => {
      setPhase("hold");
    }, 1050);

    const tLift = setTimeout(() => {
      setPhase("lifting");
    }, 2350);

    const tSettle = setTimeout(() => {
      if (!settledRef.current) {
        settledRef.current = true;
        onSettleStart?.();
      }
    }, 2480);

    const tDone = setTimeout(() => {
      finishIntro();
    }, 3300);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(tHold);
      clearTimeout(tLift);
      clearTimeout(tSettle);
      clearTimeout(tDone);
    };
  }, [active, runId, onSettleStart, finishIntro]);

  useEffect(() => {
    if (!active) return;
    function handleKeyDown(e) {
      if (e.key === "Escape") {
        finishIntro();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [active, finishIntro]);

  if (!active) return null;

  const isHolding = phase === "hold" || phase === "lifting";
  const isLifting = phase === "lifting";

  return (
    <div
      key={runId}
      className={`intro-curtain ${isLifting ? "is-lifting" : ""}`.trim()}
      role="presentation"
      aria-label="Sceneplot opening sequence"
    >
      {/* Clean night-sky starfield backdrop (zero rings or ovals) */}
      <svg
        className="intro-starfield-svg"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        aria-hidden="true"
      >
        {/* Two ultra-faint straight constellation hairlines */}
        <g stroke="#C8DCFF" strokeOpacity="0.06" strokeWidth="0.9">
          <path d="M96 112 L214 84 L340 196" />
          <path d="M1098 96 L1264 154 L1312 468" />
        </g>

        {/* Pinpoint starfield */}
        {INTRO_STARS.map((s, idx) => (
          <circle key={idx} cx={s.x} cy={s.y} r={s.r} fill={s.fill} fillOpacity={s.o} />
        ))}

        {/* Delicate 4-point star glints */}
        <g fill="#F0B94B" fillOpacity="0.42">
          <path d="M340 189 L341.4 194.6 L347 196 L341.4 197.4 L340 203 L338.6 197.4 L333 196 L338.6 194.6 Z" />
          <path d="M1018 689 L1019.4 694.6 L1025 696 L1019.4 697.4 L1018 703 L1016.6 697.4 L1011 696 L1016.6 694.6 Z" />
        </g>
        <g fill="#E6EEFF" fillOpacity="0.34">
          <path d="M1264 148 L1265.2 152.8 L1270 154 L1265.2 155.2 L1264 160 L1262.8 155.2 L1258 154 L1262.8 152.8 Z" />
          <path d="M148 312 L149.2 316.8 L154 318 L149.2 319.2 L148 324 L146.8 319.2 L142 318 L146.8 316.8 Z" />
        </g>
      </svg>

      <div className="intro-backdrop-light" aria-hidden="true" />

      <button
        type="button"
        onClick={finishIntro}
        className="intro-skip-btn t-press"
        aria-label="Skip intro"
      >
        Skip <kbd className="intro-skip-kbd">Esc</kbd>
      </button>

      <div className={`intro-center-stage ${isLifting ? "is-lifting" : ""}`.trim()}>
        <div className={`intro-brand-row ${isHolding ? "is-sheen-active" : ""}`.trim()}>
          <span className="intro-slate-badge" aria-hidden="true">
            <svg
              viewBox="0 0 32 32"
              width="64"
              height="64"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="intro-slate-svg"
            >
              <g className="intro-slate-clapper">
                <path
                  d="M5.3 6.5 H11.4 L9.6 10.7 H5.3 A1.3 1.3 0 0 1 4 9.4 V7.8 A1.3 1.3 0 0 1 5.3 6.5 Z"
                  fill="#F0B94B"
                />
                <path d="M13.4 6.5 H19.6 L17.8 10.7 H11.6 Z" fill="#F0B94B" />
                <path
                  d="M21.6 6.5 H26.7 A1.3 1.3 0 0 1 28 7.8 V9.4 A1.3 1.3 0 0 1 26.7 10.7 H19.8 Z"
                  fill="#F0B94B"
                />
              </g>
              {/* Luminous golden impact flash along clapper seam + 4 crisp glint sparks */}
              <line
                x1="4.2"
                y1="11.9"
                x2="27.8"
                y2="11.9"
                stroke="#FFF3C4"
                strokeWidth="2.1"
                strokeLinecap="round"
                className="intro-seam-flash"
              />
              <rect
                x="4.8"
                y="13.8"
                width="22.4"
                height="13.4"
                rx="2.3"
                fill="#F0B94B"
                className="intro-slate-impact-gloss"
              />
              <g className="intro-spark intro-spark--1" fill="#FFF3C4">
                <path d="M9.2 3.2 L9.9 5.0 L11.7 5.7 L9.9 6.4 L9.2 8.2 L8.5 6.4 L6.7 5.7 L8.5 5.0 Z" />
              </g>
              <g className="intro-spark intro-spark--2" fill="#F0B94B">
                <path d="M17.5 1.8 L18.3 3.9 L20.4 4.7 L18.3 5.5 L17.5 7.6 L16.7 5.5 L14.6 4.7 L16.7 3.9 Z" />
              </g>
              <g className="intro-spark intro-spark--3" fill="#FFF3C4">
                <path d="M26.2 3.4 L26.8 4.9 L28.3 5.5 L26.8 6.1 L26.2 7.6 L25.6 6.1 L24.1 5.5 L25.6 4.9 Z" />
              </g>
              <g className="intro-spark intro-spark--4" fill="#F0B94B">
                <circle cx="29.4" cy="11.6" r="1.4" />
              </g>
              <rect
                x="4"
                y="13"
                width="24"
                height="15"
                rx="3"
                stroke="#F6F3EC"
                strokeWidth="1.9"
              />
              <g className="intro-slate-wires">
                <path d="M9.5 20.5 H14.5" stroke="#F0B94B" strokeWidth="1.8" strokeLinecap="round" />
                <path
                  d="M14.5 20.5 C17.5 20.5 18 17 22.5 17"
                  stroke="#F0B94B"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <path
                  d="M14.5 20.5 C17.5 20.5 18 24 22.5 24"
                  stroke="#F0B94B"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <circle cx="9.5" cy="20.5" r="1.5" fill="#F0B94B" />
                <circle cx="22.5" cy="17" r="1.5" fill="#F0B94B" />
                <circle cx="22.5" cy="24" r="1.5" fill="#F0B94B" />
              </g>
            </svg>
          </span>

          <div className="intro-wordmark-wrap" aria-label="Sceneplot">
            <span className="intro-wordmark-sliced" aria-hidden="true">
              {WORDMARK_LETTERS.map((ch, idx) => (
                <span key={`${ch}-${idx}`} className="intro-letter-mask">
                  <span className="intro-letter" style={{ "--letter-i": idx }}>
                    {ch}
                  </span>
                </span>
              ))}
            </span>
            <span className="intro-wordmark-sheen" aria-hidden="true" />
          </div>
        </div>

        <div className="intro-telemetry">
          <div className="intro-progress-track" aria-hidden="true">
            <span ref={progressBarRef} className="intro-progress-fill" />
          </div>
        </div>
      </div>
    </div>
  );
}
