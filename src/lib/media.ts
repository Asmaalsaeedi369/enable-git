import { getSupabase } from "@/lib/supabase";

// Private storage bucket. Each user's files live in a folder named by their user id,
// and the storage policies only allow access to that folder.
export const BUCKET = "media";
export const MAX_BYTES = 50 * 1024 * 1024;
const SIGNED_URL_SECONDS = 3600;

export type MediaItem = {
  name: string;
  path: string;
  createdAt: string;
  size: number;
  mime: string;
  url: string | null;
};

async function currentUserId(): Promise<string> {
  const { data, error } = await getSupabase().auth.getUser();
  if (error || !data.user) throw new Error("Please sign in again.");
  return data.user.id;
}

export async function listMedia(): Promise<MediaItem[]> {
  const sb = getSupabase();
  const uid = await currentUserId();
  const { data, error } = await sb.storage.from(BUCKET).list(uid, {
    limit: 200,
    sortBy: { column: "created_at", order: "desc" },
  });
  if (error) throw error;

  // Folders come back without an id; only real files are shown.
  const files = (data ?? []).filter((f) => f.id);
  const links = await Promise.all(
    files.map((f) => sb.storage.from(BUCKET).createSignedUrl(`${uid}/${f.name}`, SIGNED_URL_SECONDS)),
  );

  return files.map((f, i) => ({
    name: f.name,
    path: `${uid}/${f.name}`,
    createdAt: f.created_at ?? "",
    size: Number(f.metadata?.size ?? 0),
    mime: String(f.metadata?.mimetype ?? ""),
    url: links[i].data?.signedUrl ?? null,
  }));
}

export async function uploadMedia(file: File): Promise<void> {
  if (file.size > MAX_BYTES) throw new Error("File is larger than 50 MB.");
  const uid = await currentUserId();
  const safe = file.name.replace(/[^\w.-]+/g, "_").slice(0, 120);
  const path = `${uid}/${Date.now()}-${safe}`;
  const { error } = await getSupabase()
    .storage.from(BUCKET)
    .upload(path, file, { contentType: file.type || undefined, upsert: false });
  if (error) throw error;
}

// Public bucket for receipt photos. Anyone with the link can view the file;
// uploads and deletes are still limited to the owner’s folder by the storage policies.
export const RECEIPTS_BUCKET = "receipts";

export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024;

export async function uploadReceipt(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Only image files can be uploaded.");
  if (file.size > RECEIPT_MAX_BYTES) throw new Error("The image must be 5 MB or smaller.");
  const uid = await currentUserId();
  const safe = file.name.replace(/[^\w.-]+/g, "_").slice(0, 120) || "receipt.jpg";
  const path = `${uid}/${Date.now()}-${safe}`;
  const sb = getSupabase();
  const { error } = await sb.storage
    .from(RECEIPTS_BUCKET)
    .upload(path, file, { contentType: file.type || undefined, upsert: false });
  if (error) throw error;
  return sb.storage.from(RECEIPTS_BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function removeMedia(path: string): Promise<void> {
  const { error } = await getSupabase().storage.from(BUCKET).remove([path]);
  if (error) throw error;
}
