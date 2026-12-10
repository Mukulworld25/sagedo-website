import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'client', 'public');
const HOST = 'sagedo.in';

function resolveIndexNowKey() {
  if (process.env.INDEXNOW_KEY?.trim()) {
    return process.env.INDEXNOW_KEY.trim();
  }
  const keyFile = fs
    .readdirSync(PUBLIC_DIR)
    .find((name) => /^[a-f0-9]{32}\.txt$/i.test(name));
  if (!keyFile) {
    throw new Error('No 32-hex IndexNow key file found in client/public/');
  }
  return fs.readFileSync(path.join(PUBLIC_DIR, keyFile), 'utf8').trim();
}

function readSitemapUrls() {
  const xmlPath = path.join(PUBLIC_DIR, 'sitemap.xml');
  const xml = fs.readFileSync(xmlPath, 'utf8');
  return [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].trim()).filter(Boolean);
}

async function main() {
  const key = resolveIndexNowKey();
  const keyLocation = `https://${HOST}/${key}.txt`;
  const urlList = readSitemapUrls();

  if (urlList.length === 0) {
    throw new Error('No <loc> URLs found in client/public/sitemap.xml');
  }

  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host: HOST,
      key,
      keyLocation,
      urlList,
    }),
  });

  const text = await res.text().catch(() => '');
  console.log(
    JSON.stringify({
      endpoint: 'https://api.indexnow.org/indexnow',
      status: res.status,
      urlCount: urlList.length,
      keyFile: `${key.slice(0, 6)}...txt`,
      body: text.slice(0, 120),
    })
  );

  if (!res.ok) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
