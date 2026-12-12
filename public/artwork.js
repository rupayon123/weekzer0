export const imageTypes = 'image/png,image/jpeg,image/webp';
export const images = [
  ['logo', 'Event logo', 320, 320, 160_000, 'image/webp'],
  ['cover', 'Cover photo', 1280, 800, 640_000, 'image/jpeg'],
];
export const inlineImage = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

export async function resizeImage(file, maxWidth, maxHeight, limit, outputType) {
  if (file.size > 12_000_000) throw new Error('Choose an image under 12 MB.');
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const matches = (offset, bytes) => bytes.every((byte, index) => header[offset + index] === byte);
  const raster = matches(0, [137, 80, 78, 71, 13, 10, 26, 10])
    || matches(0, [255, 216, 255])
    || (matches(0, [82, 73, 70, 70]) && matches(8, [87, 69, 66, 80]));
  if (!raster) throw new Error('Choose a PNG, JPEG or WebP image.');
  // Offline WebKit can fail to resolve local object URLs. Read the verified
  // raster directly and force an image type based on its bytes.
  const type=matches(0,[137,80])?'image/png':matches(0,[255,216])?'image/jpeg':'image/webp';
  const source=await new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(new Error('Unable to read this file.'));
    reader.readAsDataURL(file.slice(0,file.size,type));
  });
  const canvas = document.createElement('canvas');
  try {
    const image = new Image();
    await new Promise((resolve,reject)=>{
      image.onload=resolve;
      image.onerror=()=>reject(new Error('This image could not be opened. Try a PNG or JPEG.'));
      image.src=source;
    });
    const { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height || width * height > 32_000_000) {
      throw new Error('Choose an image smaller than 32 megapixels.');
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image editing is unavailable in this browser.');
    let scale = Math.min(1, maxWidth / width, maxHeight / height);
    for (let attempt = 0; attempt < 8; attempt++, scale *= 0.75) {
      canvas.width = Math.max(1, Math.floor(width * scale));
      canvas.height = Math.max(1, Math.floor(height * scale));
      if (outputType === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const encoded = canvas.toDataURL(outputType, 0.82);
      if (encoded.length <= limit && inlineImage.test(encoded)) return encoded;
    }

    throw new Error('Choose a smaller image.');
  } finally {
    canvas.width = 1;
    canvas.height = 1;
  }
}
