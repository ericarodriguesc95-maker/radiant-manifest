import { afterEach, describe, expect, it, vi } from "vitest";
import { isIOSDevice, shareStickerFile, stickerFile } from "@/lib/sticker-download";

afterEach(() => vi.unstubAllGlobals());

describe("salvamento de figurinhas no iOS", () => {
  it("reconhece iPhone e iPad com identificação de computador", () => {
    expect(isIOSDevice({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", maxTouchPoints: 5 })).toBe(true);
    expect(isIOSDevice({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X)", maxTouchPoints: 5 })).toBe(true);
    expect(isIOSDevice({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X)", maxTouchPoints: 0 })).toBe(false);
  });

  it("prepara um arquivo PNG, sem converter a transparência em JPEG", () => {
    const file = stickerFile("data:image/png;base64,iVBORw0KGgo=", "Fé de hoje");
    expect(file.name).toBe("figurinha-fe-de-hoje.png");
    expect(file.type).toBe("image/png");
    expect(file.size).toBe(8);
  });

  it("envia o PNG ao compartilhamento nativo imediatamente", async () => {
    const file = new File(["png"], "figurinha.png", { type: "image/png" });
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { canShare: () => true, share });
    const result = shareStickerFile(file);
    expect(share).toHaveBeenCalledWith({ files: [file] });
    expect(await result).toBe("shared");
  });

  it("permite tentar novamente quando a usuária cancela", async () => {
    vi.stubGlobal("navigator", { canShare: () => true, share: vi.fn().mockRejectedValue(new DOMException("Cancelado", "AbortError")) });
    expect(await shareStickerFile(new File([], "figurinha.png"))).toBe("cancelled");
  });

  it("mantém alternativa quando o navegador bloqueia compartilhamento", async () => {
    vi.stubGlobal("navigator", { canShare: () => true, share: vi.fn().mockRejectedValue(new DOMException("Bloqueado", "NotAllowedError")) });
    expect(await shareStickerFile(new File([], "figurinha.png"))).toBe("unavailable");
  });
});