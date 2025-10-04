import React, { useEffect, useRef, useState } from 'react';

const FPSCounter = () => {
  const [fps, setFps] = useState(60);
  const frameTimesRef = useRef([]);
  const lastFrameTimeRef = useRef(performance.now());
  const animationIdRef = useRef(null);

  useEffect(() => {
    const measureFPS = (currentTime) => {
      const delta = currentTime - lastFrameTimeRef.current;
      lastFrameTimeRef.current = currentTime;

      frameTimesRef.current.push(delta);
      if (frameTimesRef.current.length > 60) {
        frameTimesRef.current.shift();
      }

      if (frameTimesRef.current.length >= 10) {
        const avgDelta = frameTimesRef.current.reduce((a, b) => a + b) / frameTimesRef.current.length;
        const calculatedFPS = Math.round(1000 / avgDelta);
        setFps(calculatedFPS);
      }

      animationIdRef.current = requestAnimationFrame(measureFPS);
    };

    animationIdRef.current = requestAnimationFrame(measureFPS);

    return () => {
      if (animationIdRef.current) {
        cancelAnimationFrame(animationIdRef.current);
      }
    };
  }, []);

  const getFpsClass = () => {
    if (fps >= 60) return 'fps-good';
    if (fps >= 30) return 'fps-warning';
    return 'fps-critical';
  };

  return (
    <div className={`fps-counter ${getFpsClass()}`}>
      FPS: {fps}
    </div>
  );
};

export default FPSCounter;
