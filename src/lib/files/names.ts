/** Trygt filnavn i lagringsstien (beholder filendelsen). */
export function safeName(name: string): string {
  return (
    name
      .normalize("NFKD")
      .replace(/[^\w.-]+/g, "_")
      .replace(/_+/g, "_")
      .slice(-80) || "fil"
  );
}

/** Lagringssti: «2026-10/<uuid>-<navn>». */
export function storagePath(filename: string, now = new Date()): string {
  return `${now.toISOString().slice(0, 7)}/${crypto.randomUUID()}-${safeName(filename)}`;
}

/** Filtype ut fra filnavnet, for filer som deles uten type (skjer på enkelte telefoner). */
export function guessMime(filename: string): string {
  const ext = filename.toLowerCase().split(".").pop() ?? "";
  const map: Record<string, string> = {
    pdf: "application/pdf",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    gif: "image/gif",
    webp: "image/webp",
    txt: "text/plain",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  };
  return map[ext] ?? "";
}

/**
 * Bildetypen ut fra de første bytene i filen, eller null hvis det ikke er et kjent bilde. Navn og oppgitt type
 * kan være feil (f.eks. en PNG som er lagret eller delt som .webp), og Claude avviser bildet hvis typen ikke stemmer.
 */
export function sniffImageType(data: Uint8Array): "image/jpeg" | "image/png" | "image/gif" | "image/webp" | null {
  const ascii = (start: number, end: number) => String.fromCharCode(...data.subarray(start, end));
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return "image/jpeg";
  if (data.length >= 8 && data[0] === 0x89 && ascii(1, 4) === "PNG") return "image/png";
  if (data.length >= 6 && (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a")) return "image/gif";
  if (data.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}
