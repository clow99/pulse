/* eslint-disable @next/next/no-img-element */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import sharp from 'sharp';

export const alt = 'Pulse analytics overview with sample traffic data';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';
export const runtime = 'nodejs';

async function readPublicImage(
  path: string,
  width: number,
  height: number,
  fit: 'cover' | 'contain' = 'cover',
) {
  try {
    const bytes = await readFile(join(process.cwd(), 'public', path));
    const png = await sharp(bytes)
      .resize(width, height, { fit, position: 'centre', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png({ compressionLevel: 9 })
      .toBuffer();
    return `data:image/png;base64,${png.toString('base64')}`;
  } catch {
    return null;
  }
}

export default async function OpenGraphImage() {
  const [wave, overview, logo] = await Promise.all([
    readPublicImage('landing/ember-wave.webp', 1200, 420),
    readPublicImage('landing/pulse-overview.webp', 640, 450),
    readPublicImage('logo.svg', 136, 43, 'contain'),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          width: '100%',
          height: '100%',
          padding: '0 46px 0 62px',
          background: 'linear-gradient(155deg, #131313, #201914)',
          color: '#f7f5f2',
        }}
      >
        {wave && (
          <img
            alt=""
            src={wave}
            width={1200}
            height={420}
            style={{ position: 'absolute', left: 0, bottom: 0, opacity: 0.6 }}
          />
        )}
        <div style={{ display: 'flex', width: 452, flexDirection: 'column', alignItems: 'flex-start' }}>
          {logo ? (
            <img alt="Pulse" src={logo} width={136} height={43} />
          ) : (
            <div style={{ fontSize: 36, fontWeight: 700 }}>Pulse</div>
          )}
          <div
            style={{
              marginTop: 58,
              color: '#ff8a52',
              fontSize: 16,
              fontWeight: 700,
              letterSpacing: '2px',
              textTransform: 'uppercase',
            }}
          >
            Privacy-first web analytics
          </div>
          <div style={{ marginTop: 20, fontSize: 64, fontWeight: 700, letterSpacing: '-3px', lineHeight: 1 }}>
            Your website,
          </div>
          <div style={{ color: '#ff8a52', fontSize: 72, fontStyle: 'italic', letterSpacing: '-3px', lineHeight: 1 }}>
            in focus.
          </div>
          <div style={{ marginTop: 26, fontSize: 23, lineHeight: 1.45, color: '#dedbd7', width: 385 }}>
            See where visitors come from, what they do, and how your site holds up.
          </div>
        </div>
        {overview && (
          <img
            alt=""
            src={overview}
            width={640}
            height={450}
            style={{
              borderRadius: 14,
              border: '1px solid #4c4a48',
              boxShadow: '0 24px 65px rgba(0,0,0,0.45)',
            }}
          />
        )}
      </div>
    ),
    size,
  );
}
