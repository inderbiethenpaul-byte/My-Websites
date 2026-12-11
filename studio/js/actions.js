/** Gemeinsame Abläufe: aus ausgewählten Fotos ein neues Listing starten. */
import { compressImage, isImage } from "../../js/lib/images.js";
import { navigate } from "../../js/router.js";
import { errorToast, toast } from "../../js/lib/ui.js";
import * as store from "./store.js";

const MAX_PHOTOS = 20;

/** Verkleinert die Fotos, legt das Listing an und öffnet es (die KI startet dort). */
export async function startFromFiles(files, busyEl = null) {
  const images = files.filter(isImage).slice(0, MAX_PHOTOS);
  if (!images.length) {
    if (files.length) toast("Das waren keine Fotos.", "danger");
    return;
  }
  if (busyEl) busyEl.classList.add("is-busy");
  const label = busyEl && busyEl.querySelector(".studio-drop__title");
  try {
    const blobs = [];
    for (const [i, file] of images.entries()) {
      if (label) label.textContent = `Foto ${i + 1} von ${images.length} wird vorbereitet …`;
      blobs.push(await compressImage(file));
    }
    const listing = await store.createListing(blobs);
    navigate(`/l/${listing.id}`);
  } catch (err) {
    errorToast(err);
  } finally {
    if (busyEl) busyEl.classList.remove("is-busy");
    if (label) label.textContent = "Fotos auswählen";
  }
}
