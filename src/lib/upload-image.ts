// পিসি থেকে ছবি আপলোড করে তার URL ফেরত দেয় — একাধিক জায়গায় দরকার হয়
export function uploadImageFile(
  file: File,
  onProgress?: (percent: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const fd = new FormData();
    fd.append("file", file);
    xhr.open("POST", "/api/upload");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText) as { url?: string; error?: string };
        if (xhr.status >= 200 && xhr.status < 300 && data.url) {
          resolve(data.url);
        } else {
          reject(new Error(data.error ?? "আপলোড ব্যর্থ হয়েছে"));
        }
      } catch {
        reject(new Error("আপলোড ব্যর্থ হয়েছে"));
      }
    };
    xhr.onerror = () => reject(new Error("আপলোড ব্যর্থ হয়েছে"));
    xhr.send(fd);
  });
}
