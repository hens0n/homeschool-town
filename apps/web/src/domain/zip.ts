export type ZipEntryInput = {
  name: string;
  data: Uint8Array | string;
};

const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC32_TABLE[i] = c >>> 0;
}

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

const LOCAL_FILE_HEADER_SIG = 0x04034b50;
const CENTRAL_DIR_HEADER_SIG = 0x02014b50;
const END_OF_CENTRAL_DIR_SIG = 0x06054b50;

const ZIP_VERSION = 20;
const UTF8_FLAG = 0x0800;
const COMPRESSION_STORE = 0;
const DOS_EPOCH_TIME = 0x0000;
const DOS_EPOCH_DATE = 0x0021; // 1980-01-01

const LOCAL_HEADER_FIXED_SIZE = 30;
const CENTRAL_HEADER_FIXED_SIZE = 46;
const EOCD_SIZE = 22;

const textEncoder = new TextEncoder();

function sanitizeZipEntryName(rawName: string): string {
  const normalized = rawName
    .replaceAll("\\", "/")
    .replaceAll("\0", "")
    .split("/")
    .filter((segment) => segment.length > 0 && segment !== "." && segment !== "..")
    .join("/");
  return normalized.length > 0 ? normalized : "file";
}

type PreparedEntry = {
  nameBytes: Uint8Array;
  dataBytes: Uint8Array;
  crc: number;
  offset: number;
};

export function createZipArchive(
  entries: ReadonlyArray<ZipEntryInput>,
): Uint8Array {
  const prepared: PreparedEntry[] = [];
  let localSectionSize = 0;
  let centralSectionSize = 0;

  for (const entry of entries) {
    const safeName = sanitizeZipEntryName(entry.name);
    const nameBytes = textEncoder.encode(safeName);
    const dataBytes =
      typeof entry.data === "string"
        ? textEncoder.encode(entry.data)
        : entry.data;
    const crc = crc32(dataBytes);

    prepared.push({
      nameBytes,
      dataBytes,
      crc,
      offset: localSectionSize,
    });

    localSectionSize +=
      LOCAL_HEADER_FIXED_SIZE + nameBytes.length + dataBytes.length;
    centralSectionSize += CENTRAL_HEADER_FIXED_SIZE + nameBytes.length;
  }

  const totalSize = localSectionSize + centralSectionSize + EOCD_SIZE;
  const output = new Uint8Array(totalSize);
  const view = new DataView(output.buffer, output.byteOffset, output.byteLength);

  let cursor = 0;
  for (const entry of prepared) {
    view.setUint32(cursor, LOCAL_FILE_HEADER_SIG, true);
    view.setUint16(cursor + 4, ZIP_VERSION, true);
    view.setUint16(cursor + 6, UTF8_FLAG, true);
    view.setUint16(cursor + 8, COMPRESSION_STORE, true);
    view.setUint16(cursor + 10, DOS_EPOCH_TIME, true);
    view.setUint16(cursor + 12, DOS_EPOCH_DATE, true);
    view.setUint32(cursor + 14, entry.crc, true);
    view.setUint32(cursor + 18, entry.dataBytes.length, true);
    view.setUint32(cursor + 22, entry.dataBytes.length, true);
    view.setUint16(cursor + 26, entry.nameBytes.length, true);
    view.setUint16(cursor + 28, 0, true);
    cursor += LOCAL_HEADER_FIXED_SIZE;

    output.set(entry.nameBytes, cursor);
    cursor += entry.nameBytes.length;

    output.set(entry.dataBytes, cursor);
    cursor += entry.dataBytes.length;
  }

  const centralDirOffset = cursor;
  for (const entry of prepared) {
    view.setUint32(cursor, CENTRAL_DIR_HEADER_SIG, true);
    view.setUint16(cursor + 4, ZIP_VERSION, true);
    view.setUint16(cursor + 6, ZIP_VERSION, true);
    view.setUint16(cursor + 8, UTF8_FLAG, true);
    view.setUint16(cursor + 10, COMPRESSION_STORE, true);
    view.setUint16(cursor + 12, DOS_EPOCH_TIME, true);
    view.setUint16(cursor + 14, DOS_EPOCH_DATE, true);
    view.setUint32(cursor + 16, entry.crc, true);
    view.setUint32(cursor + 20, entry.dataBytes.length, true);
    view.setUint32(cursor + 24, entry.dataBytes.length, true);
    view.setUint16(cursor + 28, entry.nameBytes.length, true);
    view.setUint16(cursor + 30, 0, true);
    view.setUint16(cursor + 32, 0, true);
    view.setUint16(cursor + 34, 0, true);
    view.setUint16(cursor + 36, 0, true);
    view.setUint32(cursor + 38, 0, true);
    view.setUint32(cursor + 42, entry.offset, true);
    cursor += CENTRAL_HEADER_FIXED_SIZE;

    output.set(entry.nameBytes, cursor);
    cursor += entry.nameBytes.length;
  }

  view.setUint32(cursor, END_OF_CENTRAL_DIR_SIG, true);
  view.setUint16(cursor + 4, 0, true);
  view.setUint16(cursor + 6, 0, true);
  view.setUint16(cursor + 8, prepared.length, true);
  view.setUint16(cursor + 10, prepared.length, true);
  view.setUint32(cursor + 12, centralSectionSize, true);
  view.setUint32(cursor + 16, centralDirOffset, true);
  view.setUint16(cursor + 20, 0, true);

  return output;
}
