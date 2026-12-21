// Finds a receipt file's real type from its first bytes ("magic numbers").
// The browser-sent file.type is only a label the client chose, so it is not enough on its own.
const SIGNATURES: { type: string; bytes: number[] }[] = [
    { type: "image/jpeg", bytes: [0xff, 0xd8, 0xff] },
    { type: "image/png", bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
    { type: "application/pdf", bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] }, // "%PDF-"
];

// "image/jpeg", "image/png" or "application/pdf", or null for anything else
export function detectReceiptFileType(content: Uint8Array): string | null {
    const match = SIGNATURES.find(({ bytes }) => content.length >= bytes.length && bytes.every((byte, i) => content[i] === byte));
    return match ? match.type : null;
}
