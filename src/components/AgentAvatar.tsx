'use client';

import React, { useEffect, useRef } from 'react';
import type { AvatarId } from '@/lib/types';
import { drawAgentPortrait } from '@/lib/canvas/sprites';

interface AgentAvatarProps {
  avatarId: AvatarId;
  size?: number;
  className?: string;
}

export function AgentAvatar({ avatarId, size = 32, className = '' }: AgentAvatarProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 16, 16);
    ctx.imageSmoothingEnabled = false;
    drawAgentPortrait(ctx, avatarId);
  }, [avatarId]);

  return (
    <canvas
      ref={ref}
      width={16}
      height={16}
      style={{ width: size, height: size }}
      className={`pixelated shrink-0 ${className}`}
    />
  );
}
