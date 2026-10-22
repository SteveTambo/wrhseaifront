// Saves a text file the buyer or merchant asked for. Browsers download it
// from a blob URL; the Android app's WebView can't, so it writes the file to
// the cache and opens the native share sheet.
import { Capacitor } from "@capacitor/core";

interface SaveTextFileOptions {
  type?: string;
  native?: boolean;
}

export async function saveTextFile(
  filename: string,
  text: string,
  {
    type = "text/plain",
    native = Capacitor.isNativePlatform(),
  }: SaveTextFileOptions = {},
): Promise<"shared" | "cancelled" | "saved"> {
  if (native) {
    const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([
      import("@capacitor/filesystem"),
      import("@capacitor/share"),
    ]);
    const { uri } = await Filesystem.writeFile({
      path: filename,
      data: text,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    try {
      await Share.share({ title: filename, url: uri });
      return "shared";
    } catch (err) {
      if (/cancel/i.test(err instanceof Error ? err.message : ""))
        return "cancelled";
      throw err;
    }
  }
  const url = URL.createObjectURL(new Blob([text], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
  return "saved";
}
