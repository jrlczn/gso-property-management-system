"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { compressToWebp } from "@/lib/image-compress";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

const bucket = "gso-asset-photos";

export function AssetPhotoPreview({ photoPath }: {
  photoPath: string | null;
}) {

  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {

    if (!photoPath) return;

    let cancelled = false;
    let objectUrl = "";

    async function load() {

      try {

        const { data, error } = await createClient()
          .storage.from(bucket).download(photoPath!);

        if (cancelled) return;

        if (error || !data) {
          throw error ?? new Error("No photo");
        }

        objectUrl = URL.createObjectURL(data);
        setUrl(objectUrl);

      } catch {

        if (!cancelled) setFailed(true);

      }
    }

    void load();

    return () => {

      cancelled = true;

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }

    };

  }, [photoPath]);

  return (
    <div className="flex min-h-28 w-full items-center justify-center overflow-hidden rounded-lg border border-dashed bg-muted/30 p-2">

      {photoPath && url && !failed ? (

        <img
          src={url}
          alt="Property asset photo"
          className="max-h-64 w-full rounded-md object-contain"
        />

      ) : (

        <span className="text-sm text-muted-foreground">

          {failed
            ? "Photo unavailable"
            : photoPath
              ? "Loading photo..."
              : "No asset photo"}

        </span>

      )}

    </div>
  );
}


export function AssetPhotoField({
  currentPath,
  onBusyChange
}: {
  currentPath?: string | null;
  onBusyChange: (busy: boolean) => void;
}) {

  const [photoPath, setPhotoPath] = useState(
    currentPath ?? ""
  );

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function upload(file?: File) {

    if (!file || busy) return;

    setError("");

    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (
      !allowed.includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      setError(
        "Choose a JPG, PNG or WebP image up to 10 MB."
      );
      return;
    }

    setBusy(true);
    onBusyChange(true);

    try {

      const supabase = createClient();

      const {
        data: { user }
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("Please sign in again.");
      }

      const image = await compressToWebp(file, 1200);

      if (
        image.type !== "image/webp" ||
        image.size > 2 * 1024 * 1024
      ) {
        throw new Error("Choose a smaller image.");
      }

      const filename =
        user.id + "/" +
        crypto.randomUUID() +
        ".webp";

      const { error: uploadError } =
        await supabase.storage
          .from(bucket)
          .upload(filename, image, {
            contentType: "image/webp",
            upsert: false,
          });

      if (uploadError) {
        throw new Error(uploadError.message);
      }

      setPhotoPath(filename);

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Upload failed."
      );

    } finally {

      setBusy(false);
      onBusyChange(false);

    }
  }

  return (
    <div className="space-y-2">

      <Label htmlFor="asset_photo_file">
        Asset Photo (Optional)
      </Label>

      <AssetPhotoPreview
        key={photoPath}
        photoPath={photoPath || null}
      />

      <Input
        id="asset_photo_file"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={busy}
        onChange={e => {

          const file = e.target.files?.[0];

          e.target.value = "";

          void upload(file);

        }}
      />

      <input
        type="hidden"
        name="photo_path"
        value={photoPath}
      />

      {busy && (
        <p className="text-sm">
          Uploading photo...
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {photoPath && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => setPhotoPath("")}
        >
          Remove photo
        </Button>
      )}

      <p className="text-xs text-muted-foreground">
        JPG, PNG or WebP.
        Images are compressed automatically.
      </p>

    </div>
  );
}
