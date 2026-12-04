export function isIOSDevice(device: Pick<Navigator, "userAgent" | "maxTouchPoints">): boolean {
  return /iPad|iPhone|iPod/.test(device.userAgent) ||
    (/Macintosh/.test(device.userAgent) && device.maxTouchPoints > 1);
}

export function stickerFile(dataUrl: string, text: string): File {
  const encoded = dataUrl.split(",")[1];
  if (!encoded) throw new Error("Não foi possível preparar a imagem.");
  const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
  const name = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "personalizada";
  return new File([bytes], `figurinha-${name}.png`, { type: "image/png" });
}

export function downloadStickerFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Safari may consume the URL after the click has returned.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function shareStickerFile(file: File): Promise<"shared" | "cancelled" | "unavailable"> {
  const data = { files: [file] };
  try {
    if (!navigator.canShare?.(data) || !navigator.share) return "unavailable";
    // Called directly by the dialog button, with no preceding async work.
    await navigator.share(data);
    return "shared";
  } catch (error) {
    if (typeof error === "object" && error !== null && "name" in error && error.name === "AbortError") return "cancelled";
    return "unavailable";
  }
}