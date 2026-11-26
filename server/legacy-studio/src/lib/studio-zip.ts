export type DownloadableFile = { name: string; content: string };

function crc32(bytes: Uint8Array): number {
  let value = 0xffffffff;
  for (const byte of bytes) {
    value ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
    }
  }
  return (value ^ 0xffffffff) >>> 0;
}

/** Minimal standards-compliant ZIP (STORE method), for short verified text artifacts. */
export function zipStudioFiles(files: DownloadableFile[]): Blob {
  if (!files.length || files.length > 12) throw new Error("Invalid file count.");
  const encoder = new TextEncoder();
  const pieces: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let offset = 0;
  let cumulativeBytes = 0;
  for (const item of files) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_.\/-]{0,159}$/.test(item.name) ||
        item.name.includes("..") || item.name.startsWith("/") || item.name.endsWith("/")) {
      throw new Error("Unsafe ZIP file name.");
    }
    const name = encoder.encode(item.name);
    const body = encoder.encode(item.content);
    cumulativeBytes += body.length;
    if (cumulativeBytes > 400_000) throw new Error("ZIP is too large for this prototype.");
    const checksum = crc32(body);

    const local = new Uint8Array(30 + name.length + body.length);
    const h = new DataView(local.buffer);
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true); // version needed
    h.setUint16(6, 0, true); // flags
    h.setUint16(8, 0, true); // stored, no compression
    h.setUint16(10, 0, true); h.setUint16(12, 0x0021, true); // DOS date
    h.setUint32(14, checksum, true);
    h.setUint32(18, body.length, true);
    h.setUint32(22, body.length, true);
    h.setUint16(26, name.length, true);
    h.setUint16(28, 0, true);
    local.set(name, 30);
    local.set(body, 30 + name.length);
    pieces.push(local);

    const record = new Uint8Array(46 + name.length);
    const d = new DataView(record.buffer);
    d.setUint32(0, 0x02014b50, true);
    d.setUint16(4, 20, true); d.setUint16(6, 20, true);
    d.setUint16(8, 0, true); d.setUint16(10, 0, true);
    d.setUint16(12, 0, true); d.setUint16(14, 0x0021, true);
    d.setUint32(16, checksum, true);
    d.setUint32(20, body.length, true);
    d.setUint32(24, body.length, true);
    d.setUint16(28, name.length, true);
    d.setUint16(30, 0, true); d.setUint16(32, 0, true);
    d.setUint16(34, 0, true); d.setUint16(36, 0, true);
    d.setUint32(38, 0, true);
    d.setUint32(42, offset, true);
    record.set(name, 46);
    directory.push(record);
    offset += local.length;
  }

  const directorySize = directory.reduce((sum, item) => sum + item.length, 0);
  const end = new Uint8Array(22);
  const last = new DataView(end.buffer);
  last.setUint32(0, 0x06054b50, true);
  last.setUint16(4, 0, true); last.setUint16(6, 0, true);
  last.setUint16(8, files.length, true); last.setUint16(10, files.length, true);
  last.setUint32(12, directorySize, true);
  last.setUint32(16, offset, true);
  last.setUint16(20, 0, true);

  const arrays = [...pieces, ...directory, end];
  return new Blob(arrays.map((item) => item.buffer as ArrayBuffer), { type: "application/zip" });
}
