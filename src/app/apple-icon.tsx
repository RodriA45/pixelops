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
          background: '#F5EFE2',
          padding: 18,
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#E0532F',
            border: '10px solid #2A211B',
            boxShadow: '10px 10px 0 #2A211B',
            color: '#FBF8F1',
            fontSize: 64,
            fontWeight: 900,
            fontFamily: 'monospace',
            letterSpacing: '-2px',
          }}
        >
          PO
        </div>
      </div>
    ),
    { ...size }
  );
}
