// One transferred frame at a time. Camera data stays inside the device.
importScripts('./vendor/jsQR.js');
self.onmessage = ({data:{pixels,width,height}}) => {
  const found = self.jsQR(pixels,width,height);
  self.postMessage(found?.data ?? null);
};
