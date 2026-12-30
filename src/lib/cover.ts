const MAX_WIDTH = 1600;

/** Shrinks a chosen picture in the browser, so it is quick to keep and to upload later. */
export async function readCover(file: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Choose a JPG or PNG picture.");
  const picture = await createImageBitmap(file).catch(() => {
    throw new Error("We couldn’t open that picture. Try another one.");
  });
  const scale = Math.min(1, MAX_WIDTH / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("We couldn’t open that picture. Try another browser.");
  // JPEG has no transparency, so see-through areas become white instead of black.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}
