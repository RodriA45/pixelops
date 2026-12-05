import { ImageResponse } from 'next/og';

export const size = {
  width: 180,
  height: 180,
};
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(145deg, #2997FF 0%, #1D4ED8 100%)',
          borderRadius: 40,
          color: '#FFFFFF',
          fontSize: 82,
          fontWeight: 800,
          fontFamily: 'monospace',
          letterSpacing: '-4px',
        }}
      >
        PO
      </div>
    ),
    { ...size }
  );
}
