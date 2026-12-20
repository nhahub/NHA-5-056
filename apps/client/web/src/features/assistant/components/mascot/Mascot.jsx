'use client';

import { Component, lazy, Suspense, useCallback, useRef, useState } from 'react';
import { cn } from '@/lib/utils/cn';
import { usePointerTracker } from '../../hooks/usePointerTracker';
import { useWebGLSupport } from '../../hooks/useWebGLSupport';
import { MascotFallback } from './MascotFallback';
import s from './Mascot.styles';

// three.js and react-three-fiber live in their own chunk, fetched after the flat mascot is on screen
const MascotCanvas = lazy(() => import('./MascotCanvas'));

class CanvasBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** The assistant's character: flat at first, 3D when ready (and the GPU allows it). mood: idle | happy | thinking | talking */
export function Mascot({ mood, hovered, pressed, waveSignal, className }) {
  const stage = useRef(null);
  const tracker = usePointerTracker(stage);
  const webgl = useWebGLSupport();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const onReady = useCallback(() => setReady(true), []);
  const onFail = useCallback(() => {
    setFailed(true);
    setReady(false);
  }, []);

  const use3d = webgl === true && !failed;

  return (
    <div ref={stage} className={cn(s.stage, className)} aria-hidden="true">
      <MascotFallback tracker={tracker} active={!ready} className={cn(s.layer, ready && s.hidden)} />
      {use3d && (
        <div className={cn(s.layer, s.canvas, ready && s.visible)}>
          <CanvasBoundary onError={onFail}>
            <Suspense fallback={null}>
              <MascotCanvas mood={mood} hovered={hovered} pressed={pressed} waveSignal={waveSignal} tracker={tracker} onReady={onReady} onContextLost={onFail} />
            </Suspense>
          </CanvasBoundary>
        </div>
      )}
    </div>
  );
}
