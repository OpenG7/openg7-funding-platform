import sharp from 'sharp';

/** Repository-owned, explicitly synthetic illustrations; no external photographs or personal data. */
export async function sandboxFixtureImage(index: number): Promise<Buffer> {
  const logo = index === 0;
  const width = logo ? 512 : 960;
  const height = logo ? 512 : 640;
  const scene = logo
    ? '<circle cx="256" cy="230" r="145" fill="#123e50" stroke="#ffd36a" stroke-width="12"/><path d="M170 230h170m-85-85v170" stroke="#78e7f5" stroke-width="20"/><text x="256" y="440" text-anchor="middle" fill="white" font-size="35">LOGO FICTIF</text>'
    : `<path d="M0 420L180 260 350 380 560 210 760 340 960 200V640H0Z" fill="${index === 1 ? '#236276' : '#66572d'}"/>
       <rect x="170" y="230" width="190" height="200" fill="#163a4d" stroke="#78e7f5" stroke-width="8"/>
       <rect x="420" y="170" width="270" height="260" fill="#123141" stroke="#ffd36a" stroke-width="8"/>
       <path d="M195 280h140m-140 55h140m110-100h220m-220 60h220m-220 60h220" stroke="#78e7f5" stroke-width="12"/>
       <text x="480" y="540" text-anchor="middle" fill="white" font-size="36">${index === 1 ? 'ATELIER FICTIF' : 'RESEAU FICTIF'}</text>`;
  return sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#071e2a"/><text x="24" y="55" fill="#ffd36a" font-size="32">SIMULATION OPENG7</text>${scene}</svg>`
    )
  )
    .png()
    .toBuffer();
}
